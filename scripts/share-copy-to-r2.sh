#!/usr/bin/env bash
# 옛 공유 링크(AWS /opt/spin-share/data)를 Cloudflare R2 버킷 spin-share 로 바이트 그대로 옮긴다.
#
# 파일 이름 = R2 키(<id>.bin·<id>.json). server/share/r2store.ts 가 같은 배치를 읽으므로
# 옮긴 뒤에도 기존 링크(#열쇠 포함)가 그대로 열린다. 서버 쪽은 읽기만 한다(tar 로 묶어 받기).
#
# 쓰는 법 (fish 에서는 bash -c '…' 로 감싼다):
#   bash scripts/share-copy-to-r2.sh fetch            # 1) AWS 에서 받아 ~/backup/spin-share-<날짜>/ 에 둔다
#   bash scripts/share-copy-to-r2.sh upload <폴더>     # 2) 그 폴더의 .bin·.json 을 R2 에 올린다(wrangler login 필요)
#   bash scripts/share-copy-to-r2.sh check <id>       # 3) 미리보기 Worker 의 healthz 와 그 id 의 GET 을 본다
#
# upload 는 기본으로 **원격 R2**(--remote)에 쓴다. 로컬 개발 저장소에 넣어 보려면 SHARE_R2_LOCAL=1.
set -euo pipefail

cd "$(dirname "$0")/.."
BUCKET="${SHARE_R2_BUCKET:-spin-share}"

case "${1:-}" in
  fetch)
    set -a; . ./.env.deploy; set +a
    out="$HOME/backup/spin-share-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$out"
    ssh -i "$SPIN_AWS_PEM" "$SPIN_AWS_USER@$SPIN_AWS_HOST" 'tar -C /opt/spin-share/data -cf - .' | tar -C "$out" -xf -
    echo "받음: $out"
    ls -la "$out"
    ;;
  upload)
    dir="${2:?폴더를 주세요(fetch 가 알려 준 경로)}"
    where=(--remote)
    [ "${SHARE_R2_LOCAL:-0}" = "1" ] && where=(--local)
    n=0
    for f in "$dir"/*.bin "$dir"/*.json; do
      [ -e "$f" ] || continue
      name="$(basename "$f")"
      [[ "$name" =~ ^[0-9A-Za-z]{10}\.(bin|json)$ ]] || { echo "건너뜀: $name"; continue; }
      npx wrangler r2 object put "$BUCKET/$name" --file "$f" "${where[@]}"
      n=$((n + 1))
    done
    echo "올림: ${n}개 → r2://$BUCKET"
    ;;
  check)
    base="${SHARE_CHECK_BASE:?미리보기 주소를 SHARE_CHECK_BASE 에 주세요(예: https://spin.<계정>.workers.dev)}"
    curl -fsS "$base/api/share/healthz"; echo
    if [ -n "${2:-}" ]; then
      curl -s -o /dev/null -w "GET $2 → %{http_code} (%{size_download} B)\n" "$base/api/share/$2"
    fi
    ;;
  *)
    sed -n '2,13p' "$0"
    exit 1
    ;;
esac
