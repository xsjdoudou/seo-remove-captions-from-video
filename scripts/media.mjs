// 上传文件的识别与校验。
//
// 两件事：别让用户传了 20 分钟的片子排了半小时队才被腾讯云拒掉，
// 以及别把用户给的文件名直接当路径用。

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fsp from 'node:fs/promises'
import path from 'node:path'

const execFileAsync = promisify(execFile)

/** Tencent's SmartErase input limit. The comparison is deliberately strict: a
 * clip exactly at the limit is rejected and encoded again at a shorter duration. */
export const SEGMENT_LIMIT_BYTES = 20 * 1024 * 1024
// 腾讯云 MPS 接受的容器格式里，挑了浏览器也能直接 <video> 播放/常见的那些。
// 键是扩展名，值是回给浏览器的 Content-Type。
export const ALLOWED_EXTENSIONS = Object.freeze({
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.flv': 'video/x-flv',
  '.wmv': 'video/x-ms-wmv',
  '.ts': 'video/mp2t',
})

export const ACCEPT_ATTRIBUTE = Object.keys(ALLOWED_EXTENSIONS).join(',')

/**
 * 把用户给的文件名收敛成一个安全的展示名。
 *
 * 这个返回值只用来展示和拼下载时的 Content-Disposition，**不参与磁盘路径**
 * ——磁盘上的名字一律是随机 token。即便如此也要清洗：带换行的文件名能往
 * HTTP 响应头里注入内容。
 */
export function sanitizeFilename(raw) {
  const fallback = 'video.mp4'
  if (typeof raw !== 'string') return fallback
  // basename 去掉任何目录部分，连同 ../ 这类把戏。
  let name = path.basename(raw.replace(/\\/g, '/')).trim()
  // 控制字符、引号、路径分隔符全部换成下划线。
  name = name.replace(/[\u0000-\u001f\u007f"\\/:*?<>|]/g, '_')
  if (!name || name === '.' || name === '..') return fallback
  if (name.length > 120) {
    const ext = path.extname(name).slice(0, 10)
    name = name.slice(0, 120 - ext.length) + ext
  }
  return name
}

/** 取扩展名并校验。不认识的格式返回 null。 */
export function videoExtension(filename) {
  const ext = path.extname(filename).toLowerCase()
  return Object.hasOwn(ALLOWED_EXTENSIONS, ext) ? ext : null
}

export function contentTypeFor(ext) {
  return ALLOWED_EXTENSIONS[ext] ?? 'application/octet-stream'
}

/**
 * 用 ffprobe 读时长。
 *
 * 读不到就返回 null，由调用方决定要不要放行——服务器上没装 ffmpeg 的时候，
 * 不该因为量不出时长就拒绝所有上传。
 */
export function probeDurationSeconds(filePath) {
  return new Promise((resolve) => {
    execFile(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        // 显式指明这是本地文件，顺手把 ffprobe 的协议白名单收窄，
        // 免得精心构造的文件把它引去访问网络地址。
        '-protocol_whitelist',
        'file',
        '-i',
        filePath,
      ],
      { timeout: 20_000, maxBuffer: 1024 * 64 },
      (err, stdout) => {
        if (err) {
          resolve(null)
          return
        }
        const seconds = Number(String(stdout).trim())
        resolve(Number.isFinite(seconds) && seconds > 0 ? seconds : null)
      },
    )
  })
}

/** Probe the first video stream and container duration without trusting client metadata. */
export async function probeVideo(filePath) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,r_frame_rate:format=duration',
      '-of', 'json', '-protocol_whitelist', 'file', '-i', filePath,
    ], { timeout: 20_000, maxBuffer: 1024 * 64 })
    const data = JSON.parse(stdout)
    const width = Number(data.streams?.[0]?.width)
    const height = Number(data.streams?.[0]?.height)
    const [rateNumerator, rateDenominator] = String(data.streams?.[0]?.r_frame_rate || '').split('/').map(Number)
    const duration = Number(data.format?.duration)
    if (!Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) || height <= 0) return null
    const frameRate = rateNumerator > 0 && rateDenominator > 0 ? rateNumerator / rateDenominator : null
    return { width, height, duration: Number.isFinite(duration) && duration > 0 ? duration : null, frameRate }
  } catch {
    return null
  }
}

/** Scale the short edge while preserving the original aspect ratio. */
export async function transcodeResolution(source, target, maxBytes, shortEdge) {
  if (![720, 1080, 1440].includes(shortEdge)) throw new Error('Invalid target resolution')
  const temporary = `${target}.tmp.mp4`
  try {
    await execFileAsync('ffmpeg', [
      '-v', 'error', '-nostdin', '-y', '-protocol_whitelist', 'file,pipe',
      '-i', source, '-map', '0:v:0', '-map', '0:a?',
      '-vf', `scale='if(gte(iw,ih),-2,${shortEdge})':'if(gte(iw,ih),${shortEdge},-2)'`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
      '-c:a', 'aac', '-movflags', '+faststart', temporary,
    ], { timeout: 30 * 60_000, maxBuffer: 1024 * 64 })
    const stat = await fsp.stat(temporary)
    if (stat.size === 0 || stat.size > maxBytes) throw new Error('Converted video is empty or exceeds the size limit')
    await fsp.rename(temporary, target)
  } catch (err) {
    await fsp.rm(temporary, { force: true }).catch(() => {})
    throw err
  }
}

/**
 * Encode a source into chronological clips whose actual files are strictly
 * smaller than maxBytes. Re-encoding makes every boundary independent of the
 * source keyframe layout and gives concatVideos compatible audio/video streams.
 */
export async function splitVideo(source, outputDir, prefix, maxBytes = SEGMENT_LIMIT_BYTES) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1024) throw new Error('Invalid segment size limit')
  const stat = await fsp.stat(source)
  if (!stat.isFile() || stat.size === 0) throw new Error('Source video is empty')
  const metadata = await probeVideo(source)
  if (!metadata?.duration) throw new Error('Could not determine source video duration')

  await fsp.mkdir(outputDir, { recursive: true })
  const initialCount = Math.max(2, Math.ceil(stat.size / (maxBytes * 0.72)))
  const frameDuration = metadata.frameRate ? 1 / metadata.frameRate : 0
  const estimatedDuration = metadata.duration / initialCount
  const initialDuration = frameDuration
    ? Math.max(frameDuration, Math.floor(estimatedDuration / frameDuration) * frameDuration)
    : estimatedDuration
  const outputs = []
  const temporaryPaths = new Set()
  let start = 0
  let index = 0
  const minimumDuration = frameDuration ? frameDuration * 0.5 : 0.02
  const epsilon = frameDuration ? frameDuration * 0.1 : Math.max(0.000001, metadata.duration * 0.000001)

  try {
    while (start < metadata.duration - epsilon) {
      let duration = Math.min(metadata.duration - start, initialDuration)
      let encoded = false
      while (!encoded) {
        if (duration < minimumDuration) throw new Error('Could not create a segment below the size limit')
        const finalPath = path.join(outputDir, `${prefix}.part-${String(index).padStart(4, '0')}.mp4`)
        const temporary = `${finalPath}.tmp.mp4`
        temporaryPaths.add(temporary)
        await fsp.rm(temporary, { force: true }).catch(() => {})
        // ffmpeg includes the frame at exactly -t. The logical boundaries are
        // frame-aligned; stop half a frame before one so that boundary frame is
        // emitted only by the following clip.
        const encodeDuration = duration > frameDuration * 1.1
          ? duration - frameDuration * 0.5
          : duration
        await execFileAsync('ffmpeg', [
          '-v', 'error', '-nostdin', '-y', '-protocol_whitelist', 'file,pipe',
          '-ss', String(start), '-i', source, '-t', String(encodeDuration),
          '-map', '0:v:0', '-map', '0:a?',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          '-c:a', 'aac', '-movflags', '+faststart', temporary,
        ], { timeout: 30 * 60_000, maxBuffer: 1024 * 64 })
        const encodedStat = await fsp.stat(temporary)
        if (encodedStat.size === 0) throw new Error('Encoded segment is empty')
        if (encodedStat.size >= maxBytes) {
          await fsp.rm(temporary, { force: true })
          if (frameDuration && duration <= frameDuration * 1.01) {
            throw new Error('Could not create a segment below the size limit')
          }
          duration = frameDuration
            ? Math.max(frameDuration, Math.floor((duration / 2) / frameDuration) * frameDuration)
            : duration / 2
          continue
        }
        await fsp.rename(temporary, finalPath)
        temporaryPaths.delete(temporary)
        outputs.push({ index, path: finalPath, bytes: encodedStat.size, startSeconds: start, durationSeconds: duration })
        encoded = true
      }
      start += duration
      index += 1
    }
  } catch (err) {
    await Promise.all([...temporaryPaths].map((file) => fsp.rm(file, { force: true }).catch(() => {})))
    await Promise.all(outputs.map((item) => fsp.rm(item.path, { force: true }).catch(() => {})))
    throw err
  }

  if (outputs.length < 2) {
    await Promise.all(outputs.map((item) => fsp.rm(item.path, { force: true }).catch(() => {})))
    throw new Error('Video does not require segmentation')
  }
  return outputs
}

/** Concatenate uniformly encoded segment outputs into an atomically published MP4. */
export async function concatVideos(inputs, target) {
  if (!Array.isArray(inputs) || inputs.length === 0) throw new Error('No segment outputs to concatenate')
  const temporary = `${target}.tmp.mp4`
  const listFile = `${target}.concat.txt`
  try {
    await fsp.mkdir(path.dirname(target), { recursive: true })
    const list = inputs.map((input) => `file '${String(input).replace(/'/g, "'\\''")}'`).join('\n') + '\n'
    await fsp.writeFile(listFile, list, { mode: 0o600 })
    await execFileAsync('ffmpeg', [
      '-v', 'error', '-nostdin', '-y', '-protocol_whitelist', 'file,pipe',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-c', 'copy', '-movflags', '+faststart', temporary,
    ], { timeout: 30 * 60_000, maxBuffer: 1024 * 64 })
    const stat = await fsp.stat(temporary)
    if (stat.size === 0) throw new Error('Concatenated video is empty')
    await fsp.rename(temporary, target)
    return { path: target, bytes: stat.size }
  } catch (err) {
    await fsp.rm(temporary, { force: true }).catch(() => {})
    throw err
  } finally {
    await fsp.rm(listFile, { force: true }).catch(() => {})
  }
}
