import {schedule,match,pool} from './arena.mjs';
const [mode,opponent='casual',n='18',workers='4',native='fast',split='train']=process.argv.slice(2);
const {make}=await import('./'+mode+'.mjs');
const a=schedule(split,[opponent]).slice(0,+n);
pool(import.meta.url,'dev/'+mode+'-'+native,a,j=>match(j,make(mode,native)),+workers);
