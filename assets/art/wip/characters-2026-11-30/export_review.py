
from pathlib import Path
import json, shutil, html
from PIL import Image, ImageOps, ImageDraw
root=Path(__file__).resolve().parents[4]
wip=Path(__file__).resolve().parent
mp=wip/'prompts-and-manifest.json'
d=json.loads(mp.read_text())
for a in d['assets']:
 target=wip/(a['id']+'-take-'+str(a['take'])+'.png')
 if not target.exists():shutil.copy2(a['source'],target)
 a['output']=str(target.relative_to(root))
 pick=d['picks'].get(a['id'])
 selected=bool(pick and pick['take']==a['take'])
 a['status']='selected' if selected else 'alternate'
 if selected:
  final=root/a['final'];final.parent.mkdir(parents=True,exist_ok=True)
  with Image.open(target) as im:
   assert abs(im.width/im.height-a['size'][0]/a['size'][1])<.025
   if im.mode=='RGBA':assert im.getchannel('A').getextrema()==(255,255)
   im.convert('RGB').resize(tuple(a['size']),Image.Resampling.LANCZOS).save(final)
  a['review']=pick['review']
checks=[]
groups={}
for id,pick in d['picks'].items():
 a=next(a for a in d['assets'] if a['id']==id and a['take']==pick['take'])
 with Image.open(root/a['final']) as im:
  assert list(im.size)==a['size'] and im.mode=='RGB'
  checks.append({'id':id,'file':a['final'],'size':list(im.size),'opaque':True})
 if id!='title':groups.setdefault('born' if id.startswith('born-') else id.split('-')[0],[]).append(a)
for group,assets in groups.items():
 assets.sort(key=lambda a:a['id'])
 cols=min(6 if group=='born' else 7,len(assets));rows=(len(assets)+cols-1)//cols
 sheet=Image.new('RGB',(cols*220,rows*410),'#e6d4a6');dr=ImageDraw.Draw(sheet)
 for n,a in enumerate(assets):
  x=(n%cols)*220+10;y=(n//cols)*410
  im=Image.open(root/a['final']).convert('RGB')
  dr.text((x,y+7),a['id'],fill='#2b1d0e')
  sheet.paste(im.resize((192,240)),(x,y+28))
  thumb=im.resize((32,40),Image.Resampling.LANCZOS)
  sheet.paste(thumb,(x,y+280));sheet.paste(thumb.resize((64,80),Image.Resampling.NEAREST),(x+40,y+280))
  sheet.paste(ImageOps.mirror(im).resize((96,120)),(x+112,y+280))
 sheet.save(wip/(group+'-review.png'))
(wip/'export-checks.json').write_text(json.dumps({'count':len(checks),'checks':checks},indent=2)+'\n')
mp.write_text(json.dumps(d,indent=2)+'\n')
lines=['<!doctype html><meta charset="utf-8"><title>New character art — November 30</title><style>body{font:16px system-ui;background:#eee3c7;color:#2b1d0e;margin:28px}img{max-width:100%}.takes{display:flex;gap:16px;flex-wrap:wrap}.takes img{width:240px}h2{margin-top:42px}p{max-width:900px}figure{margin:0}a{color:#3d526c}</style><h1>New characters and title painting</h1><p>Complete: 25 common portraits, six child/adult pairs, and one title painting. <a href="common-overview.jpg">All common portraits</a> · <a href="born-review.png">Child/adult pairs</a> · <a href="INTEGRATION.md">Integration notes</a>. Live portrait assignment remains part of the interface update.</p><p>Exact brief: November 30, sections 10.1 and 11. Selected paintings, retained alternatives, 32×40 previews and mirrored checks. <a href="prompts-and-manifest.json">Prompts and selection notes</a>.</p>']
if 'title' in d['picks']:lines.append('<h2>Title painting</h2><p><a href="title-in-layout.png">Preview in the current title layout</a></p><img src="../../title.png"><p>'+html.escape(d['picks']['title']['review'])+'</p>')
for group,assets in groups.items():
 lines.append('<h2>'+group.title()+'</h2><img src="'+group+'-review.png">')
for id,pick in d['picks'].items():
 lines.append('<h3>'+id+' · take '+str(pick['take'])+'</h3><p>'+html.escape(pick['review'])+'</p><div class="takes">')
 for a in d['assets']:
  if a['id']==id:lines.append('<figure><img loading="lazy" src="'+Path(a['output']).name+'"><figcaption>Take '+str(a['take'])+'</figcaption></figure>')
 lines.append('</div>')
(wip/'review.html').write_text('\n'.join(lines))
print(json.dumps({'selected':len(checks),'takes':len(d['assets']),'groups':list(groups)}))

allgroups={}
for a in d['assets']:
 if a['id']!='title':allgroups.setdefault('born' if a['id'].startswith('born-') else a['id'].split('-')[0],[]).append(a)
for group,assets in allgroups.items():
 assets.sort(key=lambda a:(a['id'],a['take']))
 sheet=Image.new('RGB',(960,350*((len(assets)+3)//4)),'#e6d4a6');dr=ImageDraw.Draw(sheet)
 for n,a in enumerate(assets):
  x=(n%4)*240+10;y=(n//4)*350
  dr.text((x,y+7),a['id']+' · take '+str(a['take']),fill='#2b1d0e')
  im=Image.open(root/a['output']).convert('RGB')
  sheet.paste(im.resize((224,280)),(x,y+25));sheet.paste(im.resize((32,40)),(x,y+308))
 sheet.save(wip/(group+'-takes.jpg'),quality=92)

common=[a for a in d['assets'] if a.get('status')=='selected' and '/common/' in a['final']]
if common:
 common.sort(key=lambda a:a['id'])
 cols=5;rows=(len(common)+cols-1)//cols
 overview=Image.new('RGB',(1000,270*rows),'#e6d4a6');dr=ImageDraw.Draw(overview)
 for n,a in enumerate(common):
  x=(n%cols)*200+10;y=(n//cols)*270
  dr.text((x,y+6),a['id'],fill='#2b1d0e')
  im=Image.open(root/a['final']).convert('RGB')
  overview.paste(im.resize((184,230),Image.Resampling.LANCZOS),(x,y+26))
 overview.save(wip/'common-overview.jpg',quality=92)
