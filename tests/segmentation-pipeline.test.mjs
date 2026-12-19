import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { loadConfig } from '../scripts/config.mjs'
import { createHandler } from '../scripts/erase-api.mjs'
import { Pipeline } from '../scripts/pipeline.mjs'
import { JobStore } from '../scripts/store.mjs'

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0

test('segmented jobs persist distinct tasks and merge their downloaded outputs', { skip: !hasFfmpeg }, async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'segmented-pipeline-'))
  const source = path.join(dir, 'source.mp4')
  const fakeClient = path.join(dir, 'client.cjs')
  const outputUrl = path.join(dir, 'output-url.txt')
  const outputVideo = path.join(dir, 'output.mp4')
  const generated = spawnSync('ffmpeg', [
    '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=12',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '3',
    '-c:v', 'mpeg4', '-c:a', 'aac', '-y', source,
  ])
  assert.equal(generated.status, 0, generated.stderr?.toString())
  await fs.copyFile(source, outputVideo)
  await fs.writeFile(fakeClient, `
    const fs = require('node:fs')
    const args = process.argv.slice(2)
    if (args.includes('submit')) {
      const session = args[args.indexOf('--session-id') + 1]
      console.log(JSON.stringify({ task_id: 'task-' + session }))
    } else {
      console.log(JSON.stringify({ status: 'completed', video_url: fs.readFileSync(${JSON.stringify(outputUrl)}, 'utf8').trim() }))
    }
  `)

  const defaults = loadConfig()
  const config = {
    ...defaults,
    dataDir: dir,
    sourceDir: path.join(dir, 'sources'),
    resultDir: path.join(dir, 'results'),
    jobsFile: path.join(dir, 'jobs.json'),
    usersFile: path.join(dir, 'users.json'),
    sourcePublicBase: 'https://example.com',
    segmentLimitBytes: 16 * 1024,
    pollIntervalMs: 1,
    billing: { enabled: false },
    tencent: {
      ...defaults.tencent,
      ready: true,
      python: process.execPath,
      script: fakeClient,
      regionScript: fakeClient,
      bucket: 'test-bucket', region: 'test-region', mpsRegion: 'test-region',
      secretId: 'test', secretKey: 'test',
    },
  }
  const { handler, store, users } = await createHandler(config)
  const server = http.createServer((req, res) => {
    if (req.url === '/fake-output.mp4') {
      void fs.readFile(outputVideo).then((body) => {
        res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': body.length })
        res.end(body)
      })
      return
    }
    void handler(req, res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  await fs.writeFile(outputUrl, `http://127.0.0.1:${server.address().port}/fake-output.mp4`)
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await Promise.all([store.flush(), users.flush()])
    await fs.rm(dir, { recursive: true, force: true })
  })

  const upload = await fetch(`http://127.0.0.1:${server.address().port}/api/jobs`, {
    method: 'POST', headers: { 'content-type': 'video/mp4', 'x-filename': 'source.mp4' },
    body: await fs.readFile(source),
  })
  assert.equal(upload.status, 201)
  const created = (await upload.json()).job

  let job
  for (let attempt = 0; attempt < 500; attempt += 1) {
    job = store.get(created.id)
    if (job?.status === 'completed' || job?.status === 'failed') break
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  assert.equal(job.status, 'completed', job.error?.message)
  assert.ok(job.segments.length >= 2)
  assert.equal(new Set(job.segments.map((segment) => segment.taskId)).size, job.segments.length)
  assert.ok(job.segments.every((segment) => segment.status === 'completed' && segment.resultPath))

  const result = await fetch(`http://127.0.0.1:${server.address().port}/r/${job.token}.mp4`)
  assert.equal(result.status, 200)
  const segment = await fetch(`http://127.0.0.1:${server.address().port}/s/${job.token}.part-0000.mp4`)
  assert.equal(segment.status, 200)
  const publicJob = await (await fetch(`http://127.0.0.1:${server.address().port}/api/jobs/${job.id}`)).text()
  assert.ok(!publicJob.includes('segments'))
  assert.ok(!publicJob.includes('task-'))
  assert.ok(!publicJob.includes(job.segments[0].inputPath))
})

test('resume reuses completed segment downloads and only rebuilds the final result', { skip: !hasFfmpeg }, async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'segmented-resume-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const part = path.join(dir, 'processed-part.mp4')
  const generated = spawnSync('ffmpeg', [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=size=32x32:rate=10', '-t', '0.5',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-y', part,
  ])
  assert.equal(generated.status, 0, generated.stderr?.toString())
  const store = new JobStore(path.join(dir, 'jobs.json'))
  const job = store.create({
    status: 'processing',
    segments: [0, 1].map((index) => ({
      index, status: 'completed', taskId: `existing-${index}`,
      resultPath: part, resultBytes: 1, completedAt: Date.now(),
    })),
  })
  let finish
  const finished = new Promise((resolve) => { finish = resolve })
  const pipeline = new Pipeline({ resultDir: path.join(dir, 'results') }, store, finish)
  pipeline.resume()
  await finished

  const resumed = store.get(job.id)
  assert.equal(resumed.status, 'completed')
  assert.deepEqual(resumed.segments.map((segment) => segment.taskId), ['existing-0', 'existing-1'])
  await fs.access(resumed.resultPath)
})
