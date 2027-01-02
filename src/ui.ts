import { App, Notice, TFile, setIcon } from 'obsidian';
import type { ReviewNote } from './plan';
import type { ReviewStore } from './store';

export function button(parent: HTMLElement, text: string, click: () => void, cls = '') {
  const element = parent.createEl('button', { type: 'button', cls, text });
  element.addEventListener('click', click);
  return element;
}

export function icon(parent: HTMLElement, name: string) {
  const span = parent.createSpan({ cls: 'rn-icon', attr: { 'aria-hidden': 'true' } });
  setIcon(span, name);
  return span;
}

export function openNote(app: App, file: TFile) {
  if (app.vault.getFileByPath(file.path) !== file) {
    new Notice('找不到这篇笔记。');
    return;
  }
  void app.workspace.getLeaf('tab').openFile(file).catch(() => new Notice('无法打开这篇笔记。'));
}

export function noteLink(parent: HTMLElement, app: App, file: TFile) {
  const link = button(parent, file.basename, () => openNote(app, file), 'rn-note-link');
  link.title = file.path;
  return link;
}

export function subjectSelect(parent: HTMLElement, store: ReviewStore) {
  const select = parent.createEl('select', { cls: 'dropdown rn-subject', attr: { 'aria-label': '学科' } });
  select.addEventListener('change', () => {
    store.subject = select.value === '*' ? null : select.value.slice(1);
    store.events.trigger('refresh');
  });
  return (notes: ReviewNote[]) => {
    const subjects = new Set(notes.map(note => note.subject));
    if (store.subject) subjects.add(store.subject);
    subjects.delete('');
    select.empty();
    select.createEl('option', { text: '全部学科', value: '*' });
    select.createEl('option', { text: '未分类', value: ':' });
    for (const name of Array.from(subjects).sort((a, b) => a.localeCompare(b, 'zh-CN'))) {
      select.createEl('option', { text: name, value: ':' + name });
    }
    select.value = store.subject === null ? '*' : ':' + store.subject;
  };
}

// After a DOM update, a second click can hit a different task in the same spot.
export function guardClicks(container: HTMLElement) {
  let previous: MouseEvent | undefined;
  container.addEventListener('click', event => {
    const target = event.target as Node | null;
    if (!event.detail || !target?.instanceOf(Element) || !target.closest('.rn-write')) return;
    if (previous && event.timeStamp - previous.timeStamp < 300 &&
        Math.hypot(event.clientX - previous.clientX, event.clientY - previous.clientY) < 6) {
      event.preventDefault();
      event.stopPropagation();
    }
    previous = event;
  }, true);
  container.addEventListener('keydown', event => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
  });
}
