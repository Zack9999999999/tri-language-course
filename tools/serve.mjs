import http from 'http';import fs from 'fs';import path from 'path';
const root=path.resolve('course/site'),T={'.html':'text/html','.js':'text/javascript','.mp3':'audio/mpeg'};
http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]==='/'?'index.html':(q.url.startsWith('/audio/')?'audio/':'')+path.basename(q.url.split('?')[0]));
fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':(T[path.extname(f)]||'text/plain')+'; charset=utf-8','cache-control':'no-store'});r.end(e?'':d)})}).listen(4173,'127.0.0.1');