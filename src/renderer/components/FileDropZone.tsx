import React, { useState, useRef, useCallback } from 'react'
import type { FileInfo } from '../../shared/types'

interface Props {
    file: FileInfo | null
    onSelectFile: () => void
}

export default function FileDropZone({ file, onSelectFile }: Props) {
    const [isDragging, setIsDragging] = useState(false)
    const dropRef = useRef<HTMLDivElement>(null)

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(true)
    }, [])

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
    }, [])

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setIsDragging(false)
        // Electron 中拖放文件会触发原生对话框，这里走 click 选择
        onSelectFile()
    }, [onSelectFile])

    const formatSize = (bytes: number): string => {
        if (bytes < 1024) return `${bytes} B`
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    }

    const formatDuration = (seconds: number): string => {
        const m = Math.floor(seconds / 60)
        const s = Math.floor(seconds % 60)
        return `${m}:${String(s).padStart(2, '0')}`
    }

    return (
        <>
            <div
                ref={dropRef}
                className={`drop-zone ${isDragging ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={onSelectFile}
            >
                <span className="drop-zone-icon">📂</span>
                <div className="drop-zone-text">点击选择文件或拖放到此处</div>
                <div className="drop-zone-hint">
                    支持 MP3, WAV, M4A, FLAC, OGG, MP4, AVI, MKV, MOV 等格式
                </div>
            </div>

            {file && (
                <div className="file-info-card fade-in">
                    <div className="file-info-icon">
                        {file.type === 'video' ? '🎬' : '🎵'}
                    </div>
                    <div className="file-info-details">
                        <div className="file-info-name">{file.name}</div>
                        <div className="file-info-meta">
                            {file.type === 'video' ? '视频' : '音频'}
                            {' · '}
                            {formatSize(file.size)}
                            {file.duration ? ` · ${formatDuration(file.duration)}` : ''}
                        </div>
                    </div>
                    <button className="btn btn-sm" onClick={onSelectFile}>
                        更换文件
                    </button>
                </div>
            )}
        </>
    )
}
