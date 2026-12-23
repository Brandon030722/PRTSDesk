"""Build a self-contained rehearsal from the same UI and clock, without persistence or I/O."""
from pathlib import Path
import base64,re,json
images={}
base=Path(__file__).resolve().parent
pages=base.parent/'Build/Pages'
def read(p):
    return (pages/p).read_text()
def encode(b):
    return base64.b64encode(b).decode()
def url(p):
    if p.endswith(('.png','.jpg')):
        images[p]=encode((pages/p).read_bytes())
        return '__LOCAL_IMAGE_'+p+'__'
    kind='image/svg+xml' if p.endswith('.svg') else 'image/png'
    return f'data:{kind};base64,'+encode((pages/p).read_bytes())
def script(js):
    return re.sub(r'</script',lambda _:'<\\/script',js,flags=re.I)
def embed(name):
    page=read(name+'.html').replace("img-src 'self' data:", "img-src data: blob:").replace("script-src 'self'", "script-src 'unsafe-inline'")
    if name=='hud':
        page=page.replace('src="amiya-portrait.png"','src="'+url('amiya-portrait.png')+'"')
    if name=='office':
        page=page.replace('src="assistant-still.png"','src="'+url('assistant-still.png')+'"')
    def style(m):
        css=read(m[1])
        css=re.sub(r'url\(([\w.-]+\.(?:svg|png|jpg))\)',lambda a:'url('+url(a[1])+')',css)
        return '<style>'+css+'</style>'
    def inline(m):
        source=read(m[1])
        if m[1]=='office.js':
            source=source.replace('window.webkit?.messageHandlers?.desk?.postMessage(body)', "parent.arrived('office',body)")
        if m[1]=='hud.js':
            source=source.replace('window.webkit?.messageHandlers?.desk?.postMessage(body) ?? undefined',"parent.arrived('radio',body)")
        if m[1]=='fold.js':
            source=source.replace('window.webkit?.messageHandlers?.desk?.postMessage({',"parent.arrived('radio',{")
        if m[1]=='desk.js':
            source=source.replace("if(window.webkit?.messageHandlers?.desk)return webkit.messageHandlers.desk.postMessage(payload);if(window.testBridge)window.testBridge(payload)","queueMicrotask(()=>parent.arrived('desk',payload))")
        return '<script>'+script(source)+'</script>'
    page=re.sub(r'<link rel="stylesheet" href="([^"]+)">',style,page)
    page=re.sub(r'<script src="([^"]+)"></script>',inline,page)
    assert not re.search(r'<script src=|<link rel=',page) and 'parent.arrived(' in page
    return encode(page.encode())
styles=(base/'trial.css').read_text().replace('@@SHIP@@',url('horizon.svg'))
logic='\n'.join(read(n+'.js') for n in ('catalog','assistant','life','domain'))
trial=(base/'app.js').read_text().replace('@@LOFT@@',embed('office')).replace('@@HUD@@',embed('hud')).replace('@@DESK@@',embed('desk'))
trial=trial.replace('@@PNG_DATA@@',json.dumps(images))
result=(base/'index.html').read_text().replace('@@CSS@@',styles).replace('@@BASE@@',script(logic)).replace('@@APP@@',script(trial))
assert '@@' not in result
out=base.parent.parent/'博士值班室 · 桌角体验.html'
out.write_text(result)
print(out.name,round(len(result.encode())/1024/1024,1),'MB')
