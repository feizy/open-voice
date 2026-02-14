import { ProviderInfo } from './types'

/** 所有支持的 Provider 的配置信息 */
export const PROVIDERS: ProviderInfo[] = [
    {
        id: 'openai',
        name: 'OpenAI Whisper',
        description: '多语言高精度语音识别',
        models: [
            { id: 'whisper-1', name: 'Whisper v1', description: '通用多语言模型' }
        ],
        parameters: [
            {
                key: 'language',
                label: '语言',
                type: 'select',
                default: '',
                options: [
                    { value: '', label: '自动检测' },
                    { value: 'zh', label: '中文' },
                    { value: 'en', label: 'English' },
                    { value: 'ja', label: '日本語' },
                    { value: 'ko', label: '한국어' },
                    { value: 'es', label: 'Español' },
                    { value: 'fr', label: 'Français' },
                    { value: 'de', label: 'Deutsch' }
                ],
                description: '音频的语言'
            },
            {
                key: 'temperature',
                label: '温度',
                type: 'number',
                default: 0,
                min: 0,
                max: 1,
                step: 0.1,
                description: '采样温度，0为最确定'
            },
            {
                key: 'prompt',
                label: '提示词',
                type: 'text',
                default: '',
                description: '可选，引导模型风格的提示文本'
            }
        ]
    },
    {
        id: 'google',
        name: 'Google Cloud STT',
        description: '流式支持好、语种丰富',
        models: [
            { id: 'latest_long', name: 'Latest Long', description: '适合长音频' },
            { id: 'chirp_2', name: 'Chirp 2', description: '新一代多语言模型' }
        ],
        parameters: [
            {
                key: 'languageCode',
                label: '语言代码',
                type: 'select',
                default: 'zh-CN',
                options: [
                    { value: 'zh-CN', label: '中文 (简体)' },
                    { value: 'en-US', label: 'English (US)' },
                    { value: 'ja-JP', label: '日本語' },
                    { value: 'ko-KR', label: '한국어' },
                    { value: 'es-ES', label: 'Español' },
                    { value: 'fr-FR', label: 'Français' }
                ]
            },
            {
                key: 'enablePunctuation',
                label: '自动标点',
                type: 'boolean',
                default: true,
                description: '自动添加标点符号'
            }
        ]
    },
    {
        id: 'azure',
        name: 'Azure Speech Services',
        description: '企业级、微软生态',
        models: [
            { id: 'whisper', name: 'Whisper', description: 'Azure 托管的 Whisper' },
            { id: 'speech-to-text', name: 'Speech to Text', description: 'Azure 原生语音识别' }
        ],
        parameters: [
            {
                key: 'region',
                label: '区域',
                type: 'select',
                default: 'eastasia',
                options: [
                    { value: 'eastasia', label: '东亚' },
                    { value: 'southeastasia', label: '东南亚' },
                    { value: 'eastus', label: '美国东部' },
                    { value: 'westeurope', label: '西欧' }
                ]
            },
            {
                key: 'language',
                label: '语言',
                type: 'select',
                default: 'zh-CN',
                options: [
                    { value: 'zh-CN', label: '中文 (简体)' },
                    { value: 'en-US', label: 'English (US)' },
                    { value: 'ja-JP', label: '日本語' }
                ]
            }
        ]
    },
    {
        id: 'aliyun',
        name: '阿里云 Paraformer',
        description: '中文优化、低延迟',
        models: [
            { id: 'paraformer-v2', name: 'Paraformer V2', description: '中文大模型' },
            { id: 'paraformer-mtl-zh-en', name: 'Paraformer 中英混合', description: '中英混合识别' }
        ],
        parameters: [
            {
                key: 'sampleRate',
                label: '采样率',
                type: 'select',
                default: '16000',
                options: [
                    { value: '8000', label: '8000 Hz' },
                    { value: '16000', label: '16000 Hz' }
                ]
            },
            {
                key: 'enableDiarization',
                label: '说话人分离',
                type: 'boolean',
                default: false,
                description: '区分不同说话人'
            }
        ]
    },
    {
        id: 'xfyun',
        name: '讯飞语音听写',
        description: '中文领先、实时流式 (WebSocket)',
        models: [
            { id: 'iat', name: '语音听写', description: '通用语音识别' }
        ],
        parameters: [
            {
                key: 'language',
                label: '语言',
                type: 'select',
                default: 'zh_cn',
                options: [
                    { value: 'zh_cn', label: '中文' },
                    { value: 'en_us', label: 'English' }
                ]
            },
            {
                key: 'accent',
                label: '方言',
                type: 'select',
                default: 'mandarin',
                options: [
                    { value: 'mandarin', label: '普通话' },
                    { value: 'cantonese', label: '粤语' }
                ]
            }
        ]
    }
]

/** 默认应用设置 */
export const DEFAULT_SETTINGS = {
    activeProvider: 'openai' as const,
    providers: {
        openai: { apiKey: '', model: 'whisper-1', parameters: { language: '', temperature: 0, prompt: '' } },
        google: { apiKey: '', model: 'latest_long', parameters: { languageCode: 'zh-CN', enablePunctuation: true } },
        azure: { apiKey: '', model: 'whisper', parameters: { region: 'eastasia', language: 'zh-CN' } },
        aliyun: { apiKey: '', model: 'paraformer-v2', parameters: { sampleRate: '16000', enableDiarization: false } },
        xfyun: { apiKey: '', apiSecret: '', model: 'iat', parameters: { language: 'zh_cn', accent: 'mandarin' } }
    },
    outputFormat: 'txt' as const,
    theme: 'dark' as const,
    globalHotkey: {
        enabled: false,
        shortcut: 'CommandOrControl+Shift+R'
    }
}
