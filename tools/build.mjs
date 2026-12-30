import fs from 'fs';
import {createHash} from 'crypto';
const rd=f=>JSON.parse(fs.readFileSync('course/data/'+f));
const moe={};for(const f of ['moe-fix.json','moe-new.json','moe-extra2.json','moe-extra.json','moe-raw.json','moe-more.json','moe-cross.json','moe-listen.json'])for(const x of rd(f))for(const e of x.e)moe[e.id]=e;
const nh=s=>[...s].filter(c=>/\p{Script=Han}/u.test(c)).length,ns=s=>s.split(/[^\p{L}\p{M}]+/u).filter(Boolean).length;
const alt=e=>{const p=e.pr.split(" ");return p.length===2&&ns(p[0])===nh(e.hw)&&ns(p[1])===nh(e.hw)?p.join(" / "):e.pr};
let err=0,mute=0;const E=(...a)=>{err++;console.log('!',...a)};
const kanaOk=(t,r)=>{ // kana in the text must appear, in order, in the reading
  const c=s=>s.replace(/[\s{}。、！？・「」!?,.〜…]/g,'').replace(/[ァ-ヶ]/g,m=>String.fromCharCode(m.charCodeAt(0)-0x60));
  const re='^'+c(t).replace(/[^ぁ-ゖー]+/g,'(.+)')+'$';return new RegExp(re).test(c(r))&&/^[ぁ-ゖー]+$/.test(c(r))};
// course/src/yomi.txt: spellings a Japanese voice tends to misread, and the kana to speak instead; every use in the course must agree
const YOMI=fs.readFileSync('course/src/yomi.txt','utf8').split(/\r?\n/).filter(l=>l&&l[0]!==';').map(l=>{const [a,b]=l.split('|');return {a,b,re:new RegExp(a,'g'),n:0}});
const hira=s=>s.replace(/[\s{}]/g,'').replace(/[ァ-ヶ]/g,m=>String.fromCharCode(m.charCodeAt(0)-0x60));
const yomiOk=(at,t,r)=>{for(const y of YOMI){const n=(t.replace(/[\s{}]/g,'').match(y.re)||[]).length;y.n+=n;if(n>hira(r).split(hira(y.b)).length-1)E(at,'yomi',y.a,y.b,t,r)}};
for(const L of ['en','ja','tw']){
  const U=[];let u;
  for(const src of [L,L+'2'])fs.readFileSync(`course/src/${src}.txt`,'utf8').split(/\r?\n/).forEach((l,n)=>{
    if(!l.trim())return;const k=l[0],p=l.slice(2).split('|');const at=`${src}:${n+1}`;
    if(k==='#'){u={id:p[0],lv:+p[1],t:p[2],goal:p[3],v:[],g:[],d:[],q:[]};U.push(u)}
    else if(k==='v'&&L==='tw'){const [,id,from,ix]=/^(\d+)(?:@(\d+))?(?::(\d+))?$/.exec(p[0])||[];const e=moe[id];if(!e)return E(at,'no id',p[0]); // id:n is the entry's own example, id@other:n one from another entry
      const x=ix!==undefined?moe[from||id]?.ex[+ix]:null;if(ix!==undefined&&!x)return E(at,'no ex',p[0]);
      if(p.length!==2&&(p.length!==5||x))return E(at,'fields',p.length,l);
      const o={w:e.hw,r:alt(e),m:p[1],id};
      const af=(p,s)=>{const n=s&&p+s.match(/([^/]+)\.mp3$/)[1].replace(/\W/g,'_')+'.mp3';return n&&fs.existsSync('course/data/audio/'+n)?n:undefined};o.a=af('w',e.au);if(!o.a)mute++;
      if(x){o.xa=af('x',x[3]);if(!o.xa)mute++;o.x=x[0];o.xr=x[1];o.xm=x[2].replace(/^\(|\)$/g,'');if(from)o.xi=from}
      if(p.length===5){o.x=p[2];o.xr=p[3];o.xm=p[4];o.own=1} // written for this course, so there is no recording
      if(o.x&&from!==undefined&&!o.x.includes(o.w))E(at,'word not in example',o.w,o.x);if(o.own&&!o.x.includes(o.w))E(at,'word not in example',o.w,o.x);
      u.v.push(o)}
    else if(k==='v'){if(p.length!==(L==='en'?5:6))E(at,'fields',p.length,l);
      const o=L==='en'?{w:p[0],r:p[1],m:p[2],x:p[3],xm:p[4]}:{w:p[0],r:p[1],m:p[2],x:p[3],xr:p[4],xm:p[5]};
      if(!/\{[^}]+\}/.test(o.x))E(at,'no braces',l);
      if(L==='ja'){if(!kanaOk(o.x,o.xr))E(at,'kana',o.x,o.xr);if(!kanaOk(o.w,o.r))E(at,'kana w',o.w,o.r);yomiOk(at,o.w,o.r);yomiOk(at,o.x,o.xr)}
      u.v.push(o)}
    else if(k==='g'){if(p.length!==2)E(at,'g fields',p.length);u.g.push(p)}
    else if(k==='d'){if(p.length!==4)E(at,'d fields',p.length);if(L==='ja'&&!kanaOk(p[1],p[2]))E(at,'kana d',p[1],p[2]);if(L==='ja')yomiOk(at,p[1],p[2]);u.d.push(p)}
    else if(k==='q'){if(p.length!==6)E(at,'q fields',p.length,l);if(new Set(p.slice(1,5)).size!==4)E(at,'dup opts',l);u.q.push({q:p[0],o:p.slice(1,5),e:p[5]})}
    else E(at,'unknown',l)});
  U.sort((a,b)=>a.lv-b.lv); // stable: old units first, new ones after them in each level
  const seen={};for(const x of U){if(seen[x.id])E('dup id',x.id);seen[x.id]=1;for(const v of x.v){const k='w '+v.w+(L==='en'?'':' '+v.r);if(seen[k])console.log('repeat',L,v.w,seen[k],x.id);seen[k]=x.id}}
  for(const x of U){if(x.v.length<12)E(x.id,'vocab',x.v.length);if(x.q.length!==3)E(x.id,'q',x.q.length)}
  if(L==='tw'){ // extra sentences for the listening practice, kept apart from the unit's words
    const own=new Set(U.flatMap(x=>x.v.map(v=>v.x)));let t;
    fs.readFileSync('course/src/tw-listen.txt','utf8').split(/\r?\n/).forEach((l,n)=>{
      if(!l.trim()||l[0]===';')return;const at='tw-listen:'+(n+1),p=l.slice(2).split('|');
      if(l[0]==='#'){t=U.find(x=>x.id===p[0]);if(!t)E(at,'no unit',l);else t.s=[];return}
      const [id,ix]=p[0].split(':'),e=moe[id],q=ix===undefined?e&&[e.hw,alt(e),p[2],e.au]:e?.ex[+ix];
      if(l[0]!=='l'||!q||q[0]!==p[1]||!q[2]||(ix===undefined)!==(p.length===3))return E(at,'does not match the dictionary',l);
      if(own.has(q[0]))return E(at,'used twice',q[0]);own.add(q[0]);
      const a=(ix===undefined?'w':'x')+q[3].match(/([^/]+)\.mp3$/)[1].replace(/\W/g,'_')+'.mp3';
      if(!fs.existsSync('course/data/audio/'+a)){mute++;return}
      t.s.push({x:q[0],xr:q[1],xm:q[2].replace(/^\(|\)$/g,''),a})});
    for(const x of U)if((x.s?.length||0)<10)console.log('few listening sentences',x.id,x.s?.length||0);
    fs.mkdirSync('course/site/audio',{recursive:true});
    const pack=(name,list,keys)=>{ // the recordings back to back, bytes unchanged; "pack:start:length" finds each
      const parts=[];let at=0;
      for(const v of list)for(const k of keys)if(v[k]){const b=fs.readFileSync('course/data/audio/'+v[k]);v[k]=name+':'+at+':'+b.length;at+=b.length;parts.push(b)}
      if(parts.length)fs.writeFileSync('course/site/audio/'+name+'.mp3',Buffer.concat(parts))};
    for(const x of U){pack(x.id,x.v,['a','xa']);pack(x.id+'x',x.s||[],['a'])}}
  fs.writeFileSync(`course/site/data-${L}.js`,`(window.COURSE??={}).${L}=[\n`+U.map(x=>JSON.stringify(x)).join(',\n')+'\n];\n'+(L==='ja'?`window.YOMI=${JSON.stringify(YOMI.map(y=>[y.a,y.b]))};\n`:''));
  console.log(L,'units',U.length,'vocab',U.reduce((a,x)=>a+x.v.length,0),'q',U.reduce((a,x)=>a+x.q.length,0),'dialogue lines',U.reduce((a,x)=>a+x.d.length,0),...(L==='tw'?['listening',U.reduce((a,x)=>a+(x.s?.length||0),0)]:[]));
}
for(const y of YOMI)if(!y.n)E('yomi rule never used',y.a);
// stamp the scripts with a hash of their content, so a browser never mixes an old file with a new one
const page='course/site/index.html';
fs.writeFileSync(page,fs.readFileSync(page,'utf8').replace(/src="((?:data-\w+|app)\.js)(?:\?v=\w+)?"/g,(_,f)=>`src="${f}?v=${createHash('sha256').update(fs.readFileSync('course/site/'+f)).digest('hex').slice(0,10)}"`));
console.log('Taiwanese recordings missing',mute);console.log('errors',err);process.exitCode=err?1:0;
