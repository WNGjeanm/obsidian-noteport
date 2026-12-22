# 笔呈 · NotePort 0.3.0

## 中文

这次升级解决 Markdown 图表说明导出后仅为普通文字的问题。

- `图1流程图`、`表1 矩阵表`、`Figure 1 Overview`、`Table 1 Matrix` 等相邻独立题注行，转换为 Word 原生“题注”样式及 SEQ 自动编号字段。
- 可在 Word 中生成图表目录、插入交叉引用；增删移动图表后按 Ctrl+A → F9 更新编号。
- 图片、Mermaid 图片与题注居中，图片预留题注空间，并设置与下方题注同页。
- 每个标签按文档顺序独立编号，原编号发生变化时提示核对手写引用。支持章节式题注，保留原章节前缀及起始序号；章节前缀不与标题修改自动联动，不自动修改正文中的手写引用。

通过 32 项回归测试、TypeScript 检查、生产构建、真实 Electron 渲染及 Microsoft Word 16.0 验证。Word 已确认原生题注、编号更新、图表目录和交叉引用候选项；已检查导出排版。本次未复测 Obsidian 交互界面及其他文档编辑器。

下载 `noteport-0.3.0.zip`，解压 `noteport` 文件夹至笔记库 `.obsidian/plugins/`。升级仅替换 `main.js`、`manifest.json`、`styles.css`，保留 `data.json`，重载插件。不要把 GitHub 的 Source code 压缩包当成安装包。

附 `sample-captions.docx`（虚构题注示例）、`sample-media.docx` 和 SHA-256 校验清单。详见[题注说明](https://github.com/WNGjeanm/obsidian-noteport/blob/main/docs/captions.md)。

## English

Adjacent standalone figure/table captions now export as the native Word Caption style with SEQ fields, rather than ordinary text. Chinese and English labels are supported. Use Word's tables of figures and cross-references, and update fields with Ctrl+A → F9 after editing.

Standalone images, Mermaid pictures, and captions are centered. Image height leaves room for captions; figures are kept with following captions where page space permits. Each label is numbered independently in document order. Changed source numbers produce an export note. Chapter prefixes and starting ordinals are preserved; prefixes do not automatically follow heading edits. Manually typed body references are not converted automatically.

Validated with 32 regression tests, TypeScript, production build, real Electron rendering, and Microsoft Word 16.0. Native caption styles, field updates, figure/table directories, cross-reference item discovery, and layout were checked. The Obsidian interaction UI and other document editors were not retested.

Install `noteport-0.3.0.zip`. For upgrades replace the three plugin files and keep `data.json`. Fictional caption/media DOCX examples and SHA-256 checksums are included.
