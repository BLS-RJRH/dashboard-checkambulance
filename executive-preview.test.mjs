import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
// DOM wiring smoke test, not a rendering/browser test.
function setup(){
 const html=fs.readFileSync(new URL('./executive-preview.html',import.meta.url),'utf8');
 const script=html.match(/<script type="module">([\s\S]+)<\/script>/)[1].replace(/^export /gm,'');
 const elements={};
 for(const id of [...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]))elements[id]={value:'',innerHTML:'',textContent:'',hidden:false,handlers:{},addEventListener(e,f){this.handlers[e]=f},setAttribute(k,v){this[k]=v}};
 Object.assign(elements.period,{value:'2026-12'});elements.vehicle.value='all';elements.trend.value='6';let printed=false;
 vm.runInNewContext(script,{document:{getElementById:id=>elements[id]},window:{print(){printed=true}}});
 return {elements,printed:()=>printed};
}
test('demo initial KPI matches design',()=>{const {elements:e}=setup();assert.match(e.metrics.innerHTML,/97\.0%/);assert.match(e.metrics.innerHTML,/262 \/ 270/);assert.match(e.toggle.textContent,/\(8\)/);assert.match(e.repair.innerHTML,/18 ชม\./)});
test('vehicle, period, trend and expansion respond',()=>{const {elements:e}=setup();e.vehicle.value='51';e.vehicle.handlers.change();assert.match(e.metrics.innerHTML,/88 \/ 90/);assert.doesNotMatch(e.cars.innerHTML,/RJR 52/);e.vehicle.value='all';e.vehicle.handlers.change();e.toggle.handlers.click();assert.equal(e.toggle['aria-expanded'],'true');e.period.value='2026-11';e.period.handlers.change();assert.doesNotMatch(e.metrics.innerHTML,/262 \/ 270/);e.trend.value='12';e.trend.handlers.change();assert.equal((e.chart.innerHTML.match(/class="col"/g)||[]).length,12)});
test('print action connected',()=>{const {elements:e,printed}=setup();e.print.handlers.click();assert.equal(printed(),true)});
