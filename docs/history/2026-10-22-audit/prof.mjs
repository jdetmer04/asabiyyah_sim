import fs from 'node:fs';
const f = fs.readdirSync(process.argv[2]).filter(x=>x.endsWith('.cpuprofile'))[0];
const p = JSON.parse(fs.readFileSync(process.argv[2]+'/'+f));
const nodes = new Map(p.nodes.map(n=>[n.id,n]));
const self = new Map();
const dt = p.timeDeltas; 
for (let i=0;i<p.samples.length;i++) self.set(p.samples[i], (self.get(p.samples[i])||0)+dt[i]);
const total = [...self.values()].reduce((a,b)=>a+b,0);
const byFn = new Map();
for (const [id,t] of self) { const n=nodes.get(id); const cf=n.callFrame; const file=cf.url.replace(/.*Asabiyyah_Sim\//,''); const k=`${cf.functionName||'(anon)'} ${file}:${cf.lineNumber+1}`; byFn.set(k,(byFn.get(k)||0)+t); }
const rows=[...byFn].sort((a,b)=>b[1]-a[1]).slice(0,40);
console.log('total ms',(total/1000).toFixed(0));
for (const [k,t] of rows) console.log((100*t/total).toFixed(1).padStart(5)+'%',(t/1000).toFixed(0).padStart(6),k);
// by file
const byFile=new Map();
for (const [k,t] of byFn){const file=k.split(' ').pop().replace(/:\d+$/,''); byFile.set(file,(byFile.get(file)||0)+t);}
console.log('--- by file');
for (const [k,t] of [...byFile].sort((a,b)=>b[1]-a[1]).slice(0,20)) console.log((100*t/total).toFixed(1).padStart(5)+'%',k);
// inclusive time for top-level rule functions
const parent=new Map(); for(const n of p.nodes) for(const c of (n.children||[])) parent.set(c,n.id);
const incl=new Map();
for (const [id,t] of self){ const seen=new Set(); let cur=id; while(cur!==undefined){const n=nodes.get(cur);const cf=n.callFrame;const k=`${cf.functionName||'(anon)'} ${cf.url.replace(/.*Asabiyyah_Sim\//,'')}:${cf.lineNumber+1}`; if(!seen.has(k)){seen.add(k); incl.set(k,(incl.get(k)||0)+t);} cur=parent.get(cur);} }
console.log('--- inclusive (rules)');
for (const [k,t] of [...incl].filter(([k])=>/sim\//.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,40)) console.log((100*t/total).toFixed(1).padStart(5)+'%',k);
