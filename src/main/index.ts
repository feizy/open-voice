import { app, BrowserWindow, ipcMain, dialog, shell, globalShortcut, clipboard, Notification } from 'electron'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { IPC_CHANNELS, TranscriptionResult, OutputFormat } from '../shared/types'
import { getSettings, saveSettings } from './store'
import { transcribeFile } from './transcription'
import { getMediaType, getMediaDuration } from './ffmpeg'

let mainWindow: BrowserWindow | null = null
let overlayWindow: BrowserWindow | null = null
let isRecording = false
let recordingStartTime = 0
let audioChunks: Buffer[] = []

function createWindow(): void {
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 750,
        minWidth: 800,
        minHeight: 600,
        title: 'OpenVoice',
        titleBarStyle: 'hiddenInset',
        backgroundColor: '#0a0a0f',
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            sandbox: false,
            contextIsolation: true,
            nodeIntegration: false
        },
        show: false
    })

    // 优雅显示窗口
    mainWindow.on('ready-to-show', () => {
        mainWindow?.show()
    })

    // 外部链接在浏览器中打开
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url)
        return { action: 'deny' }
    })

    // 开发模式加载 dev server，生产模式加载打包文件
    if (process.env.ELECTRON_RENDERER_URL) {
        mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
        mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
}

function createOverlayWindow(): BrowserWindow {
    const overlay = new BrowserWindow({
        width: 200,
        height: 60,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        focusable: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    })

    // 设置窗口级别为屏幕保护级别（最高）
    overlay.setAlwaysOnTop(true, 'screen-saver')
    overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    overlay.setIgnoreMouseEvents(true)

    // 加载 overlay HTML
    if (process.env.ELECTRON_RENDERER_URL) {
        // 开发模式：从 dev server 加载
        overlay.loadURL(`${process.env.ELECTRON_RENDERER_URL}/overlay.html`)
    } else {
        // 生产模式：从打包后的资源目录加载
        const overlayPath = app.isPackaged
            ? path.join(process.resourcesPath, 'app.asar', 'src/renderer/overlay.html')
            : path.join(__dirname, '../renderer/overlay.html')
        overlay.loadFile(overlayPath)
    }

    return overlay
}

// =============================================
// Global Hotkey Management
// =============================================

function registerGlobalHotkey(): void {
    const settings = getSettings()

    if (!settings.globalHotkey.enabled || !settings.globalHotkey.shortcut) {
        return
    }

    try {
        const success = globalShortcut.register(settings.globalHotkey.shortcut, () => {
            toggleHotkeyRecording()
        })

        if (!success) {
            console.error('Failed to register global hotkey')
        }
    } catch (err) {
        console.error('Error registering global hotkey:', err)
    }
}

function unregisterGlobalHotkey(): void {
    globalShortcut.unregisterAll()
}

async function toggleHotkeyRecording(): Promise<void> {
    if (isRecording) {
        // 停止录音
        isRecording = false

        // 关闭 overlay
        if (overlayWindow && !overlayWindow.isDestroyed()) {
            overlayWindow.close()
            overlayWindow = null
        }

        // 通知渲染进程录音状态
        mainWindow?.webContents.send(IPC_CHANNELS.HOTKEY_RECORDING_STATUS, { recording: false })

        // 这里应该获取录音数据并转写，但由于我们使用的是浏览器 MediaRecorder API
        // 需要从渲染进程获取数据。暂时先发送停止信号，实际录音逻辑需要配合渲染进程
        // 后续可以通过 IPC 让渲染进程发送录音数据过来

    } else {
        // 开始录音
        isRecording = true
        recordingStartTime = Date.now()
        audioChunks = []

        // 创建并显示 overlay
        overlayWindow = createOverlayWindow()

        // 通知渲染进程开始录音
        mainWindow?.webContents.send(IPC_CHANNELS.HOTKEY_RECORDING_STATUS, { recording: true })
    }
}

// =============================================
// IPC Handlers
// =============================================

function setupIPC(): void {
    // 选择文件
    ipcMain.handle(IPC_CHANNELS.SELECT_FILE, async () => {
        const result = await dialog.showOpenDialog(mainWindow!, {
            properties: ['openFile'],
            filters: [
                {
                    name: '音频 & 视频文件',
                    extensions: [
                        'mp3', 'wav', 'm4a', 'flac', 'ogg', 'wma', 'aac',
                        'mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm'
                    ]
                },
                { name: '音频文件', extensions: ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'wma', 'aac'] },
                { name: '视频文件', extensions: ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm'] }
            ]
        })

        if (result.canceled || result.filePaths.length === 0) {
            return null
        }

        const filePath = result.filePaths[0]
        const stats = fs.statSync(filePath)
        let duration = 0
        try {
            duration = await getMediaDuration(filePath)
        } catch {
            // ignore
        }

        return {
            path: filePath,
            name: path.basename(filePath),
            size: stats.size,
            type: getMediaType(filePath),
            duration
        }
    })

    // 保存文件
    ipcMain.handle(IPC_CHANNELS.SAVE_FILE, async (_event, content: string, format: OutputFormat) => {
        const extMap = { txt: 'txt', srt: 'srt', json: 'json' }
        const result = await dialog.showSaveDialog(mainWindow!, {
            defaultPath: `transcription_${Date.now()}.${extMap[format]}`,
            filters: [
                { name: `${format.toUpperCase()} 文件`, extensions: [extMap[format]] }
            ]
        })

        if (result.canceled || !result.filePath) {
            return false
        }

        fs.writeFileSync(result.filePath, content, 'utf-8')
        return true
    })

    // 开始转写
    ipcMain.handle(IPC_CHANNELS.START_TRANSCRIPTION, async (event, filePath: string) => {
        try {
            const result = await transcribeFile(filePath, (progress) => {
                event.sender.send(IPC_CHANNELS.TRANSCRIPTION_PROGRESS, progress)
            })
            return { success: true, data: result }
        } catch (err: any) {
            return { success: false, error: err.message }
        }
    })

    // 保存录音文件
    ipcMain.handle(IPC_CHANNELS.SAVE_RECORDING, async (_event, buffer: ArrayBuffer) => {
        const tempDir = path.join(os.tmpdir(), 'openvoice')
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true })
        }
        const filePath = path.join(tempDir, `recording_${Date.now()}.webm`)
        fs.writeFileSync(filePath, Buffer.from(buffer))
        return filePath
    })

    // 获取设置
    ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, () => {
        return getSettings()
    })

    // 保存设置
    ipcMain.handle(IPC_CHANNELS.SAVE_SETTINGS, (_event, settings) => {
        const oldSettings = getSettings()
        saveSettings(settings)

        // 如果快捷键设置变化，重新注册
        if (oldSettings.globalHotkey.enabled !== settings.globalHotkey.enabled ||
            oldSettings.globalHotkey.shortcut !== settings.globalHotkey.shortcut) {
            unregisterGlobalHotkey()
            registerGlobalHotkey()
        }

        return true
    })

    // 快捷键录音 - 接收录音数据并转写
    ipcMain.handle(IPC_CHANNELS.TOGGLE_HOTKEY_RECORDING, async (_event, audioBuffer?: ArrayBuffer) => {
        if (!audioBuffer) {
            return { success: false, error: 'No audio data' }
        }

        try {
            // 保存录音文件
            const tempDir = path.join(os.tmpdir(), 'openvoice')
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true })
            }
            const filePath = path.join(tempDir, `hotkey_recording_${Date.now()}.webm`)
            fs.writeFileSync(filePath, Buffer.from(audioBuffer))

            // 转写
            const result = await transcribeFile(filePath, () => { })

            // 复制到剪贴板
            clipboard.writeText(result.text)

            // 显示系统通知
            const notification = new Notification({
                title: '✅ 转写完成',
                body: result.text.length > 100
                    ? result.text.substring(0, 100) + '...'
                    : result.text,
                silent: false
            })
            notification.show()

            // 清理临时文件
            try {
                fs.unlinkSync(filePath)
            } catch { }

            return { success: true, text: result.text }
        } catch (err: any) {
            // 显示错误通知
            const notification = new Notification({
                title: '❌ 转写失败',
                body: err.message,
                silent: false
            })
            notification.show()
            return { success: false, error: err.message }
        }
    })
}

// =============================================
// App Lifecycle
// =============================================

app.whenReady().then(() => {
    setupIPC()
    createWindow()
    registerGlobalHotkey()

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow()
        }
    })
})

app.on('window-all-closed', () => {
    unregisterGlobalHotkey()
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

app.on('will-quit', () => {
    unregisterGlobalHotkey()
})
