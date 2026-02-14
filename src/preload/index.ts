import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, AppSettings, OutputFormat, TranscriptionProgress } from '../shared/types'

/** 暴露给渲染进程的安全 API */
const api = {
    // 文件操作
    selectFile: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_FILE),
    saveFile: (content: string, format: OutputFormat) =>
        ipcRenderer.invoke(IPC_CHANNELS.SAVE_FILE, content, format),

    // 转写
    startTranscription: (filePath: string) =>
        ipcRenderer.invoke(IPC_CHANNELS.START_TRANSCRIPTION, filePath),
    onTranscriptionProgress: (callback: (progress: TranscriptionProgress) => void) => {
        const handler = (_event: any, progress: TranscriptionProgress) => callback(progress)
        ipcRenderer.on(IPC_CHANNELS.TRANSCRIPTION_PROGRESS, handler)
        return () => ipcRenderer.removeListener(IPC_CHANNELS.TRANSCRIPTION_PROGRESS, handler)
    },

    // 录音
    saveRecording: (buffer: ArrayBuffer) =>
        ipcRenderer.invoke(IPC_CHANNELS.SAVE_RECORDING, buffer),

    // 设置
    getSettings: (): Promise<AppSettings> =>
        ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
    saveSettings: (settings: AppSettings) =>
        ipcRenderer.invoke(IPC_CHANNELS.SAVE_SETTINGS, settings),

    // 全局快捷键录音
    submitHotkeyRecording: (audioBuffer: ArrayBuffer) =>
        ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_HOTKEY_RECORDING, audioBuffer),
    onHotkeyRecordingStatus: (callback: (status: { recording: boolean }) => void) => {
        const handler = (_event: any, status: { recording: boolean }) => callback(status)
        ipcRenderer.on(IPC_CHANNELS.HOTKEY_RECORDING_STATUS, handler)
        return () => ipcRenderer.removeListener(IPC_CHANNELS.HOTKEY_RECORDING_STATUS, handler)
    }
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api
