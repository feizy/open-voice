import React, { useState, useCallback, useEffect, useRef } from 'react'
import type { FileInfo, TranscriptionResult, TranscriptionProgress, OutputFormat } from '../../shared/types'
import FileDropZone from '../components/FileDropZone'
import MicRecorder from '../components/MicRecorder'
import TranscriptView from '../components/TranscriptView'

export default function TranscriptionPage() {
    const [file, setFile] = useState<FileInfo | null>(null)
    const [isTranscribing, setIsTranscribing] = useState(false)
    const [progress, setProgress] = useState<TranscriptionProgress | null>(null)
    const [result, setResult] = useState<TranscriptionResult | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
    const cleanupRef = useRef<(() => void) | null>(null)

    // 监听转写进度
    useEffect(() => {
        const cleanup = window.api.onTranscriptionProgress((p: TranscriptionProgress) => {
            setProgress(p)
        })
        cleanupRef.current = cleanup
        return () => cleanup()
    }, [])

    // 选择文件
    const handleSelectFile = useCallback(async () => {
        try {
            const fileInfo = await window.api.selectFile()
            if (fileInfo) {
                setFile(fileInfo)
                setError(null)
                setResult(null)
            }
        } catch (err: any) {
            setError(err.message)
        }
    }, [])

    // 开始转写
    const handleTranscribe = useCallback(async (filePath: string) => {
        setIsTranscribing(true)
        setError(null)
        setProgress({ status: 'preparing', progress: 0, message: '准备中...' })

        try {
            const response = await window.api.startTranscription(filePath)
            if (response.success) {
                setResult(response.data)
                showToast('转写完成！', 'success')
            } else {
                setError(response.error)
                showToast('转写失败: ' + response.error, 'error')
            }
        } catch (err: any) {
            setError(err.message)
            showToast('转写出错: ' + err.message, 'error')
        } finally {
            setIsTranscribing(false)
            setProgress(null)
        }
    }, [])

    // 麦克风录音完成
    const handleRecordingComplete = useCallback(async (audioBlob: Blob) => {
        try {
            const buffer = await audioBlob.arrayBuffer()
            const filePath = await window.api.saveRecording(buffer)
            setFile({
                path: filePath,
                name: '麦克风录音',
                size: audioBlob.size,
                type: 'audio'
            })
            // 自动开始转写
            await handleTranscribe(filePath)
        } catch (err: any) {
            setError(err.message)
        }
    }, [handleTranscribe])

    // 保存文件
    const handleSave = useCallback(async (format: OutputFormat) => {
        if (!result) return

        let content = ''
        if (format === 'txt') {
            content = result.text
        } else if (format === 'srt') {
            content = generateSRT(result)
        } else {
            content = JSON.stringify(result, null, 2)
        }

        try {
            const saved = await window.api.saveFile(content, format)
            if (saved) {
                showToast('文件保存成功！', 'success')
            }
        } catch (err: any) {
            showToast('保存失败: ' + err.message, 'error')
        }
    }, [result])

    // Toast
    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 3000)
    }

    return (
        <>
            <div className="content-header">
                <h2>语音转写</h2>
                <p>上传音频/视频文件或使用麦克风录音，智能转写为文字</p>
            </div>

            <div className="content-body fade-in">
                {/* 文件上传区 */}
                <FileDropZone file={file} onSelectFile={handleSelectFile} />

                {/* 已选文件信息 + 转写按钮 */}
                {file && !isTranscribing && !result && (
                    <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'center' }}>
                        <button
                            className="btn btn-primary"
                            onClick={() => handleTranscribe(file.path)}
                        >
                            🚀 开始转写
                        </button>
                    </div>
                )}

                {/* 进度条 */}
                {isTranscribing && progress && (
                    <div className="progress-container fade-in">
                        <div className="progress-bar-track">
                            <div
                                className="progress-bar-fill"
                                style={{ width: `${progress.progress}%` }}
                            />
                        </div>
                        <div className="progress-text">
                            <span>{progress.message}</span>
                            <span>{progress.progress}%</span>
                        </div>
                    </div>
                )}

                {/* 分割线 */}
                <div className="divider">或</div>

                {/* 麦克风录音 */}
                <MicRecorder
                    onRecordingComplete={handleRecordingComplete}
                    disabled={isTranscribing}
                />

                {/* 错误提示 */}
                {error && (
                    <div style={{
                        marginTop: '16px',
                        padding: '12px 16px',
                        borderRadius: '8px',
                        background: 'rgba(255, 118, 117, 0.1)',
                        border: '1px solid rgba(255, 118, 117, 0.3)',
                        color: '#ff7675',
                        fontSize: '14px'
                    }}>
                        ⚠️ {error}
                    </div>
                )}

                {/* 转写结果 */}
                <TranscriptView result={result} onSave={handleSave} />
            </div>

            {/* Toast */}
            {toast && (
                <div className={`toast toast-${toast.type}`}>
                    {toast.type === 'success' ? '✅' : '❌'} {toast.message}
                </div>
            )}
        </>
    )
}

/** 生成 SRT 格式字幕 */
function generateSRT(result: TranscriptionResult): string {
    if (!result.segments || result.segments.length === 0) {
        return `1\n00:00:00,000 --> 00:00:10,000\n${result.text}\n`
    }

    return result.segments
        .map((seg, i) => {
            const startStr = formatSRTTime(seg.start)
            const endStr = formatSRTTime(seg.end)
            return `${i + 1}\n${startStr} --> ${endStr}\n${seg.text.trim()}\n`
        })
        .join('\n')
}

function formatSRTTime(seconds: number): string {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    const ms = Math.round((seconds % 1) * 1000)
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`
}
