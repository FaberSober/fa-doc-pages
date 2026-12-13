# 文档模块集成 Tiptap 富文本编辑器

目标是在不修改数据库表结构的前提下，在 `@fa/ui` 封装基于 MIT 协议的 `BaseTiptap` 编辑器组件并逐步替换 TinyMCE，打通文档编辑、Notion 风格交互与 Word 风格视图/导入导出能力。
创建时间为 2026-12-13。

| 编号 | 模块 | 功能 | 功能详情 | 当前规划 | 进度 |
| --- | --- | --- | --- | --- | --- |
| 1 | @fa/ui | BaseTiptap 基础编辑器组件 | 封装 MIT 版 Tiptap 核心编辑能力、Antd 紧凑格式工具栏、图片/粘贴/拖拽上传、字数统计与 value/onChange/onSave/ref 接口 | 本期开发 | ✅已完成 |
| 2 | fa-doc-pages | 文档编辑页接入 BaseTiptap | 在 /admin/dm/doc/edit/:id 替换 TinyMCE，打通实时本页目录大纲、保存状态流转、历史版本恢复、历史 HTML 兼容回显与查看页一致渲染 | 本期开发 | ✅已完成 |
| 3 | @fa/ui | Notion 风格编辑增强 | 支持 / 斜杠命令菜单、划词 BubbleMenu 悬浮格式条、任务列表、Callout 提示块与表格快捷操作条 | 本期开发 | ✅已完成 |
| 4 | @fa/ui & fa-doc-pages | Word 风格视图与 DOCX 导入导出 | 支持流式/Word A4 纸张视图切换（本地偏好记忆），以及基于开源方案的 .docx 导入与导出 | 本期开发 | ⏸️已暂停 |
| 5 | fa-admin-pages | 业务弹窗替换与 TinyMCE 清理 | 将 NoticeModal、SysNewsModal 与示例页切换至 BaseTiptap（精简模式），并移除 TinyMCE 依赖与静态资源 | 本期开发 | ✅已完成 |
| 6 | fa-doc | 章节编辑风格持久化 | 扩展 dm_doc_chapter.editor_mode 与 dm_doc_chapter_detail.ext_config，支持按章节固化风格并在查看页还原 | 未来规划 | ❌未开始 |

## 1. BaseTiptap 基础编辑器组件

- 基于 Tiptap v2（MIT 协议）封装 `BaseTiptap`，直接渲染在主 DOM 中继承项目明暗主题变量（`--fa-bg-color`、`--fa-text-color`、`--fa-border-color`、`--primary-color` 等）。
- 提供 Ant Design 紧凑格式工具栏：撤销/重做、段落与标题（H1-H4）、字体、字号、粗体/斜体/下划线/删除线/行内代码/文字颜色、对齐方式、无序/有序/任务列表、引用块、链接、图片上传、表格插入与行列操作、代码块语法高亮（lowlight）、分隔线。
- 复用 `fileSaveApi.uploadFileForm` 实现图片上传、拖拽图片与剪贴板粘贴图片自动上传；支持 `Ctrl+S` / `Cmd+S` 快捷键触发 `onSave`。
- 对外提供与表单及文档编辑页兼容的受控接口（`value`、`onChange`、`onSave`、`onHeadingsChange`、`ref.getContent` / `setContent` / `scrollToHeading`）与底部字数统计栏。
- 需要人工验证：在浏览器中测试工具栏格式切换、图片上传、表格插入及明暗主题切换效果。

## 2. 文档编辑页接入 BaseTiptap

- 在 `/admin/dm/doc/edit/:id` 将 `BaseTinyMCE` 替换为 `BaseTiptap`，保留左侧 `FolderTree` 目录、顶部面包屑、保存状态胶囊（`已保存` / `未保存` / `保存中...`）、历史版本抽屉与右侧“本页目录”实时大纲。
- 通过 `onHeadingsChange` 同步多级标题与当前光标高亮，点击大纲项调用 `scrollToHeading` 平滑定位。
- 加载既有 HTML 数据时采用静默回填（不误触发 `未保存`），保存后在 `/admin/dm/doc/view/:id` 验证正文排版与本页目录渲染一致。
- 需要人工验证：在 `/admin/dm/doc/edit/1` 切换“首页”和“富文本测试”章节，验证历史 HTML 回显、编辑保存、右侧本页目录联动及查看页展示。

## 3. Notion 风格编辑增强

- 基于 `@tiptap/suggestion` 实现 `/` 斜杠命令菜单，支持键盘上下选择与关键词过滤，快速插入标题、列表、任务清单、表格、代码块、引用与 Callout 提示块。
- 基于 `BubbleMenu` 实现划词选中悬浮格式条（粗体、斜体、下划线、行内代码、链接、文字颜色）。
- 增加 Callout 提示块节点、任务列表美化及光标进入表格时的快捷浮动操作条。
- 需要人工验证：测试 `/` 命令插入、划词悬浮菜单与表格快捷操作交互。

## 4. Word 风格视图与 DOCX 导入导出

- 在文档编辑页工具栏支持切换“流式视图”与“Word A4 纸张视图”（纸张宽度、页边距与打印样式），并通过 `localStorage` 记住偏好。
- 集成开源方案实现 `.docx` 导入（解析为 HTML 并自动转存内嵌图片）与 `.docx` 导出。
- 需要人工验证：切换 Word 纸张视图并实测导入/导出 `.docx` 文件格式还原度。

## 5. 业务弹窗替换与 TinyMCE 清理

- 将 `NoticeModal`、`SysNewsModal` 与示例页迁移至 `BaseTiptap`（支持精简工具栏模式），核对全仓库无残余引用后卸载 `@tinymce/tinymce-react` 并清理 `public/plugins/tinymce/` 静态资源。
- 需要人工验证：回归测试通知与新闻弹窗的编辑与保存。

## 6. 章节编辑风格持久化

- 未来按需扩展数据库字段 `dm_doc_chapter.editor_mode` 与 `dm_doc_chapter_detail.ext_config`，使编辑页与查看页按章节持久化风格渲染。
- 需要人工验证：新建不同风格章节并在查看页核对风格还原。

## 自动验证结果

- **依赖与构建加载**：`@fa/ui` 已统一安装并对齐 Tiptap `2.27.3`（MIT）与 `lowlight@^3.1.0`，Vite dev server（`http://localhost:9000`）预构建与模块加载正常，无未捕获 JS 运行时报错。
- **编辑页实测（`/admin/dm/doc/edit/1`）**：
  - `.fa-tiptap` 与 `.ProseMirror` 正常渲染，既有富文本内容（多级标题、粗斜下划线、行内代码、外部链接、引用块、嵌套列表、数据表格、代码块高亮）完整回显，底部字数统计为 `516 字`。
  - 在 `1280x800` 视口下，右侧“本页目录”大纲（`.doc-editor-outline`）正常展示 7 个多级标题；点击 `3. 数据表格` 可蓝色高亮并平滑滚动定位。
  - 输入测试文字后状态胶囊切换为 `未保存`，点击“保存”后接口 `docChapterDetail/update` 返回 `200` 并恢复为 `已保存`；删除测试文字并保存后，切换“首页”与“富文本测试”章节均正常显示 `已保存`。
- **查看页实测（`/admin/dm/doc/view/1`）**：
  - 正文排版与右侧“本页目录”大纲（`.fa-toc`）正常渲染，点击 `3. 数据表格` 可联动高亮与滚动。
- **编号 3（Notion 风格增强）实测（`/admin/dm/doc/edit/1`）**：
  - 输入 `/` 弹出 11 项斜杠命令菜单，输入 `callout` 或 `/todo` 可过滤并按回车/点击插入 `.fa-tiptap-callout` 提示块及 `ul[data-type="taskList"]` 任务列表。
  - 划词选中文本弹出 `.fa-tiptap-bubble` 悬浮格式条；光标进入表格单元格弹出表格快捷浮动操作条（插行/插列/删表）。
  - 全程控制台无 JS 报错或 tippy 冲突警告。
- **编号 5（业务弹窗替换与 TinyMCE 清理）实测**：
  - `NoticeModal`（`/admin/system/base/notice`）与 `SysNewsModal`（`/admin/system/base/sysNews`）已切换为 `.fa-tiptap.is-simple` 精简模式（单行工具栏 `34.67px`，无字体/字号/代码块/状态栏），可正常输入文字且控制台无报错。
  - 已删除 `BaseTinyMCE.tsx`、`public/plugins/tinymce` 静态目录并移除 `@tinymce/tinymce-react` 依赖（`pnpm install` 同步清理），回归 `/admin/dm/doc/edit/1` `full` 模式正常，无任何 404/JS 报错。

## 人工验证结果

- 用户已在 `/admin/dm/doc/edit/1` 完成实际操作验证，确认编号 1、2 验证成功。
- 用户已在 `/admin/dm/doc/edit/1` 完成 Notion 风格增强（斜杠命令、划词悬浮菜单、表格快捷操作条、Callout 提示块与任务列表）验证，确认编号 3 验证成功。
- 用户已完成系统公告、系统新闻弹窗及文档编辑页回归验证，确认编号 5 验证成功。
