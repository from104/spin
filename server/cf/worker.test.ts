// @vitest-environment node
//
// Cloudflare Worker 판 공유 링크 — server/share/app.test.ts 의 계약을 R2 위에서 다시 본다.
//
// app.ts 는 그대로 쓰므로 순수 라우팅·CORS·오류 문구는 app.test.ts 가 이미 지킨다. 여기서는
// **바뀐 자리**만 본다: R2 저장소(r2store.ts), Request↔ShareRequest 변환과 본문 상한(worker.ts),
// IP 키(CF-Connecting-IP), 그리고 옛 서버 파일을 바이트 그대로 옮겼을 때 링크가 열리는지.
// R2 는 miniflare 의 실제 구현(로컬 저장)이다 — 손으로 만든 가짜가 아니다.

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createShareWorker } from './worker.ts'
import type { Env } from './worker.ts'
import type { R2Like } from '../share/r2store.ts'
import { createApp, API_BASE } from '../share/app.ts'

const DAY_MS = 86_400_000
const ORIGIN = 'https://spin.test'

let mf: Miniflare
let bucket: R2Like
let clock = 0
let worker: ReturnType<typeof createShareWorker>
let env: Env

beforeAll(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({ modules: true, script: 'export default {}', compatibilityDate: '2026-12-01', r2Buckets: ['SHARE_BUCKET'] }),
  )
  bucket = (await mf.getR2Bucket('SHARE_BUCKET')) as unknown as R2Like
})

afterAll(async () => {
  await mf.dispose()
})

async function keys(): Promise<string[]> {
  return (await bucket.list()).objects.map((o) => o.key).sort()
}

beforeEach(async () => {
  for (const k of await keys()) await bucket.delete(k)
  clock = Date.UTC(2026, 8, 7, 12, 0, 0)
  worker = createShareWorker({ now: () => clock })
  env = {
    SHARE_BUCKET: bucket,
    ASSETS: { fetch: async () => new Response('<html>spa</html>', { status: 200 }) },
  }
})

function call(method: string, path: string, init: { body?: Uint8Array; headers?: Record<string, string>; ip?: string } = {}) {
  const headers = new Headers(init.headers)
  headers.set('cf-connecting-ip', init.ip ?? '10.0.0.1')
  return worker.fetch(new Request(ORIGIN + path, { method, headers, body: init.body }), env)
}

async function post(bytes: Uint8Array, ip?: string) {
  const res = await call('POST', API_BASE, { body: bytes, ip })
  return { res, json: (await res.json()) as { id: string; deleteToken: string; expiresAt: number; error?: string } }
}

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n)
  for (let i = 0; i < n; i += 1) b[i] = (i * 31 + 7) & 0xff
  return b
}

describe('POST → GET 왕복 (R2)', () => {
  it('올린 바이트가 한 바이트도 안 변해 돌아오고, 헤더 규약이 옛 서버와 같다', async () => {
    const bytes = randomBytes(5000)
    const { res, json } = await post(bytes)
    expect(res.status).toBe(201)
    expect(json.id).toMatch(/^[0-9A-Za-z]{10}$/)
    expect(json.expiresAt).toBe(clock + 180 * DAY_MS)
    expect(await keys()).toEqual([`${json.id}.bin`, `${json.id}.json`])

    const got = await call('GET', `${API_BASE}/${json.id}`)
    expect(got.status).toBe(200)
    expect(got.headers.get('cache-control')).toBe('no-store')
    expect(got.headers.get('x-content-type-options')).toBe('nosniff')
    expect(got.headers.get('content-type')).toBe('application/octet-stream')
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(bytes)
  })

  it('같은 id 를 동시에 열어도 둘 다 200', async () => {
    const { json } = await post(randomBytes(100))
    const [a, b] = await Promise.all([call('GET', `${API_BASE}/${json.id}`), call('GET', `${API_BASE}/${json.id}`)])
    expect([a.status, b.status]).toEqual([200, 200])
  })

  it('GET 이 lastAccessAt 을 밀어 만료를 미룬다', async () => {
    const { json } = await post(randomBytes(10))
    clock += 170 * DAY_MS
    expect((await call('GET', `${API_BASE}/${json.id}`)).status).toBe(200)
    clock += 170 * DAY_MS
    expect((await call('GET', `${API_BASE}/${json.id}`)).status).toBe(200)
  })
})

describe('상한과 만료 (R2)', () => {
  it('256 KiB 를 넘으면 413 이고 아무것도 저장하지 않는다', async () => {
    const { res, json } = await post(new Uint8Array(262145))
    expect(res.status).toBe(413)
    expect(json.error).toBe('too-large')
    expect(await keys()).toEqual([])
  })

  it('정확히 256 KiB 는 받는다', async () => {
    expect((await post(new Uint8Array(262144))).res.status).toBe(201)
  })

  it('TTL 이 지나면 404 이고 객체까지 사라진다', async () => {
    const { json } = await post(randomBytes(10))
    clock += 180 * DAY_MS
    const res = await call('GET', `${API_BASE}/${json.id}`)
    expect(res.status).toBe(404)
    expect(await keys()).toEqual([])
  })

  it('cron sweep 이 만료본과 유예 지난 고아 .bin 만 지운다', async () => {
    const old = await post(randomBytes(10))
    clock += 100 * DAY_MS
    const fresh = await post(randomBytes(10))
    await bucket.put('Orphan0001.bin', new Uint8Array([1]))
    clock += 90 * DAY_MS // old 는 190일, fresh 는 90일. 고아의 uploaded 는 실제 시각이라 유예를 넘긴 셈이다.
    await worker.scheduled({}, env)
    expect(await keys()).toEqual([`${fresh.json.id}.bin`, `${fresh.json.id}.json`])
    expect(old.json.id).not.toBe(fresh.json.id)
  })

  it('방금 올라온 고아 .bin 은 유예(1시간) 안이라 sweep 이 남긴다', async () => {
    await bucket.put('Orphan0002.bin', new Uint8Array([1]))
    clock = Date.now()
    await worker.scheduled({}, env)
    expect(await keys()).toEqual(['Orphan0002.bin'])
  })
})

describe('삭제 토큰 (R2)', () => {
  it('틀린 토큰·없는 토큰은 403, 맞는 토큰은 204 이고 그 뒤 GET 은 404', async () => {
    const { json } = await post(randomBytes(10))
    expect((await call('DELETE', `${API_BASE}/${json.id}`, { headers: { Authorization: 'Bearer nope' } })).status).toBe(403)
    expect((await call('DELETE', `${API_BASE}/${json.id}`)).status).toBe(403)
    const ok = await call('DELETE', `${API_BASE}/${json.id}`, { headers: { Authorization: `Bearer ${json.deleteToken}` } })
    expect(ok.status).toBe(204)
    expect(await ok.text()).toBe('')
    expect((await call('GET', `${API_BASE}/${json.id}`)).status).toBe(404)
    expect(await keys()).toEqual([])
  })

  it('토큰 원문은 R2 에 남지 않는다', async () => {
    const { json } = await post(randomBytes(10))
    const meta = await (await bucket.get(`${json.id}.json`))!.text()
    expect(meta).not.toContain(json.deleteToken)
  })
})

describe('속도 제한 키 — CF-Connecting-IP', () => {
  it('IP 마다 따로 세고, 한도를 넘으면 429 + Retry-After', async () => {
    for (let i = 0; i < 30; i += 1) expect((await post(randomBytes(1), '1.1.1.1')).res.status).toBe(201)
    const over = await post(randomBytes(1), '1.1.1.1')
    expect(over.res.status).toBe(429)
    expect(Number(over.res.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await post(randomBytes(1), '2.2.2.2')).res.status).toBe(201)
  })
})

describe('그 밖의 길', () => {
  it('OPTIONS 프리플라이트는 본문 없는 204', async () => {
    const res = await call('OPTIONS', API_BASE)
    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-methods')).toContain('DELETE')
  })

  it('healthz 가 R2 의 항목 수를 센다', async () => {
    await post(randomBytes(1))
    await post(randomBytes(1))
    const res = await call('GET', `${API_BASE}/healthz`)
    expect(await res.json()).toEqual({ ok: true, count: 2 })
  })

  it('/api/share 밖은 정적 자산(SPA)으로 넘긴다', async () => {
    const res = await call('GET', '/drill/abc')
    expect(await res.text()).toBe('<html>spa</html>')
  })
})

describe('옛 서버에서 옮긴 항목', () => {
  it('파일 저장소가 쓴 <id>.bin·<id>.json 을 바이트 그대로 R2 에 올리면 링크가 열리고 삭제 토큰도 산다', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'spin-share-mig-'))
    try {
      const fileApp = createApp({
        dataDir: dir, maxBytes: 262144, ttlDays: 180, allowedOrigins: '*',
        ratePostPerHour: 30, rateGetPerHour: 600, now: () => clock,
      })
      const bytes = Buffer.from(randomBytes(1500))
      const made = await fileApp.handle({ method: 'POST', path: API_BASE, headers: {}, body: bytes, ip: 'x' })
      const { id, deleteToken } = JSON.parse(made.body.toString('utf8')) as { id: string; deleteToken: string }

      // scripts/share-copy-to-r2.sh 가 하는 일: 파일 이름 = 키, 내용 = 그대로.
      for (const name of await readdir(dir)) await bucket.put(name, await readFile(join(dir, name)))

      const got = await call('GET', `${API_BASE}/${id}`)
      expect(got.status).toBe(200)
      expect(Buffer.from(await got.arrayBuffer()).equals(bytes)).toBe(true)
      const del = await call('DELETE', `${API_BASE}/${id}`, { headers: { Authorization: `Bearer ${deleteToken}` } })
      expect(del.status).toBe(204)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
