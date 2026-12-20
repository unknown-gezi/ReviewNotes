# obsidian-git 汉化说明

ReviewNotes 随库携带并启用了 [obsidian-git](https://github.com/vinzent03/obsidian-git) 的简体中文构建 **2.45.0-zh.1**。插件位于 `.obsidian/plugins/obsidian-git/`；直接把本库作为 Obsidian 库打开即可，不需要安装依赖或构建。

## 来源与修改范围

- 上游标签：v2.45.0
- 上游提交：`d4e6d34fe15dcde2c8b02a99a0712603b52c26c4`
- 汉化版本：2.45.0-zh.1（`manifest.json` 中的版本号）
- 许可证：MIT License，Copyright (c) 2020 Vinzent03, Denis Olehov
- 已安装文件：`main.js`、`manifest.json`、`styles.css`、`LICENSE`
- 源码补丁：[obsidian-git-2.45.0-zh.1.patch](obsidian-git-2.45.0-zh.1.patch)

补丁相对上游 v2.45.0 修改 43 个文件：41 个 `src/` 下的 TypeScript/Svelte 文件、`manifest.json` 和 `esbuild.config.mjs`。汉化覆盖设置页、命令、通知、状态栏、差异视图、历史记录、源代码管理视图、弹窗与逐行作者等可见文案；默认提交信息改为中文；同时为匹配中文文案调整了必要的显示判断。插件的功能、命令 ID 和 `obsidian-git` 插件 ID 保持不变。`esbuild.config.mjs` 的修改只有把构建 banner 的上游链接修正为 `vinzent03/obsidian-git`。

`main.js` 是补丁应用后的生产构建，不包含在补丁内。补丁也不包含上游测试目录；本库不发布测试文件或测试数据。第三方声明与完整许可证见 [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md)。

## 如何验证或重新应用

在干净的 obsidian-git v2.45.0 检出（提交 `d4e6d34fe15dcde2c8b02a99a0712603b52c26c4`）里运行：

```bash
git apply --check /path/to/obsidian-git-2.45.0-zh.1.patch
git apply /path/to/obsidian-git-2.45.0-zh.1.patch
pnpm install
pnpm run build
```

构建会生成 `main.js`。把构建出的 `main.js` 与补丁中的 `manifest.json`、上游的 `styles.css` 和 `LICENSE` 一起放入本库的 `.obsidian/plugins/obsidian-git/` 即可。构建依赖 Node.js 24 或更高版本、pnpm 11 或更高版本；该插件当前版本要求 Obsidian 1.13.0 或更高版本。

已在 Windows 的 Obsidian 1.15.1 中打开本库验证：命令面板里的「打开源代码管理视图」可用，源代码管理视图、Git 插件设置页及其设置搜索结果均显示中文。

## 更新前注意

- 请勿在 Obsidian 的社区插件商店更新、重装或卸载这款汉化版，否则会覆盖本地化文件，中文界面会丢失。
- 如需升级上游，请先备份 `.obsidian/plugins/obsidian-git/`，在新上游版本上验证并移植补丁，再重新测试插件和设置。
- 本插件默认不会自动提交、同步或拉取。使用远程仓库前，需要自己配置 Git 凭据、远程地址与相应操作。
