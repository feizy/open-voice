// =============================================
// Shared Types for OpenVoice
// =============================================

/** 支持的 API Provider */
export type ApiProvider = 'openai' | 'google' | 'azure' | 'aliyun' | 'xfyun'

/** Provider 显示信息 */
export interface ProviderInfo {
    id: ApiProvider
    name: string
    description: string
    models: ModelOption[]
    parameters: ParameterDefinition[]
}

/** 可选模型 */
export interface ModelOption {
    id: string
    name: string
    description: string
}

/** 参数定义 */
export interface ParameterDefinition {
    key: string
    label: string
    type: 'text' | 'number' | 'select' | 'boolean'
    default: string | number | boolean
    options?: { value: string; label: string }[]
    min?: number
    max?: number
    step?: number
    description?: string
}

/** 用户配置 */
export interface AppSettings {
    activeProvider: ApiProvider
    providers: Record<ApiProvider, ProviderSettings>
    outputFormat: OutputFormat
    theme: 'dark' | 'light'
    globalHotkey: {
        enabled: boolean
        shortcut: string
    }
}

/** 单个 Provider 的设置 */
export interface ProviderSettings {
    apiKey: string
    apiSecret?: string
    apiEndpoint?: string
    model: string
    parameters: Record<string, string | number | boolean>
}

/** 转写结果 */
export interface TranscriptionResult {
    id: string
    text: string
    segments?: TranscriptionSegment[]
    duration?: number
    language?: string
    provider: ApiProvider
    model: string
    createdAt: number
    fileName?: string
}

/** 转写片段 (用于带时间戳的输出) */
export interface TranscriptionSegment {
    start: number
    end: number
    text: string
}

/** 输出格式 */
export type OutputFormat = 'txt' | 'srt' | 'json'

/** 转写进度 */
export interface TranscriptionProgress {
    status: 'preparing' | 'extracting' | 'uploading' | 'transcribing' | 'done' | 'error'
    progress: number // 0-100
    message: string
}

/** 文件信息 */
export interface FileInfo {
    path: string
    name: string
    size: number
    type: 'audio' | 'video'
    duration?: number
}

/** IPC 通道定义 */
export const IPC_CHANNELS = {
    // 文件操作
    SELECT_FILE: 'select-file',
    SAVE_FILE: 'save-file',

    // 转写
    START_TRANSCRIPTION: 'start-transcription',
    TRANSCRIPTION_PROGRESS: 'transcription-progress',
    TRANSCRIPTION_RESULT: 'transcription-result',
    CANCEL_TRANSCRIPTION: 'cancel-transcription',

    // 麦克风录音数据
    SAVE_RECORDING: 'save-recording',

    // 配置
    GET_SETTINGS: 'get-settings',
    SAVE_SETTINGS: 'save-settings',

    // 全局快捷键录音
    TOGGLE_HOTKEY_RECORDING: 'toggle-hotkey-recording',
    HOTKEY_RECORDING_STATUS: 'hotkey-recording-status',

    // 工具
    GET_FILE_INFO: 'get-file-info'
} as const
