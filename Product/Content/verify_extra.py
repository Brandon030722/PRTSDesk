"""Create five additional entries from the same verified CN snapshot used for the design book."""
import json, re, hashlib, sys
from pathlib import Path
from html import unescape
from urllib.parse import unquote
p=Path(sys.argv[1])
here=Path(__file__).absolute().parent
rev=json.loads((here.parent.parent/'Design/sources.json').read_text())
for name,sum1 in rev['sha256'].items():
    assert hashlib.sha256((p/name).read_bytes()).hexdigest()==sum1
names={x['name'] for x in json.loads((here.parent.parent/'Design/index.json').read_text())}
c=json.load(open(p/'character_table.json'))
groups={k:ls for ls in json.load(open(p/'char_meta_table.json'))['spCharGroups'].values() for k in ls}
h=json.load(open(p/'handbook_info_table.json'))['handbookDict']
nav=unescape((p/'nav.html').read_text())
data=[]
for i,n in enumerate('但书 海蒂 稀音 夜半 晓歌'.split()):
    k,v=next((k,v) for k,v in c.items() if v['name']==n and not v['isNotObtainable'] and k in h and groups.get(k,[k])==[k] and n not in names)
    url=re.findall('<a [^>]*href="(/w/[^"]+)"[^>]*title="'+re.escape(n)+'"',nav)[0]
    assert unquote(url)=='/w/'+n
    job=dict(zip('PIONEER WARRIOR TANK SNIPER CASTER MEDIC SUPPORT SPECIAL'.split(),'先锋 近卫 重装 狙击 术师 医疗 辅助 特种'.split()))[v['profession']]
    assert any(x['storyTitle']=='客观履历' for x in h[k]['storyTextAudio'])
    data.append(dict(no=201+i,name=n,eng=v['appellation'],code=v['displayNumber'],id=k,job=job,star=int(v['rarity'][-1]),alt=[],peak=int(v['rarity'][-1]),source='https://prts.wiki'+url,poll=[]))
(here/'additions.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('5 unique contact profiles verified',rev['rev'])
