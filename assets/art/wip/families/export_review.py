from pathlib import Path
import json, shutil, re, sys
from PIL import Image, ImageOps, ImageDraw
root=Path(__file__).resolve().parents[4]
wip=root/'assets/art/wip/families'
out=root/'assets/art/portraits/family'
out.mkdir(parents=True,exist_ok=True)
data=json.loads((wip/'prompts-and-manifest.json').read_text())
requested=set(sys.argv[1:])
for a in data['assets']:
    target=wip/(a['id']+'-take-'+str(a['take'])+'.png')
    if not target.exists(): shutil.copy2(a['source'], target)
    a['output']=str(target.relative_to(root))
    pick=data['picks'].get(a['id'])
    selected=pick and pick['take']==a['take']
    a['status']='selected' if selected else 'alternate'
    if selected:
        final=out/(a['id']+'.png')
        if not final.exists():
            with Image.open(target) as im:
                assert abs(im.width/im.height-.8)<.02, (target,im.size)
                if im.mode=='RGBA': assert im.getchannel('A').getextrema()==(255,255)
                im.convert('RGB').resize((768,960),Image.Resampling.LANCZOS).save(final)
        a['final']=str(final.relative_to(root))
        a['review']=pick['review']
groups={}
for id in data['picks']:
    group=id.split('-')[0]
    groups.setdefault(group,[]).append(id)
for group,ids in groups.items():
    if requested and group not in requested: continue
    lord=root/'assets/art/portraits'/((group if group not in ('old','lesser') else 'player')+'.png')
    entries=[('lord',lord)]+([('player-f',root/'assets/art/portraits/player-f.png')] if group=='player' else [])+[(id,out/(id+'.png')) for id in ids]
    canvas=Image.new('RGB',(len(entries)*220,420),'#e6d4a6')
    draw=ImageDraw.Draw(canvas)
    for n,(id,p) in enumerate(entries):
        im=Image.open(p).convert('RGB')
        x=n*220+10
        draw.text((x,8),id,fill='#2b1d0e')
        canvas.paste(im.resize((192,240)),(x,30))
        thumb=im.resize((32,40),Image.Resampling.LANCZOS)
        canvas.paste(thumb,(x,282))
        canvas.paste(thumb.resize((64,80),Image.Resampling.NEAREST),(x+42,282))
        canvas.paste(ImageOps.mirror(im).resize((96,120)),(x+112,282))
    canvas.save(wip/(group+'-review.png'))
checks=[]
for id in data['picks']:
    p=out/(id+'.png')
    with Image.open(p) as im:
        checks.append({'id':id,'dimensions':list(im.size),'opaque':im.mode=='RGB','file':str(p.relative_to(root))})
assert all(c['dimensions']==[768,960] and c['opaque'] for c in checks)
(wip/'export-checks.json').write_text(json.dumps({'count':len(checks),'expected':54,'checks':checks},indent=2)+'\n')
(wip/'prompts-and-manifest.json').write_text(json.dumps(data,indent=2)+'\n')
html=['<!doctype html><meta charset="utf-8"><title>RTS family portraits</title><style>body{background:#f3e8c9;color:#2b1d0e;font:16px system-ui;margin:28px}img{max-width:100%}section{margin:2em 0}.takes{display:flex;gap:12px}.takes img{width:192px}.mirror{transform:scaleX(-1)}</style><h1>RTS family portraits</h1><p>Selected portraits, original lord references, 32×40 previews and mirrored views. All 54 portraits and 110 original takes are retained below. <a href="all-54-portraits.jpg">All portraits</a> · <a href="in-game-families.png">In-game view</a> · <a href="DELIVERY.md">Delivery and checks</a> · <a href="prompts-and-manifest.json">Exact prompts and picks</a>.</p>']
for group,ids in groups.items():
    html.append('<section><h2>'+group.title()+'</h2><img src="'+group+'-review.png">')
    for id in ids:
        html.append('<h3>'+id+' · selected take '+str(data['picks'][id]['take'])+'</h3><p>'+data['picks'][id]['review']+'</p><div class="takes">')
        for a in data['assets']:
            if a['id']==id: html.append('<figure><img src="'+Path(a['output']).name+'"><figcaption>Take '+str(a['take'])+'</figcaption></figure>')
        html.append('</div>')
    html.append('</section>')
(wip/'review.html').write_text('\n'.join(html))
print(json.dumps({'exported':len(checks),'groups':list(groups)}))

all_groups={}
for a in data['assets']: all_groups.setdefault(a['id'].split('-')[0],[]).append(a)
for group,assets in all_groups.items():
    if requested and group not in requested: continue
    assets.sort(key=lambda a:(a['id'],a['take']))
    canvas=Image.new('RGB',(880,350*((len(assets)+3)//4)),'#e6d4a6')
    draw=ImageDraw.Draw(canvas)
    for n,a in enumerate(assets):
        x=(n%4)*220+10; y=(n//4)*350
        draw.text((x,y+8),a['id']+' take '+str(a['take']),fill='#2b1d0e')
        im=Image.open(root/a['output']).convert('RGB')
        canvas.paste(im.resize((208,260)),(x,y+30))
        canvas.paste(im.resize((32,40)),(x,y+298))
    canvas.save(wip/(group+'-takes.jpg'),quality=90)

realm=root/'src/world/realm.js'
s=realm.read_text()
registered=sorted(data['picks'])
s=re.sub(r'export const FAMILY_PORTRAITS = new Set\(\[[\s\S]*?\]\);', "export const FAMILY_PORTRAITS = new Set([\n"+''.join("  'family/"+id+"',\n" for id in registered)+']);', s)
realm.write_text(s)
