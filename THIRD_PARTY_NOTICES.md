# 第三方组件声明

本仓库随附的社区插件来自或基于以下开源项目。该许可仅适用于对应组件；本仓库其他内容的权利归属与授权状态不受本声明影响。

## Calendar Bases

- 项目：[Calendar Bases](https://github.com/edrickleong/obsidian-calendar-bases)
- 作者 / 版权：Copyright (c) 2025 Edrick Leong
- 上游版本：0.2.8
- 许可证：MIT License

随库路径：`.obsidian/plugins/calendar-bases/`。其中 `main.js` 和 `styles.css` 是本模板的修改版，不是从社区插件商店安装的原版；修改包括多次复习日期排期、按日期与类别汇总、悬停预览、复习事件专用查看视图、文件变化同步、一键复习队列与单次撤销、学科筛选、中文界面与配套样式。请勿在社区插件市场直接更新或重装覆盖该目录；升级前请先备份。

许可证原文也保存在 [`.obsidian/plugins/calendar-bases/LICENSE`](.obsidian/plugins/calendar-bases/LICENSE)。以下为许可证全文：

```text
MIT License

Copyright (c) 2025 Edrick Leong

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## obsidian-git（Git 中文汉化版）

- 项目：[obsidian-git](https://github.com/vinzent03/obsidian-git)
- 作者 / 版权：Copyright (c) 2020 Vinzent03, Denis Olehov
- 上游版本：2.45.0（提交 `d4e6d34fe15dcde2c8b02a99a0712603b52c26c4`）
- 汉化构建版本：2.45.0-zh.1
- 许可证：MIT License

随库路径：`.obsidian/plugins/obsidian-git/`。`main.js`、`manifest.json`、`styles.css` 是上游 2.45.0 的简体中文修改构建，不是社区插件商店的原版。修改包括设置页、命令、通知、状态栏、差异视图、历史记录、源代码管理视图、弹窗和逐行作者等用户可见文案汉化，默认提交信息中文化，以及为匹配这些文案所做的必要显示逻辑调整；插件 ID `obsidian-git` 保持不变。完整修改范围和可重新应用的补丁见[本地化说明](docs/localization/README.md)。

请勿在社区插件商店直接更新或重装覆盖该目录，否则中文界面可能丢失。升级前请先备份本目录，并对新上游版本重新应用或移植汉化补丁。

许可证原文也保存在 [`.obsidian/plugins/obsidian-git/LICENSE`](.obsidian/plugins/obsidian-git/LICENSE)。以下为许可证全文：

```text
MIT License

Copyright (c) 2020 Vinzent03, Denis Olehov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
