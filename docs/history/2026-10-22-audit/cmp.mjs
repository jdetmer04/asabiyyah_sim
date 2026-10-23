import fs from 'node:fs';
const A=JSON.parse(fs.readFileSync(process.argv[2])), B=JSON.parse(fs.readFileSync(process.argv[3]));
const ma=new Map(A.map(r=>[r.seed,r.m])), mb=new Map(B.map(r=>[r.seed,r.m]));
const seeds=[...ma.keys()].filter(s=>mb.has(s));
const keys=Object.keys(ma.get(seeds[0])).filter(k=>!k.startsWith('T:Highland'));
console.log('metric'.padEnd(46),'base'.padStart(10),'variant'.padStart(10),'paired d'.padStart(10),'SE'.padStart(9),'z');
for(const k of keys){const a=seeds.map(s=>+ma.get(s)[k]||0),b=seeds.map(s=>+mb.get(s)[k]||0);const d=a.map((x,i)=>b[i]-x);const n=d.length;const md=d.reduce((x,y)=>x+y)/n;const sd=Math.sqrt(d.reduce((x,y)=>x+(y-md)**2,0)/(n-1));const se=sd/Math.sqrt(n);
console.log(k.padEnd(46),(a.reduce((x,y)=>x+y)/n).toFixed(3).padStart(10),(b.reduce((x,y)=>x+y)/n).toFixed(3).padStart(10),md.toFixed(3).padStart(10),se.toFixed(3).padStart(9),(se>0?md/se:0).toFixed(1));}
