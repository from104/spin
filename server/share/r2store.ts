// 공유 링크 서버 — R2 저장소 (Cloudflare Worker 용)
//
// `store.ts`(파일 저장소)와 **같은 `ShareStore` 계약**을 R2 위에 세운다. app.ts 는 그대로 쓴다.
//
// ── 키 배치 = 파일 배치 ──────────────────────────────────────────────────────────────
// 항목 하나 = 객체 두 개, 이름까지 파일 저장소와 같다.
//   <id>.bin   AES-GCM 암호문 그대로
//   <id>.json  {createdAt, lastAccessAt, size, deleteHash}
// 그래서 옛 서버의 `/opt/spin-share/data/*` 를 **바이트 그대로** 같은 키로 올리면 기존 링크가
// 그대로 열린다(scripts/share-copy-to-r2.sh). 이 배치를 바꾸면 그 이전 경로가 깨진다.
//
// ── 파일 판과 다른 점 ────────────────────────────────────────────────────────────────
// - 임시 파일·rename 이 없다. R2 의 put 은 객체 단위로 원자적이라 반쪽 JSON 을 볼 창이 없다.
//   그래서 sweep 이 치울 `.tmp` 도 없다.
// - 고아 `.bin` 의 나이는 mtime 대신 R2 의 `uploaded` 로 잰다.
// - 동시 GET 둘이 lastAccessAt 을 같이 쓰면 나중 쓰기가 이긴다. 둘 다 "지금" 이라 결과가 같다.

import { ID_RE, newId } from './store.ts'
import type { ShareMeta, ShareStore } from './store.ts'

/** 고아 `.bin` 유예 — store.ts 의 ORPHAN_GRACE_MS 와 같은 값·같은 이유. */
const ORPHAN_GRACE_MS = 3_600_000

/**
 * 이 파일이 쓰는 R2 의 최소 모양. `@cloudflare/workers-types` 를 끌어오지 않으려고 직접 적는다
 * (Worker 런타임의 `R2Bucket`·miniflare 의 것이 둘 다 이 모양을 만족한다).
 */
export interface R2Like {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> } | null>
  head(key: string): Promise<{ uploaded: Date } | null>
  put(key: string, value: ArrayBuffer | ArrayBufferView | string, options?: unknown): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
  list(options?: { cursor?: string; limit?: number }): Promise<{
    objects: { key: string; uploaded: Date }[]
    truncated: boolean
    cursor?: string
  }>
}

function parseMeta(raw: string): ShareMeta | null {
  try {
    const p = JSON.parse(raw) as Partial<ShareMeta>
    if (
      typeof p.createdAt !== 'number' ||
      typeof p.lastAccessAt !== 'number' ||
      typeof p.size !== 'number' ||
      typeof p.deleteHash !== 'string'
    ) {
      return null
    }
    return { createdAt: p.createdAt, lastAccessAt: p.lastAccessAt, size: p.size, deleteHash: p.deleteHash }
  } catch {
    return null
  }
}

export function createR2Store(bucket: R2Like, ttlMs: number): ShareStore {
  function expired(meta: ShareMeta, now: number): boolean {
    if (ttlMs <= 0) return false
    return meta.lastAccessAt + ttlMs <= now
  }

  async function readMeta(id: string): Promise<ShareMeta | null> {
    const obj = await bucket.get(`${id}.json`)
    if (!obj) return null
    return parseMeta(await obj.text())
  }

  async function removeKeys(id: string): Promise<boolean> {
    const had = (await bucket.head(`${id}.bin`)) !== null || (await bucket.head(`${id}.json`)) !== null
    await bucket.delete([`${id}.bin`, `${id}.json`])
    return had
  }

  async function listAll(): Promise<{ key: string; uploaded: Date }[]> {
    const out: { key: string; uploaded: Date }[] = []
    let cursor: string | undefined
    for (;;) {
      const page = await bucket.list({ cursor, limit: 1000 })
      out.push(...page.objects.map((o) => ({ key: o.key, uploaded: o.uploaded })))
      if (!page.truncated) return out
      cursor = page.cursor
    }
  }

  return {
    async put(bytes, deleteHash, now) {
      let id = newId()
      for (let tries = 0; tries < 5; tries += 1) {
        if ((await bucket.head(`${id}.json`)) === null) break
        id = newId()
      }
      // 메타를 **나중에** — store.ts 와 같은 순서·같은 이유(중간에 죽으면 고아 .bin 만 남는다).
      await bucket.put(`${id}.bin`, bytes)
      const meta: ShareMeta = { createdAt: now, lastAccessAt: now, size: bytes.length, deleteHash }
      await bucket.put(`${id}.json`, JSON.stringify(meta))
      return id
    },

    async get(id, now) {
      if (!ID_RE.test(id)) return null
      const meta = await readMeta(id)
      if (!meta) return null
      if (expired(meta, now)) {
        await removeKeys(id)
        return null
      }
      const obj = await bucket.get(`${id}.bin`)
      if (!obj) {
        await removeKeys(id)
        return null
      }
      const bytes = Buffer.from(await obj.arrayBuffer())
      const next: ShareMeta = { ...meta, lastAccessAt: now }
      await bucket.put(`${id}.json`, JSON.stringify(next))
      return { bytes, meta: next }
    },

    async meta(id, now) {
      if (!ID_RE.test(id)) return null
      const meta = await readMeta(id)
      if (!meta) return null
      if (expired(meta, now)) {
        await removeKeys(id)
        return null
      }
      return meta
    },

    async remove(id) {
      if (!ID_RE.test(id)) return false
      return removeKeys(id)
    },

    async sweep(now) {
      const objects = await listAll()
      const metaIds = new Set(
        objects.filter((o) => o.key.endsWith('.json')).map((o) => o.key.slice(0, -'.json'.length)),
      )
      let dropped = 0
      for (const o of objects) {
        if (o.key.endsWith('.json')) {
          const id = o.key.slice(0, -'.json'.length)
          if (!ID_RE.test(id)) continue
          const meta = await readMeta(id)
          if (meta === null || expired(meta, now)) {
            await removeKeys(id)
            dropped += 1
          }
          continue
        }
        if (!o.key.endsWith('.bin')) continue
        const id = o.key.slice(0, -'.bin'.length)
        if (!ID_RE.test(id) || metaIds.has(id)) continue
        if (now - o.uploaded.getTime() < ORPHAN_GRACE_MS) continue
        await bucket.delete(o.key)
        dropped += 1
      }
      return dropped
    },

    async count() {
      const objects = await listAll()
      return objects.filter((o) => o.key.endsWith('.json') && ID_RE.test(o.key.slice(0, -'.json'.length))).length
    },
  }
}
