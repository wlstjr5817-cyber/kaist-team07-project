'use strict';
const $ = id => document.getElementById(id);
const entryPrefix = 'mallo.entry.v1.';
const sample = '오늘 팀 발표를 마쳤다. 내 차례에는 긴장했지만 팀원이 고개를 끄덕여 줘서 끝까지 설명했다.';
const sampleOutput = {
  draft: '오늘 팀 발표를 마쳤다. 내 차례에는 긴장했지만, 팀원이 고개를 끄덕여 줘서 끝까지 설명했다.',
  reflect: '팀원이 고개를 끄덕여 줬을 때 어떤 생각이 들었나요?',
  review: '가상 예시에서는 원문과 초안의 사건과 감정 표현이 같습니다. 초안에는 쉼표만 더했습니다.'
};
const extension = location.protocol === 'chrome-extension:';
const apiRoot = extension ? 'http://127.0.0.1:47821/api/' : new URL('api/',location.href).href;
const localDay = (d = new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const newId = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const blank = () => ({id:newId(),date:localDay(),original:'',polished:'',question:'',answer:'',review:'',mood:'',scene:'alps',sample:false,version:0});
let entry = blank(), connection = {}, activeRequest = 0, handoffAction = '', recognition;
const say = s => { $('status').textContent = s; };
const snapshot = () => {
  Object.assign(entry,{original:$('original').value,polished:$('polished').value,answer:$('answer').value});
  try { sessionStorage.setItem('mallo.working', JSON.stringify(entry)); } catch {}
};
function showWriter(value) {
  activeRequest++; recognition?.stop(); entry = value;
  for (const [key,id] of [['original','original'],['polished','polished'],['answer','answer']]) $(id).value = value[key] || '';
  $('writer').hidden = false; $('archive').hidden = true; $('handoff').hidden = true;
  $('writeNav').setAttribute('aria-current','page'); $('archiveNav').removeAttribute('aria-current');
  $('today').textContent = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(value.date+'T12:00:00'));
  $('today').dateTime = value.date;
  $('welcome').textContent = value.version ? '다시 펼친 하루' : '잠깐, 쉬어갈까요?';
  $('moodHeading').textContent = value.date < localDay() ? '그날 마음은 어땠어요?' : '지금 마음은 어때요?';
  $('demoTag').hidden = !value.sample; $('draftSection').hidden = !value.polished; $('reflection').hidden = !value.question;
  $('question').textContent = value.question; $('reviewText').textContent = value.review; $('reviewText').hidden = !value.review;
  $('writingTools').open = Boolean(value.polished || value.question || value.sample);
  $('receipt').hidden = true;
  renderScenery(entry); showChoices($('moods'), 'mood', entry.mood);
  $('codexResult').hidden = true; say(''); snapshot(); window.scrollTo(0,0);
}
function archive() {
  activeRequest++; recognition?.stop(); snapshot(); $('writer').hidden = true; $('archive').hidden = false; $('handoff').hidden = true;
  $('archiveNav').setAttribute('aria-current','page'); $('writeNav').removeAttribute('aria-current'); say(''); list(); window.scrollTo(0,0);
}
function readEntries() {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(entryPrefix)).flatMap(key => {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        return value?.id && typeof value.original === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date) && !Number.isNaN(dateAtNoon(value.date).getTime()) ? [value] : [];
      } catch { return []; }
    }).sort((a,b) => (b.created || b.updated || 0) - (a.created || a.updated || 0));
  } catch {
    say('이 브라우저가 일기 보관함 접근을 차단했어요.');
    return [];
  }
}
function list() { renderArchive(readEntries(), $('search').value.trim().toLowerCase()); }
const content = v => JSON.stringify([v.original,v.polished,v.question,v.answer,v.review,v.mood,v.scene].map(value => value || ''));
function canReplace() {
  snapshot(); let stored; try {stored=JSON.parse(localStorage.getItem(entryPrefix+entry.id));}catch{}
  const changed = stored ? content(stored) !== content(entry) : Boolean(entry.original || entry.polished || entry.answer || entry.question || entry.mood);
  return !changed || confirm('저장하지 않은 변경을 닫을까요?');
}
function save() {
  snapshot();
  if(!entry.original.trim() && !Object.hasOwn(moods, entry.mood)) {say('기분 하나를 고르거나 한마디를 적어 주세요.');$('moods').firstElementChild.focus();return;}
  try {
    const prev=JSON.parse(localStorage.getItem(entryPrefix+entry.id));
    if(prev && prev.version!==entry.version){say('다른 탭에서 수정한 기록이에요. 내 기록에서 최신 내용을 열어 주세요.');return;}
    const now = Date.now();
    const next={...entry,version:(Number(entry.version)||0)+1,created:entry.created || prev?.updated || now,updated:now};
    localStorage.setItem(entryPrefix+entry.id,JSON.stringify(next)); entry=next; snapshot();
    $('receiptTitle').textContent = '오늘의 마음을 담아두었어요.';
    $('receiptText').textContent = entry.original.trim() || moods[entry.mood] || '';
    $('receipt').hidden = false;
    selectMonth(yearMonth(entry.date), [], entry.date);
    say('이 브라우저에 저장했어요.');
  } catch {say('저장 공간을 사용할 수 없습니다. 원문을 복사해 보관해 주세요.');}
}
async function api(action, data, timeout) {
  const abort = new AbortController(), timer=setTimeout(()=>abort.abort(),timeout);
  try {
    const res=await fetch(apiRoot+action,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-Mallo-Client':'journal-v1'},body:JSON.stringify(data),signal:abort.signal,credentials:'omit'});
    if(!res.ok) throw Error('서비스가 요청을 처리하지 못했습니다.');
    return await res.json();
  } finally {clearTimeout(timer);}
}
async function connect() {
  try {connection=await api('status',{},3500);} catch {connection={};}
  $('connectionState').textContent = [['Claude','draft'],['GPT','review'],['Codex','codex']].map(([label,key])=>label+' · '+(connection[key]?'호출 경로 설정됨':'직접 전달')).join(' / ');
}
function applyResult(action,text) {
  if(action==='draft') {$('polished').value=text; $('draftSection').hidden=false; entry.review='';$('reviewText').hidden=true;}
  if(action==='reflect') {entry.question=text; $('question').textContent=text; $('reflection').hidden=false;}
  if(action==='review') {entry.review=text; $('reviewText').textContent=text; $('reviewText').hidden=false;}
  if(action==='codex') {$('codexResult').textContent=text; $('codexResult').hidden=false;}
  snapshot();
}
function handoff(action,reason) {
  handoffAction=action; const claude=action==='draft'||action==='reflect';
  $('handoffHelp').textContent=reason+' 요청문을 복사해 '+(claude?'Claude':action==='review'?'ChatGPT':'Codex')+'에 보내고 답변을 붙여넣으세요.';
  $('promptText').value=MalloPrompt(action,entry); $('returned').value='';
  $('provider').href=claude?'https://claude.ai/new':action==='review'?'https://chatgpt.com/':'https://chatgpt.com/codex';
  $('provider').textContent=(claude?'Claude':action==='review'?'ChatGPT':'Codex')+' 열기';
  $('handoff').hidden=false; $('handoff').scrollIntoView({block:'center'});
}
async function generate(action) {
  snapshot(); $('handoff').hidden=true;
  if(action!=='codex'&&!entry.original.trim()){say('먼저 원문을 입력해 주세요.');return;}
  if(action==='review'&&!entry.polished.trim()){say('대조할 초안을 먼저 작성해 주세요.');return;}
  if(action==='reflect'&&entry.answer.trim()){say('이미 답한 질문이 있어요. 현재 질문과 답을 그대로 보관합니다.');return;}
  const ticket=++activeRequest, original=entry.original, polished=entry.polished;
  if(entry.sample && original===sample && Object.hasOwn(sampleOutput,action) && (action!=='review'||polished===sampleOutput.draft)) {
    applyResult(action,sampleOutput[action]); say('시연용으로 미리 준비한 예시입니다.'); return;
  }
  if(!connection[action]) {say('');handoff(action,'자동 연결이 설정되지 않았습니다.');return;}
  try {
    say('응답을 기다리고 있습니다…');
    const data=action==='codex'?{}:action==='review'?{original,polished}:{original};
    const result=await api(action,data,85000);
    if(ticket!==activeRequest)return;
    if($('original').value!==original || (action==='review'&&$('polished').value!==polished)){say('입력이 달라졌습니다. 다시 요청해 주세요.');return;}
    if(typeof result.text!=='string'||!result.text.trim()) throw Error('빈 응답');
    applyResult(action,result.text); say(result.provider+' 응답을 받았습니다.');
  } catch {if(ticket===activeRequest){say('자동 호출이 완료되지 않았습니다.');handoff(action,'서비스에 연결할 수 없습니다.');}}
}
function startVoice() {
  if(recognition){recognition.stop();return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){say('키보드의 마이크로 받아쓰거나 직접 입력해 주세요.');$('original').focus();return;}
  const rec=new Speech(), target=entry.id; recognition=rec;rec.lang='ko-KR';rec.continuous=false;rec.interimResults=false;
  rec.onresult=e=>{if(target!==entry.id||$('writer').hidden)return;for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal){const field=$('original');field.value=(field.value.trimEnd()+' '+e.results[i][0].transcript).trim().slice(0,8000);field.dispatchEvent(new Event('input'));}say('받아쓴 내용을 확인해 주세요.');};
  rec.onerror=()=>say('음성 인식을 사용할 수 없습니다. 키보드 마이크나 직접 입력을 이용해 주세요.');
  rec.onend=()=>{recognition=undefined;$('mic').textContent='말로 입력';};
  try {rec.start();$('mic').textContent='입력 마치기';say('듣고 있어요.');}catch {rec.onend();rec.onerror();}
}
$('original').oninput=()=>{activeRequest++;$('handoff').hidden=true;if(entry.original!==$('original').value&&entry.review){entry.review='';$('reviewText').hidden=true;}snapshot();};
$('polished').oninput=()=>{activeRequest++;entry.review='';$('reviewText').hidden=true;$('handoff').hidden=true;snapshot();}; $('answer').oninput=snapshot;
$('save').onclick=save;$('mic').onclick=startVoice;
for(const [id,action] of [['draft','draft'],['review','review'],['reflect','reflect'],['codex','codex']]) $(id).onclick=()=>generate(action);
function newEntry() {
  if(canReplace()) showWriter(blank());
}
$('newEntry').onclick=newEntry; $('another').onclick=newEntry;
$('writeNav').onclick=()=>showWriter(entry); $('archiveNav').onclick=archive; $('search').oninput=list;
$('receiptArchive').onclick=()=>{$('search').value='';archive();};
$('prevMonth').onclick=()=>shiftMonth(-1); $('nextMonth').onclick=()=>shiftMonth(1);
buildChoices($('moods'), moods, 'mood', value => {
  entry.mood = entry.mood === value ? '' : value;
  showChoices($('moods'), 'mood', entry.mood);
  $('receipt').hidden = true; say(''); snapshot();
});
buildChoices($('scenes'), scenes, 'scene', value => {
  entry.scene = value; renderScenery(entry);
  $('receipt').hidden = true; say(''); snapshot();
});
for (const field of ['original','polished','answer']) {
  $(field).addEventListener('input', () => { $('receipt').hidden = true; say(''); });
}
$('demo').onclick=()=>{if(canReplace()){showWriter({...blank(),original:sample,sample:true});say('가상 기록입니다. AI 버튼으로 시연 예시를 확인하세요.');}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('promptText').value);say('요청문을 복사했습니다.');}catch{$('promptText').focus();$('promptText').select();say('선택된 요청문을 복사해 주세요.');}};
$('apply').onclick=()=>{const t=$('returned').value.trim();if(!t){say('먼저 답변을 붙여넣으세요.');return;}applyResult(handoffAction,t);$('handoff').hidden=true;say('붙여넣은 답변을 반영했습니다.');};
$('closeHandoff').onclick=()=>{$('handoff').hidden=true;};
window.addEventListener('storage',()=>{if(!$('archive').hidden)list();});
try{const saved=JSON.parse(sessionStorage.getItem('mallo.working'));if(saved?.id&&saved?.date&&typeof saved.original==='string')entry=saved;}catch{}
showWriter(entry);loadSceneryCredits();connect();
