import { ItemView, Notice, ViewStateResult, WorkspaceLeaf } from 'obsidian';
import { DayEvents, Occurrence, ReviewNote, dateKey, dateOf, eventsBetween, monthStart, parseDay, steps, today } from './plan';
import type { ReviewStore } from './store';
import { button, icon, noteLink, subjectSelect } from './ui';

export const eventsType = 'review-notes-events';
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const labels = { overdue: '逾期', today: '今天', future: '未来', done: '已完成' };

function category(day: number, now: number, group: keyof DayEvents) {
  if (group === 'done') return 'done';
  if (day < now) return 'overdue';
  return day === now ? 'today' : 'future';
}

export class Calendar {
  private title: HTMLElement;
  private grid: HTMLElement;
  private month = monthStart(today());
  private notes: ReviewNote[] = [];
  private timer?: number;
  private preview?: HTMLElement;

  constructor(private container: HTMLElement, private store: ReviewStore) {
    const header = container.createDiv({ cls: 'rn-inline rn-heading' });
    this.title = header.createEl('h2');
    const nav = header.createDiv({ cls: 'rn-inline rn-month-nav' });
    const prev = button(nav, '', () => this.move(-1), 'rn-quiet');
    icon(prev, 'chevron-left');
    prev.setAttribute('aria-label', '上个月');
    button(nav, '今天', () => this.move(0), 'rn-quiet');
    const next = button(nav, '', () => this.move(1), 'rn-quiet');
    icon(next, 'chevron-right');
    next.setAttribute('aria-label', '下个月');
    this.grid = container.createDiv({ cls: 'rn-grid' });
    const legend = container.createDiv({ cls: 'rn-inline rn-legend' });
    for (const [key, text] of Object.entries(labels)) {
      const item = legend.createSpan({ cls: 'rn-' + key });
      item.createSpan({ cls: 'rn-dot' });
      item.createSpan({ text });
    }
  }

  private move(delta: number) {
    this.month = delta ? monthStart(this.month, delta) : monthStart(today());
    this.render(this.notes);
  }

  render(notes: ReviewNote[]) {
    this.closePreview();
    this.notes = notes;
    const now = today();
    const first = dateOf(this.month);
    const start = this.month - (first.getUTCDay() + 6) % 7;
    this.title.setText(first.getUTCFullYear() + ' 年 ' + (first.getUTCMonth() + 1) + ' 月');
    this.grid.empty();
    for (const name of weekdays) this.grid.createDiv({ cls: 'rn-weekday', text: '周' + name });
    eventsBetween(notes, start, 42).forEach((events, i) => {
      const day = start + i;
      const cell = this.grid.createDiv({ cls: 'rn-day' });
      cell.dataset.date = dateKey(day);
      cell.toggleClass('is-outside', monthStart(day) !== this.month);
      cell.toggleClass('is-current', day === now);
      cell.createEl('time', { text: String(dateOf(day).getUTCDate()), attr: { datetime: dateKey(day) } });
      const total = events.pending.length + events.done.length;
      for (const group of ['pending', 'done'] as const) {
        const members = events[group];
        if (!members.length) continue;
        const key = category(day, now, group);
        const bar = button(cell, '', () => this.openEvents(day, group), 'rn-bar rn-' + key);
        const count = members.length + '/' + total;
        bar.setAttribute('aria-label', dateKey(day) + ' · ' + labels[key] + ' ' + count);
        if (key === 'done') icon(bar, 'check');
        else bar.createSpan({ cls: 'rn-dot' });
        bar.createSpan({ text: labels[key], cls: 'rn-bar-label' });
        bar.createSpan({ text: String(members.length), cls: 'rn-bar-count' });
        bar.createSpan({ text: '/' + total, cls: 'rn-bar-total' });
        bar.addEventListener('mouseenter', () => {
          this.closePreview();
          this.timer = this.container.win.setTimeout(() => this.showPreview(bar, members), 500);
        });
        bar.addEventListener('mouseleave', () => this.delayClose());
      }
    });
  }

  private showPreview(bar: HTMLElement, members: Occurrence[]) {
    if (!bar.isShown()) return;
    const preview = this.container.doc.body.createDiv({ cls: 'rn-preview' });
    this.preview = preview;
    for (const { note, index } of members) {
      const row = preview.createDiv();
      row.createSpan({ text: note.file.basename });
      row.createSpan({ text: steps[index] });
    }
    const box = bar.getBoundingClientRect();
    const win = this.container.win;
    const left = Math.min(box.left, win.innerWidth - preview.offsetWidth - 8);
    const top = box.bottom + preview.offsetHeight + 8 <= win.innerHeight ? box.bottom + 2 : box.top - preview.offsetHeight - 2;
    preview.setCssProps({ '--rn-left': Math.max(8, left) + 'px', '--rn-top': Math.max(8, top) + 'px' });
    preview.addEventListener('mouseenter', () => win.clearTimeout(this.timer));
    preview.addEventListener('mouseleave', () => this.delayClose());
  }

  private delayClose() {
    const win = this.container.win;
    win.clearTimeout(this.timer);
    if (this.preview) this.timer = win.setTimeout(() => this.closePreview(), 160);
  }

  closePreview() {
    this.container.win.clearTimeout(this.timer);
    this.preview?.remove();
    this.preview = undefined;
  }

  private async openEvents(day: number, group: keyof DayEvents) {
    this.closePreview();
    const { workspace } = this.store.app;
    const leaf = workspace.getLeaf('tab');
    try {
      await leaf.setViewState({ type: eventsType, active: true, state: { date: dateKey(day), group } });
      await workspace.revealLeaf(leaf);
    } catch {
      new Notice('无法打开复习事件。');
    }
  }
}

export class EventsView extends ItemView {
  private day = today();
  private group: keyof DayEvents = 'pending';
  private list?: HTMLElement;
  private updateSubject?: (notes: ReviewNote[]) => void;

  constructor(leaf: WorkspaceLeaf, private store: ReviewStore, private goBack: () => void) {
    super(leaf);
  }

  getViewType() { return eventsType; }
  getDisplayText() { return '复习事件 · ' + dateKey(this.day); }
  getIcon() { return 'list-checks'; }
  getState() { return { date: dateKey(this.day), group: this.group }; }

  async setState(state: { date?: string; group?: string }, result: ViewStateResult) {
    this.day = parseDay(state?.date) ?? today();
    this.group = state?.group === 'done' ? 'done' : 'pending';
    this.render();
    await super.setState(state, result);
  }

  async onOpen() {
    this.contentEl.addClass('rn-view');
    const panel = this.contentEl.createDiv({ cls: 'rn-screen rn-events' });
    const top = panel.createDiv({ cls: 'rn-inline rn-toolbar' });
    button(top, '返回复习面板', () => {
      this.leaf.detach();
      this.goBack();
    }, 'rn-quiet');
    this.updateSubject = subjectSelect(top, this.store);
    this.list = panel.createDiv();
    this.registerEvent(this.store.events.on('refresh', () => this.render()));
    this.render();
  }

  private render() {
    if (!this.list) return;
    const notes = this.store.notes();
    this.updateSubject?.(notes);
    const [events] = eventsBetween(this.store.filter(notes), this.day, 1);
    const members = events[this.group].sort((a, b) => a.index - b.index || a.note.file.basename.localeCompare(b.note.file.basename, 'zh-CN'));
    const key = category(this.day, today(), this.group);
    const total = events.done.length + events.pending.length;
    const pct = total ? Math.round(events.done.length / total * 100) : 0;
    this.list.empty();
    const head = this.list.createDiv({ cls: 'rn-inline rn-heading' });
    head.createEl('h2', { text: dateKey(this.day) + ' · ' + labels[key] + ' ' + members.length + ' 条' });
    head.createSpan({ text: '当天已完成 ' + events.done.length + ' / ' + total + '（' + pct + '%）' });
    this.list.createEl('progress', { attr: { value: pct, max: 100, 'aria-label': '当天完成度' } });
    if (!members.length) this.list.createDiv({ cls: 'rn-empty', text: '当前类别没有复习事件。' });
    for (const { note, index } of members) {
      const row = this.list.createDiv({ cls: 'rn-event-row' });
      row.createSpan({ text: steps[index] });
      noteLink(row, this.app, note.file);
      row.createSpan({ text: (note.subject || '未分类') + ' · 学于 ' + dateKey(note.learned) });
    }
  }
}
