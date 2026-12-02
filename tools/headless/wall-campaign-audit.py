#!/usr/bin/env python3
"""Reproducible isolated native campaign audit. No UI automation or real saves.
python3 tools/headless/wall-campaign-audit.py --root CHECKOUT --out /tmp/AUDIT
Rules-only Chrome profiles, normal resources, .05-second simulation steps.
"""
import argparse, concurrent.futures, hashlib, importlib.util, json, pathlib, shutil, subprocess, time

NATIVE_CHECK = r'''(async()=>{
 const {Battle}=await import('/src/battle.js'),{Town}=await import('/src/economy.js'),{rng}=await import('/src/noise.js'),{ground,rebuild,grownLevels}=await import('/src/world/places.js');
 const {wallAccessReport}=await import('/src/world/wall-projects.js');
 const result=WC.result(),baseline=new Set(),baselineInaccessible=[],newlyInaccessible=[],nativeIssues=[],districtIssues=[];let sampleCount=0,buildingCount=0;
 const ident=(id,b)=>`${id}:${b.kind}:${b.x}:${b.z}`;
 for(const history of result.history)for(const sample of history.places){
  sampleCount++;const L=sample.layout,p=sample.place;
  if(p.wallManaged&&!L.pieces.some(q=>q.state==='site')&&!L.nodes.some(n=>n.tower?.state==='site')){const access=wallAccessReport(p,L);if(!access.ok)districtIssues.push({minute:sample.minute,id:p.id,name:p.name,...access});}
  const g=ground(p),battle=new Battle(g.heightAt,p.seed,{deploy:false,homes:[{x:0,z:0},{x:0,z:-225}],disbandAtHome:[false,true]});
  const t=new Town(battle,g.heightAt,g.trees,rng(p.seed+7),{kind:p.kind,villagers:0,retinue:false,stock:{}});
  Object.assign(t,{keepLevel:L.keepShown||L.keepLevel||3,hallRule:()=>null,greatRule:()=>null});rebuild(t,L,1,false,p.name);grownLevels(t,p.eco);
  const W=battle.walls,issue=reason=>nativeIssues.push({minute:sample.minute,id:p.id,name:p.name,reason});
  if(W.nodes.length!==L.nodes.length||W.pieces.length!==L.pieces.length)issue('Wall graph count differs after native rebuild');
  if(L.pieces.some((q,i)=>!W.pieces[i]||!!q.gate!==!!W.pieces[i].gate))issue('Gate omitted by native rebuild');
  if(L.nodes.some((n,i)=>!!n.tower!==!!W.nodes[i]?.tower))issue('Tower omitted by native rebuild');
  if(L.buildings.some(q=>!t.buildings.some(b=>b.kind===q.kind&&b.x===q.x&&b.z===q.z)))issue('Original building omitted by native rebuild');
  buildingCount+=L.buildings.length;
  for(const b of L.buildings){if(battle.nav.reachable(1,b.x,b.z,t.territory+32,t.territory+32))continue;
   const key=ident(p.id,b),row={minute:sample.minute,id:p.id,name:p.name,kind:b.kind,x:b.x,z:b.z};
   if(sample.minute===0){baseline.add(key);baselineInaccessible.push(row);}else if(!baseline.has(key))newlyInaccessible.push(row);
  }
 }
 return {method:'Native Battle/Town rebuild, grownLevels, owner-side Nav.reachable from every original building to territory+32. Nav checks walls only; terrain/buildings are not movement obstacles in this grid.',sampleCount,buildingCount,baselineInaccessible,newlyInaccessible,nativeIssues,districtIssues};
})()'''

def sha(root):
 files=sorted(set(root.glob('src/**/*.js'))|set(root.glob('vendor/**/*.js'))|{root/'tools/headless/wall-campaign.js'})
 return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}

def independent_checks(result):
 invoices=[];geometry=[];cleanup_errors=[]
 for e in result['events']:
  if e['event']!='project-started':continue
  p=e['project'];cost=p['cost'];parts=p['parts'];name=f"{e['id']}@{e['minute']}"
  if any(not isinstance(v,(int,float)) or v<0 or v!=int(v) for v in cost.values()):invoices.append(name+': invalid cost')
  sums={}
  for q in parts:
   for k,v in q['cost'].items():sums[k]=sums.get(k,0)+v
  if p['kind']=='resume':
   if any(cost.values()):invoices.append(name+': resumed paid construction charged again')
  elif any(sums.get(k,0)!=cost.get(k,0) for k in set(sums)|set(cost)):invoices.append(name+': invoice differs from sections')
  if abs(sum(q['work'] for q in parts)-p['work'])>1e-7:invoices.append(name+': work differs from sections')
 baseline={p['place']['id']:p for p in result['history'][0]['places']}
 def covered(a,b,L):
  dx=b['x']-a['x'];dz=b['z']-a['z'];length=(dx*dx+dz*dz)**.5
  if length<1e-7:return True
  spans=[]
  for q in L['pieces']:
   c=L['nodes'][q['a']];d=L['nodes'][q['b']]
   if abs((c['x']-a['x'])*dz-(c['z']-a['z'])*dx)>length*1e-5 or abs((d['x']-a['x'])*dz-(d['z']-a['z'])*dx)>length*1e-5:continue
   ts=sorted([((v['x']-a['x'])*dx+(v['z']-a['z'])*dz)/(length*length) for v in [c,d]])
   spans.append(ts)
  end=0
  for lo,hi in sorted(spans):
   if hi<end:continue
   if lo>end+1e-6:return False
   end=max(end,hi)
   if end>=1-1e-6:return True
  return end>=1-1e-6
 # Follow every changed edge, including AI-built walls between sampled checkpoints.
 # A split must remain geometrically covered; a removal must match that completion's log.
 def edge_key(a,b):return tuple(sorted(((a['x'],a['z']),(b['x'],b['z']))))
 graphs={pid:{edge_key(B['layout']['nodes'][q['a']],B['layout']['nodes'][q['b']]):q for q in B['layout']['pieces']} for pid,B in baseline.items()}
 def from_key(key):
  return [dict(zip(('x','z'),map(float,point.split(',')))) for point in key.split('|')]
 for e in result['events']:
  if e['event']!='wall-changed':continue
  edges=graphs.setdefault(e['id'],{})
  for q in e.get('removed',[]):edges.pop(edge_key(*from_key(q['key'])),None)
  for q in e.get('changed',[]):edges[edge_key(*from_key(q['key']))]=q
  if not e.get('removed'):continue
  spans=[[{'x':x,'z':z} for x,z in key] for key in edges]
  last=e.get('wallState',{}).get('wallLast',{})
  cleanup=last.get('cleanup',{}) if abs(last.get('finished',-1)-e['at'])<.002 else {}
  spans.extend([[q['a'],q['b']] for q in cleanup.get('removedPieces',[])])
  coverage={'nodes':[],'pieces':[]}
  for a,b in spans:
   i=len(coverage['nodes']);coverage['nodes'].extend([a,b]);coverage['pieces'].append({'a':i,'b':i+1})
  for q in e['removed']:
   a,b=from_key(q['key'])
   if not covered(a,b,coverage):cleanup_errors.append(f"{e['id']}@{e['minute']}: unlogged wall deletion {q['key']}")
  retired=cleanup.get('removedPieces',[])
  length=sum(((q['a']['x']-q['b']['x'])**2+(q['a']['z']-q['b']['z'])**2)**.5 for q in retired)
  if abs(length-cleanup.get('removedLength',0))>1e-6:cleanup_errors.append(f"{e['id']}@{e['minute']}: retirement length differs from logged pieces")
 for h in result['history'][1:]:
  for s in h['places']:
   old=baseline.get(s['place']['id'])
   if not old:continue
   L=s['layout'];B=old['layout'];retired=[];towers=[]
   for e in result['events']:
    if e['event']=='project-completed' and e['id']==s['place']['id'] and e['minute']<=h['minute']:
     cleanup=e.get('wallState',{}).get('wallLast',{}).get('cleanup',{})
     retired.extend(cleanup.get('removedPieces',[]));towers.extend(cleanup.get('removedTowers',[]))
   # Audit geometric coverage by the current wall PLUS explicitly recorded retirements.
   # An unlogged deletion still fails; merely completing another job grants no exemption.
   coverage={'nodes':list(L['nodes']),'pieces':list(L['pieces'])}
   for q in retired:
    a=q['a'];b=q['b'];i=len(coverage['nodes']);coverage['nodes'].extend([a,b]);coverage['pieces'].append({'a':i,'b':i+1})
   prefix=f"{s['place']['id']}@{h['minute']}"
   for i,q in enumerate(B['pieces']):
    if not covered(B['nodes'][q['a']],B['nodes'][q['b']],coverage):geometry.append(prefix+f': original piece{i} not covered')
   for i,n in enumerate(B['nodes']):
    if n.get('tower') and not any(m.get('tower') and abs(m['x']-n['x'])<1e-5 and abs(m['z']-n['z'])<1e-5 for m in L['nodes']+towers):geometry.append(prefix+f': original tower{i} missing')
 return {'invoiceErrors':invoices,'originalGeometryErrors':geometry,'cleanupErrors':cleanup_errors}

def atomic(path,obj):
 temp=path.with_suffix(path.suffix+'.tmp');temp.write_text(json.dumps(obj,separators=(',',':')));temp.replace(path)

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--root',required=True);ap.add_argument('--out',required=True);ap.add_argument('--seeds',default='11,29,73');ap.add_argument('--minutes',default='0,15,30,60,90,120');ap.add_argument('--archive');a=ap.parse_args()
 root=pathlib.Path(a.root).resolve();out=pathlib.Path(a.out).resolve()
 if a.archive and out.exists():
  archive=pathlib.Path(a.archive).resolve()
  if archive.exists():raise ValueError('Archive already exists')
  shutil.move(out,archive)
 out.mkdir(parents=True,exist_ok=True)
 spec=importlib.util.spec_from_file_location('headless_runner',root/'tools/headless/run.py');hr=importlib.util.module_from_spec(spec);spec.loader.exec_module(hr)
 commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip();status=subprocess.check_output(['git','status','--short'],cwd=root,text=True).strip();hashes=sha(root)
 server,base=hr.serve(root);minutes=sorted(set([0]+list(map(float,a.minutes.split(',')))))
 def run(seed):
  began=time.monotonic();b=hr.sim(base);c=b.chrome;simulation_seconds=0
  try:
   c.js("import('/__headless/wall-campaign.js').then(m=>{window.WC=m;return true})")
   first=c.js(f'WC.start({seed})');print(f'Seed{seed} start {json.dumps(first)}',flush=True)
   path=out/f'study-seed-{seed}.json'
   def persist(complete=False):
    r=json.loads(c.js('JSON.stringify(WC.result())'));r['runner']={'engine':'native Chrome rules-only disposable profile','commit':commit,'status':status,'seconds':time.monotonic()-began,'simulationSeconds':simulation_seconds,'complete':complete,'presentationStubs':[],'sourceSHA256':hashes,'runnerPath':str(pathlib.Path(__file__).resolve())};r['consoleErrors']=c.errors;atomic(path,r);return r
   persist()
   for minute in minutes:
    if minute==0:continue
    while True:
     ts=time.monotonic();state=c.js(f'WC.run({minute*60},4000)');simulation_seconds+=time.monotonic()-ts
     if state['done']:break
    snap=c.js('WC.snapshot()');persist();print(f'Seed{seed} checkpoint {json.dumps(snap)}',flush=True)
   access=c.js(NATIVE_CHECK);result=persist(True);result['nativeAccess']=access;result['independentChecks']=independent_checks(result);result['runner']['changedDuringRun']=[k for k,v in sha(root).items() if hashes.get(k)!=v];atomic(path,result)
   row={'seed':seed,'file':str(path),'minutes':result['time']/60,'seconds':result['runner']['seconds'],'simulationSeconds':simulation_seconds,'projects':sum(e['event']=='project-started' for e in result['events']),'snapshots':len(result['history']),'errors':result['errors'],'consoleErrors':c.errors,'maxUpdateMs':result['timing']['maxMs'],'nativeAccess':access,'independentChecks':result['independentChecks'],'changedDuringRun':result['runner']['changedDuringRun']};atomic(out/f'summary-{seed}.json',row);print('COMPLETE '+json.dumps(row),flush=True);return row
  finally:b.close()
 try:
  with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:rows=list(pool.map(run,map(int,a.seeds.split(','))))
  atomic(out/'summary.json',rows)
 finally:server.shutdown()
 return int(any(r['errors'] or r['consoleErrors'] or r['nativeAccess']['newlyInaccessible'] or r['nativeAccess']['nativeIssues'] or r['nativeAccess']['districtIssues'] or r['independentChecks']['invoiceErrors'] or r['independentChecks']['originalGeometryErrors'] or r['independentChecks']['cleanupErrors'] or r['changedDuringRun'] for r in rows))
if __name__=='__main__':raise SystemExit(main())
