import React, { useState, useEffect, useRef } from 'react'
import TranscriptionPage from './pages/TranscriptionPage'
import SettingsPage from './pages/SettingsPage'

type Page = 'transcription' | 'settings'

export default function App() {
    const [currentPage, setCurrentPage] = useState<Page>('transcription')
    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const audioChunksRef = useRef<Blob[]>([])

    // 监听全局快捷键录音状态
    useEffect(() => {
        const cleanup = window.api.onHotkeyRecordingStatus(async (status) => {
            if (status.recording) {
                // 开始录音
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
                    const recorder = new MediaRecorder(stream)
                    audioChunksRef.current = []

                    recorder.ondataavailable = (e) => {
                        if (e.data.size > 0) {
                            audioChunksRef.current.push(e.data)
                        }
                    }

                    recorder.onstop = async () => {
                        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
                        const arrayBuffer = await audioBlob.arrayBuffer()

                        // 提交录音数据到主进程进行转写
                        const result = await window.api.submitHotkeyRecording(arrayBuffer)

                        if (result.success) {
                            console.log('转写完成，已复制到剪贴板:', result.text)
                        } else {
                            console.error('转写失败:', result.error)
                        }

                        // 停止所有音轨
                        stream.getTracks().forEach(track => track.stop())
                    }

                    recorder.start()
                    mediaRecorderRef.current = recorder
                } catch (err) {
                    console.error('无法访问麦克风:', err)
                }
            } else {
                // 停止录音
                if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                    mediaRecorderRef.current.stop()
                    mediaRecorderRef.current = null
                }
            }
        })

        return cleanup
    }, [])

    return (
        <div className="app-container">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="sidebar-logo">
                        <div className="logo-icon">🎙</div>
                        <h1>OpenVoice</h1>
                    </div>
                </div>
                <nav className="sidebar-nav">
                    <button
                        className={`nav-item ${currentPage === 'transcription' ? 'active' : ''}`}
                        onClick={() => setCurrentPage('transcription')}
                    >
                        <span className="nav-icon">📝</span>
                        语音转写
                    </button>
                    <button
                        className={`nav-item ${currentPage === 'settings' ? 'active' : ''}`}
                        onClick={() => setCurrentPage('settings')}
                    >
                        <span className="nav-icon">⚙️</span>
                        模型设置
                    </button>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                {currentPage === 'transcription' && <TranscriptionPage />}
                {currentPage === 'settings' && <SettingsPage />}
            </main>
        </div>
    )
}
