import http from 'http';import fs from 'fs';import path from 'path';
const root=path.resolve('course/site'),T={'.html':'text/html','.js':'text/javascript','.mp3':'audio/mpeg'};
http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]==='/'?'index.html':(q.url.startsWith('/audio/')?'audio/':'')+path.basename(q.url.split('?')[0]));
fs.readFile(f,(e,d)=>{const h={'content-type':(T[path.extname(f)]||'text/plain')+'; charset=utf-8','cache-control':'no-store'},m=!e&&/^bytes=(\d+)-(\d+)$/.exec(q.headers.range||'');
  if(m){r.writeHead(206,{...h,'content-range':`bytes ${m[1]}-${m[2]}/${d.length}`});return r.end(d.subarray(+m[1],+m[2]+1))}
  r.writeHead(e?404:200,h);r.end(e?'':d)})}).listen(4173,'127.0.0.1');