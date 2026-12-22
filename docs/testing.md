# Validation report / 测试记录

Release: **0.3.0** · Date / 日期: **2026-12-22**

## Automated regression / 自动回归

**32 tests passed**: the existing 24 heading/body/list/table/formatting/media/settings tests plus eight caption tests. Caption coverage includes Chinese no-space syntax, English labels, emphasis, chapter prefixes and rejected multiline syntax, consecutive image/caption lines, centered styles, SEQ fields, registered labels, table placement, separate sequences, renumber warnings, false-positive guards, missing media, failed/successful Mermaid, and height reservation.

**32 项通过**：保留原有 24 项，新增 8 项题注测试，覆盖中英格式、无空格写法、加粗、章节编号兼容、多行排除、图片紧接题注、原生字段及样式、标签注册、表题位置、独立序列、重排提示、防误识别、缺图及图表失败降级、Mermaid 成功和长图高度。

TypeScript checks, production build, and standard example generation pass. / 类型检查、生产构建和标准示例生成通过。

## Real renderer integration / 实际渲染验证

Windows x64, **Electron 45.4.1**, bundled **Mermaid 12.3.0**. All five diagram types (flowchart, sequence, state, mixed Chinese/HTML labels, mindmap), invalid-source recovery, SVG/WebP rasterization, six-picture mixed export, network blocking, no Node access, timeout cleanup, and window disposal passed again. The caption fixture renders one Mermaid chart and four local pictures without warnings.

五类图表、中文和 HTML 标签、语法错误后继续渲染、SVG/WebP、六图混合导出、阻止联网、无 Node 权限、超时及窗口清理均再次通过。题注示例含一张 Mermaid 图、四张本地图片，导出无提示。

## Microsoft Word 16.0 / 实际 Word 验证

The fictional caption example contains **eight native SEQ fields**: `图` 1/2, `表` 1, `Figure` 1, `Table` 1, `表` 1-5, and `图` 2-1/2-2. Word recognizes the built-in **题注 / Caption** style. Picture paragraphs and all captions report centered alignment. Word successfully generated figure and table directories, listed caption cross-reference items, inserted working plain and chapter-caption cross-references, and updated the original figure numbers to 2/3 after a new SEQ field was inserted before them. Chapter resets remained correct. The tests close documents without saving these edits.

虚构示例中八个 SEQ 字段、内置题注样式及图片题注居中得到 Word 对象模型确认。成功生成图目录和表目录、列出并插入交叉引用；在前方新增图编号字段后，原图编号从 1/2 更新为 2/3。验证修改不保存。

All four public DOCX examples were opened in Word and exported to PDF. Their eight pages were rendered with Poppler and checked for clipping, missing content, alignment, numbering, and caption placement. A user-supplied note was also checked locally: its long Mermaid chart and caption stay on the same page, and its table caption is recognized. The private note and outputs are excluded from Git and release assets.

四份公开 DOCX 共八页，使用 Word 导出 PDF 并逐页检查；另用用户提供的笔记做本地回归，长流程图与图题同页，表题可识别。私人笔记及结果不进入 Git 或发布包。

Reproduce with `pnpm test`, `pnpm test:media`, and the Word script described in [development](development.md). / 复现方法见开发说明。

## Verification boundaries / 验证边界

The Obsidian interaction UI and its remote bridge were not retested for 0.3.0. Media rendering used real hidden Electron windows. Word behavior was tested on Windows with Microsoft Word 16.0; LibreOffice, WPS, Pages, Google Docs, other platforms, older Obsidian/Electron, very large files, and every Markdown/Mermaid extension are not covered. Very dense long diagrams are reduced to fit and may be hard to read. Manually typed references and chapter prefixes do not follow heading edits automatically. See [caption boundaries](captions.md).

本次未复测 Obsidian 交互界面及远程桥接；真实 Electron 渲染及 Word 验证通过，其他编辑器和平台等未验证。长图缩小后可能较难阅读，正文手写引用及章节前缀不与标题修改自动联动。
