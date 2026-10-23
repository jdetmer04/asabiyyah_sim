import { init } from "./sim/index";
import { loadMap } from "./scripts/hash";
import { T } from "./sim/tick";
const [seed="13", years="2000", name="near_east", cfg="{}"] = process.argv.slice(2);
const sim = init(loadMap(name), JSON.parse(cfg), Number(seed));
const t0 = performance.now(); sim.step(Number(years)); const ms = performance.now() - t0;
console.log(`${(1000*Number(years)/ms).toFixed(1)} years/s  total ${(ms/1000).toFixed(1)}s`);
if (process.env.BREAK) { const tot = Object.values(T).reduce((a,b)=>a+b,0); for (const [k,v] of Object.entries(T).sort((a,b)=>b[1]-a[1])) console.log(k.padEnd(14), (v/1000).toFixed(2).padStart(6)+" s", (100*v/ms).toFixed(1).padStart(5)+"%"); console.log("untimed", ((ms-tot)/1000).toFixed(2)); }
