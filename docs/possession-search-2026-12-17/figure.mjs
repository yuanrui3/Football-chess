import {json,file}from'./arena.mjs';
import {writeFileSync}from'node:fs';
const main=json('results.json'),rep=json('rep-results.json');
const rows=[
 ['Tactical',main.opponents.tactical],['Tactical Fast',main.opponents.fast],['Casual',main.opponents.casual],['Primary · all',main.full,true],
 ['Fixed Tactical',rep.opponents.fixed],['Wider search',rep.opponents.wide],['Lane denial',rep.opponents.counter],['Stress test · all',rep.full,true]
];
const tint='#176750',deep='#142e2b',muted='#4f6862',neutral='#d8e2dc';
const fmt=(n,d=3)=>((n<0?'−':n>0?'+':'')+Math.abs(n).toFixed(d));
const num=n=>fmt(n===0?0:n,1);
const low=Math.floor(5*Math.min(-.05,...rows.map(z=>z[1].delta.ci[0])))/5;
const high=Math.ceil(5*Math.max(.25,...rows.map(z=>z[1].delta.ci[1])))/5;
const x=v=>248+439*(v-low)/(high-low);
let s='<svg xmlns="http://www.w3.org/2000/svg" width="1016" height="625" viewBox="0 0 1016 625" role="img" aria-labelledby="t d">'+
 '<title id="t">Possession versus full Tactical</title><desc id="d">Each point is the change in net expected goals per game measured against a common opponent. Positive values favor Possession. Lines show paired 95% intervals.</desc>'+
 '<rect width="1016" height="625" fill="#fbfaf5"/><g font-family="Segoe UI,Arial,sans-serif" style="font-variant-numeric:tabular-nums">';
function text(x,y,t,size=16,color=deep,weight=400,anchor='start'){
 s+='<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+t+'</text>';
}
function line(a,b,c,d,col=neutral,w=1){
 s+='<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round"/>';
}
text(30,35,'FOOTBALL CHESS     /     BOT STRENGTH',13,tint,700);
text(984,35,'17 DEC 2026',13,muted,600,'end');
text(30,77,'Change in net xG per game',32,deep,700);
text(30,105,'Same opponent and starting conditions. Positive values favor Possession over full Tactical.',17,muted);
text(30,150,'OPPONENT',12,muted,700);text(976,150,'MEAN   [95% INTERVAL]',12,muted,700,'end');
const y=i=>189+46*i+(i>3?30:0);
for(const i of [3,7])s+='<rect x="16" y="'+(y(i)-22)+'" width="984" height="44" rx="6" fill="#e1f0e9"/>';
for(let j=Math.round(low*5);j<=Math.round(high*5);j++){
 const k=j/5;
 text(x(k),150,k?num(k):'0',14,k?muted:deep,k?400:700,'middle');
 line(x(k),160,x(k),y(7)+22,k?neutral:'#788f88',k?1:1.7);
}
line(30,y(3)+38,986,y(3)+38);
for(const [i,[name,g,all]]of rows.entries()){
 const a=g.delta,[l,h]=a.ci,cy=y(i),color=i<4?tint:'#235780';
 text(30,cy+6,name,17,deep,all?700:450);
 line(x(l),cy,x(h),cy,color,all?4:2.5);
 for(const v of [l,h])line(x(v),cy-5,x(v),cy+5,color,2);
 s+='<circle cx="'+x(a.mean)+'" cy="'+cy+'" r="'+(all?8:6)+'" fill="'+color+'" stroke="#ffffff" stroke-width="1.3"/>';
 text(777,cy+6,fmt(a.mean),17,deep,700,'end');
 text(976,cy+6,'['+fmt(l)+', '+fmt(h)+']',16,all?deep:muted,all?600:400,'end');
}
text(30,588,'36 matched pairs per opponent. Each panel contains 108 pairs with balanced colors, kickoffs and formations.',15,muted);
text(30,611,'Intervals resample whole pairs within opponent. The two panels use separate seeds and the same frozen bot.',15,muted);
writeFileSync(file('strength.svg'),s+'</g></svg>\n');
