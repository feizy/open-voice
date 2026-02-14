import { app } from 'electron'
import path from 'path'
import os from 'os'
import fs from 'fs'
import ffmpeg from 'fluent-ffmpeg'

// 设置 ffmpeg 路径
function getExecutablePath(p: string): string {
    // 处理生产环境中 asar 打包的问题
    if (app.isPackaged) {
        return p.replace('app.asar', 'app.asar.unpacked')
    }
    return p
}

try {
    const ffmpegPkg = require('@ffmpeg-installer/ffmpeg')
    const ffmpegPath = getExecutablePath(ffmpegPkg.path)
    ffmpeg.setFfmpegPath(ffmpegPath)

    // ffprobe 通常也需要设置，部分平台 ffmpeg-installer 可能包含 ffprobe
    // 如果没有，可以尝试从相同目录寻找
    const ffprobePath = ffmpegPath.replace(/ffmpeg(\.exe)?$/, 'ffprobe$1')
    if (fs.existsSync(ffprobePath)) {
        ffmpeg.setFfprobePath(ffprobePath)
    }
} catch (err) {
    console.warn('FFmpeg setup failed:', err)
}

/**
 * 从视频文件中提取音频
 * @returns 提取后的音频文件路径 (.wav)
 */
export async function extractAudio(
    inputPath: string,
    onProgress?: (percent: number) => void
): Promise<string> {
    const tempDir = path.join(os.tmpdir(), 'openvoice')
    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true })
    }

    const outputPath = path.join(tempDir, `${Date.now()}_audio.wav`)

    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .toFormat('wav')
            .audioFrequency(16000)
            .audioChannels(1)
            .on('progress', (progress) => {
                if (onProgress && progress.percent) {
                    onProgress(Math.round(progress.percent))
                }
            })
            .on('error', (err) => {
                reject(new Error(`音频提取失败: ${err.message}`))
            })
            .on('end', () => {
                resolve(outputPath)
            })
            .save(outputPath)
    })
}

/**
 * 判断文件是视频还是音频
 */
export function getMediaType(filePath: string): 'audio' | 'video' {
    const ext = path.extname(filePath).toLowerCase()
    const videoExts = ['.mp4', '.avi', '.mkv', '.mov', '.wmv', '.flv', '.webm']
    return videoExts.includes(ext) ? 'video' : 'audio'
}

/**
 * 获取媒体文件时长（秒）
 */
export function getMediaDuration(filePath: string): Promise<number> {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) {
                reject(err)
                return
            }
            resolve(metadata.format.duration || 0)
        })
    })
}

/**
 * 清理临时文件
 */
export function cleanupTempFile(filePath: string): void {
    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath)
        }
    } catch {
        // ignore cleanup errors
    }
}
