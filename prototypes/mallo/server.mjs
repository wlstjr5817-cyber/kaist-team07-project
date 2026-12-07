import http from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import './web/prompts.js';

const site=new URL('./web/',import.meta.url);
const port=47821;
const extensionOrigin='chrome-extension://ohmapcblmcjgfpabopohmffojlooljig';
const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
const origins=new Set([extensionOrigin,...[...hosts].map(host=>'http://'+host)]);
const staticFiles={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/prompts.js':'prompts.js','/style.css':'style.css'};
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript'};
const windows=process.platform==='win32';

function executable(envName,name,candidates) {
  const configured=process.env[envName];
  if(configured)return path.isAbsolute(configured)&&existsSync(configured)?configured:null;
  for(const candidate of candidates)if(candidate&&existsSync(candidate))return candidate;
  for(const dir of (process.env.PATH||'').split(path.delimiter)){
    if(!dir)continue;
    const p=path.join(dir,name+(windows?'.exe':''));
    if(existsSync(p))return p;
  }
  return null;
}
const claude=executable('CLAUDE_BIN','claude',[
  path.join(os.homedir(),'.local','bin',windows?'claude.exe':'claude'),
  process.env.APPDATA&&path.join(process.env.APPDATA,'npm','node_modules','@anthropic-ai','claude-code','bin','claude.exe')
]);
let desktopCodex=process.env.CODEX_ELECTRON_RESOURCES_PATH&&path.join(process.env.CODEX_ELECTRON_RESOURCES_PATH,'codex.exe');
if(windows&&!desktopCodex){
  const lookup=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1 -ExpandProperty InstallLocation)"],{encoding:'utf8',windowsHide:true,timeout:3000});
  if(lookup.stdout?.trim())desktopCodex=path.join(lookup.stdout.trim(),'app','resources','codex.exe');
}
const codex=executable('CODEX_BIN','codex',[desktopCodex]);
const useOpenAI=process.env.MALLO_USE_OPENAI_API==='1'&&Boolean(process.env.OPENAI_API_KEY);
export const capabilities={draft:Boolean(claude),reflect:Boolean(claude),review:useOpenAI||Boolean(codex),codex:Boolean(codex)};

function run(exe,args,prompt,cwd) {
  return new Promise((resolve,reject)=>{
    const env={...process.env,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1'};
    for(const name of ['OPENAI_API_KEY','ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','CLAUDE_CODE_OAUTH_TOKEN','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','CLAUDE_CODE_USE_FOUNDRY'])delete env[name];
    const child=spawn(exe,args,{cwd,env,windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']});
    let stdout='',finished=false;
    const end=(error)=>{if(finished)return;finished=true;clearTimeout(timer);error?reject(error):resolve(stdout);};
    const timer=setTimeout(()=>{child.kill();end(Error('AI 요청 시간 초과'));},75000);
    child.stdout.setEncoding('utf8');child.stdout.on('data',s=>{stdout+=s;if(stdout.length>1000000){child.kill();end(Error('응답 크기 초과'));}});
    child.stderr.resume();child.stdin.on('error',()=>{});child.on('error',end);
    child.on('close',code=>end(code===0?null:Error('계정 로그인 또는 네트워크 연결을 확인해 주세요.')));
    child.stdin.end(prompt,'utf8');
  });
}
async function ask(action,data) {
  if(!capabilities[action])throw Error('연결 경로가 설정되지 않았습니다.');
  const prompt=globalThis.MalloPrompt(action,data);
  if(action==='review'&&useOpenAI){
    const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',input:prompt,store:false,max_output_tokens:400}),signal:AbortSignal.timeout(70000)});
    if(!r.ok)throw Error('OpenAI 요청 실패');
    const v=await r.json();const text=v.output?.flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n');
    if(!text)throw Error('빈 응답');return {provider:'OpenAI API',text};
  }
  const folder=await mkdtemp(path.join(os.tmpdir(),'mallo-session-'));
  try{
    if(action==='draft'||action==='reflect'){
      const raw=await run(claude,['-p','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--no-session-persistence','--output-format','json'],prompt,folder);
      const v=JSON.parse(raw);if(v.is_error||!v.result?.trim())throw Error('Claude 응답 실패');return {provider:'Claude Code',text:v.result.trim()};
    }
    const out=path.join(folder,'response.txt');
    await run(codex,['exec','--skip-git-repo-check','--ephemeral','--ignore-user-config','--ignore-rules','--sandbox','read-only','-c','features.shell_tool=false','--output-last-message',out,'-'],prompt,folder);
    const text=(await readFile(out,'utf8')).trim();if(!text)throw Error('Codex 응답 실패');return {provider:action==='review'?'GPT · Codex 로그인':'Codex',text};
  }finally{await rm(folder,{recursive:true,force:true}).catch(()=>{});}
}
export function createApp(provider=ask,advertised=capabilities){
  let busy=false;
  return http.createServer(async(req,res)=>{
    const reply=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
    if(!hosts.has(req.headers.host)){reply(403,{error:'host'});return;}
    const url=new URL(req.url,'http://127.0.0.1');
    if(req.method==='GET'&&Object.hasOwn(staticFiles,url.pathname)){
      const file=staticFiles[url.pathname];
      try{const bytes=await readFile(new URL(file,site));res.writeHead(200,{'Content-Type':mime[path.extname(file)]+'; charset=utf-8','X-Content-Type-Options':'nosniff'});res.end(bytes);}catch{reply(404,{error:'file'});}return;
    }
    if(!url.pathname.startsWith('/api/')){reply(404,{error:'path'});return;}
    const origin=req.headers.origin;
    if(!origins.has(origin)){reply(403,{error:'origin'});return;}
    res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Mallo-Client');res.setHeader('Access-Control-Allow-Methods','POST');res.writeHead(204);res.end();return;}
    if(req.method!=='POST'||req.headers['x-mallo-client']!=='journal-v1'||!/^application\/json\b/.test(req.headers['content-type']||'')){reply(400,{error:'request'});return;}
    const action=url.pathname.slice(5);
    if(action==='status'){reply(200,advertised);return;}
    if(!Object.hasOwn(advertised,action)){reply(404,{error:'action'});return;}
    if(!advertised[action]){reply(503,{error:'provider unavailable'});return;}
    if(busy){reply(429,{error:'busy'});return;}
    let data;
    try{
      const chunks=[];let size=0;
      for await(const c of req){size+=c.length;if(size>80000){reply(413,{error:'size'});return;}chunks.push(c);}
      data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!data||typeof data!=='object'||(action!=='codex'&&(typeof data.original!=='string'||!data.original.trim()||data.original.length>8000))||(action==='review'&&(typeof data.polished!=='string'||!data.polished.trim()||data.polished.length>8000)))throw Error();
    }catch{reply(400,{error:'input'});return;}
    if(busy){reply(429,{error:'busy'});return;}
    busy=true;try{reply(200,await provider(action,action==='codex'?{}:data));}catch{reply(502,{error:'upstream unavailable'});}finally{busy=false;}
  });
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const server=createApp();server.on('error',e=>{console.error('서버 실행 오류:',e.code);process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>console.log('말로일기 http://127.0.0.1:'+port,'|',capabilities));
}
