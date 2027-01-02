import { Component, MarkdownRenderer, Modal, getFrontMatterInfo, parseYaml } from 'obsidian';
import { Task, dateKey, readPlan, status, steps, today } from './plan';
import { Completion, ReviewStore } from './store';
import { button, guardClicks, openNote } from './ui';

export class Session extends Modal {
  private cursor = 0;
  private completed = 0;
  private last?: { action: Completion; index: number };
  private reader?: Component;
  private closed = false;
  private article!: HTMLElement;
  private meta!: HTMLElement;
  private skip!: HTMLButtonElement;
  private undo!: HTMLButtonElement;
  private advance!: HTMLButtonElement;

  constructor(private store: ReviewStore, private tasks: Task[]) {
    super(store.app);
  }

  onOpen() {
    this.modalEl.addClass('rn-session');
    this.meta = this.contentEl.createDiv({ cls: 'rn-inline rn-session-meta' });
    this.article = this.contentEl.createDiv({ cls: 'rn-article markdown-rendered' });
    const actions = this.contentEl.createDiv({ cls: 'rn-inline rn-actions' });
    guardClicks(actions);
    this.undo = button(actions, '撤销上次', () => this.undoPrevious(), 'rn-undo rn-write');
    this.skip = button(actions, '跳过', () => {
      this.cursor++;
      void this.render();
    }, 'rn-skip rn-write');
    this.advance = button(actions, '', () => this.complete(), 'mod-cta rn-advance rn-write');
    this.store.events.on('refresh', this.updateUndo);
    void this.render();
  }

  onClose() {
    this.closed = true;
    this.store.events.off('refresh', this.updateUndo);
    this.reader?.unload();
    this.reader = undefined;
    this.contentEl.empty();
  }

  private updateUndo = () => {
    this.undo.hidden = !this.last || this.last.action !== this.store.last;
  };

  private async render() {
    this.reader?.unload();
    this.reader = undefined;
    this.article.empty();
    this.article.scrollTop = 0;
    this.meta.empty();
    const task = this.tasks[this.cursor];
    this.updateUndo();
    this.skip.hidden = !task;
    this.undo.disabled = this.skip.disabled = false;
    this.advance.disabled = !!task;
    if (!task) {
      this.setTitle('本轮结束');
      this.article.createEl('h3', { text: '完成 ' + this.completed + ' 篇，跳过 ' + (this.cursor - this.completed) + ' 篇' });
      this.article.createEl('p', { text: '跳过的笔记和仍有到期节点的笔记会留在待办里。' });
      this.advance.setText('返回待办');
      return;
    }

    const { file, index, due } = task;
    this.setTitle(file.basename);
    this.meta.createSpan({ text: [
      (this.cursor + 1) + ' / ' + this.tasks.length + ' 篇', task.subject || '未分类',
      steps[index], status(task, today()), dateKey(due)
    ].join(' · ') });
    button(this.meta, '打开原文', () => {
      this.close();
      openNote(this.app, file);
    }, 'rn-quiet');
    this.advance.setText(this.cursor + 1 < this.tasks.length ? '完成并继续' : '完成复习');

    const reader = new Component();
    reader.load();
    this.reader = reader;
    const preview = this.article.createDiv();
    try {
      if (!this.store.includes(file)) throw new Error('笔记已移出复习范围');
      const source = await this.app.vault.cachedRead(file);
      if (this.reader !== reader) return;
      const info = getFrontMatterInfo(source);
      const plan = info.exists ? readPlan(file, parseYaml(info.frontmatter)) : null;
      if (plan?.index !== index || plan.due !== due) {
        preview.setText('这篇笔记的复习计划已变更，请跳过或返回待办。');
        return;
      }
      const lines = source.slice(info.contentStart).trim().split(/\r?\n/);
      if (lines[0] === '# ' + file.basename) lines.shift();
      const text = lines.join('\n').trim();
      if (text) await MarkdownRenderer.render(this.app, text, preview, file.path, reader);
      else preview.setText('这篇笔记还没有正文。');
      if (this.reader === reader) this.advance.disabled = false;
    } catch {
      preview.setText('无法读取这篇笔记，请跳过或返回待办。');
    }
  }

  private lock() {
    this.undo.disabled = this.skip.disabled = this.advance.disabled = true;
  }

  private async complete() {
    if (this.cursor === this.tasks.length) return this.close();
    this.lock();
    const action = await this.store.complete(this.tasks[this.cursor]);
    if (this.closed) return;
    if (action) {
      this.last = { action, index: this.cursor };
      this.completed++;
      this.cursor++;
    }
    await this.render();
  }

  private async undoPrevious() {
    if (!this.last || this.last.action !== this.store.last) return;
    this.lock();
    const undone = await this.store.undo();
    if (this.closed) return;
    if (undone) {
      // Return to the undone item without bringing skipped ones back into this round.
      const [task] = this.tasks.splice(this.last.index, 1);
      this.cursor--;
      this.tasks.splice(this.cursor, 0, task);
      this.completed--;
      this.last = undefined;
    }
    await this.render();
  }
}
