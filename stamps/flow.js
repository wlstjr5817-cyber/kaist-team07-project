(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const prefix='mallo.design.stamps.v1.', entryPrefix=prefix+'entry.', draftKey=prefix+'draft';
  const feelings=globalThis.MalloFeelings, six=['calm','excited','proud','hurt','anxious','tired'];
  let selected=[],activeGroup='',editId='',activeEntry='',recording=null,usedVoice=false,asked=null,day='';
  const make=(tag,cls='',text='')=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text)e.textContent=text;
    return e;
  };
  function button(label,fn,css='quiet-action'){
    const e=make('button',css,label);e.type='button';e.addEventListener('click',fn);return e;
  }
  let announceTimer=0;
  function announce(message){const s=$('status');if(!s)return;s.textContent=message;clearTimeout(announceTimer);announceTimer=setTimeout(()=>{if(s.textContent===message)s.textContent='';},5000);}
  const label=id=>feelings.catalog.get(id)?.label || '';
  function art(id){
    const e=make('span','stamp-art');e.setAttribute('aria-hidden','true');
    e.innerHTML=globalThis.MalloCharacters.html(id);
    return e;
  }
  function moodRow(ids){
    const row=make('div','stamp-row');
    for(const id of ids){const a=make('span','stamp-mini');a.append(art(id),make('span','stamp-label',label(id)));row.append(a);}
    return row;
  }
  const dateLabel=(v,full=false)=>new Intl.DateTimeFormat('ko-KR',full?{year:'numeric',month:'long',day:'numeric',weekday:'long'}:{month:'long',day:'numeric',weekday:'short'}).format(new Date(v));
  function title(entry){
    if(entry.title)return entry.title;
    const first=sentences(entry.text||'')[0]||'감정만 남겼어요';
    return first.length>35?first.slice(0,34)+'…':first;
  }
  function records(){
    try{
      const result=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);if(!key?.startsWith(entryPrefix))continue;
        try{const v=JSON.parse(localStorage.getItem(key));if(v?.id && Array.isArray(v.moods) && Number.isFinite(v.created))result.push(v);}catch{}
      }
      return result.sort((a,b)=>b.created-a.created);
    }catch{return [];}
  }
  const get=id=>records().find(v=>v.id===id);
  function persist(entry){
    try{localStorage.setItem(entryPrefix+entry.id,JSON.stringify(entry));return true;}
    catch{announce('이 브라우저에 저장할 수 없어요. 입력한 내용은 이 창에 남아 있어요.');return false;}
  }
  // The unsaved diary lives in localStorage so closing the app or tab does not lose it.
  function storeDraft(){grow();syncAskButton();try{localStorage.setItem(draftKey, JSON.stringify({selected,text:$('original').value,editId,open:!$('compose').hidden,asked,day}));}catch{}}
  function clearDraft(){
    selected=[];editId='';usedVoice=false;asked=null;day='';renderAsk();syncLabel();syncDay();$('original').value='';$('compose').hidden=true;
    $('home').dataset.composing='false';displayMic('idle');voiceStatus('');
    try{localStorage.removeItem(draftKey);sessionStorage.removeItem(draftKey);}catch{}
    syncSelection();
  }
  // The diary box grows with the text instead of scrolling inside four lines.
  function grow(){
    const field=$('original');if(!field||$('compose').hidden)return;
    field.style.height='auto';field.style.height=Math.max(112,field.scrollHeight+2)+'px';
  }
  function changeView(id){
    if(recording)requestStop();
    for(const view of ['home','archive','saved'])$(view).hidden=view!==id;
    for(const [nav,active] of [['navHome',id==='home'],['navArchive',id==='archive']]){
      if(active)$(nav).setAttribute('aria-current','page');else $(nav).removeAttribute('aria-current');
    }
    if(id!=='saved')activeEntry='';
    window.scrollTo(0,0);
  }
  function chip(id){
    const b=button('',()=>toggle(id),'stamp-choice');b.dataset.feeling=id;
    b.setAttribute('aria-pressed',String(selected.includes(id)));
    b.append(art(id),make('span','stamp-label',label(id)));return b;
  }
  function toggle(id){
    if(selected.includes(id))selected=selected.filter(v=>v!==id);
    else if(selected.length<3)selected.push(id);
    else{const msg='감정은 세 가지까지 고를 수 있어요. 고른 감정을 다시 누르면 뺄 수 있어요.';announce(msg);if($('picker').open)$('pickerStatus').textContent=msg;return;}
    syncSelection();storeDraft();
  }
  function syncSelection(){
    for(const el of document.querySelectorAll('#quick [data-feeling], #allMoods [data-feeling]'))el.setAttribute('aria-pressed',String(selected.includes(el.dataset.feeling)));
    const names=selected.map(label);
    const writing=$('home').dataset.composing==='true';
    $('selectedText').textContent=names.length?names.join(' · '):(writing?'고른 감정이 없어요. 아래 버튼으로 골라도 되고, 일기만 남겨도 돼요.':'함께 느낀 감정을 세 가지까지 골라요.');
    $('selectedText').classList.toggle('picked',names.length>0);
    if($('moodEdit'))$('moodEdit').textContent=names.length?'고른 감정 바꾸기':'감정 고르기';
    $('moodSave').disabled=!selected.length;
    if($('pickerStatus'))$('pickerStatus').textContent=names.length?'선택한 감정 '+names.length+'개 · '+names.join(' · '):'';
    if($('selectedCharacters'))$('selectedCharacters').replaceChildren(moodRow(selected));
  }
  function drawPicker(){
    const query=$('find').value.trim().toLowerCase(),all=$('allMoods');all.replaceChildren();
    for(const [id,f] of feelings.catalog){
      if(activeGroup && f.group.id!==activeGroup)continue;
      if(query && !(f.label+' '+f.group.name+' '+f.group.words).toLowerCase().includes(query))continue;
      all.append(chip(id));
    }
    if(!all.childElementCount)all.append(make('p','empty-message','찾는 감정이 없어요. 다른 단어나 다른 감정 묶음으로 찾아보세요.'));
    for(const b of $('groups').children)b.setAttribute('aria-pressed',String(b.dataset.group===activeGroup));
  }
  function openPicker(){
    if(recording)requestStop();activeGroup='';$('find').value='';drawPicker();syncSelection();$('picker').showModal();
    $('pickClose').focus({preventScroll:true});
  }
  function voiceStatus(message){$('voiceStatus').textContent=message;}
  function displayMic(state){
    const control=$('speak');
    control.dataset.state=state;
    control.setAttribute('aria-pressed',String(state==='listening'||state==='stopping'));
    const label={idle:usedVoice?'이어 말하기':'말로 일기 쓰기',starting:'마이크 연결 중',listening:'말하기 멈추기',stopping:'마지막 말 정리 중'}[state];
    control.querySelector('[data-mic-label]').textContent=label;
    control.setAttribute('aria-label',label);
    control.disabled=state==='stopping';
    if($('voiceTime') && state!=='listening')$('voiceTime').textContent='';
    const more=$('askVoice');
    if(more)(more.querySelector('[data-ask-label]')||more).textContent={idle:'말로 이어 쓰기',starting:'마이크 연결 중',listening:'말하기 멈추기',stopping:'마지막 말 정리 중'}[state];
  }
  /* The question shows up on the writing screen itself: the writer keeps writing (or speaking)
     in the same diary box, so there is no separate answer box and no change of screen. */
  function renderAsk(){
    const box=$('askArea');if(!box)return;
    box.replaceChildren();box.hidden=!asked;
    syncAskButton();
    if(!asked)return;
    box.append(make('h2','section-heading','일기에 대한 질문'));
    const more=button('',()=>{if(!recording)caretToEnd(false);startVoice();},'pill');more.id='askVoice';
    const mic=$('speak').querySelector('.mic-shape'),name=make('span','','말로 이어 쓰기');name.dataset.askLabel='';
    if(mic)more.append(mic.cloneNode(true));more.append(name);
    // Writing on is just typing in the same diary box; this button only puts the cursor there.
    const type=button('글로 이어 쓰기',async()=>{if(recording)await requestStop();caretToEnd(false);$('original').focus();},'pill');type.id='askType';
    const row=make('div','ask-actions');row.append(more,type);
    box.append(make('p','reflection-question',asked.question),row);
  }
  // After the first question the same button offers another one at any time.
  function syncAskButton(){
    const ask=$('askQuestion');if(!ask)return;
    ask.hidden=false;
    const name=asked?'다시 질문 받기':'일기에 대한 질문 받기';
    if(ask.textContent!==name)ask.textContent=name;
  }
  /* Questions for the diary: one is picked at random, not from what the diary says.
     They say "그 감정" rather than a feeling's name, so they read the same with none, one
     or several feelings chosen. 1–7 come from the team (김한솜); 8–20 are drafts for review. */
  const QUESTIONS=[
    '오늘 그 감정을 느낀 시작점은 어디였나요?',
    '오늘 그 감정을 어떻게 풀어내고 싶나요?',
    '오늘 그 감정을 누구와 나누어 보았나요?',
    '오늘은 그 감정에 더 집중하고 싶나요, 아니면 그냥 그대로 두고 싶나요?',
    '오늘 느낀 그 감정은 특별한 감정인가요, 늘 느끼는 감정인가요?',
    '오늘 어떤 일이 있었기에 그 감정이 더 컸을까요?',
    '오늘 기록해 두고 싶은 감정의 변화는 무엇인가요?',
    '그 감정이 처음 들었을 때 몸은 어떤 느낌이었나요?',
    '지금 다시 떠올리면 그 감정은 그때와 어떻게 달라졌나요?',
    '그 감정을 느꼈던 다른 날이 떠오르나요? 그날과 오늘은 무엇이 달랐나요?',
    '그 순간 나에게 가장 필요했던 것은 무엇이었나요?',
    '오늘의 나에게 해 주고 싶은 말이 있다면 무엇인가요?',
    '오늘 하루를 한 단어로 표현한다면 무엇인가요?',
    '같은 일이 내일 다시 일어난다면 어떻게 하고 싶나요?',
    '오늘 그 감정을 바꾼 작은 계기가 있었나요?',
    '오늘 고마웠던 사람이나 순간이 있었나요?',
    '오늘 스스로 잘 해냈다고 느낀 일은 무엇인가요?',
    '그때 하지 못한 말이 있다면 무엇인가요?',
    '오늘 일기에서 가장 오래 기억하고 싶은 장면은 무엇인가요?',
    '그 감정은 나에게 무엇을 알려 주려 했을까요?'
  ];
  function pickQuestion(avoid=''){
    const pool=QUESTIONS.filter(q=>q!==avoid);
    return pool[Math.floor(Math.random()*pool.length)];
  }
  function caretToEnd(gap){
    const field=$('original');
    if(gap && field.value.trim())field.value=field.value.replace(/\s*$/,'')+'\n\n';
    const end=field.value.length;field.setSelectionRange(end,end);
  }
  async function askQuestion(){
    if(recording)await requestStop();
    const text=$('original').value.trim();
    if(!text){announce('일기를 한 줄이라도 먼저 적어 주세요.');$('original').focus();return;}
    asked={question:pickQuestion(asked?.question),text};
    renderAsk();storeDraft();
    caretToEnd(true);$('original').focus({preventScroll:true});
    $('askArea').scrollIntoView({block:'nearest'});
  }
  function endSession(session,message){
    if(recording!==session)return;
    recording=null;
    clearTimeout(session.guard);clearInterval(session.timer);
    session.engine.onresult=null;session.engine.onstart=null;session.engine.onerror=null;session.engine.onend=null;
    $('original').readOnly=false;
    displayMic('idle');voiceStatus(message);storeDraft();
    session.resolve();
  }
  function requestStop(){
    const session=recording;
    if(!session)return Promise.resolve();
    if(session.stopping)return session.done;
    session.stopping=true;
    displayMic('stopping');voiceStatus('마지막 말을 받아 적고 있어요.');
    // Keep result handlers attached: browsers may send the final hypothesis after stop().
    session.guard=setTimeout(()=>{
      endSession(session,'말한 내용을 읽고 고칠 수 있어요.');
      try{session.engine.abort();}catch{}
    },2100);
    try{session.engine.stop();}catch{endSession(session,'말한 내용을 확인해 주세요.');}
    return session.done;
  }
  function startVoice(){
    if(recording){void requestStop();return;}
    const Engine=window.SpeechRecognition||window.webkitSpeechRecognition, field=$('original');
    if(!Engine){voiceStatus('이 브라우저는 음성 인식을 지원하지 않아요. 글로 쓰거나 키보드의 받아쓰기를 이용해 주세요.');field.focus();return;}
    let engine;
    try{engine=new Engine();}catch{voiceStatus('마이크를 시작하지 못했어요. 글로 남길 수 있어요.');return;}
    const base=field.value;
    const session={engine,left:base.slice(0,field.selectionStart),right:base.slice(field.selectionEnd),stopping:false,started:0};
    session.done=new Promise(resolve=>{session.resolve=resolve;});
    recording=session;field.readOnly=true;
    engine.lang='ko-KR';engine.interimResults=true;engine.continuous=true;engine.maxAlternatives=1;
    displayMic('starting');voiceStatus('마이크 사용 권한을 확인하고 있어요.');
    engine.onstart=()=>{
      if(recording!==session||session.stopping)return;
      usedVoice=true;session.started=Date.now();
      displayMic('listening');voiceStatus('듣는 중');
      const drawTime=()=>{
        const elapsed=Math.floor((Date.now()-session.started)/1000);
        if($('voiceTime'))$('voiceTime').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0');
      };
      drawTime();session.timer=setInterval(drawTime,350);
    };
    engine.onresult=event=>{
      if(recording!==session)return;
      const phrase=Array.from(event.results,item=>item[0]?.transcript?.trim()).filter(Boolean).join(' ');
      if(!phrase)return;
      const mid=(session.left&&!/\s$/.test(session.left)?' ':'')+phrase+(session.right&&!/^\s/.test(session.right)?' ':'');
      field.value=(session.left+mid+session.right).slice(0,8000);
      const caret=Math.min(8000,session.left.length+mid.length);
      field.setSelectionRange(caret,caret);
      storeDraft();
    };
    engine.onerror=event=>{
      const errors={'not-allowed':'마이크 권한이 꺼져 있어요. 브라우저의 사이트 설정에서 마이크를 허용하거나 아래에 직접 써주세요.','service-not-allowed':'이 브라우저의 음성 인식 권한을 확인해 주세요. 직접 쓰기도 가능해요.','audio-capture':'사용할 마이크를 찾지 못했어요. 마이크를 연결하거나 글로 남겨주세요.','no-speech':'목소리가 들리지 않았어요. 버튼을 눌러 다시 말해주세요.',network:'음성 인식 연결이 끊겼어요. 지금까지 받아쓴 글을 확인하고 이어 말할 수 있어요.'};
      endSession(session,errors[event.error]||'음성 인식이 끝났어요. 글을 확인하고 이어 말할 수 있어요.');
    };
    engine.onend=()=>endSession(session,'말한 내용을 읽고 고치거나 이어 말할 수 있어요.');
    try{engine.start();}catch{endSession(session,'마이크를 시작하지 못했어요. 다시 누르거나 글로 남겨주세요.');}
  }
  function syncLabel(){
    const box=document.querySelector('label[for=original]');
    if(box)box.textContent=editId&&get(editId)?.text?'고치는 중인 일기':'내가 쓴 일기';
  }
  /* A diary belongs to the day it is about, which may be earlier than the day it is written.
     day is '' for today; diaryDate on the entry is what the 일기장 calendar reads. */
  const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const validKey=k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(k)&&dayKey(new Date(k+'T12:00:00'))===k;
  const entryDay=e=>validKey(e.diaryDate)?e.diaryDate:dayKey(new Date(e.created));
  const dayTime=e=>validKey(e.diaryDate)?new Date(e.diaryDate+'T12:00:00').getTime():e.created;
  function syncDay(){
    const input=$('diaryDay');if(!input)return;
    const today=dayKey(new Date());
    if(day && (!validKey(day)||day>=today))day='';
    input.max=today;input.value=day||today;
  }
  function compose(voice=false){
    syncLabel();syncDay();
    $('compose').hidden=false;$('home').dataset.composing='true';syncSelection();storeDraft();grow();
    // Start the microphone in the original tap handler to preserve user activation.
    if(voice){startVoice();$('speak').scrollIntoView({block:'nearest'});}
    else {if(recording)void requestStop().then(()=>$('original').focus());else $('original').focus();}
  }
  // Each screen change adds a browser history step, so the phone's back button returns to the
  // previous screen instead of leaving the app. restoring: the change came from that back button.
  let restoring=false;
  function remember(state){
    if(restoring)return;
    const cur=history.state||{};
    if(cur.view===state.view&&(cur.entry||'')===(state.entry||'')&&!!cur.search===!!state.search)return;
    try{history.pushState(state,'');}catch{}
  }
  function openHome(){changeView('home');remember({view:'home'});renderReturn();syncSelection();}
  let saving=false;
  async function save(onlyMood){
    if(saving)return;
    saving=true;
    try{
    await requestStop();
    if($('home').hidden)return;
    if(onlyMood && !selected.length){announce('감정을 하나 골라주세요.');return;}
    const content=$('original').value.trim();
    if(!onlyMood && !content){announce('일기를 한 줄이라도 적어주세요.');$('original').focus();return;}
    if(onlyMood && content && !confirm('쓰던 일기도 함께 저장할까요? 취소하면 쓰던 화면에 머물러요.'))return;
    const old=editId?get(editId):null;
    if(editId && !old){announce('이 일기를 찾을 수 없어요.');return;}
    const now=Date.now(),text=content||old?.text||'';
    const today=dayKey(new Date()),diaryDate=validKey(day)&&day<today?day:today;
    const moodIds=[...selected], response=text?MalloReflect.read(text,moodIds.map(label)):null, question=asked?.question||(text?pickQuestion():'');
    const e={...old,id:old?.id || (crypto.randomUUID?.()||now.toString(36)+Math.random().toString(36).slice(2)),created:old?.created||now,moods:moodIds,text,diaryDate,question,empathy:response?.insight||'',responseSource:'local',answer:'',star:old?.star||'',revisit:old?.revisit||''};
    if(!persist(e))return;
    clearDraft();showSaved(e,true,Boolean(old?.text));
    }finally{saving=false;}
  }
  function dateP(v){return make('p','entry-date',dateLabel(v,true));}
  // A sentence ends at . ! ? followed by a space or line end, so "3.5km" stays whole.
  const sentenceBreak=/((?<=[.!?。！？])[ \t]+|\n+)/u;
  function sentences(value){
    return [...new Set(String(value).split(sentenceBreak).map(l=>l.trim()).filter(l=>l&&!sentenceBreak.test(l)))];
  }
  function anchor(e){
    const lines=sentences(e.text),topic=MalloReflect.read(e.text,e.moods.map(label)).topic;
    return lines.find(s=>MalloReflect.read(s,[]).topic===topic)||lines[0]||e.text;
  }
  // Notes save themselves while typing; no separate save button to find or forget.
  function autosave(field,id,status,extra=()=>({})){
    let timer=0;
    const commit=()=>{
      clearTimeout(timer);
      const current=get(id);if(!current)return;
      const value=field.value.trim();
      if(value===(current[field.dataset.key]||'')){if(status.textContent==='쓰는 중…')status.textContent='';return;}
      if(persist({...current,[field.dataset.key]:value,...(value?extra():{})}))status.textContent=value?'저장됐어요':'지웠어요';
    };
    field.addEventListener('input',()=>{status.textContent='쓰는 중…';clearTimeout(timer);timer=setTimeout(commit,700);});
    field.addEventListener('blur',commit);
  }
  function noteField(cls,key,value,label,placeholder){
    const field=make('textarea',cls);field.rows=2;field.maxLength=3000;field.dataset.key=key;field.value=value||'';
    field.setAttribute('aria-label',label);field.placeholder=placeholder;
    const status=make('span','entry-meta note-status');status.setAttribute('aria-live','polite');
    return [field,status];
  }
  /* Asks right under the button instead of a browser confirm() box: some browsers and app
     views never show those boxes and silently answer "cancel". */
  function confirmHere(anchor,message,yes,no,onYes){
    document.querySelector('.inline-confirm')?.remove();
    const box=make('div','inline-confirm');box.setAttribute('role','group');box.setAttribute('aria-label',message);
    const row=make('div','confirm-actions'),y=button(yes,()=>{box.remove();onYes();},'pill confirm-yes'),n=button(no,()=>{box.remove();},'pill');
    row.append(y,n);box.append(make('p','',message),row);anchor.after(box);y.focus({preventScroll:true});
    box.scrollIntoView({block:'nearest'});
  }
  function removeEntry(e,anchor){
    confirmHere(anchor,'이 일기를 지울까요? 지운 일기는 되살릴 수 없어요.','지우기','그대로 두기',()=>{
      try{localStorage.removeItem(entryPrefix+e.id);}catch{announce('일기를 지우지 못했어요.');return;}
      if(editId===e.id)clearDraft();
      openArchive(true);announce('일기를 지웠어요.');
    });
  }
  // Cancel leaves at once: a new diary is discarded, an edit falls back to the saved diary.
  async function cancelWrite(){
    if(recording)await requestStop();
    const old=editId?get(editId):null,keep=old?[]:[...selected];
    clearDraft();
    if(old){showSaved(old);return;}
    selected=keep;syncSelection();openHome();
  }
  function addWriting(e,anchor){
    if($('original').value.trim() && anchor){
      confirmHere(anchor,'쓰고 있던 일기를 닫고 이 일기를 고칠까요?','고치기','그대로 두기',()=>{$('original').value='';addWriting(e);});
      return;
    }
    // An answer from the older separate box joins the diary text, so it is written in one place.
    editId=e.id;selected=[...e.moods];$('original').value=e.text+(e.answer?'\n\n'+e.answer:'');
    asked=null;day=entryDay(e)<dayKey(new Date())?entryDay(e):'';renderAsk();openHome();compose();caretToEnd(false);
  }
  function bridgeOrigin(){
    if(location.protocol==='chrome-extension:' && location.hostname==='ohmapcblmcjgfpabopohmffojlooljig')return 'http://127.0.0.1:47821';
    if(['localhost','127.0.0.1'].includes(location.hostname) && location.port==='47821')return location.origin;
    return '';
  }
  async function requestBridgeAction(origin,action,payload){
    const response=await fetch(origin+'/api/'+action,{
      method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-Mallo-Client':'journal-v1'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(action==='status'?5000:85000)
    });
    if(!response.ok)throw Error('연결 실패');
    return response.json();
  }
  function appendCloudChoice(card,entry){
    const origin=bridgeOrigin();
    if(!origin||entry.responseSource==='claude'||entry.answer)return;
    const info=make('p','entry-meta');
    info.setAttribute('role','status');
    const action=button('이 일기를 Claude에 보내 질문 받기',async()=>{
      action.disabled=true;info.textContent='내 컴퓨터의 Claude 연결을 확인하고 있어요.';
      try{
        const available=await requestBridgeAction(origin,'status',{});
        if(!available.reflect)throw Error('연결 없음');
        info.textContent='Claude가 이 일기를 읽고 있어요.';
        const reply=await requestBridgeAction(origin,'reflect',{original:entry.text,moods:entry.moods.map(label)});
        const question=String(reply.question||reply.text||'').trim().slice(0,500);
        if(!question)throw Error('빈 응답');
        const current=get(entry.id);
        if(!current||current.text!==entry.text||current.answer)return;
        const update={...current,responseSource:'claude',question};
        if(reply.empathy)update.empathy=String(reply.empathy).trim().slice(0,500);
        if(persist(update) && activeEntry===entry.id)showSaved(update);
      }catch{
        info.textContent='Claude에 연결하지 못했어요. 기기에서 고른 질문을 그대로 읽을 수 있어요.';
        action.disabled=false;
      }
    });
    card.append(action,info);
  }
  // isNew: the screen right after saving (new or edited). Rereading from 일기장 is the only
  // place for 다시 읽고 든 생각; the writing question shows only after saving a new diary.
  function showSaved(e,isNew=false,edited=false){
    if(!e)return;
    const from=history.state?.view||'';
    changeView('saved');activeEntry=e.id;remember({view:'saved',entry:e.id,from});
    const panel=$('savedBody');panel.replaceChildren();
    if(!isNew)panel.append(button('‹ 일기장',()=>{if(history.state?.view==='saved'&&history.state.from==='archive')history.back();else openArchive();},'back-action quiet-action'));
    panel.append(dateP(dayTime(e)),make('h1','view-title',edited?'일기를 고쳤어요':isNew?(entryDay(e)===dayKey(new Date())?'오늘의 ':'')+(e.text?'일기를 남겼어요':'감정을 남겼어요'):title(e)),moodRow(e.moods));
    if(e.text){
      const original=make('section','saved-reflection');
      original.append(make('h2','section-heading','내가 쓴 일기'),make('p','entry-text saved-quote',e.text));
      const tools=make('div','entry-tools');
      tools.append(button('일기 고치기',()=>addWriting(e,tools),'pill'),button('일기 지우기',()=>removeEntry(e,tools),'quiet-action'));
      original.append(tools);
      panel.append(original);
      // Answers written in the older separate box belong to the diary itself.
      if(e.answer)original.querySelector('.saved-quote').after(make('p','entry-text saved-quote',e.answer));
      // The question is a prompt for writing, so it shows right after saving, not when rereading
      // an old diary.
      if(isNew&&!edited){
        const q=make('section','question-area');
        const fromClaude=e.responseSource==='claude';
        q.append(make('h2','section-heading',fromClaude?'Claude의 질문':'일기에 대한 질문'),...(fromClaude?[make('span','entry-meta','Claude Code가 쓴 질문')]:[]));
        q.append(make('p','reflection-question',e.question||pickQuestion()));
        appendCloudChoice(q,e);panel.append(q);
      }
    }else{
      panel.append(make('p','mood-only-note','오늘은 감정만 남겨도 충분해요.'),button('이 감정에 일기 쓰기',ev=>addWriting(e,ev.currentTarget)));
    }
    if(!isNew && e.text){
      const revisit=make('section','recall-card');
      revisit.append(make('h2','section-heading','다시 읽고 든 생각'));
      if(e.revisited)revisit.append(dateP(e.revisited));
      const [note,status]=noteField('return-note','revisit',e.revisit,'다시 읽고 든 생각','지금 다시 읽으니 어떤가요? 쓰는 대로 저장돼요.');
      autosave(note,e.id,status,()=>({revisited:Date.now()}));
      revisit.append(note,status);panel.append(revisit);
    }
    const actions=make('div','entry-actions');actions.append(button('오늘은 여기까지',openHome,'primary-action'),button('일기장 보기',()=>openArchive(true)));panel.append(actions);
    panel.setAttribute('tabindex','-1');panel.focus({preventScroll:true});
  }
  function stampDateDay(date){const d=new Date(date);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;}
  // Old diaries are found in 일기장 (한 달 전 오늘 · 1년 전 오늘), not pushed onto the home screen.
  function renderReturn(){const slot=$('returnLine');if(slot){slot.replaceChildren();slot.hidden=true;}}
  // fresh: opened from a menu, so start at the calendar; the ‹ back link keeps a search open.
  function openArchive(fresh=false){
    storeDraft();changeView('archive');remember({view:'archive'});
    globalThis.MalloArchive.open(fresh===true);
  }
  globalThis.MalloJournal=Object.freeze({records,get,title,openEntry:id=>showSaved(get(id)),openHome,moodRow,dateLabel});
  $('today').textContent=dateLabel(Date.now(),true);$('quick').replaceChildren(...six.map(chip));
  for(const group of [{id:'',name:'전체'},...feelings.groups]){
    const b=button(group.name,()=>{activeGroup=group.id;$('find').value='';drawPicker();},'group-filter');b.dataset.group=group.id;$('groups').append(b);
  }
  $('more').onclick=openPicker;
  $('find').oninput=()=>{activeGroup='';drawPicker();};
  $('pickClose').onclick=()=> $('picker').close();$('pickDone').onclick=()=> $('picker').close();
  $('navHome').onclick=openHome;$('navArchive').onclick=()=>openArchive(true);
  $('moodSave').onclick=()=>save(true);$('writeSave').onclick=()=>save(false);
  if($('brand'))$('brand').onclick=e=>{e.preventDefault();openHome();};
  $('speak').onclick=()=>compose(true);$('type').onclick=()=>compose(false);$('askQuestion').onclick=askQuestion;$('writeCancel').onclick=cancelWrite;
  $('diaryDay').addEventListener('change',()=>{
    const v=$('diaryDay').value,today=dayKey(new Date());
    if(v && v>today){announce('오늘 이후 날짜의 일기는 쓸 수 없어요.');syncDay();return;}
    day=validKey(v)&&v<today?v:'';syncDay();storeDraft();
  });
  if($('moodEdit'))$('moodEdit').onclick=openPicker;
  $('original').addEventListener('input',storeDraft);
  window.addEventListener('popstate',event=>{
    const state=event.state||{view:'home'};
    restoring=true;
    try{
      if($('picker').open)$('picker').close();
      const entry=state.view==='saved'?get(state.entry):null;
      if(entry)showSaved(entry);
      else if(state.view==='archive'||state.view==='saved'){
        // A diary deleted since then: show 일기장 in its place.
        storeDraft();changeView('archive');globalThis.MalloArchive.open(false,!!state.search);
        if(state.view==='saved')history.replaceState({view:'archive'},'');
      }
      else openHome();
    }finally{restoring=false;}
  });
  window.addEventListener('pagehide',()=>{storeDraft();if(recording)requestStop();});
  window.addEventListener('storage',event=>{
    if(event.key && !event.key.startsWith(entryPrefix))return;
    if(!$('archive').hidden)globalThis.MalloArchive.refresh?.();
    else if(!$('home').hidden)renderReturn();
  });
  try{
    const draft=JSON.parse(localStorage.getItem(draftKey)||sessionStorage.getItem(draftKey)||'null');
    if(draft){
      selected=feelings.normalize(draft.selected);editId=(draft.editId && get(draft.editId))?draft.editId:'';
      $('original').value=String(draft.text||'').slice(0,8000);$('compose').hidden=!draft.open;
      const q=draft.asked;
      if(q && typeof q.question==='string' && q.question)asked={question:q.question.slice(0,500),text:typeof q.text==='string'?q.text:String(draft.text||'').trim()};
      day=validKey(draft.day)?draft.day:'';
    }
  }catch{}
  $('home').dataset.composing=String(!$('compose').hidden);
  try{history.replaceState({view:'home'},'');}catch{}
  displayMic('idle');syncSelection();renderReturn();renderAsk();syncLabel();syncDay();grow();
})();
