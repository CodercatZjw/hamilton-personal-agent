# The Cabinet · Hamilton 主题工作台

本地桌面 UI 原型。使用 Electron + React + Vite 构建，保留总览布局、导航、主题头像和桌面窗口边框。任务、项目、对话、联系人和记忆均显示空状态，不保存或请求个人数据。

![The Cabinet UI preview](docs/preview.png)

## 本机开发

需要 Node.js 22.12 或更高版本。

```sh
npm install
npm run start
```

UI 在 Electron 桌面窗口内加载本地构建，不启动或发布网站。

## 生成桌面应用

Windows 便携应用输出在 `release/The Cabinet.exe`。macOS DMG 和 Linux AppImage 输出在 `release/`。建议在目标操作系统上构建该系统的应用包。

```sh
# Windows
npm run package:win

# macOS
npm run package:mac

# Linux
npm run package:linux
```

## 更换皮肤

页面布局和主题已拆分。Hamilton 主题资源位于 `src/themes/hamilton/`。按需新增资源和 `Skin` 配置，再在 `src/themes/active.ts` 选中主题即可。完整的制作说明见 `docs/skins.md`。

主题示例仅采用用户提供图片中可见的装饰素材。另有少量用于空状态图标的本地 SVG。系统所需的界面文案已保留，图片示例中的任务、联系人、记忆、会话与建议未复制进应用。
