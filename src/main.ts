import { MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';
import { Dashboard, dashboardType } from './dashboard';
import { EventsView, eventsType } from './calendar';
import { NotePicker, PlanDialog } from './enroll';
import { ReviewStore } from './store';
import { readPlan } from './plan';

export default class ReviewNotes extends Plugin {
  store!: ReviewStore;
  private dialogs = new Set<Modal>();

  async onload() {
    const data = await this.loadData();
    this.store = this.addChild(new ReviewStore(this.app, typeof data?.folder === 'string' ? data.folder : ''));
    this.registerView(dashboardType, leaf => new Dashboard(leaf, this));
    this.registerView(eventsType, leaf => new EventsView(leaf, this.store, () => this.openDashboard()));
    this.addRibbonIcon('calendar-check', '打开复习面板', () => this.openDashboard());
    this.addCommand({ id: 'open-dashboard', name: '打开复习面板', callback: () => this.openDashboard() });
    this.addCommand({ id: 'new-note', name: '新建复习笔记', callback: () => this.show(new PlanDialog(this)) });
    this.addCommand({
      id: 'add-current-note', name: '将当前笔记加入复习计划',
      checkCallback: checking => {
        const file = this.app.workspace.getActiveViewOfType(MarkdownView)?.file;
        if (!file) return false;
        if (!checking) this.addNote(file);
        return true;
      }
    });
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (file instanceof TFile && this.store.includes(file) && !this.hasPlan(file)) {
        menu.addItem(item => item.setTitle('加入复习计划').setIcon('calendar-plus').onClick(() => this.addNote(file)));
      }
    }));
    this.addSettingTab(new ReviewSettings(this));
  }

  onunload() {
    for (const dialog of this.dialogs) dialog.close();
    this.dialogs.clear();
  }

  show(dialog: Modal) {
    this.dialogs.add(dialog);
    dialog.setCloseCallback(() => this.dialogs.delete(dialog));
    dialog.open();
  }

  pickNote() {
    this.show(new NotePicker(this));
  }

  hasPlan(file: TFile): boolean {
    return readPlan(file, this.app.metadataCache.getFileCache(file)?.frontmatter) !== null;
  }

  addNote(file: TFile) {
    if (!this.store.includes(file)) {
      new Notice('这篇笔记在复习范围外，请在 ReviewNotes 设置中调整文件夹。');
    } else if (this.hasPlan(file)) {
      new Notice('这篇笔记已加入复习计划。可在笔记属性中修改学习日期或学科。');
    } else {
      this.show(new PlanDialog(this, file));
    }
  }

  private async openDashboard() {
    const { workspace } = this.app;
    try {
      let leaf = workspace.getLeavesOfType(dashboardType)[0];
      if (!leaf) {
        leaf = workspace.getLeaf('tab');
        await leaf.setViewState({ type: dashboardType, active: true });
      }
      await workspace.revealLeaf(leaf);
    } catch (error) {
      console.error('ReviewNotes', error);
      new Notice('无法打开复习面板，请重新加载插件。');
    }
  }
}

class ReviewSettings extends PluginSettingTab {
  constructor(private plugin: ReviewNotes) {
    super(plugin.app, plugin);
  }

  display() {
    this.containerEl.empty();
    const { store } = this.plugin;
    new Setting(this.containerEl)
      .setName('复习范围')
      .setDesc('收录所选文件夹及其子文件夹中带有「学习日期」的笔记。新建复习笔记也会放在此处。')
      .addDropdown(dropdown => {
        dropdown.addOption('', '整个仓库');
        const folders = this.app.vault.getAllFolders().map(folder => folder.path).sort((a, b) => a.localeCompare(b, 'zh-CN'));
        if (store.folder && !folders.includes(store.folder)) dropdown.addOption(store.folder, store.folder + '（未找到）');
        for (const path of folders) dropdown.addOption(path, path);
        dropdown.setValue(store.folder).onChange(async folder => {
          dropdown.setDisabled(true);
          try {
            await this.plugin.saveData({ folder });
            store.setFolder(folder);
          } catch {
            dropdown.setValue(store.folder);
            new Notice('复习范围保存失败，请重试。');
          } finally {
            dropdown.setDisabled(false);
          }
        });
      });
  }
}
