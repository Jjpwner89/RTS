"""Check and photograph the standalone muster in a disposable browser profile."""
import argparse
import base64
import json
import sys
import time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'housesim'))
from run import Browser

def wait(c,expr):
    deadline=time.monotonic()+70
    while time.monotonic()<deadline:
        if c.errors:raise RuntimeError(c.errors)
        if c.js(expr):return
        time.sleep(.1)
    raise TimeoutError(expr)

def check(url,output,sweep=False):
    b=Browser();c=b.chrome
    try:
        c.call('Emulation.setDeviceMetricsOverride',width=1440,height=900,deviceScaleFactor=1,mobile=False)
        c.go(url+'?kit=armory-closed-2')
        wait(c,'document.querySelector("[data-field-helm]")?.value==="hound" && window.muster?.regiments.length>0')
        sets=c.js('Array.from(document.getElementById("field-kits").options,o=>o.value).filter(Boolean)')
        for id in sets:
            c.js(f'const m=document.getElementById("field-kits");m.value={json.dumps(id)};m.dispatchEvent(new Event("change"));true'.replace('const m=','var m='))
            state=c.js('''(()=>{const key=document.querySelector("#troops .on").dataset.key,r=muster.regiments.find(r=>r.T.key===key),p=r.parts[0];
                return {key,men:p.slots.length,full:p.gear.geometry===p.geos.full[0],model:p.model.fieldKit,
                  moving:p.men[0].v>0,weapon:document.querySelector('[data-weapon]').value,helmet:document.querySelector('[data-field-helm]').value};})()''')
            assert state['model'] and state['moving'] and state['full'],(id,state)
        if sweep:
            # Exercise all outfits/headpieces on the same rank. Their geometry must exist
            # at both distances, including the plinth source that feeds helmet inspection.
            summary=c.js("""(async()=>{
              const api=await import('./src/muster-kits.js'),menu=document.getElementById('field-kits');
              menu.value='armory-closed-3';menu.dispatchEvent(new Event('change'));
              const reg=muster.regiments.find(r=>r.T.key==='spear'),totals={};
              for(const name of ['fit','field-helm','field-shield']){
                const select=document.querySelector('[data-'+name+']'),values=[...select.options].map(o=>o.value).filter(v=>v!=='issued');
                for(const value of values){
                  select.value=value;select.dispatchEvent(new Event('change'));
                  const part=reg.parts[0];
                  if(!part.model.fieldKit||!part.geos.full[0].index.count||!part.geos.light[0].index.count)throw Error(value);
                }
                totals[name]=values.length;
              }
              const seen=new Set();
              for(const [id,p] of Object.entries(api.fieldPresets)){
                menu.value=id;menu.dispatchEvent(new Event('change'));
                const select=document.querySelector('[data-weapon]');
                for(const o of [...select.options]){
                  if(o.value==='issued'||seen.has(o.value))continue;
                  select.value=o.value;select.dispatchEvent(new Event('change'));seen.add(o.value);
                }
              }
              totals.weapons=seen.size;return totals;
            })()""")
            assert summary['fit']>=84 and summary['field-helm']>=28 and summary['field-shield']==7 and summary['weapons']==21,summary
            print('Swept all equipment selectors:',summary,flush=True)
        # Mixed helmets retain the size and position of the rank, with three real meshes.
        c.js('var m=document.querySelector("#field-kits");m.value="armory-field-1";m.dispatchEvent(new Event("change"));true')
        c.js('var x=document.querySelector("[data-mixed]");x.click();true')
        assert c.js('(()=>{let key=document.querySelector("#troops .on").dataset.key,r=muster.regiments.find(r=>r.T.key===key);return r.parts.length===3&&r.parts.reduce((n,p)=>n+p.slots.length,0)===12})()')
        c.js('document.querySelector("[data-varied]").click();true')
        assert c.js('new Set(muster.regiments.find(r=>r.T.key==="serjeant").parts.map(p=>p.geos.full[0].index.count)).size===3')
        c.js('document.querySelector("[data-act=helmet]").click();true')
        assert c.js('!document.querySelector("[data-act=inspect]").hidden')
        # Change a single ingredient while following, then reload the ordinary muster and reselect that unit.
        c.js('var m=document.getElementById("field-kits");m.value="armory-field-1";m.dispatchEvent(new Event("change"));true')
        c.js('var w=document.querySelector("[data-weapon]");w.value="spear";w.dispatchEvent(new Event("change"));true')
        c.js('var h=document.querySelector("[data-field-helm]");h.value="hound";h.dispatchEvent(new Event("change"));true')
        c.js('var q=document.querySelector("[data-field-shield]");q.value="shield-f";q.dispatchEvent(new Event("change"));true')
        c.go(url+'?unit=serjeant&march=1')
        wait(c,'new URL(location.href).searchParams.get("unit")==="serjeant" && document.querySelector("[data-weapon]")?.value==="spear" && document.querySelector("[data-field-helm]")?.value==="hound" && window.muster?.regiments?.length>0')
        c.js('document.querySelector("[data-act=inspect]").click();true')
        assert c.js('document.querySelector("[data-field-helm]").value')=='hound'
        assert c.js('document.querySelector("[data-field-shield]").value')=='shield-f'
        c.js('var f=document.querySelector("[data-fit]");f.value="issued";f.dispatchEvent(new Event("change"));true')
        assert not c.js('muster.regiments.find(r=>r.T.key==="serjeant").parts[0].model.fieldKit')
        c.js('document.querySelector("[data-act=field]").click();true')
        assert c.js('document.querySelector("#card").hidden')
        if output:
            output.mkdir(parents=True,exist_ok=True)
            for id in ['armory-field-1','armory-field-3','armory-closed-2','armory-closed-5','armory-retinue-1','armory-retinue-3','armory-retinue-6','armory-house-1','armory-house-2','armory-house-4','armory-house-5','armory-watch-1','armory-watch-2','armory-watch-3']:
                c.js(f'var m=document.getElementById("field-kits");m.value={json.dumps(id)};m.dispatchEvent(new Event("change"));true')
                c.js('new Promise(done=>{let t=muster.regiments[0].s;function check(){if(muster.regiments[0].s-t>3.5)done(true);else requestAnimationFrame(check)}check()})')
                raw=c.call('Page.captureScreenshot',format='png')['data']
                (output/(id+'-march.png')).write_bytes(base64.b64decode(raw))
        c.call('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=False)
        c.js('document.getElementById("menu-toggle").click();document.querySelector("#troops [data-key=spear]").click();true')
        assert c.js('!document.body.classList.contains("list-open") && document.body.scrollWidth<=innerWidth && !document.getElementById("card").hidden')
        if c.errors:raise RuntimeError(c.errors)
        print(f'{len(sets)} named kits marched. Picking, independent equipment changes, persistence, inspection and standard-issue restoration passed.')
    finally:b.close()

def check_columns(url):
    b=Browser();c=b.chrome
    try:
        c.go(url+'?column=spear&armour=mail')
        wait(c,'window.muster && !document.getElementById("column-review").hidden')
        stats=c.js("""(async()=>{
    const {columns,levelsFor,kitsFor}=await import('./src/column-outfits.js');
    const {TYPES}=await import('./src/battle.js');
    const {outfitName}=await import('./src/muster-kits.js');
    const missing=Object.keys(TYPES).filter(key=>!columns.some(c=>c.key===key));
    if(missing.length)throw Error('Missing roster '+missing);
    let sets=0,looks=0;
    for(const col of columns){
      for(const level of levelsFor(col)){
        const variants=kitsFor(col,level);
        if(!muster.setColumn(col.id,level))throw Error(col.id);
        const reg=muster.regiments.find(r=>r.T.key===col.key);
        const dressed=reg.parts.filter(p=>p.kit);
        for(const v of variants){
          if(!col.native && outfitName(v.outfit)===v.outfit)throw Error('Unknown outfit '+v.outfit);
          if(v.outfit==='leather-2'||(col.key==='knight'&&v.female))throw Error('Excluded look '+col.id);
        }
        if(!col.native && dressed.some(p=>!p.model.fieldKit||!p.geos.full[0].index.count))throw Error(col.id+' missing fitted geometry');
        if(!reg.T.engine && !col.native && dressed.length!==variants.length)throw Error(col.id+' missing variation');
        if((col.group==='Mercenary companies'||(col.group==='Norrhold'&&!col.native))&&
            (!document.querySelector('#column-level').parentElement.hidden||level!=='issued'))throw Error('Refittable '+col.id);
        if(col.id==='spear'&&level==='plate'){
          const counts=Object.fromEntries(dressed.map(p=>[p.kit.outfit,p.slots.length]));
          if(counts['plate-2']!==15||counts['plate-1']!==9||counts['frontier-2']!==6)throw Error('Plate levy weights '+JSON.stringify(counts));
        }
        if(col.id==='lightcav'&&dressed.some(p=>p.kit.weapon!=='spear'))throw Error('Levy horse still has a lance');
        if(col.id==='villager'&&!dressed.some(p=>p.kit.outfit==='village-farmer'))throw Error('Native farmer missing');
        if(document.querySelector('#column-level').value!==level)throw Error('Wrong armour '+col.id);
        looks+=variants.length;sets++;
      }
      await new Promise(requestAnimationFrame);
    }
    return {columns:columns.length,sets,looks};
  })()""")
        assert stats["columns"]==43 and stats["sets"]>=stats["columns"] and stats["looks"]>=stats["sets"],stats
        c.js('muster.setColumn("household","plate","1",true)')
        wait(c,'location.search.includes("outfit=1") && document.querySelector("#column-style").value==="1"')
        c.js('document.querySelector("#column-keep").click()')
        before=c.js('performance.timeOrigin')
        c.call('Page.reload',ignoreCache=True)
        wait(c,f'performance.timeOrigin!=={before} && window.muster && document.querySelector("#column-style")?.value==="1"')
        assert c.js('document.querySelector("#column-keep").getAttribute("aria-pressed")')=='true'
        assert c.js('document.querySelector("#column-export").textContent')=='Save picks (1)'
        c.js('document.querySelector("#column-pause").click()')
        assert c.js('document.querySelector("#column-pause").getAttribute("aria-pressed")')=='true'
        c.js('document.querySelector("#field").click()')
        assert c.js('document.querySelector("#column-review").hidden')
        if c.errors:raise RuntimeError(c.errors)
        print('Roadside choices and outfits rendered:',stats,flush=True)
    finally:b.close()

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--url',default='http://127.0.0.1:8887/muster.html')
    args.add_argument("--columns",action="store_true")
    args.add_argument('--pictures',type=Path)
    args.add_argument('--sweep',action='store_true')
    opts=args.parse_args()
    if opts.columns:check_columns(opts.url)
    else:check(opts.url,opts.pictures,opts.sweep)
