import React, { useCallback } from 'react'
import type { TranscriptionResult, OutputFormat } from '../../shared/types'

interface Props {
    result: TranscriptionResult | null
    onSave: (format: OutputFormat) => void
}

export default function TranscriptView({ result, onSave }: Props) {
    const handleCopy = useCallback(async () => {
        if (!result) return
        try {
            await navigator.clipboard.writeText(result.text)
        } catch {
            // fallback
            const textarea = document.createElement('textarea')
            textarea.value = result.text
            document.body.appendChild(textarea)
            textarea.select()
            document.execCommand('copy')
            document.body.removeChild(textarea)
        }
    }, [result])

    return (
        <div className="transcript-section">
            <div className="transcript-header">
                <h3>📄 转写结果</h3>
                {result && (
                    <div className="transcript-actions">
                        <button className="btn btn-sm" onClick={handleCopy} title="复制文字">
                            📋 复制
                        </button>
                        <button className="btn btn-sm" onClick={() => onSave('txt')} title="保存为文本">
                            💾 TXT
                        </button>
                        <button className="btn btn-sm" onClick={() => onSave('srt')} title="保存为字幕">
                            🎬 SRT
                        </button>
                        <button className="btn btn-sm" onClick={() => onSave('json')} title="保存为JSON">
                            📦 JSON
                        </button>
                    </div>
                )}
            </div>

            {result ? (
                <>
                    <div className="transcript-content fade-in">
                        {result.text}
                    </div>
                    {(result.language || result.duration || result.provider) && (
                        <div style={{
                            display: 'flex',
                            gap: '16px',
                            marginTop: '12px',
                            fontSize: '12px',
                            color: 'var(--text-muted)'
                        }}>
                            {result.language && <span>🌐 语言: {result.language}</span>}
                            {result.duration && <span>⏱ 时长: {Math.round(result.duration)}s</span>}
                            {result.provider && <span>🤖 模型: {result.provider}/{result.model}</span>}
                            {result.fileName && <span>📁 文件: {result.fileName}</span>}
                        </div>
                    )}
                </>
            ) : (
                <div className="transcript-empty">
                    <span className="empty-icon">💬</span>
                    <span>转写结果将在此处显示</span>
                    <span style={{ fontSize: '12px' }}>上传文件或录制音频开始转写</span>
                </div>
            )}
        </div>
    )
}
