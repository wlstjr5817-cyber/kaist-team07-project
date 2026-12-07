import http from 'node:http';
import os from 'node:os';
import {readFile} from 'node:fs/promises';
const files={'/':['index.html','text/html'],'/index.html':['index.html','text/html'],'/prompts.js':['prompts.js','application/javascript'],'/app.js':['app.js','application/javascript'],'/style.css':['style.css','text/css']};
const server=http.createServer(async(req,res)=>{
  const route=req.url.split('?')[0];
  if(req.method!=='GET'||!Object.hasOwn(files,route)){res.writeHead(404);res.end();return;}
  const [file,type]=files[route];
  try{const bytes=await readFile(new URL('./web/'+file,import.meta.url));res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff'});res.end(bytes);}catch{res.writeHead(404);res.end();}
});
server.on('error',error=>{console.error('웹 서버 실행 오류:',error.code);process.exitCode=1;});
server.listen(47822,'0.0.0.0',()=>{
  console.log('같은 Wi-Fi에 연결한 iPhone에서 아래 주소를 Safari로 여세요. 종료하려면 Ctrl+C.');
  for(const group of Object.values(os.networkInterfaces()))for(const nic of group||[])if(nic.family==='IPv4'&&!nic.internal)console.log('http://'+nic.address+':47822');
});
