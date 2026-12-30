// Fetches the CC BY-ND recordings used by the course, unchanged, and records which file belongs to which entry.
import fs from 'fs';
const m={};for(const f of ['moe-fix.json','moe-new.json','moe-extra2.json','moe-extra.json','moe-raw.json','moe-more.json','moe-cross.json'])for(const x of JSON.parse(fs.readFileSync('course/data/'+f)))for(const e of x.e)m[e.id]=e;
global.window={};(0,eval)(fs.readFileSync('course/site/data-tw.js','utf8'));
const jobs=new Map();
for(const u of window.COURSE.tw)for(const v of u.v){const e=m[v.id],q=v.own?null:m[v.xi||v.id].ex.find(q=>q[0]===v.x);
  for(const [p,s] of [['w',e.au],['x',q?.[3]]])if(s&&/^\/media\/senn\/mp3\/imtong\/\w+\/\w+\/[\w()-]+\.mp3$/.test(s))jobs.set(p+s.match(/([^/]+)\.mp3$/)[1].replace(/\W/g,'_')+'.mp3',s);else if(s)console.log('odd path',s)}
const a=[...jobs];let i=0,ok=0,t=0;const bad=[];
await Promise.all([1,2,3,4].map(async()=>{while(i<a.length){const [n,s]=a[i++];const f='course/data/audio/'+n;
  let b=fs.existsSync(f)?fs.readFileSync(f):null;
  for(let k=0;k<3&&!b;k++)try{const r=await fetch('https://sutian.moe.edu.tw'+s);if(r.ok)b=Buffer.from(await r.arrayBuffer())}catch{}
  const mp3=b&&b.length>800&&(b.subarray(0,3).toString()==='ID3'||(b[0]===0xff&&(b[1]&0xe0)===0xe0));
  if(mp3){fs.writeFileSync(f,b);ok++;t+=b.length}else bad.push(s)}}));
console.log('jobs',a.length,'ok',ok,(t/1048576).toFixed(2)+' MB','bad',bad);
