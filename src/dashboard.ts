import { ItemView, Notice, WorkspaceLeaf } from 'obsidian';
import type ReviewNotes from './main';
import { Calendar } from './calendar';
import { PlanDialog } from './enroll';
import { ReviewNote, Task, dateKey, isDue, offsets, status, steps, today } from './plan';
import { Session } from './session';
import { button, guardClicks, icon, noteLink, subjectSelect } from './ui';

export const dashboardType = 'review-notes-dashboard';
type Mode = 'board' | 'table' | 'calendar';
type Filter = 'all' | 'overdue' | 'today';

export class Dashboard extends ItemView {
  private mode: Mode = 'board';
  private tabs = new Map<Mode, HTMLButtonElement>();
  private filter: Filter = 'all';
  private filters = new Map<Filter, HTMLButtonElement>();
  private lastSubject: string | null = null;
  private notes: ReviewNote[] = [];
  private tasks: Task[] = [];
  private page = 0;
  private pageSize = 6;
  private panel!: HTMLElement;
  private queue!: HTMLElement;
  private calendar!: Calendar;
  private month!: HTMLElement;
  private heading!: HTMLElement;
  private controls!: HTMLElement;
  private list!: HTMLElement;
  private pager!: HTMLElement;
  private search!: HTMLInputElement;
  private undo!: HTMLButtonElement;
  private start!: HTMLButtonElement;
  private updateSubject!: (notes: ReviewNote[]) => void;

  constructor(leaf: WorkspaceLeaf, private plugin: ReviewNotes) {
    super(leaf);
  }

  getViewType() { return dashboardType; }
  getDisplayText() { return '复习面板'; }
  getIcon() { return 'calendar-check'; }

  async onOpen() {
    const store = this.plugin.store;
    this.contentEl.addClass('rn-view');
    const screen = this.contentEl.createDiv({ cls: 'rn-screen' });
    const top = screen.createDiv({ cls: 'rn-inline rn-toolbar' });
    const tabs = top.createDiv({ cls: 'rn-inline rn-tabs' });
    const modes = [['board', '今日复习', 'list-checks'], ['calendar', '月历', 'calendar-days'], ['table', '全部笔记', 'table-2']] as const;
    for (const [mode, text, name] of modes) {
      const tab = button(tabs, '', () => this.setMode(mode), 'rn-quiet');
      icon(tab, name);
      tab.createSpan({ text });
      tab.dataset.mode = mode;
      this.tabs.set(mode, tab);
    }
    const tools = top.createDiv({ cls: 'rn-inline rn-tools' });
    this.updateSubject = subjectSelect(tools, store);
    button(tools, '添加已有笔记', () => this.plugin.pickNote(), 'rn-add');
    const create = button(tools, '', () => this.plugin.show(new PlanDialog(this.plugin)), 'rn-create');
    icon(create, 'plus');
    create.createSpan({ text: '新建笔记' });

    this.panel = screen.createDiv({ cls: 'rn-panel' });
    this.queue = this.panel.createDiv({ cls: 'rn-queue' });
    const header = this.queue.createDiv({ cls: 'rn-inline rn-heading' });
    this.heading = header.createEl('h2');
    this.undo = button(header, '撤销上次', () => store.undo(), 'rn-undo rn-quiet');
    this.start = button(header, '开始复习', () => {
      if (this.tasks.length) this.plugin.show(new Session(store, this.tasks.slice()));
    }, 'mod-cta rn-start');
    const options = this.queue.createDiv({ cls: 'rn-inline rn-options' });
    this.controls = options.createDiv({ cls: 'rn-inline rn-filters' });
    for (const [filter, name] of [['all', '全部'], ['overdue', '逾期'], ['today', '今天']] as const) {
      const tab = button(this.controls, name, () => {
        this.filter = filter;
        this.page = 0;
        this.renderList();
      }, 'rn-quiet');
      tab.dataset.filter = filter;
      tab.createSpan();
      this.filters.set(filter, tab);
    }
    this.search = options.createEl('input', {
      type: 'search', placeholder: '搜索笔记名或学科', attr: { 'aria-label': '搜索笔记名或学科' }
    });
    this.search.addEventListener('input', () => {
      this.page = 0;
      this.renderList();
    });
    this.search.addEventListener('keydown', evt => evt.stopPropagation());
    this.list = this.queue.createDiv({ cls: 'rn-list' });
    guardClicks(this.list);
    this.pager = this.queue.createDiv({ cls: 'rn-inline rn-pager' });
    this.month = this.panel.createDiv({ cls: 'rn-calendar' });
    this.calendar = new Calendar(this.month, store);
    this.register(() => this.calendar.closePreview());
    this.registerDomEvent(this.contentEl, 'scroll', () => this.calendar.closePreview());
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.calendar.closePreview()));
    this.registerEvent(store.events.on('refresh', () => this.refresh()));
    this.setMode(this.mode);
    this.onResize();
  }

  onResize() {
    const height = this.contentEl?.clientHeight;
    if (!this.list || !height) return;
    const size = Math.max(5, Math.min(9, Math.floor((height - 274) / 66)));
    if (size === this.pageSize) return;
    this.page = Math.floor(this.page * this.pageSize / size);
    this.pageSize = size;
    this.renderList();
  }

  private setMode(mode: Mode) {
    this.mode = mode;
    this.page = 0;
    this.panel.dataset.mode = mode;
    this.queue.hidden = mode === 'calendar';
    this.month.hidden = mode === 'table';
    this.controls.hidden = this.start.hidden = mode === 'table';
    for (const [name, tab] of this.tabs) tab.setAttribute('aria-pressed', String(name === mode));
    this.contentEl.scrollTop = 0;
    this.refresh();
  }

  private refresh() {
    const store = this.plugin.store;
    const all = store.notes();
    if (store.subject !== this.lastSubject) this.page = 0;
    this.lastSubject = store.subject;
    this.updateSubject(all);
    this.notes = store.filter(all);
    if (!this.queue.hidden) this.renderList();
    if (!this.month.hidden) this.calendar.render(this.notes);
    else this.calendar.closePreview();
  }

  private renderList() {
    if (this.queue.hidden) return;
    const { last } = this.plugin.store;
    this.undo.hidden = !last;
    this.undo.title = last ? '撤销《' + last.task.file.basename + '》的' + steps[last.task.index] : '';
    const query = this.search.value.trim().toLocaleLowerCase();
    const notes = this.notes.filter(note => note.file.basename.toLocaleLowerCase().includes(query)
      || (note.subject || '未分类').toLocaleLowerCase().includes(query));
    const now = today();
    const scroll = this.list.scrollLeft;
    this.list.empty();
    if (this.mode === 'table') {
      this.heading.setText('全部笔记 · ' + notes.length + ' 篇');
      this.renderTable(this.paginate(notes, this.pageSize * 2), now);
      this.list.scrollLeft = scroll;
      return;
    }
    this.heading.setText('今日待复习');
    const due = notes.filter((note): note is Task => isDue(note, now));
    const overdue = due.filter(note => note.due < now).length;
    const counts = { all: due.length, overdue, today: due.length - overdue };
    for (const [key, tab] of this.filters) {
      tab.setAttribute('aria-pressed', String(this.filter === key));
      tab.querySelector('span')?.setText(String(counts[key]));
    }
    this.tasks = due.filter(task => this.filter === 'all' || (task.due < now ? 'overdue' : 'today') === this.filter);
    this.start.disabled = !this.tasks.length;
    this.start.title = '按顺序复习筛选出的 ' + this.tasks.length + ' 篇笔记';
    const items = this.paginate(this.tasks, this.pageSize);
    if (!items.length) this.renderEmpty(query, due.length);
    for (const task of items) this.renderTask(task, now);
  }

  private paginate<T>(items: T[], size: number): T[] {
    const pages = Math.ceil(items.length / size);
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    this.pager.empty();
    this.pager.hidden = pages <= 1;
    if (pages > 1) {
      const move = (delta: number) => {
        this.page += delta;
        this.renderList();
        this.contentEl.scrollTop = 0;
      };
      button(this.pager, '上一页', () => move(-1)).disabled = this.page === 0;
      this.pager.createSpan({ text: (this.page + 1) + ' / ' + pages, attr: { 'aria-live': 'polite' } });
      button(this.pager, '下一页', () => move(1)).disabled = this.page === pages - 1;
    }
    return items.slice(this.page * size, (this.page + 1) * size);
  }

  private renderEmpty(query: string, due: number) {
    const empty = this.list.createDiv({ cls: 'rn-empty' });
    const store = this.plugin.store;
    if (query || due) {
      empty.createSpan({ text: '没有符合条件的待办。' });
      button(empty, '清除搜索和状态筛选', () => {
        this.filter = 'all';
        this.search.value = '';
        this.renderList();
      });
    } else if (this.notes.length) {
      const next = this.notes[0].due;
      empty.createSpan({ text: next === null ? '这 ' + this.notes.length + ' 篇笔记已全部毕业。' : '今天的复习已完成，下次复习在 ' + dateKey(next) + '。' });
    } else if (store.subject === null) {
      empty.createSpan({ text: '添加一篇笔记，按学习日期安排九次复习。' });
      button(empty, '选择笔记', () => this.plugin.pickNote(), 'mod-cta');
    } else empty.createSpan({ text: '这个学科还没有复习计划。' });
    if (store.subject !== null) {
      button(empty, '查看全部学科', () => {
        store.subject = null;
        store.events.trigger('refresh');
      });
    }
  }

  private renderTask(task: Task, now: number) {
    const row = this.list.createDiv({ cls: 'rn-task' });
    const note = row.createDiv();
    noteLink(note, this.app, task.file);
    const meta = note.createDiv({ cls: 'rn-inline rn-meta' });
    meta.createSpan({ text: task.subject || '未分类' });
    meta.createSpan({ text: task.done.filter(Boolean).length + ' / ' + steps.length });
    const track = meta.createSpan({ cls: 'rn-steps' });
    task.done.forEach((done, index) => {
      const marker = track.createSpan({ title: steps[index] + (done ? ' · 已完成' : ' · 待复习') });
      marker.toggleClass('is-done', done);
    });
    const when = row.createDiv({ cls: 'rn-when' });
    when.createSpan({ text: status(task, now), cls: task.due < now ? 'rn-overdue' : 'rn-today' });
    when.createEl('time', { text: dateKey(task.due) });
    const label = '完成' + steps[task.index];
    const complete = button(row, label, async () => {
      complete.disabled = true;
      const action = await this.plugin.store.complete(task);
      if (action) new Notice('《' + task.file.basename + '》已' + label, 1800);
      complete.disabled = false;
    }, 'rn-complete rn-write');
    complete.setAttribute('aria-label', task.file.basename + ' · ' + label);
  }

  private renderTable(items: ReviewNote[], now: number) {
    if (!items.length) {
      this.list.createDiv({ cls: 'rn-empty', text: '当前范围内没有匹配的笔记。' });
      return;
    }
    const table = this.list.createEl('table', { cls: 'rn-table' });
    const header = table.createTHead().insertRow();
    for (const text of ['笔记', '学科', '学习日期', '下次复习', '状态', '进度', ...steps]) {
      header.createEl('th', { text, attr: { scope: 'col' } });
    }
    const body = table.createTBody();
    for (const note of items) {
      const row = body.insertRow();
      noteLink(row.insertCell(), this.app, note.file);
      row.insertCell().setText(note.subject || '未分类');
      row.insertCell().setText(dateKey(note.learned));
      row.insertCell().setText(note.due === null ? '—' : dateKey(note.due) + ' · ' + steps[note.index]);
      row.insertCell().setText(status(note, now));
      row.insertCell().setText(note.done.filter(Boolean).length + ' / ' + steps.length);
      note.done.forEach((done, index) => {
        const title = [note.file.basename, steps[index], dateKey(note.learned + offsets[index])].join(' · ');
        const check = row.insertCell().createEl('input', { type: 'checkbox', cls: 'rn-write', attr: { title, 'aria-label': title } });
        check.checked = done;
        check.addEventListener('change', async () => {
          check.disabled = true;
          await this.plugin.store.toggle(note, index);
          if (check.isConnected) {
            check.checked = done;
            check.disabled = false;
          }
        });
      });
    }
  }
}
