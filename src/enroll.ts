import { FuzzySuggestModal, Modal, Notice, Setting, TFile, normalizePath, stringifyYaml } from 'obsidian';
import type ReviewNotes from './main';
import { Properties, dateKey, parseDay, steps, today } from './plan';
import { openNote } from './ui';

export class NotePicker extends FuzzySuggestModal<TFile> {
  constructor(private plugin: ReviewNotes) {
    super(plugin.app);
    this.setPlaceholder('搜索要加入复习计划的笔记');
    this.emptyStateText = '当前范围内没有匹配的未排期笔记';
  }

  getItems() {
    return this.app.vault.getMarkdownFiles().filter(file => this.plugin.store.includes(file) && !this.plugin.hasPlan(file));
  }

  getItemText(file: TFile) {
    return file.path.slice(0, -3);
  }

  onChooseItem(file: TFile) {
    this.plugin.addNote(file);
  }
}

export class PlanDialog extends Modal {
  constructor(private plugin: ReviewNotes, private file?: TFile) {
    super(plugin.app);
  }

  onOpen() {
    const { file } = this;
    const fm = file && this.app.metadataCache.getFileCache(file)?.frontmatter;
    const originalSubject = typeof fm?.学科 === 'string' ? fm.学科 : '';
    let name = '';
    let subject = originalSubject;
    let date = dateKey(today());
    this.setTitle(file ? '加入复习计划' : '新建复习笔记');
    if (file) this.contentEl.createEl('p', { text: file.path });
    else {
      new Setting(this.contentEl).setName('笔记名').addText(text => {
        text.setPlaceholder('输入标题').onChange(value => name = value);
        text.inputEl.focus();
      });
    }
    new Setting(this.contentEl).setName('学习日期').addText(text => {
      text.inputEl.type = 'date';
      text.setValue(date).onChange(value => date = value);
    });
    new Setting(this.contentEl).setName('学科').addText(text => {
      text.setPlaceholder('选填').setValue(subject).onChange(value => subject = value);
    });
    new Setting(this.contentEl).addButton(save => {
      save.setButtonText(file ? '加入计划' : '创建并打开').setCta();
      save.onClick(async () => {
        if (parseDay(date) === null) {
          new Notice('请选择有效的学习日期。');
          return;
        }
        save.setDisabled(true);
        try {
          if (file) {
            if (await this.plugin.store.enroll(file, date, subject, originalSubject)) this.close();
          } else {
            const note = await this.create(name, date, subject);
            if (note) {
              this.close();
              openNote(this.app, note);
            }
          }
        } catch (error) {
          console.error('ReviewNotes', error);
          new Notice('创建失败，请检查笔记名和目标文件夹。');
        } finally {
          save.setDisabled(false);
        }
      });
    });
  }

  private async create(name: string, date: string, subject: string) {
    const title = name.trim().replace(/\.md$/i, '').trim();
    if (!title || /[\\/:*?"<>|\r\n]/.test(title) || title.startsWith('.')) {
      new Notice('请输入有效的笔记名。');
      return;
    }
    const source = this.app.workspace.getActiveFile()?.path ?? '';
    const folder = this.plugin.store.folder || this.app.fileManager.getNewFileParent(source).path;
    if (!this.app.vault.getFolderByPath(folder)) {
      new Notice('找不到目标文件夹，请在 ReviewNotes 设置中重新选择复习范围。');
      return;
    }
    const path = normalizePath(folder + '/' + title + '.md');
    if (this.app.vault.getAbstractFileByPath(path)) {
      new Notice('同名笔记已存在，请换个标题或选择「添加已有笔记」。');
      return;
    }
    const fm: Properties = { 学习日期: date, 学科: subject.trim() };
    for (const key of steps) fm[key] = false;
    const body = ['# ' + title, '## 一句话总结', '## 核心要点', '## 自测题', '## 相关笔记'].join('\n\n');
    return this.app.vault.create(path, '---\n' + stringifyYaml(fm).trimEnd() + '\n---\n\n' + body + '\n');
  }
}
