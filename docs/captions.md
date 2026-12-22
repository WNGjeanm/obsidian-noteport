# Native Word captions / Word 原生题注

Available in NotePort 0.3.0. / 自 0.3.0 起支持。

## Write a caption / 题注写法

Place a caption on its own line immediately before or after a standalone local picture, Mermaid block, or Markdown table. Blank lines are allowed. The usual placement is below a figure and above a table. No new setting is required.

题注单独成行，与独立本地图片、Mermaid 代码块或 Markdown 表格相邻，中间允许空行。推荐图题在图下、表题在表上，无需新设置。支持你已有的无空格写法 `图1流程图`。

````md
```mermaid
flowchart LR
 A[整理笔记] --> B[导出 Word]
```
图1流程图

表1 矩阵表

| 阶段 | 状态 |
| --- | --- |
| 编写 | 完成 |

![Overview](assets/picture.png)
Figure 1 Overview

Table 1 Checklist

| Item | Status |
| --- | --- |
| Export | Ready |
````

Supported labels: `图`, `表`, `Figure`, `Table` (English is case-insensitive). A positive integer is required. Whole-line bold/italic captions and inline title formatting are accepted. An image and its caption may be on consecutive lines without a blank line. The image alternative text alone is not a caption.

支持 `图`、`表`、`Figure`、`Table`，英文不区分大小写，标签后须有正整数。支持整行加粗、斜体及标题内的基础格式；图片与题注可以紧接换行。图片的替代文字本身不会自动变成题注。

Chapter captions such as `表1-5 智能应用6大模块`, `图2-1 核退役治理行业特征与数据管理诉求关系图`, and `Figure 2.1 Overview` are supported. The chapter prefix (`1-`, `2-`, `2.`) remains editable text from Markdown. The final number is a native SEQ field. A new chapter starts at its first source ordinal, so a note beginning with `表1-5` retains 5; later captions of the same label/chapter increment automatically. Switching chapters resets the field sequence. These chapter prefixes are not STYLEREF fields and do not automatically follow heading edits; update the prefix/reset if moving a caption into another chapter or changing its starting value in Word.

兼容 `表1-5 智能应用6大模块`、`图2-1 核退役治理行业特征与数据管理诉求关系图` 及 `Figure 2.1 Overview`。章节前缀沿用 MD 的可编辑文字，最后一段数字为 SEQ 自动编号。每个新章节按首次题注中的序号起号，因此从 `表1-5` 开始的笔记会保留 5，同标签、同章节的后续题注自动递增；换章节时重置序列。章节前缀不与 Word 标题联动，修改标题章节号、跨章移动题注或调整章节起号时，需要相应修改前缀或起号字段。

## In Word / 在 Word 中使用

Captions use the built-in **Caption / 题注** style and native fields such as `{ SEQ 图 \* ARABIC }`. They are editable text, with automatic numbering rather than a pasted numeral. Pictures and captions are centered; figures use a separate unindented image style. Picture height is capped at 700 logical pixels to leave room for captions. Very long diagrams are scaled down and may be hard to read. Figure paragraphs are kept with following captions where page space permits; long captions or long chains of headings can still affect pagination.

题注使用 Word 内置“题注”样式和 `{ SEQ 图 \* ARABIC }` 等原生字段，保留可编辑标题，编号可更新。独立图片、Mermaid 图片和题注居中，图片不使用正文首行缩进。图片高度最多 700 逻辑像素，为题注留出空间；长图缩放后可能影响阅读。设置图片与下方题注同页，超长题注或连续标题仍可能影响分页。

In Microsoft Word:

1. Use **References → Insert Table of Figures**, and choose the caption label.
2. Use **References → Cross-reference**, choose the label and caption, then insert a reference.
3. After moving, adding, or deleting figures, select all with **Ctrl+A**, then press **F9** to update fields (some keyboards require Fn+F9).

在 Microsoft Word 中：

1. “引用 → 插入表目录”，选择“图”“表”等标签，即可生成目录。
2. “引用 → 交叉引用”，选择相应标签及题注，即可插入引用。
3. 移动、增删图表后，按 **Ctrl+A → F9** 更新字段；部分键盘需按 Fn+F9。

The export includes cached field values and requests field updates on opening. Whether updates happen automatically depends on the editor's settings. Word is not needed to export. Other editors may handle fields and labels differently.

导出时已写入可见编号，并请求打开文档时更新字段；是否自动更新取决于编辑器设置。导出不需要安装 Word，其他编辑器的字段和标签行为可能不同。

## Numbering and boundaries / 编号与边界

- Each label has its own sequence, independent of heading numbering. Plain captions start at 1; chapter captions use the first source ordinal of each chapter. `图` and `Figure` are separate sequences, as are `表` and `Table`. Later captions follow document order; changed source numbers trigger an export note. / 每个标签独立计数，不受标题编号开关影响；普通题注从 1 开始，章节式题注按该章节首次序号起号；中英文标签分开计数。后续按顺序递增，原编号与顺序不一致时重排并提示。
- Manually typed body references such as “see Figure 3” are not rewritten or converted into cross-reference fields. Check them if numbering changes. / 正文中手写的“见图3”等文字不会自动转换或随之修改，编号变化后请核对。
- Custom labels, HTML/plugin caption syntax, captions inside lists/quotes/table cells, and nonadjacent captions remain ordinary text. / 自定义标签、HTML 或其他插件的题注语法、列表引用及表格单元格内题注、不相邻题注暂不转换。
- A figure caption must touch a figure, and a table caption a table. Missing pictures or failed Mermaid renders keep their captions as ordinary text. / 图题须与图相邻、表题须与表相邻；图片缺失或 Mermaid 失败时，题注保留为普通文字。
- No table of figures is inserted automatically. The original Markdown is never modified. / 不自动插入图表目录，不改写原 Markdown。

Try the fictional [Markdown example](../examples/题注示例.md) and [exported Word document](../examples/sample-captions.docx).

可下载虚构的[题注示例笔记](../examples/题注示例.md)和[导出 Word](../examples/sample-captions.docx)查看效果。
