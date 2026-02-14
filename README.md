# OpenVoice

OpenVoice 是一款强大的跨平台（Windows & macOS）音频/视频转文字桌面工具。它集成了多家领先的语音识别 API，支持全局快捷键录音、屏幕指示器、自动剪贴板同步等高效功能。

## ✨ 核心特性

- **多服务商支持**: 预置 5 大主流 API 适配：
    - **OpenAI Whisper**: 通用高精度多语言模型。
    - **讯飞语音听写**: 中文识别领先，支持 WebSocket 流式传输。
    - **阿里云 Paraformer**: 中文大模型优化，低延迟。
    - **Azure Speech Services**: 企业级稳定性，支持多种区域。
    - **Google Cloud STT**: 语种丰富，流式支持极佳。
- **全局快捷键录音**: 即使应用在后台，也可通过快捷键（默认为 `Ctrl+Shift+R`）一键启停录音。
- **屏幕录音指示器**: 录音时显示半透明置顶悬浮窗，实时反馈录音时长。
- **自动剪贴板同步**: 转写完成后，文字自动复制到剪贴板，直接粘贴即可使用。
- **视频转文字**: 自动从视频文件中提取音频并转写。
- **导出支持**: 支持导出为 TXT、SRT 和 JSON 格式。
- **暗黑玻璃拟态设计**: 现代且精致的用户界面。

## 🚀 快速开始

### 安装依赖

项目基于 Electron + Vite + React 开发。

```bash
# 安装依赖
npm install
```

### 运行开发模式

```bash
npm run dev
```

### 构建与打包

```bash
# 生产环境构建
npm run build

# 打包 Windows 安装包 (.exe)
npm run build:win

# 打包 macOS 安装包 (.dmg) (需在 macOS 环境运行)
npm run build:mac
```

## 🛠️ 配置说明

使用前请在「模型设置」页面配置对应的 API Key：

1. **OpenAI**: 需要 `API Key`。
2. **讯飞语音听写**: 需要 `APPID`、`API Secret` 和 `API Key`。
3. **阿里云**: 需要 `API Key`。
4. **Azure**: 需要 `API Key` 和 `Region`。
5. **Google**: 需要 `API Key`。

**macOS 用户提醒**: 
全局快捷键功能需要辅助功能权限。请前往「系统偏好设置 -> 安全性与隐私 -> 隐私 -> 辅助功能」中勾选 OpenVoice。

## 📦 项目结构

- `src/main`: Electron 主进程逻辑（API 调用、文件处理、快捷键管理）。
- `src/renderer`: 界面 UI 逻辑（React 组件、样式）。
- `src/preload`: 进程间通信安全桥梁。
- `electron.vite.config.ts`: 构建配置。

## 📜 开源协议

MIT License
