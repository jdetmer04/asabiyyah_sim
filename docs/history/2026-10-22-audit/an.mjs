import fs from 'node:fs';
const runs = JSON.parse(fs.readFileSync(process.argv[2]));
const by = new Map();
for (const r of runs) { if(!by.has(r.id)) by.set(r.id, {}); by.get(r.id)[r.seed]=r; }
const base = by.get('base');
const metrics = Object.keys(Object.values(base)[0].m).filter(k=>!['cities','sacks','raidLoad','takeovers'].includes(k));
const ctrl = [...by.keys()].filter(k=>k.startsWith('CTRL'));
const seeds=process.argv[3]?process.argv[3].split(",").map(Number):[13,14,15,16];
const val=(x)=>Number.isFinite(x)?x:0;
const noise={}, sdAcross={};
for (const k of metrics){ let s=0,c=0; for(const id of ctrl) for(const sd of seeds){ s+=Math.abs(val(by.get(id)[sd].m[k])-val(base[sd].m[k])); c++; } noise[k]=s/c;
  const v=seeds.map(sd=>val(base[sd].m[k])); const mu=v.reduce((a,b)=>a+b)/4; sdAcross[k]=Math.sqrt(v.reduce((a,b)=>a+(b-mu)**2,0)/3); }
console.log('noise floor (mean |delta| for x1.001 controls) vs across-seed SD:');
for (const k of metrics) console.log(' ',k.padEnd(48), noise[k].toFixed(3).padStart(10), sdAcross[k].toFixed(3).padStart(10));
const rows=[];
for (const [id,o] of by){ if(id==='base'||id.startsWith('CTRL')) continue;
  let same=0; for(const sd of seeds) if(o[sd].hash===base[sd].hash) same++;
  const ratios={}; let nsig=0, worst=['',0];
  for (const k of metrics){ const ds=seeds.map(sd=>val(o[sd].m[k])-val(base[sd].m[k])); const mean=ds.reduce((a,b)=>a+b)/4; const mabs=ds.reduce((a,b)=>a+Math.abs(b),0)/4;
    const signs=ds.filter(d=>d>0).length; const consistent = (signs>=3||signs<=1);
    const r=Math.abs(mean)/Math.max(noise[k],1e-9); // systematic shift vs chaos floor
    ratios[k]=r; if(r>1.5 && consistent && mabs>0) {nsig++; if(r>worst[1]) worst=[k,r*Math.sign(mean)];} }
  rows.push({id,same,nsig,worst, pop: (()=>{const p=seeds.map(sd=>o[sd].m.totalPop/base[sd].m.totalPop);return p.reduce((a,b)=>a+b)/4;})()});
}
rows.sort((a,b)=>a.nsig-b.nsig);
console.log('\nid | identical-hash seeds /4 | #metrics with systematic shift >1.5x chaos floor (of '+metrics.length+') | strongest | totalPop ratio');
for (const r of rows) console.log(r.id.padEnd(40), r.same, String(r.nsig).padStart(3), (r.worst[0]+' '+r.worst[1].toFixed(1)).padEnd(44), r.pop.toFixed(2));
