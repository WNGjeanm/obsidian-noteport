# Development / 开发说明

Use Node.js 22.12 or later and pnpm 11. The lockfile pins the dependency graph. / 使用 Node.js 22.12 及以上、pnpm 11，依赖由锁文件固定。

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm example
pnpm test:media
pnpm package
```

`pnpm build` writes `main.js`. To test in a disposable vault, copy `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/noteport/`, reload Obsidian, and enable the plugin. Review any trust prompt yourself. Do not use a personal vault as the public screenshot fixture.

构建生成 `main.js`。请在独立测试库中安装三个插件文件并启用，自行审阅信任提示。公开截图仅使用仓库内的虚构示例。

## Public fixture / 公开样例

`examples/示例笔记.md` and `examples/assets/reading-plan.png` form a self-contained fixture. Run `pnpm example` to regenerate both DOCX examples. `pnpm test:media` runs hidden Electron integration checks and generates `examples/sample-media.docx`. Electron is a development dependency, not an additional user installation requirement. Set `NOTEPORT_TEST_ELECTRON` to an existing Electron executable if its automatic download is unavailable. The standard examples should have no export warnings. Add a separate edge-case note for unsupported content rather than hiding unsupported input from test coverage.

示例笔记和图片可独立复现导出。示例应无导出提示，不支持内容通过单独的边界样例验证。

The renderer integration also regenerates `examples/sample-captions.docx` from the fictional `examples/题注示例.md`. On Windows with Microsoft Word installed, run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check-word-captions.ps1` for native caption style, field update, figure/table directory, cross-reference, and alignment checks. Documents are closed without saving the test edits; PDFs and reports go to `work/`.

渲染集成测试同时生成虚构题注样例。在安装 Word 的 Windows 中，可运行上述脚本验证原生题注、编号更新、图表目录、交叉引用和居中。验证修改不保存，PDF 和报告写入 `work/`。

## Release procedure / 发布步骤

1. Update `package.json`, `manifest.json`, `versions.json`, and `CHANGELOG.md` together. / 同步更新版本与日志。
2. Run type checks, tests, build, example generation, and real Obsidian/Word checks. / 完成自动检查和实际软件验证。
3. Update `docs/testing.md` and state untested environments. Keep the existing screenshot slots unless screenshots are requested. / 更新实测范围；未要求截图时保留已有截图预留位置。
4. Run `pnpm package`. It creates an installable ZIP, individual plugin files, and SHA-256 checksums in `dist/`. / 生成安装包和校验值。
5. Commit and push source. Create a GitHub Release whose tag exactly matches `manifest.json` (without a `v` prefix), targeting the full commit SHA. Upload files listed in the current `dist/SHA256SUMS.txt` plus the checksum file itself; do not upload stale ZIPs from previous releases. / 提交源码，按 manifest 原样版本号和完整提交 SHA 创建 Release；仅上传当次校验清单中的附件及清单本身，避免混入历史 ZIP。
6. Download every uploaded release asset and compare SHA-256 against local files. / 下载全部附件逐项核验 SHA-256。

Never package vault content, `data.json`, private screenshots, credentials, or `node_modules`. Community-directory submission is a separate process and has not been performed for this release.

不打包用户笔记、配置、私人截图、凭据和依赖目录。社区市场提交是独立流程，首版未执行。
