import fs from 'fs'
import path from 'path'
import {
    ApiProvider,
    ProviderSettings,
    TranscriptionResult,
    TranscriptionSegment,
    TranscriptionProgress
} from '../shared/types'
import { extractAudio, getMediaType, cleanupTempFile } from './ffmpeg'
import { getSettings } from './store'

// =============================================
// Transcription Provider Interface
// =============================================

type ProgressCallback = (progress: TranscriptionProgress) => void

/**
 * 统一的转写函数
 */
export async function transcribeFile(
    filePath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    const settings = getSettings()
    const provider = settings.activeProvider
    const providerSettings = settings.providers[provider]

    if (!providerSettings.apiKey) {
        throw new Error(`请先在设置中配置 ${provider} 的 API Key`)
    }

    // 1. 如果是视频，先提取音频
    let audioPath = filePath
    let needCleanup = false
    const mediaType = getMediaType(filePath)

    if (mediaType === 'video') {
        onProgress({ status: 'extracting', progress: 0, message: '正在从视频中提取音频...' })
        audioPath = await extractAudio(filePath, (percent) => {
            onProgress({ status: 'extracting', progress: percent, message: `正在提取音频: ${percent}%` })
        })
        needCleanup = true
    }

    try {
        // 2. 调用对应 Provider 的 API
        onProgress({ status: 'transcribing', progress: 0, message: '正在转写...' })

        const result = await callProvider(provider, providerSettings, audioPath, onProgress)
        result.fileName = path.basename(filePath)
        result.provider = provider
        result.model = providerSettings.model
        result.createdAt = Date.now()
        result.id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

        onProgress({ status: 'done', progress: 100, message: '转写完成' })
        return result
    } finally {
        if (needCleanup) {
            cleanupTempFile(audioPath)
        }
    }
}

/**
 * 路由到对应的 Provider
 */
async function callProvider(
    provider: ApiProvider,
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    switch (provider) {
        case 'openai':
            return transcribeWithOpenAI(settings, audioPath, onProgress)
        case 'google':
            return transcribeWithGoogle(settings, audioPath, onProgress)
        case 'azure':
            return transcribeWithAzure(settings, audioPath, onProgress)
        case 'aliyun':
            return transcribeWithAliyun(settings, audioPath, onProgress)
        case 'xfyun':
            return transcribeWithXfyun(settings, audioPath, onProgress)
        default:
            throw new Error(`不支持的 Provider: ${provider}`)
    }
}

// =============================================
// OpenAI Whisper
// =============================================

async function transcribeWithOpenAI(
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    const { default: OpenAI } = await import('openai')
    const openai = new OpenAI({
        apiKey: settings.apiKey,
        baseURL: settings.apiEndpoint || undefined
    })

    onProgress({ status: 'uploading', progress: 30, message: '正在上传音频到 OpenAI...' })

    const fileStream = fs.createReadStream(audioPath)
    const params: Record<string, unknown> = {
        file: fileStream,
        model: settings.model || 'whisper-1',
        response_format: 'verbose_json'
    }
    if (settings.parameters.language) params.language = settings.parameters.language
    if (settings.parameters.temperature) params.temperature = settings.parameters.temperature
    if (settings.parameters.prompt) params.prompt = settings.parameters.prompt

    onProgress({ status: 'transcribing', progress: 50, message: '正在转写中...' })

    const response = await openai.audio.transcriptions.create(params as any)

    const segments: TranscriptionSegment[] = (response as any).segments?.map((s: any) => ({
        start: s.start,
        end: s.end,
        text: s.text
    })) || []

    return {
        id: '',
        text: response.text,
        segments,
        duration: (response as any).duration,
        language: (response as any).language,
        provider: 'openai',
        model: settings.model,
        createdAt: 0
    }
}

// =============================================
// Google Cloud Speech-to-Text
// =============================================

async function transcribeWithGoogle(
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    onProgress({ status: 'uploading', progress: 30, message: '正在上传音频到 Google Cloud...' })

    const audioContent = fs.readFileSync(audioPath).toString('base64')
    const endpoint = settings.apiEndpoint || 'https://speech.googleapis.com/v1/speech:recognize'

    const body = {
        config: {
            encoding: 'LINEAR16',
            sampleRateHertz: 16000,
            languageCode: settings.parameters.languageCode || 'zh-CN',
            model: settings.model || 'latest_long',
            enableAutomaticPunctuation: settings.parameters.enablePunctuation !== false
        },
        audio: { content: audioContent }
    }

    onProgress({ status: 'transcribing', progress: 50, message: '正在转写中...' })

    const response = await fetch(`${endpoint}?key=${settings.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Google API 错误: ${error}`)
    }

    const data = await response.json() as any
    const text = data.results?.map((r: any) => r.alternatives?.[0]?.transcript || '').join('\n') || ''

    return {
        id: '',
        text,
        language: settings.parameters.languageCode as string,
        provider: 'google',
        model: settings.model,
        createdAt: 0
    }
}

// =============================================
// Azure Speech Services
// =============================================

async function transcribeWithAzure(
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    onProgress({ status: 'uploading', progress: 30, message: '正在上传音频到 Azure...' })

    const region = settings.parameters.region || 'eastasia'
    const language = settings.parameters.language || 'zh-CN'
    const audioData = fs.readFileSync(audioPath)

    const endpoint = settings.apiEndpoint ||
        `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1`

    onProgress({ status: 'transcribing', progress: 50, message: '正在转写中...' })

    const response = await fetch(`${endpoint}?language=${language}&format=detailed`, {
        method: 'POST',
        headers: {
            'Ocp-Apim-Subscription-Key': settings.apiKey,
            'Content-Type': 'audio/wav; codec=audio/pcm; samplerate=16000',
            'Accept': 'application/json'
        },
        body: audioData
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`Azure API 错误: ${error}`)
    }

    const data = await response.json() as any
    const text = data.NBest?.[0]?.Display || data.DisplayText || ''

    return {
        id: '',
        text,
        language: language as string,
        provider: 'azure',
        model: settings.model,
        createdAt: 0
    }
}

// =============================================
// 阿里云 Paraformer
// =============================================

async function transcribeWithAliyun(
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    onProgress({ status: 'uploading', progress: 30, message: '正在上传音频到阿里云...' })

    const audioData = fs.readFileSync(audioPath)
    const audioBase64 = audioData.toString('base64')

    const endpoint = settings.apiEndpoint ||
        'https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription'

    onProgress({ status: 'transcribing', progress: 50, message: '正在转写中...' })

    // 使用 DashScope API
    const body = {
        model: settings.model || 'paraformer-v2',
        input: {
            audio: `data:audio/wav;base64,${audioBase64}`
        },
        parameters: {
            sample_rate: parseInt(settings.parameters.sampleRate as string) || 16000,
            enable_diarization: settings.parameters.enableDiarization || false
        }
    }

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${settings.apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
    })

    if (!response.ok) {
        const error = await response.text()
        throw new Error(`阿里云 API 错误: ${error}`)
    }

    const data = await response.json() as any
    const text = data.output?.text || data.output?.sentence?.map((s: any) => s.text).join('') || ''

    return {
        id: '',
        text,
        provider: 'aliyun',
        model: settings.model,
        createdAt: 0
    }
}

async function transcribeWithXfyun(
    settings: ProviderSettings,
    audioPath: string,
    onProgress: ProgressCallback
): Promise<TranscriptionResult> {
    const crypto = await import('crypto')
    const { WebSocket: NodeWebSocket } = await import('ws') as any

    // 讯飞需要 3 个密钥: APPID (apiKey), APISecret (apiSecret), APIKey (apiEndpoint 复用)
    const appId = settings.apiKey
    const apiSecret = settings.apiSecret || ''
    const apiKey = settings.apiEndpoint || '' // 复用 apiEndpoint 存储 APIKey

    if (!appId || !apiSecret || !apiKey) {
        throw new Error('请在设置中填写讯飞的 APPID、APISecret 和 APIKey')
    }

    onProgress({ status: 'preparing', progress: 10, message: '正在准备讯飞 WebSocket 连接...' })

    // ==================== 1. 生成鉴权 URL ====================
    const host = 'iat-api.xfyun.cn'
    const path = '/v2/iat'
    const date = new Date().toUTCString()

    // signature_origin = "host: $host\ndate: $date\nGET $path HTTP/1.1"
    const signatureOrigin = `host: ${host}\ndate: ${date}\nGET ${path} HTTP/1.1`

    // HMAC-SHA256 签名
    const signatureSha = crypto.createHmac('sha256', apiSecret)
        .update(signatureOrigin)
        .digest('base64')

    // authorization_origin
    const authorizationOrigin =
        `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signatureSha}"`
    const authorization = Buffer.from(authorizationOrigin).toString('base64')

    // 拼接完整 URL
    const url = `wss://${host}${path}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${encodeURIComponent(host)}`

    // ==================== 2. 读取音频数据 ====================
    const audioData = fs.readFileSync(audioPath)

    onProgress({ status: 'uploading', progress: 20, message: '正在连接讯飞服务...' })

    // ==================== 3. WebSocket 通信 ====================
    return new Promise<TranscriptionResult>((resolve, reject) => {
        const ws = new NodeWebSocket(url)
        const resultTexts: string[] = []

        ws.on('open', () => {
            onProgress({ status: 'transcribing', progress: 30, message: '已连接，正在发送音频...' })

            const frameSize = 1280 // 每帧 1280 字节
            const language = (settings.parameters.language as string) || 'zh_cn'
            const accent = (settings.parameters.accent as string) || 'mandarin'
            let offset = 0
            let frameIndex = 0

            const sendFrame = () => {
                if (ws.readyState !== 1) return // OPEN

                const end = Math.min(offset + frameSize, audioData.length)
                const chunk = audioData.slice(offset, end)
                const isFirst = offset === 0
                const isLast = end >= audioData.length

                let status: number
                if (isFirst) status = 0  // 第一帧
                else if (isLast) status = 2  // 最后一帧
                else status = 1  // 中间帧

                const frame: any = {
                    data: {
                        status,
                        format: 'audio/L16;rate=16000',
                        encoding: 'raw',
                        audio: chunk.toString('base64')
                    }
                }

                // 仅第一帧带 common 和 business 参数
                if (isFirst) {
                    frame.common = { app_id: appId }
                    frame.business = {
                        language,
                        domain: 'iat',
                        accent,
                        vad_eos: 10000,
                        ptt: 1
                    }
                }

                ws.send(JSON.stringify(frame))
                offset = end
                frameIndex++

                // 更新进度
                const progress = 30 + Math.round((offset / audioData.length) * 50)
                onProgress({
                    status: 'transcribing',
                    progress: Math.min(progress, 80),
                    message: `正在发送音频帧 ${frameIndex}...`
                })

                if (!isLast) {
                    setTimeout(sendFrame, 40) // 40ms 间隔
                }
            }

            sendFrame()
        })

        ws.on('message', (data: any) => {
            try {
                const msg = JSON.parse(typeof data === 'string' ? data : data.toString())

                if (msg.code !== 0) {
                    ws.close()
                    reject(new Error(`讯飞 API 错误 (code: ${msg.code}): ${msg.message}`))
                    return
                }

                // 解析识别结果
                if (msg.data?.result?.ws) {
                    const text = msg.data.result.ws
                        .map((w: any) => w.cw?.map((c: any) => c.w).join('') || '')
                        .join('')
                    if (text) resultTexts.push(text)
                }

                // status=2 表示最后一条结果
                if (msg.data?.status === 2) {
                    onProgress({ status: 'done', progress: 100, message: '转写完成' })
                    ws.close()
                    resolve({
                        id: '',
                        text: resultTexts.join(''),
                        provider: 'xfyun',
                        model: settings.model,
                        createdAt: 0
                    })
                }
            } catch (e: any) {
                ws.close()
                reject(new Error(`讯飞结果解析失败: ${e.message}`))
            }
        })

        ws.on('error', (err: any) => {
            reject(new Error(`讯飞 WebSocket 错误: ${err.message}`))
        })

        ws.on('close', () => {
            // 如果还没 resolve/reject，说明连接异常断开
        })

        // 超时保护（70 秒）
        setTimeout(() => {
            if (ws.readyState === 1) {
                ws.close()
                reject(new Error('讯飞 API 超时（60秒限制）'))
            }
        }, 70000)
    })
}
