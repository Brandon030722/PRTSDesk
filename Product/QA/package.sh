#!/bin/bash
# Local package only. Keep a previous package until an explicit replacement is chosen.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract CFBundleShortVersionString raw Info.plist)
bundle='Build/博士值班室.app'
archive="../博士值班室-$version-macOS-arm64.zip"
if [[ -e "$archive" || -L "$archive" ]]; then
  printf '安装包已经存在，请先保留这一版。\n' >&2
  exit 1
fi
test -d 'Build/值班室验收.app'
./build.sh
app="$bundle/Contents"
plutil -lint "$app/Info.plist"
test "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" = studio.prtsdesk.local
test "$(plutil -extract CFBundleShortVersionString raw "$app/Info.plist")" = "$version"
codesign --verify --deep --strict -vv "$bundle"
file "$app/MacOS/PRTSDesk"
if strings "$app/MacOS/PRTSDesk" | grep -E 'fixed edge|--short-live|--loopback|--encores'; then
  echo '验收代码意外进入正式包' >&2; exit 1
fi
diff -rq Build/Pages "$app/Resources/Pages"
diff -rq Build/值班室验收.app/Contents/Resources/Pages "$app/Resources/Pages"
python3 - <<'PY'
from pathlib import Path
import re
app=Path('Build/博士值班室.app/Contents')
files={str(p.relative_to(app)) for p in app.rglob('*') if p.is_file()}
ui={p.name for p in Path('UI').iterdir() if p.suffix in {'.html','.css','.js','.svg'}}
expected={'MacOS/PRTSDesk','_CodeSignature/CodeResources','Info.plist','Resources/PRTSDesk.icns'}
expected.update('Resources/Pages/'+n for n in (ui|{'horizon.svg','assistant-still.png','visitors.png','amiya-portrait.png',*(f'scene-{k}.jpg' for k in ('morning','forenoon','afternoon','evening','night')),*(f'contacts{i}.png' for i in range(6))}))
assert files==expected, files.symmetric_difference(expected)
for p in (app/'Resources/Pages').iterdir():
    if p.suffix in {'.png','.jpg'}:continue
    s=p.read_text()
    assert not re.search(r'(?:/Users/|-----BEGIN \w+ PRIVATE KEY|sk-[a-zA-Z0-9_\-]{32,})',s),p.name
    if p.suffix=='.html':assert 'connect-src' in s or "default-src 'none'" in s
print('Page resources match QA. Approved files',len(files))
PY
du -h -d 0 "$bundle"
work=$(mktemp -d Build/Package-XXXXXX)
ditto -c -k --sequesterRsrc --keepParent "$bundle" "$work/apple.zip"
python3 QA/portableZip.py "$work/apple.zip" "$work/desk.zip"
ditto -x -k "$work/desk.zip" "$work/verified"
codesign --verify --deep --strict -vv "$work/verified/博士值班室.app"
diff -rq "$bundle" "$work/verified/博士值班室.app"
mv -n "$work/desk.zip" "$archive"
echo "zip matched · $version"
shasum -a 256 "$archive"
du -h "$archive"
printf '原始归档和解压校验副本保存在 %s\n' "$work"
