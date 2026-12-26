# 为工作台新增皮肤

布局与皮肤分开维护。运行时的个人资料和所在页面不属于皮肤。实验版的皮肤在构建时选择。

1. 参照 `src/themes/hamilton/` 新建目录，包含 `index.ts`、`skin.css` 和本地素材。
2. 在入口导入皮肤样式，导出符合 `src/themes/skin.ts` 中 `Skin` 接口的对象。替换标题、副标题、参谋名称、角色和两种头像。
3. 配置 `art.board` 作为空白白板插画，`art.conversation` 作为参谋徽记。导航插画、月桂、总览背景与各分区插图均可省略。六个分区使用 `tasks`、`chats`、`projects`、`ideas`、`network` 和 `memory` 作为键。
4. 复制当前皮肤的 CSS 变量清单，调整文字、画布、分隔线、浮层、阴影、按钮及五种卡片颜色。建议保证正文、图标和选中态均有足够对比度。纹理路径相对于本目录的 CSS 文件。
5. 在 `src/themes/active.ts` 将唯一的导出指向新目录，然后运行 `npm start`。

应用根节点通过 `data-palette` 表示 `original`、`light` 和 `black` 三种配色。白板选择独立背景时会在画布节点重新设置配色，柔白纸张另有 `data-paper="light"`。为新皮肤提供完整的原色变量，确保白色应用中也能单独使用深色白板。新增卡片配色时应一并检查笔迹、Misc 类型标签和数据条的对比度。

平台应用图标独立于皮肤。若需更换，可替换 `build/icon.png` 并运行 `npm run icons`。
