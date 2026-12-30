import fs from 'fs';
const rd=f=>JSON.parse(fs.readFileSync('course/data/'+f));
const files=['moe-raw.json','moe-more.json','moe-cross.json','moe-listen.json','moe-extra.json','moe-extra2.json','moe-new.json','moe-fix.json'].filter(f=>fs.existsSync('course/data/'+f));
const map={};
const han=s=>[...s.normalize('NFC')].filter(c=>/\p{Script=Han}/u.test(c));
const syl=s=>s.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
let al=0,bad=0;
const add=(h,p)=>{for(const v of [p]){const a=han(h),b=syl(v);if(a.length===b.length){al++;a.forEach((c,i)=>(map[c]??={})[b[i]]=(map[c][b[i]]||0)+1)}else bad++}};
for(const f of files)for(const x of rd(f))for(const e of x.e){for(const p of e.pr.split(/\s+(?=\S+$)/).length&&han(e.hw).length?[e.pr,...e.pr.split(' ')]:[])if(han(e.hw).length===syl(p).length)add(e.hw,p);for(const q of e.ex)add(q[0],q[1]||'')}
console.log('aligned',al,'skipped',bad,'chars',Object.keys(map).length);
const need=new Set();let n=0;
for(const l of (fs.readFileSync('course/src/tw.txt','utf8')+'\n'+fs.readFileSync('course/src/tw2.txt','utf8')).split('\n')){const c=l.split('|');if(!(l.startsWith('d ')||(l.startsWith('v ')&&c.length===5)))continue;n++; // dialogues and our own examples
 const [h,p]=l[0]==='d'?c.slice(1):c.slice(2);const a=han(h),b=syl(p);
 if(a.length!==b.length){console.log('LEN',a.length,b.length,h,p);continue}
 a.forEach((c,i)=>{if(!map[c]?.[b[i]]){need.add(c);console.log('?',c,b[i],'attested:',Object.keys(map[c]||{}).join('/')||'-','|',h)}})}
console.log('lines',n,'need',[...need].join(''));
