// Local preview for installations without Python
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const types = {html:'text/html',js:'text/javascript',css:'text/css',woff2:'font/woff2',jpg:'image/jpeg',png:'image/png',json:'application/json',glb:'model/gltf-binary'};
http.createServer((req,res)=>{
  const url = req.url.split('?')[0];
  const file = url==='/' ? 'index.html' : url.slice(1);
  const type = types[file.split('.').pop()];
  if (!type || !/^(?:(?:model|vendor|fonts)\/)?[a-zA-Z0-9_-][\w.-]*\.[a-z0-9]+$/.test(file)) {
    res.writeHead(404).end(); return;
  }
  const target = path.join(__dirname,file);
  fs.stat(target,(error,stat)=>{
    if(error || !stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200,{'Content-Type':type,'Content-Length':stat.size,'Cache-Control':'no-cache'});
    fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
  });
}).listen(8790,'127.0.0.1',()=>console.log('http://127.0.0.1:8790/'));
