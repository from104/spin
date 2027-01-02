// spin.atit.app — Cloudflare Worker 입구
//
// 한 Worker 가 두 가지를 한다.
//   1. 정적 앱(`dist/`) — Workers Static Assets 가 직접 낸다. SPA 폴백도 거기서(wrangler.jsonc
//      `not_found_handling`). 이 코드는 정적 요청을 **보지 않는다**(`run_worker_first` 가 `/api/*` 만).
//   2. 공유 링크 `/api/share/*` — 옛 Node 서버(server/share)의 app.ts 를 그대로 쓰고, 저장소만
//      R2 판(r2store.ts)으로 바꿔 끼운다. 응답 규약·오류 코드·id 형식이 옛 서버와 한 글자도 안 다르다.
//
// ── 속도 제한은 근사다 ───────────────────────────────────────────────────────────────
// ratelimit.ts 의 토큰 버킷은 메모리에 산다. Worker 는 isolate 가 여럿이고 수시로 갈아 끼워져서
// 한도가 "isolate 하나당" 이 된다(옛 서버는 프로세스 하나라 정확했다). 남용이 실제로 보이면
// Workers Rate Limiting 바인딩이나 WAF 규칙으로 옮긴다 — 지금은 링크 4개짜리 기능이라 값이 작다.
//
// ── 만료 청소 ────────────────────────────────────────────────────────────────────────
// 옛 서버의 setInterval 대신 Cron Trigger(wrangler.jsonc `triggers.crons`)가 sweep 을 부른다.
// 만료 판정 자체는 GET·DELETE 때마다 그 자리에서도 하므로 청소가 늦어도 만료본이 새지 않는다.

import { createApp, API_BASE } from '../share/app.ts'
import type { ShareApp, ShareConfig } from '../share/app.ts'
import { createR2Store } from '../share/r2store.ts'
import type { R2Like } from '../share/r2store.ts'

export interface Env {
  SHARE_BUCKET: R2Like
  ASSETS?: { fetch(req: Request): Promise<Response> }
  SHARE_MAX_BYTES?: string
  SHARE_TTL_DAYS?: string
  SHARE_ALLOWED_ORIGINS?: string
  SHARE_RATE_POST?: string
  SHARE_RATE_GET?: string
}

const DAY_MS = 86_400_000

function num(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return raw !== undefined && raw !== '' && Number.isFinite(n) ? n : fallback
}

export function configFromEnv(env: Env, now?: () => number): ShareConfig {
  const ttlDays = num(env.SHARE_TTL_DAYS, 180)
  return {
    dataDir: '',
    store: createR2Store(env.SHARE_BUCKET, ttlDays * DAY_MS),
    maxBytes: num(env.SHARE_MAX_BYTES, 262144),
    ttlDays,
    allowedOrigins: env.SHARE_ALLOWED_ORIGINS ?? '*',
    ratePostPerHour: num(env.SHARE_RATE_POST, 30),
    rateGetPerHour: num(env.SHARE_RATE_GET, 600),
    now,
  }
}

/**
 * 본문을 상한 + 1 바이트까지만 읽는다. 넘으면 거기서 끊는다 — app.ts 는 `length > maxBytes` 만
 * 보고 413 을 내므로 "넘었다" 는 사실만 남기면 된다(index.ts 와 같은 방식).
 */
async function readCapped(request: Request, maxBytes: number): Promise<Buffer> {
  if (!request.body) return Buffer.alloc(0)
  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) {
    await request.body.cancel()
    return Buffer.alloc(maxBytes + 1)
  }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      break
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)))
}

/** Worker 한 벌. 테스트가 시계를 넣으려고 공장으로 뺐다. app 은 isolate 하나에 하나 — 속도 버킷이 거기 산다. */
export function createShareWorker(opts: { now?: () => number } = {}) {
  let app: ShareApp | null = null
  let maxBytes = 262144
  function appFor(env: Env): ShareApp {
    if (!app) {
      const config = configFromEnv(env, opts.now)
      maxBytes = config.maxBytes
      app = createApp(config)
    }
    return app
  }

  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url)
      if (url.pathname === API_BASE || url.pathname.startsWith(`${API_BASE}/`)) {
        const a = appFor(env)
        const headers: Record<string, string> = {}
        request.headers.forEach((v, k) => {
          headers[k] = v
        })
        const res = await a.handle({
          method: request.method,
          path: url.pathname,
          headers,
          body: await readCapped(request, maxBytes),
          // Cloudflare 가 넣는 헤더라 클라이언트가 위조할 수 없다(옛 서버의 XFF 마지막 칸에 해당).
          ip: request.headers.get('cf-connecting-ip') ?? 'unknown',
        })
        const noBody = res.status === 204 || res.status === 304
        return new Response(noBody ? null : res.body, { status: res.status, headers: res.headers })
      }
      if (env.ASSETS) return env.ASSETS.fetch(request)
      return new Response('{"error":"not-found"}', {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      })
    },

    async scheduled(_event: unknown, env: Env): Promise<void> {
      await appFor(env).sweep()
    },
  }
}

export default createShareWorker()
