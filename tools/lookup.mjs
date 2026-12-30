// Reads public dictionary pages (text only, CC BY-ND 3.0 TW) and records headword, reading, gloss, examples.
import fs from 'fs';
const B='https://sutian.moe.edu.tw';
const [file,...list]=process.argv.slice(2);if(!list.length){console.log('node tools/lookup.mjs <out.json> <word>... (P:fragment finds proverbs, I:number reads one entry by its id)');process.exit(1)}
const units=[list.join(' ')];
const dec=s=>s.replace(/<button[\s\S]*?<\/button>/g,'').replace(/<[^>]+>/g,' ').replace(/&#x27;|&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(B+u);if(r.ok)return await r.text()}catch{}await sleep(1500)}return ''};
const out=[];
const jobs=units.flatMap((l,u)=>l.split(' ').map(raw=>({u,raw})));let ji=0;const slot=[];
const work=async()=>{while(ji<jobs.length){const J=ji++,{u,raw}=jobs[J];
  const P=raw.startsWith('P:'),w=raw.replace('P:','');
  const one=/^I:(\d+)$/.exec(raw);
  const h=one?'':await get('/zh-hant/tshiau/?lui=tai_su&tsha='+encodeURIComponent(w));await sleep(60);
  const tabs=h.match(/<table[\s\S]*?<\/table>/g)||[];
  const t=tabs.filter(x=>P||/完全符合/.test(x)).join('');
  let ids=one?[one[1]]:[...new Set([...t.matchAll(/\/zh-hant\/su\/(\d+)\//g)].map(m=>m[1]))].slice(0,P?6:4);
  const e=[];
  for(const id of ids){
    const p=await get('/zh-hant/su/'+id+'/');await sleep(60);
    const m=p.slice(p.indexOf('id="main"'));
    const hw=dec((m.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)||[])[1]||'');
    const pr=dec((m.match(/<ul class="fs-4[^>]*>([\s\S]*?)<\/ul>/)||[])[1]||'');
    const au=(m.match(/data-src="([^"]+)"/)||[])[1]||'';
    const gl=[...m.matchAll(/<p class="h5 lh-base">([\s\S]*?)<\/p>/g)].map(x=>dec(x[1]));
    const ex=[...m.matchAll(/<li class="mb-3">([\s\S]*?)<\/li>/g)].map(x=>{const a=(x[1].match(/data-src="([^"]+)"/)||[])[1]||'';const s=[...x[1].replace(/<button[\s\S]*?<\/button>/g,'').matchAll(/<(span|small)[^>]*>([\s\S]*?)<\/\1>/g)].map(y=>dec(y[2]));return [...s.slice(0,3),a]});
    e.push({id,hw,pr,au,gl,ex});
  }
  slot[J]={u:u+1,w,e};
}};
await Promise.all([work(),work(),work(),work()]);out.push(...slot);
fs.writeFileSync(file,JSON.stringify(out,null,1));
console.log(out.length,'missing:',out.filter(x=>!x.e.length).map(x=>x.w).join(' '));
