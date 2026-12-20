#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -d Review || mkdir Review
run="$(mktemp -d Review/QA-XXXXXX)"
printf '新一轮验收记录保存在 %s\n' "$run"
check() {
  name="$1"; shift
  if "$@" >"$run/$name.log" 2>&1; then
    printf 'PASS %s\n' "$name"
  else
    printf 'FAIL %s\n' "$name"
    tail -25 "$run/$name.log"
    exit 1
  fi
}
case "${1:-all}" in
 web|app|all) ;;
 *) echo '用法：QA/regression.sh [web|app|all]'; exit 2 ;;
esac
if [[ "${1:-all}" != app ]]; then
  check prepare python3 prepare.py
  check trial-page python3 Trial/build.py
  for name in onboarding guide affection free-memory relationship workspace150 memory memory-panel branches continuity life life-panel engine story chat chat-layout story-panel voices partners endurance contacts clockface binder longdesk field interactions walk news hud postmark antennae trial office knock; do
    check "web-$name" node "QA/$name.cjs"
  done
  check webkit-build swiftc -warnings-as-errors -parse-as-library QA/TrialWebkit.swift -o Build/check-trial
  check webkit-trial Build/check-trial
fi
if [[ "${1:-all}" != web ]]; then
  check build-qa ./build.sh --qa
  for name in full input office letters;do check "mac-$name" QA/run.sh "--$name";done
  check mac-encores QA/run.sh --letters --encores
  for name in book history motion;do check "mac-$name" QA/run.sh "--$name";done
  check mac-service node QA/local-service.cjs
fi
printf '%s\n' "完整日志保存在 $run"
