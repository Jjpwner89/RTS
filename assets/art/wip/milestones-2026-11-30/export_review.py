from pathlib import Path
from PIL import Image,ImageDraw
import json,html
w=Path(__file__).resolve().parent;root=w.parents[3]
mp=w/'prompts-and-manifest.json';d=json.loads(mp.read_text())
assets=[]
for p in sorted((w/'take-records').glob('*.json')):assets.extend(json.loads(p.read_text()))
assets.sort(key=lambda a:(a['order'],a['take']))
d['assets']=assets
for a in assets:
 pick=d['picks'].get(a['id']);a['status']='selected' if pick and pick['take']==a['take'] else ('rejected' if a['id']+':'+str(a['take']) in d.get('rejected_takes',{}) else 'alternate')
 if a['status']=='selected':
  final=root/a['final'];final.parent.mkdir(parents=True,exist_ok=True)
  with Image.open(root/a['output']) as im:
   assert abs(im.width/im.height-16/9)<.025
   if im.mode=='RGBA':assert im.getchannel('A').getextrema()==(255,255)
   im.convert('RGB').resize((640,360),Image.Resampling.LANCZOS).save(final)
  a['review']=pick['review']
ids=list(dict.fromkeys(a['id'] for a in assets))
for id in ids:
 takes=[a for a in assets if a['id']==id]
 sheet=Image.new('RGB',(660*len(takes),610),'#e5d6b5');dr=ImageDraw.Draw(sheet)
 for n,a in enumerate(takes):
  x=n*660+10;dr.text((x,8),id+' - take '+str(a['take']),fill='#30291f')
  im=Image.open(root/a['output']).convert('RGB')
  sheet.paste(im.resize((640,360),Image.Resampling.LANCZOS),(x,28))
  sheet.paste(im.resize((320,180),Image.Resampling.LANCZOS),(x,410))
 sheet.save(w/(id+'-review.jpg'),quality=94)
selected=[a for a in assets if a['status']=='selected']
if selected:
 sheet=Image.new('RGB',(680,220*((len(selected)+1)//2)),'#e5d6b5');dr=ImageDraw.Draw(sheet)
 for n,a in enumerate(selected):
  x=n%2*340+10;y=n//2*220;dr.text((x,y+8),str(a['order'])+'. '+a['id'],fill='#30291f')
  im=Image.open(root/a['final']);sheet.paste(im.resize((320,180),Image.Resampling.LANCZOS),(x,y+30))
 sheet.save(w/'overview.jpg',quality=94)
lines=['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Milestone paintings</title><style>body{font:16px system-ui;background:#e9dfc8;color:#30291f;margin:28px;max-width:1320px}img{max-width:100%;height:auto}p{max-width:900px}h2{margin-top:40px}a{color:#334f63}.takes{display:flex;gap:16px;flex-wrap:wrap}.takes img{width:480px}figure{margin:0}</style><h1>Milestones</h1><p>Section 10.6, rewritten November 30, 2026. Fourteen sober milestone paintings in table order, each opaque 640×360. <a href="prompts-and-manifest.json">Exact prompts and selection notes</a> · <a href="INTEGRATION.md">Integration notes</a></p><p>'+html.escape(d['tone_rule'])+'</p>']
if selected:lines.append('<p><a href="overview.jpg">Selected paintings at half size</a> · <a href="notice-preview.png">Notice-card preview</a></p><img src="overview.jpg" alt="Selected milestone paintings in brief order">')
for id in ids:
 takes=[a for a in assets if a['id']==id];a=takes[0]
 lines.append('<h2>'+str(a['order'])+'. '+html.escape(a['title'])+'</h2><p>'+html.escape(a.get('scene',a['brief']))+'</p>')
 if id in d['picks']:
  lines.append('<img src="../../moments/'+id+'.png" alt="'+html.escape(a['title'])+'"><p>'+html.escape(d['picks'][id]['review'])+'</p>')
 lines.append('<details><summary>Original takes and half-size comparisons</summary><img src="'+id+'-review.jpg"><div class="takes">')
 for a in takes:lines.append('<figure><a href="'+Path(a['output']).relative_to(w.relative_to(root)).as_posix()+'"><img loading="lazy" src="'+Path(a['output']).relative_to(w.relative_to(root)).as_posix()+'"></a><figcaption>Take '+str(a['take'])+(' — '+d['rejected_takes'][a['id']+':'+str(a['take'])] if a['status']=='rejected' else '')+'</figcaption></figure>')
 lines.append('</div></details>')
(w/'review.html').write_text('\n'.join(lines)+'\n')
mp.write_text(json.dumps(d,indent=2)+'\n')
print(json.dumps({'takes':len(assets),'selected':len(selected)}))
