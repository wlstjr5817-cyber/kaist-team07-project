/* Local Korean reply picker. Order: (1) chosen moods decide which topics are allowed,
   (2) character n-grams pick a topic inside them, (3) otherwise a plain question for the
   mood group. Editorial text, never a diagnosis. */
(() => {
  'use strict';
  const books = {
    control: {text:'어떤 일은 우리에게 달려 있고, 어떤 일은 그렇지 않다.', source:'에픽테토스 · 엥케이리디온 1장, 발췌 번역', url:'https://classics.mit.edu/Epictetus/epicench.html'},
    joy: {text:'좋아하는 사람은 그것을 즐기는 사람만 못하다.', source:'공자 · 논어 옹야편, 발췌 번역', url:'https://ephilosophy.kr/59126/'},
    worry: {text:'우리는 현실보다 상상 속에서 더 자주 괴로워한다.', source:'세네카 · 루킬리우스에게 보내는 편지 13.4, 발췌 번역', url:'https://en.wikisource.org/wiki/Moral_letters_to_Lucilius/Letter_13'}
  };
  // id, training phrases, observations, questions, optional reading.
  const groups = [
    ['unseen','아무도 몰라줬다|아무도 알아주지 않았다|내 공을 다른 사람이 가져갔다|밤새 준비했는데 칭찬 한마디 없었다|당연하게 여겨 서운하다|애쓴 보람이 없고 허탈했다|내 노력도 알아줬으면 했다|인정받고 싶었다|수고했다는 말 한마디 듣고 싶었다|서운해요 섭섭해요 허탈해요',
     ['애쓴 시간을 누군가 알아봐 주길 바라는 마음도 있었겠어요.','수고했다는 한마디가 유난히 크게 느껴지는 날이 있지요.'],
     ['오늘 누군가 한마디 해줬다면, 어떤 말을 가장 듣고 싶었나요?','오늘 스스로에게 돌려주고 싶은 칭찬이 하나 있다면 무엇인가요?']],
    ['tired','야근하고 돌아와 몸이 무겁다|쉴 틈 없이 바빴다|일이 너무 많아서 지쳤다|하루 종일 돌보느라 기진맥진했다|기운이 빠지고 피곤하다|집에 와서 아무것도 하고 싶지 않다|온종일 일에 치였다|너무 벅차서 쉬고 싶다|지쳐요 피곤해요 버거워요 소진됐어요',
     ['하루를 버텨낸 몸과 마음도 잠깐 돌봄을 받아도 좋아요.','지금은 천천히 숨을 돌릴 자리가 그리울 수도 있겠어요.'],
     ['오늘 하루에서 딱 한 가지를 잠시 내려놓아도 된다면 무엇일까요?','지금 몸이 먼저 청하는 작은 쉼은 어떤 모습인가요?']],
    ['worry','발표를 앞두고 긴장된다|내일 면접이 걱정이다|시험에서 떨어질까 봐 겁이 난다|결과가 어떻게 나올지 몰라 초조하다|괜히 실수할까 봐 불안하다|앞날이 막막하다|오지도 않은 일 때문에 잠이 안 왔다|미래가 두렵고 마음이 조급하다|걱정돼요 불안해요 초조해요 두려워요 긴장돼요',
     ['아직 정해지지 않은 일을 기다리는 동안에도 마음은 많이 움직이지요.','마음속에서 여러 가능성을 오래 헤아린 날일 수 있겠어요.'],
     ['걱정 가운데 오늘 내가 손댈 수 있는 가장 작은 부분은 무엇인가요?','걱정이 조금만 옅어지면, 오늘 저녁에 무엇을 하고 싶나요?'],'worry'],
    ['conflict','친구와 다퉜다|친구랑 싸웠다|싸워서 기분이 상했다|동료가 무례하게 말했다|심한 말을 듣고 화가 났다|부당한 대우에 억울했다|기분 나쁜 말을 들었다|상사가 선을 넘었다|가족과 싸우고 마음이 상했다|참았던 화가 폭발했다|화나요 답답해요 억울해요 짜증나요',
     ['그 순간에 지키고 싶었던 무언가가 있었는지도 모르겠어요.','걸렸던 말을 바로 설명하지 못해도 괜찮아요.'],
     ['그때 상대가 어떤 점을 알아주었으면 했나요?','그 순간으로 잠깐 돌아간다면 내 편에서 어떤 말을 해주고 싶나요?'],'control'],
    ['lonely','사람들 사이에서도 혼자였다|연락할 사람이 없었다|아무에게도 말할 수 없었다|친구들이 나만 빼고 만났다|누군가 보고 싶었다|기댈 사람이 그립다|주말에 혼자 있으니 쓸쓸했다|외롭고 허전하다|외로워요 허전해요 쓸쓸해요 그리워요',
     ['곁에 누가 있었으면 하는 마음을 오늘 여기에 남겨주었네요.','같이 있고 싶은 마음도 소중한 마음이에요.'],
     ['지금 내 이야기를 어떤 방식으로 들어주면 가장 편안할까요?','누군가 곁에 앉아 있다면 제일 먼저 어떤 이야기를 꺼내고 싶나요?']],
    ['loss','가족이 세상을 떠났다|반려견을 떠나보냈다|장례식을 다녀왔다|이별하고 자리가 비었다|돌아가신 할머니가 생각났다|먼저 떠난 친구가 보고 싶었다|헤어지고 마음이 아팠다|무지개다리를 건넜다|강아지가 죽었다|상실과 슬픔이 밀려왔다|슬퍼요 먹먹해요',
     ['소중했던 마음은 오늘도 곁에 머물 수 있어요.','이 마음을 서둘러 정리할 필요는 없어요.'],
     ['오늘 오래 간직하고 싶은 장면이 하나 떠오르나요?','지금 가장 편안한 방식으로 그 마음을 표현한다면 어떤 말이 될까요?']],
    ['regret','아이에게 소리를 지르고 후회했다|내 실수로 일이 틀어졌다|말을 잘못해 미안했다|나를 탓했다|돌이키고 보니 부끄러웠다|다르게 했으면 좋았을 텐데|친구에게 사과하고 싶다|괜히 자책했다|미안해요 후회돼요 자책해요 부끄러워요',
     ['그 순간을 다시 돌아보는 데에도 마음이 들었겠어요.','마음에 걸리는 일을 말로 옮기는 게 가벼운 일만은 아니지요.'],
     ['가까운 친구가 같은 이야기를 했다면 어떤 말부터 건네고 싶나요?','다시 기회가 온다면 작게라도 다르게 해보고 싶은 것은 무엇인가요?']],
    ['progress','발표를 무사히 마쳤다|시험에 합격했다|마침내 목표를 달성했다|오래 준비한 일을 끝냈다|프로젝트를 완성했다|처음으로 끝까지 해냈다|내 아이디어가 채택됐다|기획안이 통과됐다|칭찬받아 뿌듯했다|전보다 잘해서 자신감이 생겼다|뿌듯해요 성취감 기뻐요 자신있어요',
     ['여기까지 온 내 몫의 노력도 기억해둘 만해요.','해냈다는 느낌을 잠시 더 누려도 좋아요.'],
     ['오늘의 나에게 특히 잘했다고 말해주고 싶은 순간은 언제인가요?','이번에 해낸 일 중 다음에도 기억하고 싶은 나만의 방법은 무엇인가요?'],'joy'],
    ['connection','친구가 따뜻하게 안아줬다|동료가 고개를 끄덕여 힘이 됐다|도와준 사람이 고마웠다|가족에게 응원받았다|동료가 응원해줬다|커피를 사주며 챙겨줬다|친구와 대화하고 위로가 됐다|내 말을 들어주었다|선물해줘서 감동했다|함께 웃어서 행복했다|고마워요 든든해요 감동했어요 사랑스러워요',
     ['서로 마음이 닿았던 순간을 적어두었네요.','작은 말이나 행동 하나가 오래 남는 날이 있지요.'],
     ['그 사람이 해준 일 가운데 오늘 마음에 가장 오래 남은 것은 무엇인가요?','그때의 따뜻함을 한 문장으로 간직한다면 뭐라고 쓸까요?']],
    ['peace','산책하며 바람을 쐬었다|잠깐 쉬니 마음이 가벼워졌다|밖을 걷다가 평온해졌다|창가에서 차를 마셨다|햇빛이 따스해서 기분이 편했다|바다를 보니 차분해졌다|오랜만에 조용히 쉬었다|마음이 놓여 안도했다|차분해요 평온해요 편안해요 안심돼요',
     ['마음이 잠깐 쉬어간 자리를 기록해 두었네요.','오늘의 편안함을 잠깐 더 느껴도 좋아요.'],
     ['그 순간 무엇이 마음을 편안하게 해주었나요?','오늘의 편안함에서 내일로 가져가고 싶은 것은 무엇인가요?']],
    ['joy','오늘 하루 정말 좋았다|기분이 정말 좋았다|맛있는 걸 먹어서 행복했다|맛있는 밥을 먹었다|좋아하는 음식을 먹었다|즐겁게 놀았다|재밌는 하루였다|많이 웃었다|날씨가 좋아서 기분이 좋았다|행복해요 즐거워요 좋아요 맛있어요 재밌어요',
     ['좋았던 하루를 이렇게 남겨두면 나중에 다시 꺼내 볼 수 있어요.','기분 좋은 순간은 짧아도 오래 기억해 둘 만해요.'],
     ['오늘 가장 좋았던 장면을 하나만 고른다면 언제인가요?','오늘의 좋은 기분을 만든 것 중 내일도 해보고 싶은 것은 무엇인가요?'],'joy'],
    ['anticipation','새로운 여행을 앞두고 설렌다|해보고 싶은 일을 발견했다|새로운 시작이 기대됐다|배워보니 호기심이 생겼다|처음 가는 곳이 기대된다|내일 만날 사람을 생각하며 들떴다|도전하고 싶어졌다|신나고 들뜨는 하루였다|설레요 기대돼요 신나요 호기심이 생겨요',
     ['앞으로 만날 무언가를 기다리는 마음이 느껴져요.','마음이 끌리는 방향을 오늘 기록해 두었네요.'],
     ['그중에서도 가장 기다려지는 한 장면은 어떤 모습인가요?','오늘 생긴 호기심을 내일 조금 이어가려면 무엇을 해보고 싶나요?'],'joy']
  ];
  // Which topics each mood group (feelings.js) may receive.
  const allowed = {
    peace:['peace','connection','progress','joy'],
    light:['joy','progress','connection','anticipation','peace'],
    open:['anticipation','peace','progress','joy'],
    ache:['lonely','loss','unseen','regret','conflict'],
    weight:['tired','conflict','unseen','regret'],
    uneasy:['worry','conflict','regret']
  };
  // Used when no topic fits the words: still answers the chosen mood, not a random topic.
  const plain = {
    peace:['편안했던 마음을 오늘 여기에 기록해 두었네요.','오늘 마음을 편하게 해준 것이 있었다면 무엇이었나요?'],
    light:['좋았던 마음을 오늘 여기에 남겨두었네요.','오늘 기분 좋았던 순간을 하나만 더 적어본다면 무엇인가요?'],
    open:['오늘의 마음을 있는 그대로 적어두었네요.','오늘 가장 눈길이 갔던 장면은 무엇이었나요?'],
    ache:['가라앉은 마음도 여기 그대로 두어도 괜찮아요.','지금 그 마음 곁에 무엇이 있으면 조금 덜 쓸쓸할까요?'],
    weight:['무거웠던 하루를 여기까지 적어낸 것만으로도 충분해요.','오늘 가장 무겁게 느껴진 일은 무엇이었나요?'],
    uneasy:['불안한 마음을 글로 옮겨두면 조금 정리가 되기도 해요.','지금 마음을 가장 흔드는 생각은 무엇인가요?']
  };
  // Endings and filler words shared by every topic; matching on them picked random topics.
  const stop=new Set('었다 았다 였다 했다 하다 한다 니다 어요 아요 해요 워요 였어 었어 았어 는데 에서 하고 너무 오늘 하루 정말 있다 있었 없다 싶다 에게 다가 지만 면서 그냥 진짜 아주 계속 하는 했는 이었 없었 왔다 갔다 없었다 있었다 이었다 하였다'.split(' '));
  const counts = (text) => {
    const map=new Map();
    for(const word of String(text).normalize('NFKC').toLowerCase().match(/[가-힣a-z0-9]+/g)||[]){
      for(const n of [2,3])for(let i=0;i+n<=word.length;i++){const gram=word.slice(i,i+n);if(stop.has(gram))continue;map.set(gram,(map.get(gram)||0)+1);}
    }return map;
  };
  // "좋지 않았다", "안 피곤했다", "걱정 없이": drop the negated word so it does not count as said.
  const unnegate = (text) => String(text)
    .replace(/(?:\S+\s+){1,2}(?:않|못하|못했)\S*/gu,' ')
    .replace(/(?:^|\s)(?:안|못)\s+\S+/gu,' ')
    .replace(/\S+\s+(?:없이|없는)(?=\s|$)/gu,' ');
  const docs=groups.flatMap((g,i)=>g[1].split('|').map(t=>({i,v:counts(t)}))),df=new Map();
  for(const {v} of docs)for(const k of v.keys())df.set(k,(df.get(k)||0)+1);
  function vector(map){const v=new Map();let ss=0;for(const [k,f] of map){if(!df.has(k))continue;const w=(1+Math.log(f))*(Math.log((docs.length+1)/(df.get(k)+1))+1);v.set(k,w);ss+=w*w;}if(ss)for(const [k,w] of v)v.set(k,w/Math.sqrt(ss));return v;}
  docs.forEach(d=>{d.v=vector(d.v)});
  function scores(value){const v=vector(counts(value)),all=groups.map(()=>[]);for(const d of docs){let sim=0;for(const [k,w] of d.v)sim+=w*(v.get(k)||0);all[d.i].push(sim);}
    return all.map(xs=>{xs.sort((a,b)=>b-a);return xs[0]*.77+xs[1]*.23;});}
  const ids=groups.map(g=>g[0]);
  const FIT=.13, ALONE=.2, MARGIN=.04;
  function moodGroups(labels){
    const catalog=globalThis.MalloFeelings?.catalog,out=[];
    if(catalog)for(const f of catalog.values())if(labels.includes(f.label)&&!out.includes(f.group.id))out.push(f.group.id);
    return out;
  }
  function read(text='',moods=[]){
    const labels=(Array.isArray(moods)?moods:[moods]).filter(v=>typeof v==='string');
    const raw=String(text||'').trim(),input=raw.slice(0,5000);
    const seed=Array.from(raw.slice(0,180)+labels.join('')).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,7);
    const a=scores(unnegate(input)),b=scores(labels.join(' '));
    if(/(애쓴|수고|노력|준비).{0,34}(몰라주|몰라줬|알아주지|알아줬으면|알아주길|알아주었으면)/su.test(input))a[ids.indexOf('unseen')]+=0.6;
    const rank=xs=>xs.map((v,i)=>[v,i]).sort((x,y)=>y[0]-x[0]);
    const byText=rank(a),mg=moodGroups(labels);
    let pick=-1;
    if(mg.length){
      const ok=new Set(mg.flatMap(id=>allowed[id]||[]));
      const inside=rank(a.map((v,i)=>ok.has(ids[i])?v+.24*b[i]:-1));
      if(inside[0][0]>=FIT)pick=inside[0][1];
    }else if(byText[0][0]>=ALONE&&byText[0][0]-byText[1][0]>=MARGIN)pick=byText[0][1];
    let base;
    if(pick>=0){const g=groups[pick];base={topic:g[0],insight:g[2][seed%g[2].length],question:g[3][seed%g[3].length],wisdom:g[4]?books[g[4]]:undefined};}
    else if(mg.length){const [insight,question]=plain[mg[0]];base={topic:mg[0],insight,question};}
    else{const generic=['오늘 남긴 마음에서 조금 더 들여다보고 싶은 순간은 언제인가요?','지금 내 마음이 한마디 할 수 있다면 뭐라고 말할까요?'];base={topic:'open',insight:'오늘의 이야기를 여기에 잠시 두어도 괜찮아요.',question:generic[seed%2]};}
    return {...personal(base,input,pick),source:'기기 안에서 고른 질문'};
  }
  /* Purpose: help the writer think one step deeper and keep writing. So each question points at
     one moment the writer wrote, then asks what was inside it (why, what it meant, what was wanted),
     never something answerable with a single name or yes/no.
     The last clause of a diary sentence becomes "…던 순간" by Korean ending rules; when no rule
     fits, the sentence is quoted instead. */
  const askAt = {
    unseen:'가장 알아주길 바랐던 건 무엇이었을까요?',
    tired:'무엇이 그렇게 무겁게 느껴졌을까요?',
    worry:'마음 한편에서는 무엇을 바라고 있었을까요?',
    conflict:'그때 나는 무엇을 지키고 싶었을까요?',
    lonely:'그때 누구에게서 어떤 말을 듣고 싶었나요?',
    loss:'그중 오래 간직하고 싶은 건 무엇인가요?',
    regret:'그때 내가 정말 바랐던 건 무엇이었을까요?',
    progress:'그 안에서 스스로 가장 칭찬하고 싶은 내 모습은 무엇인가요?',
    connection:'그 말이나 행동이 왜 그렇게 마음에 닿았을까요?',
    peace:'무엇이 마음을 놓이게 했을까요?',
    joy:'무엇이 가장 오래 마음에 남았나요?',
    anticipation:'그 기대 안에는 어떤 바람이 있을까요?',
    light:'무엇이 가장 오래 마음에 남았나요?',
    open:'무엇이 가장 오래 마음에 남았나요?',
    ache:'그 마음은 정말 무엇을 바라고 있었을까요?',
    weight:'무엇이 그렇게 무겁게 느껴졌을까요?',
    uneasy:'마음 한편에서는 무엇을 바라고 있었을까요?'
  };
  // A wish or thought ("…좋겠다", "…싶다", "…같다", "…걱정이다", "…할까") is not a moment:
  // quote it and ask what lies under it.
  const wishEnd=/(겠다|싶다|싶었다|같다|같았다|바란다|걱정이다|걱정된다|까)$/u;
  function wish(sentence){
    if(!wishEnd.test(sentence)||sentence.length>30)return null;
    return '‘'+sentence+(sentence.endsWith('까')?'’ 하는':'’라는')+' 마음 밑에는 무엇이 있었을까요?';
  }

  const H=0xAC00,jong=c=>(c.charCodeAt(0)-H)%28,isHangul=c=>c>='가'&&c<='힣',withJong=(c,j)=>String.fromCharCode(c.charCodeAt(0)-jong(c)+j);
  // Ending of the final predicate -> modifier form before "순간". null when unsure.
  function modifier(word){
    let w=word;
    if(/(어요|아요|여요|해요)$/u.test(w)&&isHangul(w.at(-3))&&jong(w.at(-3))===20)return w.slice(0,-2)+'던';
    if(!w.endsWith('다')||w.length<2)return null;
    const p=w.at(-2),stem=w.slice(0,-2);
    if(!isHangul(p))return null;
    if(p==='겠')return null;
    if(jong(p)===20)return w.slice(0,-1)+'던';
    if(p==='는')return stem+'는';
    if(p==='있'||p==='없')return stem+p+'는';
    if(p==='싶')return stem+'싶은';
    if(p==='하')return stem+'한';
    if(jong(p)===4)return stem+withJong(p,0)+'는';
    if(jong(p)===17)return stem+withJong(p,0)+'운';
    if(jong(p)===0)return stem+withJong(p,4);
    if(jong(p)===8)return null;
    return stem+p+'은';
  }
  const joint=/(?<!에)서$|보니$|하니$|더니$|는데$|은데$|지만$|면서$|다가$|니까$|었고$|았고$|했고$|라서$|이라$/u;
  function moment(sentence){
    const words=sentence.split(/\s+/).filter(Boolean);
    if(!words.length)return null;
    const last=modifier(words.at(-1));
    if(!last)return null;
    // Keep the whole sentence when short (it keeps who and where); otherwise its last clause.
    let clause=[...words.slice(0,-1),last].join(' ');
    if(clause.length>24){
      let from=0;
      for(let k=words.length-2;k>=0;k--)if(joint.test(words[k])){from=k+1;break;}
      clause=[...words.slice(from,-1),last].join(' ');
    }
    return clause.length<=30?clause+' 순간,':null;
  }
  function sentencesOf(text){
    return String(text).replace(/^\s*\([^)]{0,12}\)\s*/u,'').split(/(?<=[.!?。！？])\s+|\n+/u).map(v=>v.trim().replace(/[.!?。！？~…]+$/u,'')).filter(v=>v.length>=2);
  }
  function quoteOf(sentence){
    if(sentence.length<=30)return sentence;
    const cut=sentence.slice(0,30),space=cut.lastIndexOf(' ');
    return (space>12?cut.slice(0,space):cut)+'…';
  }
  function personal(base,input,pick){
    const tail=askAt[base.topic],lines=sentencesOf(input);
    if(!tail||!lines.length)return base;
    // A diary usually lands on its last sentence: use the latest one that reads as a moment.
    const last=lines.at(-1),hope=wish(last);
    if(hope)return {...base,question:hope};
    for(const line of [...lines].reverse()){if(wishEnd.test(line))continue;const at=moment(line);if(at)return {...base,question:at+' '+tail};}
    return {...base,question:'‘'+quoteOf(last)+'’ — 그때, '+tail};
  }
  // scores() is exposed only for checking the picker against example sentences.
  globalThis.MalloReflect=Object.freeze({read,scores:t=>Object.fromEntries(scores(unnegate(t)).map((v,i)=>[ids[i],+v.toFixed(3)]))});
})();
