# 皮肤开发

这个工作台把页面布局和主题视觉分开。导航、总览、空状态和右侧参谋栏由 `src/ui/` 渲染。每套主题在 `src/themes/<主题名>/` 提供自己的视觉配置，不含账号、任务或历史对话数据。

## 新增一套皮肤

1. 在 `src/themes/` 下新建一个目录，例如 `src/themes/renaissance/`。
2. 在目录中新增 `index.ts`、`skin.css` 和自己的 `art/` 素材。
3. 导出符合 `src/themes/skin.ts` 中 `Skin` 类型的默认对象。
4. 给新主题设置自己的显示名称、副标题、参谋名称和角色，以及头像、主视觉和可选插画。六个空状态插画可按需提供。
5. 在 `index.ts` 导入该目录下的 `skin.css`。
6. 修改 `src/themes/active.ts`，将导出项指向新目录。
7. 运行 `npm install` 后使用 `npm run start` 查看本地桌面窗口，或者运行 `npm run package:win` 生成 Windows 便携版。

样式用自己的 `skin.css` 定义 `--navy`、`--panel`、`--gold`、`--gold-bright`、`--gold-dim`、`--ink`、`--muted`、`--line`、`--serif` 和 `--sans`。可选的 `--skin-grain` 可设为皮肤目录的纹理背景。

Vite 会把皮肤图片、插画和纹理包含进构建产物。主题切换只需选择对应的皮肤入口，不改动页面组件，不需要任何线上服务。

## 跨平台打包

代码采用 Electron、React 和 Vite。日常页面代码和皮肤资源可以跨平台共用。正式应用包应在相应桌面操作系统上生成，可在 macOS 上生成 DMG，或在 Linux 上生成 AppImage。Windows 使用 `npm run package:win`。建议在目标操作系统上构建该系统的应用包。
