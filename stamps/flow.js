(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const prefix='mallo.design.stamps.v1.', entryPrefix=prefix+'entry.', draftKey=prefix+'draft';
  const feelings=globalThis.MalloFeelings, six=['calm','excited','proud','hurt','anxious','tired'];
  let selected=[],activeGroup='',editId='',activeEntry='',recording=null,usedVoice=false;
  const make=(tag,cls='',text='')=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text)e.textContent=text;
    return e;
  };
  function button(label,fn,css='quiet-action'){
    const e=make('button',css,label);e.type='button';e.addEventListener('click',fn);return e;
  }
  function announce(message){if($('status'))$('status').textContent=message;}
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
    const first=sentences(entry.text||'')[0]||'이 마음만 남겼어요';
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
  function storeDraft(){try{sessionStorage.setItem(draftKey, JSON.stringify({selected,text:$('original').value,editId,open:!$('compose').hidden}));}catch{}}
  function clearDraft(){
    selected=[];editId='';usedVoice=false;$('original').value='';$('compose').hidden=true;
    $('home').dataset.composing='false';displayMic('idle');voiceStatus('');
    try{sessionStorage.removeItem(draftKey);}catch{}
    syncSelection();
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
    $('selectedText').textContent=names.length?names.join(' · '):'함께 느낀 마음을 세 가지까지 골라요.';
    $('moodSave').disabled=!selected.length;
    if($('pickerStatus'))$('pickerStatus').textContent=names.length?'선택한 마음 '+names.length+'개 · '+names.join(' · '):'';
    if($('selectedCharacters'))$('selectedCharacters').replaceChildren(moodRow(selected));
  }
  function drawPicker(){
    const query=$('find').value.trim().toLowerCase(),all=$('allMoods');all.replaceChildren();
    for(const [id,f] of feelings.catalog){
      if(activeGroup && f.group.id!==activeGroup)continue;
      if(query && !(f.label+' '+f.group.name+' '+f.group.words).toLowerCase().includes(query))continue;
      all.append(chip(id));
    }
    if(!all.childElementCount)all.append(make('p','empty-message','찾는 마음이 없어요. 다른 단어나 다른 감정 묶음으로 찾아보세요.'));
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
  function compose(voice=false){
    $('compose').hidden=false;$('home').dataset.composing='true';storeDraft();
    // Start the microphone in the original tap handler to preserve user activation.
    if(voice){startVoice();$('speak').scrollIntoView({block:'nearest'});}
    else {if(recording)void requestStop().then(()=>$('original').focus());else $('original').focus();}
  }
  function openHome(){changeView('home');renderReturn();syncSelection();}
  let saving=false;
  async function save(onlyMood){
    if(saving)return;
    saving=true;
    try{
    await requestStop();
    if($('home').hidden)return;
    if(onlyMood && !selected.length){announce('마음 우표 하나를 골라주세요.');return;}
    const content=$('original').value.trim();
    if(!onlyMood && !content){announce('남길 말을 한 줄 적어주세요.');$('original').focus();return;}
    if(onlyMood && content && !confirm('쓰던 한 장면도 함께 저장할까요? 취소하면 쓰던 화면에 머물러요.'))return;
    const old=editId?get(editId):null;
    if(editId && !old){announce('이 기록을 찾을 수 없어요.');return;}
    const now=Date.now(),text=content||old?.text||'';
    const moodIds=[...selected], response=text?MalloReflect.read(text,moodIds.map(label)):null;
    const e={...old,id:old?.id || (crypto.randomUUID?.()||now.toString(36)+Math.random().toString(36).slice(2)),created:old?.created||now,moods:moodIds,text,question:response?.question||'',empathy:response?.insight||'',responseSource:'local',answer:old?.answer||'',star:old?.star||'',revisit:old?.revisit||''};
    if(!persist(e))return;
    clearDraft();showSaved(e,true);
    }finally{saving=false;}
  }
  function dateP(v){return make('p','entry-date',dateLabel(v,true));}
  function sentences(value){
    const parts=value.match(/[^.!?。！？\n]+[.!?。！？]*|[^\n]+$/gu)||[value];
    return [...new Set(parts.map(l=>l.trim()).filter(Boolean))];
  }
  function anchor(e){
    const lines=sentences(e.text),topic=MalloReflect.read(e.text,e.moods.map(label)).topic;
    return lines.find(s=>MalloReflect.read(s,[]).topic===topic)||lines[0]||e.text;
  }
  function appendStarControl(parent,e){
    const detail=make('details','star-control'),summary=make('summary','quiet-action',e.star?'★ 간직한 한 줄 바꾸기':'☆ 간직할 한 줄 고르기');detail.append(summary);
    for(const sentence of sentences(e.text)){
      const b=button(sentence,()=>{
        const current=get(e.id);if(!current)return;
        const updated={...current,star:sentence};if(!persist(updated))return;
        announce('다시 만날 한 줄에 간직했어요.');showSaved(updated,false);
      },'sentence-choice');
      b.setAttribute('aria-pressed',String(e.star===sentence));detail.append(b);
    }
    if(e.star)detail.append(button('별표 해제',()=>{const item=get(e.id);if(item && persist({...item,star:''}))showSaved(get(e.id),false);}));
    parent.append(detail);
    if(e.star)parent.append(make('blockquote','starred-note','★ '+e.star));
  }
  function addWriting(e){
    if($('original').value.trim() && !confirm('쓰고 있던 메모를 닫고 이 기록에 이어 쓸까요?'))return;
    editId=e.id;selected=[...e.moods];$('original').value=e.text;openHome();compose();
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
  function showSaved(e,isNew=false){
    if(!e)return;
    changeView('saved');activeEntry=e.id;
    const panel=$('savedBody');panel.replaceChildren();
    if(!isNew)panel.append(button('‹ 마음 서랍',openArchive,'back-action quiet-action'));
    panel.append(dateP(e.created),make('h1','view-title',isNew?'오늘의 마음을 남겼어요':title(e)),moodRow(e.moods));
    if(e.text){
      const original=make('section','saved-reflection');
      original.append(make('h2','section-heading',isNew?'내가 쓴 일기':'그날의 내 말'),make('p','entry-text saved-quote',e.text));
      appendStarControl(original,e);panel.append(original);
      const reply=MalloReflect.read(e.text,e.moods.map(label));
      const q=make('section','question-area');
      q.append(make('h2','section-heading','AI의 답장'),make('span','entry-meta',e.responseSource==='claude'?'Claude Code의 질문':'기기에서 일기의 표현과 감정을 읽고 고른 답장'),
        make('p','empathy-message',e.empathy||reply.insight),make('p','reflection-question',e.question||reply.question));
      const answer=make('details','answer-area'),summary=make('summary','quiet-action',e.answer?'내가 남긴 생각':'내 생각 남기기');
      answer.append(summary);
      const note=make('textarea','answer-text');note.maxLength=3000;note.rows=3;note.setAttribute('aria-label','회고 질문에 답하기');note.value=e.answer||'';
      answer.append(note,button('내 생각 저장하기',()=>{
        const current=get(e.id), value=note.value.trim();
        if(!value){note.focus();announce('남길 생각을 한 줄 써주세요.');return;}
        if(current&&persist({...current,answer:value})){
          showSaved(get(e.id),false);announce('이 일기에 생각을 함께 남겼어요.');
        }
      },'primary-action'));
      q.append(answer);
      if(e.answer)q.append(make('p','entry-text my-answer',e.answer));
      appendCloudChoice(q,e);panel.append(q);
    }else{
      panel.append(make('p','mood-only-note','오늘은 이 마음만으로도 충분해요.'),button('이 일기에 글 덧붙이기',()=>addWriting(e)));
    }
    if(e.revisit){
      const revisit=make('section','recall-card');
      revisit.append(make('h2','section-heading','다시 읽은 날의 생각'));
      if(e.revisited)revisit.append(dateP(e.revisited));
      revisit.append(make('p','entry-text',e.revisit));panel.append(revisit);
    }else if(!isNew){
      const later=make('details','revisit-entry');later.append(make('summary','quiet-action','지금의 생각 덧붙이기'),recallCard(e));panel.append(later);
    }
    const actions=make('div','entry-actions');actions.append(button('오늘은 여기까지',openHome,'primary-action'),button('마음 서랍 보기',openArchive));panel.append(actions);
    panel.setAttribute('tabindex','-1');panel.focus({preventScroll:true});
  }
  function stampDateDay(date){const d=new Date(date);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;}
  function recallCard(e){
    const card=make('section','recall-card');
    card.append(make('p','entry-date',dateLabel(e.created)+(e.star?'에 간직한 한 줄':'의 기록')));
    if(e.star||e.text)card.append(make('blockquote','saved-quote',e.star||title(e)));
    card.append(make('h3','section-heading','지금 다시 읽으니 어떤가요?'));
    const a=make('textarea','return-note');a.rows=2;a.maxLength=3000;a.value=e.revisit||'';a.setAttribute('aria-label','지금의 내 생각');card.append(a);
    card.append(button('지금의 생각 남기기',()=>{const current=get(e.id);if(!a.value.trim()){a.focus();return;}if(current && persist({...current,revisit:a.value.trim(),revisited:Date.now()}))showSaved(get(e.id),false);},'primary-action'));
    return card;
  }
  function renderReturn(){const slot=$('returnLine');slot.replaceChildren();const e=records().find(x=>x.star && !x.revisit && stampDateDay(Date.now())-stampDateDay(x.created)>=3);slot.hidden=!e;if(e)slot.append(recallCard(e));}
  function openArchive(){
    storeDraft();changeView('archive');
    globalThis.MalloArchive.open();
  }
  globalThis.MalloJournal=Object.freeze({records,get,title,openEntry:id=>showSaved(get(id)),openHome,moodRow,dateLabel});
  $('today').textContent=dateLabel(Date.now(),true);$('quick').replaceChildren(...six.map(chip));
  for(const group of [{id:'',name:'전체'},...feelings.groups]){
    const b=button(group.name,()=>{activeGroup=group.id;$('find').value='';drawPicker();},'group-filter');b.dataset.group=group.id;$('groups').append(b);
  }
  $('more').onclick=openPicker;
  $('find').oninput=()=>{activeGroup='';drawPicker();};
  $('pickClose').onclick=()=> $('picker').close();$('pickDone').onclick=()=> $('picker').close();
  $('navHome').onclick=openHome;$('navArchive').onclick=openArchive;
  $('moodSave').onclick=()=>save(true);$('writeSave').onclick=()=>save(false);
  if($('brand'))$('brand').onclick=e=>{e.preventDefault();openHome();};
  $('speak').onclick=()=>compose(true);$('type').onclick=()=>compose(false);
  $('original').addEventListener('input',storeDraft);
  window.addEventListener('pagehide',()=>{storeDraft();if(recording)requestStop();});
  window.addEventListener('storage',event=>{
    if(event.key && !event.key.startsWith(entryPrefix))return;
    if(!$('archive').hidden)globalThis.MalloArchive.refresh?.();
    else if(!$('home').hidden)renderReturn();
  });
  try{
    const draft=JSON.parse(sessionStorage.getItem(draftKey)||'null');
    if(draft){
      selected=feelings.normalize(draft.selected);editId=(draft.editId && get(draft.editId))?draft.editId:'';
      $('original').value=String(draft.text||'').slice(0,8000);$('compose').hidden=!draft.open;
    }
  }catch{}
  $('home').dataset.composing=String(!$('compose').hidden);
  displayMic('idle');syncSelection();renderReturn();
})();
