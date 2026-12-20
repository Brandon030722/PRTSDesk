from pathlib import Path
import json,collections
root=Path(__file__).resolve().parent.parent
source=root.parent/'Design'
def rows(paths,number):
    result=[]
    for path in paths:
        for line in path.read_text().splitlines():
            if not line or line.startswith('#'):continue
            v=list(map(str.strip,line.split('|')))
            assert len(v)==number and all(v),(path.name,line,len(v))
            result.append(v)
    return result
contacts=json.loads((source/'index.json').read_text())
items=rows(sorted(source.glob('group?.txt')),8)
assert len(contacts)==len(items)==len({v[0] for v in items})==200
chapters={'魔王':'访问记录','凯尔希':'历史录音','国度':'监看纪要','Mon3tr':'独立篇章','塔露拉':'独立篇章'}
contacts+=json.loads((root/'Content/additions.json').read_text())
items+=rows([root/'Content/additions.txt'],8)
assert len(contacts)==len(items)==len({v['id'] for v in contacts})==len({v[0] for v in items})==205
assert not {a['name'] for c in contacts for a in c['alt']} & {c['name'] for c in contacts}
for c,r in zip(contacts,items):
    assert c['name']==r[0]
    c.update(dict(zip('bio task intro voice act joined away'.split(),r[1:])))
    if c['name'] in chapters:c['chapter']=chapters[c['name']]
    if c['name'] in ('幽灵鲨','苇草'):c['stage']=c['alt'][0]['name']
    c['alias']=[a['name'] for a in c['alt']]
    del c['alt']
directions=rows([root/'Content/voices.txt'],2)
voices=dict(directions)
assert len(voices)==len(directions)==len(set(voices.values()))==200
assert set(voices)=={c['name'] for c in contacts if not c.get('chapter')}
for c in contacts:
    if not c.get('chapter'):c['diction']=voices[c['name']]
tasks='生活后勤 外勤调度 医疗协作 物资核签 工程检修 情报校读 新人带教 夜间巡舰'.split()
by_name={c['name']:c for c in contacts}
edits=rows([root/'Content/letters.txt'],3)
assert len({(name,key) for name,key,_ in edits})==len(edits)
for name,key,line in edits:
    assert key in ('intro','voice','act','joined','away')
    by_name[name][key]=line
stories=[]
labels='choice progress end object echo'.split()
for task,place,title,desc,*data in rows([root/'Content/stories.txt'],14):
    assert task in tasks
    stories.append(dict(task=task,place=place,title=title,desc=desc,options=[dict(zip(labels,data[n:n+5])) for n in [0,5]]))
assert set(collections.Counter(s['task'] for s in stories).values())=={len(stories)//len(tasks)}
assist=rows([root/'Content/partners.txt'],3)
assert len(assist)==len(stories)
assert len(set(t for row in assist for t in row[1:]))==len(stories)*2
for (title,one,two),sc in zip(assist,stories):
    assert title==sc['title']
    for k,text in enumerate([one,two]):sc['options'][k]['assist']=text
side=rows([root/'Content/side.txt'],6)
assert len(side)==len(stories)
for (title,*text),sc in zip(side,stories):
    assert title==sc['title']
    sc['side']=dict(zip(['intro','voice','act','joined','away'],text))
extras={}
for name,ask,reply,further,last,back in rows([root/'Content/extra.txt'],6):
    assert any(c['name']==name for c in contacts) and name not in extras
    extras[name]=dict(ask=ask,reply=reply,further=further,last=last,back=back)
assert set(extras)=={c["name"] for c in contacts}
for key in ('ask','reply','further','last','back'):
    assert len({item[key] for item in extras.values()})==len(contacts),key
returns={}
for name,*rest in rows([root/'Content/returns.txt',root/'Content/more.txt'],11):
    assert name in extras and name not in returns
    returns[name]=dict(zip(['intro','voice','act','joined','away'],rest[:5]))
    returns[name]['extra']=dict(zip(['ask','reply','further','last','back'],rest[5:]))
assert set(returns)=={c['name'] for c in contacts if not c.get('chapter') and c['name']!='阿米娅'}
for key in ['intro','voice','act','joined','away']:
    assert len({v[key] for v in returns.values()})==len(returns), key
for key in ['ask','reply','further','last','back']:
    assert len({v['extra'][key] for v in returns.values()})==len(returns), key
delayed=rows([root/'Content/late.txt'],3)
assert len(delayed)==len(voices) and {r[0] for r in delayed}==set(voices)
assert len({line for r in delayed for line in r[1:] if line!='-'})==len(voices)+len(returns)
for name,first,again in delayed:
    by_name[name]['lateReply']=first
    assert (name in returns)==(again!='-')
    if name in returns:returns[name]['lateReply']=again
episodes=[]
for raw in (root/'Content/episodes.txt').read_text().splitlines():
    if '|' not in raw:episodes.append([raw,[]])
    else:
        row=raw.split('|')
        assert len(row)==(6 if not episodes[-1][1] else 7),row
        assert all(n in voices for n in row[0].split('/'))
        episodes[-1][1].append(row)
assert len(episodes)==8 and all(len(ls)==4 for _,ls in episodes)
duets=rows([root/'Content/duets.txt'],6)
pairs=[r[0].split('/') for r in duets]
assert all(len(pair)==2 for pair in pairs)
assert sorted(n for pair in pairs for n in pair)==sorted(voices)
assert len({line for r in duets for line in r[2:4]})==len(voices)
out='const episodes='+json.dumps(episodes,ensure_ascii=False)+';\n'
out+='const duets='+json.dumps(duets,ensure_ascii=False)+';\n'
out+='const crew='+json.dumps(contacts,ensure_ascii=False,separators=(',',':'))+';\nconst jobs='+json.dumps(tasks,ensure_ascii=False)+';\nconst stories='+json.dumps(stories,ensure_ascii=False)+';\nconst extras='+json.dumps(extras,ensure_ascii=False)+';\n'
out+='const encore='+json.dumps(returns,ensure_ascii=False,separators=(',',':'))+';\n'
(root/'UI/catalog.js').write_text('// Generated from Design and Product/Content. Edit the source files.\n'+out)
print(len(contacts),'contacts,',len(stories),'duties,',len(extras),'longer correspondence,',len(returns),'follow-up stories')
