(() => {
  'use strict';
  const groups = [
    {id:'peace', name:'평온', tone:'calm', color:'#577861', words:'평온 안정 편안 평안', items:[
      ['calm','차분해요'],['comfort','편안해요'],['relief','안도돼요'],['peaceful','평온해요'],['content','만족스러워요'],['secure','든든해요'],['tender','따뜻해요']]},
    {id:'light', name:'기쁨', tone:'joy', color:'#ad6b27', words:'기쁨 행복 설렘 즐거움', items:[
      ['joy','기뻐요'],['excited','설레요'],['proud','뿌듯해요'],['grateful','감사해요'],['delighted','즐거워요'],['hopeful','희망차요'],['affectionate','애틋해요']]},
    {id:'open', name:'호기심', tone:'okay', color:'#587487', words:'중립 호기심 기대 놀람', items:[
      ['okay','그저 그래요'],['curious','궁금해요'],['anticipating','기대돼요'],['focused','집중돼요'],['inspired','영감이 들어요'],['surprised','놀라워요'],['awed','경이로워요']]},
    {id:'ache', name:'쓸쓸함', tone:'low', color:'#856b87', words:'슬픔 상실 외로움 서운함', items:[
      ['low','가라앉아요'],['hurt','서운해요'],['lonely','외로워요'],['empty','허전해요'],['disappointed','실망스러워요'],['longing','그리워요'],['sad','슬퍼요']]},
    {id:'weight', name:'답답함', tone:'tired', color:'#aa6854', words:'피로 분노 화 짜증 지침 답답함', items:[
      ['tired','지쳤어요'],['helpless','무기력해요'],['hollow','허탈해요'],['overwhelmed','벅차요'],['frustrated','답답해요'],['angry','화가 나요'],['irritated','짜증나요']]},
    {id:'uneasy', name:'불안', tone:'tired', color:'#80769b', words:'불안 긴장 두려움 걱정 혼란', items:[
      ['anxious','불안해요'],['tense','긴장돼요'],['impatient','조급해요'],['worried','걱정돼요'],['restless','초조해요'],['afraid','두려워요'],['confused','혼란스러워요']]}
  ];
  const catalog = new Map(groups.flatMap(group => group.items.map(([id,label]) => [id,{id,label,group}])));
  const maxChoices = 3;
  const quickKeys = ['calm','excited','proud','hurt','anxious','tired'];
  const normalize = ids => [...new Set((Array.isArray(ids) ? ids : []).filter(id => catalog.has(id)))].slice(0,maxChoices);
  function fromEntry(entry) {
    const precise = normalize(entry?.feelings);
    return precise.length ? precise : normalize([entry?.mood]);
  }
  const labels = ids => normalize(ids).map(id => catalog.get(id).label);
  const primary = ids => catalog.get(normalize(ids)[0])?.group.tone || '';
  const text = entry => labels(fromEntry(entry)).join(' · ');
  let sequence = 0;
  function make(tag, css, value) {
    const node = document.createElement(tag);
    if (css) node.className = css;
    if (value) node.textContent = value;
    return node;
  }
  function button(css, title) {
    const el = make('button',css,title);
    el.type = 'button';
    return el;
  }
  function mount(root,onChange,{expanded=false}={}) {
    root.classList.remove('mood-row');
    root.classList.add('feeling-picker');
    root.replaceChildren();
    const uid = 'wellness-palette-' + (++sequence);
    const picked = make('div','feeling-picked');
    const quick = make('div','feeling-pills');
    const toggle = button('feeling-toggle','감정 42가지 보기');
    const panel = make('div','feeling-panel');
    const searchLabel = make('label','feeling-search-label','감정 찾기');
    const search = make('input','feeling-search');
    search.type='search';search.autocomplete='off';search.placeholder='예: 서운, 안도, 설레';search.id=uid+'-search';
    searchLabel.htmlFor=search.id;
    const nav = make('div','feeling-filters');
    nav.setAttribute('role','group');nav.setAttribute('aria-label','감정 계열');
    const results = make('div','feeling-results');
    const status = make('p','feeling-status');
    status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    panel.id = uid;panel.hidden=true;toggle.setAttribute('aria-controls',uid);toggle.setAttribute('aria-expanded','false');
    panel.append(searchLabel,search,nav,results);
    root.append(picked,quick,toggle,panel,status);
    let selected=[],active='',disabled=false;
    function activate(id) {
      if (disabled) return;
      if(selected.includes(id))selected=selected.filter(key=>key!==id);
      else if(selected.length>=maxChoices){status.textContent='세 가지까지 고를 수 있어요. 선택한 마음을 다시 눌러 바꿔 보세요.';return;}
      else selected=[...selected,id];
      refresh();onChange([...selected]);
    }
    function chip(id) {
      const item=catalog.get(id),btn=button('feeling-chip',item.label);
      btn.dataset.feeling=id;btn.style.setProperty('--feeling-color',item.group.color);
      btn.addEventListener('click',()=>activate(id));
      return btn;
    }
    function drawList() {
      const query=search.value.trim().replace(/\s+/g,'').toLowerCase();
      const isLabelQuery=query && [...catalog.values()].some(item=>item.label.replace(/\s+/g,'').includes(query));
      const parts=[];
      for(const group of groups) {
        if(!query && active && active!==group.id)continue;
        const matches=group.items.filter(([,label])=>(isLabelQuery?label:label+group.name+group.words).replace(/\s+/g,'').toLowerCase().includes(query));
        if(!matches.length)continue;
        const block=make('div','feeling-set');
        const head=make('p','feeling-group-name',group.name),pills=make('div','feeling-pills');
        pills.append(...matches.map(([id])=>chip(id)));
        block.append(head,pills);parts.push(block);
      }
      if(!parts.length)parts.push(make('p','feeling-no-results','찾는 표현이 없어요. 다른 단어로 찾아보세요.'));
      results.replaceChildren(...parts);
      for(const el of nav.children)el.setAttribute('aria-pressed',String(!query && el.dataset.group===active));
      refresh();
    }
    function refresh() {
      for(const el of root.querySelectorAll('[data-feeling]')) {
        el.setAttribute('aria-pressed',String(selected.includes(el.dataset.feeling)));
        el.disabled=disabled;
      }
      picked.replaceChildren();
      if(!selected.length)picked.textContent='함께 느낀 마음을 세 가지까지 골라요.';
      for(const id of selected) {
        const label=catalog.get(id).label,remove=button('feeling-remove',label+' ×');
        remove.setAttribute('aria-label',label+' 선택 해제');remove.disabled=disabled;
        remove.addEventListener('click',()=>{
          activate(id);
          const next=picked.querySelector('button') || (panel.hidden?toggle:search);
          next.focus({preventScroll:true});
        });
        picked.append(remove);
      }
      picked.dataset.selected=String(Boolean(selected.length));
      status.textContent=selected.length ? selected.length+'가지 선택' : '';
    }
    quick.append(...quickKeys.map(chip));
    for (const [id,label] of [['','전체'],...groups.map(g=>[g.id,g.name])]) {
      const it=button('feeling-filter',label);it.dataset.group=id;
      it.addEventListener('click',()=>{active=id;search.value='';drawList();});nav.append(it);
    }
    search.addEventListener('input',()=>{active='';drawList();});
    toggle.addEventListener('click',()=>{
      panel.hidden=!panel.hidden;quick.hidden=!panel.hidden;
      toggle.setAttribute('aria-expanded',String(!panel.hidden));
      toggle.textContent=panel.hidden?'감정 42가지 보기':'감정 목록 접기';
      if(!panel.hidden){drawList();}
    });
    if(expanded){
      toggle.hidden=true;panel.hidden=false;quick.hidden=true;drawList();
    } else refresh();
    return {
      set(ids){selected=normalize(ids);refresh();},
      disable(value){disabled=Boolean(value);toggle.disabled=disabled;search.disabled=disabled;for(const el of nav.children)el.disabled=disabled;refresh();},
      get(){return [...selected];}
    };
  }
  globalThis.MalloFeelings=Object.freeze({groups,catalog,maxChoices,normalize,fromEntry,labels,primary,text,mount});
})();
