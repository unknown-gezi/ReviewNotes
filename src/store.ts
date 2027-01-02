import { App, Component, Events, Notice, TAbstractFile, TFile, debounce } from 'obsidian';
import { Properties, ReviewNote, Task, compareNotes, isDue, parseDay, readPlan, steps, today } from './plan';

export interface Completion {
  task: Task;
  previous: unknown;
}

class PlanConflict extends Error {}

function checkProperties(fm: Properties) {
  const invalid = steps.find(key => fm[key] != null && typeof fm[key] !== 'boolean');
  if (invalid) throw new PlanConflict('请先将「' + invalid + '」改为复选框属性。');
}

export class ReviewStore extends Component {
  readonly events = new Events();
  last: Completion | null = null;
  subject: string | null = null;
  private index: Map<TFile, ReviewNote> | null = null;
  private writing = false;
  private day = today();

  constructor(readonly app: App, public folder: string) {
    super();
  }

  onload() {
    const { vault, metadataCache } = this.app;
    const refresh = debounce(() => this.events.trigger('refresh'), 120, true);
    this.register(() => refresh.cancel());
    const update = (file: TAbstractFile) => {
      if (this.last && !this.includes(this.last.task.file)) this.last = null;
      if (!this.index) return;
      if (file instanceof TFile) {
        if (!this.updateFile(file)) return;
      } else {
        // A directory rename can move a whole subtree across the configured boundary.
        this.index = null;
      }
      refresh();
    };
    this.registerEvent(metadataCache.on('changed', update));
    this.registerEvent(vault.on('create', update));
    this.registerEvent(vault.on('rename', update));
    this.registerEvent(vault.on('delete', file => {
      if (file instanceof TFile) {
        if (this.last?.task.file === file) this.last = null;
        if (this.index?.delete(file)) refresh();
      } else {
        this.index = null;
        refresh();
      }
    }));
    const updateDay = () => {
      const day = today();
      if (this.day === day) return;
      this.day = day;
      this.events.trigger('refresh');
    };
    this.registerInterval(window.setInterval(updateDay, 30_000));
    this.registerDomEvent(window, 'focus', updateDay);
    this.registerDomEvent(document, 'visibilitychange', updateDay);
  }

  setFolder(folder: string) {
    this.folder = folder;
    this.subject = null;
    this.index = null;
    if (this.last && !this.includes(this.last.task.file)) this.last = null;
    this.events.trigger('refresh');
  }

  includes(file: TFile): boolean {
    return file.extension === 'md' && (!this.folder || file.path.startsWith(this.folder + '/'))
      && this.app.vault.getFileByPath(file.path) === file;
  }

  private updateFile(file: TFile, fm?: Properties): boolean {
    if (!this.index) return false;
    const plan = this.includes(file) ? readPlan(file, fm ?? this.app.metadataCache.getFileCache(file)?.frontmatter) : null;
    const task = this.last?.task;
    if (task?.file === file && (!plan || plan.learned !== task.learned || !plan.done[task.index])) {
      this.last = null;
    }
    if (!plan) return this.index.delete(file);
    this.index.set(file, plan);
    return true;
  }

  notes(): ReviewNote[] {
    if (!this.index) {
      this.index = new Map();
      for (const file of this.app.vault.getMarkdownFiles()) this.updateFile(file);
    }
    return Array.from(this.index.values()).sort(compareNotes);
  }

  filter(notes: ReviewNote[]): ReviewNote[] {
    return this.subject === null ? notes : notes.filter(note => note.subject === this.subject);
  }

  // processFrontMatter reads the latest on-disk properties inside an atomic update.
  // Throw on a stale action so even a no-op cannot reserialize an unrelated note.
  private async write(file: TFile, change: (fm: Properties) => void): Promise<boolean> {
    if (this.writing) {
      new Notice('正在保存复习进度，请稍后重试。');
      return false;
    }
    this.writing = true;
    try {
      const validate = () => {
        if (!this.includes(file)) throw new PlanConflict('笔记已移出复习范围或已删除。');
      };
      validate();
      let saved: Properties | undefined;
      await this.app.fileManager.processFrontMatter(file, (fm: Properties) => {
        validate();
        checkProperties(fm);
        change(fm);
        saved = fm;
      });
      this.updateFile(file, saved);
      return true;
    } catch (error) {
      if (error instanceof PlanConflict) new Notice(error.message);
      else {
        console.error('ReviewNotes', error);
        new Notice('保存失败，请检查笔记属性和文件写入权限。');
      }
      this.events.trigger('refresh');
      return false;
    } finally {
      this.writing = false;
    }
  }

  async enroll(file: TFile, date: string, subject: string, originalSubject: string): Promise<boolean> {
    const saved = await this.write(file, fm => {
      if (parseDay(date) === null) throw new PlanConflict('请选择有效的学习日期。');
      if (fm.学习日期 != null && fm.学习日期 !== '') {
        throw new PlanConflict('已有「学习日期」，请直接在笔记属性中调整。');
      }
      if ((fm.学科 ?? '') !== originalSubject) {
        throw new PlanConflict('「学科」已变更或格式有误，请核对文本属性。');
      }
      fm.学习日期 = date;
      fm.学科 = subject.trim();
      for (const key of steps) fm[key] ??= false;
    });
    if (saved) {
      new Notice('《' + file.basename + '》已加入复习计划。');
      this.events.trigger('refresh');
    }
    return saved;
  }

  async complete(task: Task): Promise<Completion | null> {
    const key = steps[task.index];
    const action: Completion = { task, previous: undefined };
    const saved = await this.write(task.file, fm => {
      const current = readPlan(task.file, fm);
      if (!current || !isDue(current, today()) || current.index !== task.index || current.due !== task.due) {
        throw new PlanConflict('计划或进度已变更，请查看最新待办。');
      }
      action.previous = fm[key];
      fm[key] = true;
    });
    if (!saved) return null;
    this.last = action;
    this.events.trigger('refresh');
    return action;
  }

  async undo(): Promise<boolean> {
    const action = this.last;
    if (!action) return false;
    const { file, index, learned } = action.task;
    const key = steps[index];
    const saved = await this.write(file, fm => {
      if (parseDay(fm.学习日期) !== learned || fm[key] !== true) {
        this.last = null;
        throw new PlanConflict('计划或进度已变更，无法撤销。');
      }
      if (action.previous === undefined) delete fm[key];
      else fm[key] = action.previous;
    });
    if (saved) {
      this.last = null;
      new Notice('已撤销《' + file.basename + '》的' + key + '。');
      this.events.trigger('refresh');
    }
    return saved;
  }

  async toggle(note: ReviewNote, index: number) {
    const saved = await this.write(note.file, fm => {
      const plan = readPlan(note.file, fm);
      if (!plan || plan.learned !== note.learned || plan.done[index] !== note.done[index]) {
        throw new PlanConflict('计划或进度已变更，请核对后重试。');
      }
      fm[steps[index]] = !note.done[index];
    });
    if (!saved) return;
    this.events.trigger('refresh');
  }
}
