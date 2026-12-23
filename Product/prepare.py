#!/usr/bin/env python3
from pathlib import Path
import subprocess,sys,shutil,os
root=Path(__file__).resolve().parent
os.chdir(root)
out=Path('Build/Pages')
if out.exists():shutil.rmtree(out)
out.mkdir(exist_ok=True,parents=True)
subprocess.run([sys.executable,'Content/compile.py'],check=True)
for f in Path('UI').glob('*'):
    if f.suffix=='.html':
        source=f.read_text().replace('@@RADIO@@',Path('UI/radio.svg').read_text())
        (out/f.name).write_text(source)
    elif f.suffix in ('.js','.css','.svg'):shutil.copyfile(f,out/f.name)
for image in ('assistant-still','visitors','amiya-portrait',*(f'contacts{i}' for i in range(6))):
    assert Path('Art/'+image+'.png').stat().st_size>100000
    shutil.copyfile('Art/'+image+'.png',out/(image+'.png'))
for period in ('morning','forenoon','afternoon','evening','night'):
    src=Path('Art/scene-'+period+'.jpg')
    assert src.stat().st_size>100000
    shutil.copyfile(src,out/src.name)


assert all(k in (out/'shared.css').read_text() for k in ['.splitPane{display:grid','.liveClock','.personRow','.jobGrid','.readingPane','.sheetBody'])
assert 'href="shared.css"' in (out/'desk.html').read_text()

shutil.copyfile(root.parent/'Web/horizon.svg',out/'horizon.svg')
