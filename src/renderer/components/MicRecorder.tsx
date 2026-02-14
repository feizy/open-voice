import React, { useState, useRef, useCallback, useEffect } from 'react'

interface Props {
    onRecordingComplete: (audioBlob: Blob) => void
    disabled?: boolean
}

export default function MicRecorder({ onRecordingComplete, disabled }: Props) {
    const [isRecording, setIsRecording] = useState(false)
    const [duration, setDuration] = useState(0)
    const [waveformData, setWaveformData] = useState<number[]>(new Array(40).fill(4))
    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const chunksRef = useRef<Blob[]>([])
    const timerRef = useRef<number | null>(null)
    const analyserRef = useRef<AnalyserNode | null>(null)
    const animationRef = useRef<number | null>(null)
    const streamRef = useRef<MediaStream | null>(null)

    // 清理
    useEffect(() => {
        return () => {
            if (timerRef.current) clearInterval(timerRef.current)
            if (animationRef.current) cancelAnimationFrame(animationRef.current)
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop())
            }
        }
    }, [])

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true
                }
            })
            streamRef.current = stream

            // 音频分析器 (波形)
            const audioCtx = new AudioContext()
            const source = audioCtx.createMediaStreamSource(stream)
            const analyser = audioCtx.createAnalyser()
            analyser.fftSize = 128
            source.connect(analyser)
            analyserRef.current = analyser

            // MediaRecorder
            const mediaRecorder = new MediaRecorder(stream, {
                mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                    ? 'audio/webm;codecs=opus'
                    : 'audio/webm'
            })

            chunksRef.current = []
            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data)
            }

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
                onRecordingComplete(blob)
                stream.getTracks().forEach((t) => t.stop())
                audioCtx.close()
            }

            mediaRecorder.start(250)
            mediaRecorderRef.current = mediaRecorder
            setIsRecording(true)
            setDuration(0)

            // 计时器
            timerRef.current = window.setInterval(() => {
                setDuration((d) => d + 1)
            }, 1000)

            // 波形动画
            const updateWaveform = () => {
                if (!analyserRef.current) return
                const data = new Uint8Array(analyserRef.current.frequencyBinCount)
                analyserRef.current.getByteFrequencyData(data)
                const bars = Array.from({ length: 40 }, (_, i) => {
                    const idx = Math.floor((i / 40) * data.length)
                    return Math.max(4, (data[idx] / 255) * 40)
                })
                setWaveformData(bars)
                animationRef.current = requestAnimationFrame(updateWaveform)
            }
            updateWaveform()
        } catch (err) {
            console.error('麦克风访问失败:', err)
        }
    }, [onRecordingComplete])

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop()
        }
        if (timerRef.current) {
            clearInterval(timerRef.current)
            timerRef.current = null
        }
        if (animationRef.current) {
            cancelAnimationFrame(animationRef.current)
            animationRef.current = null
        }
        setIsRecording(false)
        setWaveformData(new Array(40).fill(4))
    }, [])

    const formatTime = (sec: number): string => {
        const m = Math.floor(sec / 60)
        const s = sec % 60
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }

    return (
        <div className="mic-section glass-card">
            <div className="mic-controls">
                <button
                    className={`mic-button ${isRecording ? 'recording' : ''}`}
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={disabled}
                    title={isRecording ? '停止录音' : '开始录音'}
                >
                    {isRecording ? '⏹' : '🎤'}
                </button>
                <div className="mic-status">
                    <div className="mic-status-text">
                        {isRecording
                            ? '录音中...点击停止并自动转写'
                            : '点击麦克风按钮开始录音'}
                    </div>
                    {isRecording && (
                        <div className="mic-timer">{formatTime(duration)}</div>
                    )}
                </div>
            </div>

            {isRecording && (
                <div className="waveform">
                    {waveformData.map((h, i) => (
                        <div
                            key={i}
                            className="waveform-bar"
                            style={{ height: `${h}px` }}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}
