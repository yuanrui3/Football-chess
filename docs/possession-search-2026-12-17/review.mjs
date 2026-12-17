import {json,file,start,r,event} from './arena.mjs';
import {readdirSync} from 'node:fs';
const path=process.argv[2]+'/';
const data=readdirSync(file(path)).filter(f=>f.endsWith('.json')).map(f=>json(path+f));
let records=[];
for(const {trace,xg,shots,job} of data){
 const own=trace.filter(l=>l[6]===job.side);
 const v={f:xg[0],a:xg[1],net:xg[0]-xg[1],turns:own.length,t:own.reduce((a,t)=>a+t[5],0)/own.length,kick:own.filter(l=>l[0].type==='kick').length,open:job.side===job.kickoff,opp:job.opponent};
 for(const k of ['supply','continue','build','break','stage','shot','counter','native'])v[k]=own.filter(l=>l[8]===k).length;
 v.nshot=0;v.pshot=0;v.pos=0;v.first=121;v.pen=0;v.give=0;v.offside=0;v.stall=0;v.counterx=0;
 let s=start(job);
 for(const [i,[a,,,,,,,ph,m]] of trace.entries()){
  const {t,x}=event(s,a);
  if(s.attack===job.side){
   v.pos++;v.first=Math.min(v.first,i);
   if(ph==='keeperReact'){
    if(s.pendingShot.penalty)v.pen++;
    if(s.pendingShot.shooterType==='N'){v.nshot++;v.pshot+=Math.abs(x)}
   }
   if(t.attack!==job.side){v.give++;if(t.restart?.type==='offside')v.offside++;if(t.restart?.type==='stalling')v.stall++}
  }else if(ph==='keeperReact'&&s.pendingShot.penalty)v.counterx+=Math.abs(x);
  s=t;
 }
 records.push(v);
}
function show(g){
 let o={n:g.length};
 for(const k of Object.keys(g[0]))if(typeof g[0][k]==='number')o[k]=+(g.reduce((a,b)=>a+b[k],0)/g.length).toFixed(3);
 console.log(JSON.stringify(o))
}
for(const [k,g]of Object.entries(Object.groupBy(records,v=>v.opp+'-'+v.open))){process.stdout.write(k+' ');show(g)}
show(records);
