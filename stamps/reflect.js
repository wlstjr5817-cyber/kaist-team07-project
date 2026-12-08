/* Local Korean topic retrieval. Character n-grams are fitted to labeled examples
   written for this diary. Questions are editorial text, never a diagnosis. */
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
    ['conflict','친구와 다퉜다|동료가 무례하게 말했다|심한 말을 듣고 화가 났다|부당한 대우에 억울했다|기분 나쁜 말을 들었다|상사가 선을 넘었다|가족과 싸우고 마음이 상했다|참았던 화가 폭발했다|화나요 답답해요 억울해요 짜증나요',
     ['그 순간에 지키고 싶었던 무언가가 있었는지도 모르겠어요.','걸렸던 말을 바로 설명하지 못해도 괜찮아요.'],
     ['그때 상대가 어떤 점을 알아주었으면 했나요?','그 순간으로 잠깐 돌아간다면 내 편에서 어떤 말을 해주고 싶나요?'],'control'],
    ['lonely','사람들 사이에서도 혼자였다|연락할 사람이 없었다|아무에게도 말할 수 없었다|친구들이 나만 빼고 만났다|누군가 보고 싶었다|기댈 사람이 그립다|주말에 혼자 있으니 쓸쓸했다|외롭고 허전하다|외로워요 허전해요 쓸쓸해요 그리워요',
     ['곁에 누가 있었으면 하는 마음을 오늘 여기에 남겨주었네요.','같이 있고 싶은 마음도 소중한 마음이에요.'],
     ['지금 내 이야기를 어떤 방식으로 들어주면 가장 편안할까요?','누군가 곁에 앉아 있다면 제일 먼저 어떤 이야기를 꺼내고 싶나요?']],
    ['loss','가족이 세상을 떠났다|반려견을 떠나보냈다|장례식을 다녀왔다|이별하고 자리가 비었다|돌아가신 할머니가 생각났다|먼저 떠난 친구가 보고 싶었다|헤어지고 마음이 아팠다|상실과 슬픔이 밀려왔다|슬퍼요 먹먹해요',
     ['소중했던 마음은 오늘도 곁에 머물 수 있어요.','이 마음을 서둘러 정리할 필요는 없어요.'],
     ['오늘 오래 간직하고 싶은 장면이 하나 떠오르나요?','지금 가장 편안한 방식으로 그 마음을 표현한다면 어떤 말이 될까요?']],
    ['regret','아이에게 소리를 지르고 후회했다|내 실수로 일이 틀어졌다|말을 잘못해 미안했다|나를 탓했다|돌이키고 보니 부끄러웠다|다르게 했으면 좋았을 텐데|친구에게 사과하고 싶다|괜히 자책했다|미안해요 후회돼요 자책해요 부끄러워요',
     ['그 순간을 다시 돌아보는 데에도 마음이 들었겠어요.','마음에 걸리는 일을 말로 옮기는 게 가벼운 일만은 아니지요.'],
     ['가까운 친구가 같은 이야기를 했다면 어떤 말부터 건네고 싶나요?','다시 기회가 온다면 작게라도 다르게 해보고 싶은 것은 무엇인가요?']],
    ['progress','발표를 무사히 마쳤다|시험에 합격했다|마침내 목표를 달성했다|오래 준비한 일을 끝냈다|프로젝트를 완성했다|처음으로 끝까지 해냈다|칭찬받아 뿌듯했다|전보다 잘해서 자신감이 생겼다|뿌듯해요 성취감 기뻐요 자신있어요',
     ['여기까지 온 내 몫의 노력도 기억해둘 만해요.','해냈다는 느낌을 잠시 더 누려도 좋아요.'],
     ['오늘의 나에게 특히 잘했다고 말해주고 싶은 순간은 언제인가요?','이번에 해낸 일 중 다음에도 기억하고 싶은 나만의 방법은 무엇인가요?'],'joy'],
    ['connection','친구가 따뜻하게 안아줬다|동료가 고개를 끄덕여 힘이 됐다|도와준 사람이 고마웠다|가족에게 응원받았다|친구와 대화하고 위로가 됐다|내 말을 들어주었다|선물해줘서 감동했다|함께 웃어서 행복했다|고마워요 든든해요 감동했어요 사랑스러워요',
     ['서로 마음이 닿았던 순간을 적어두었네요.','작은 말이나 행동 하나가 오래 남는 날이 있지요.'],
     ['그 사람이 해준 일 가운데 오늘 마음에 가장 오래 남은 것은 무엇인가요?','그때의 따뜻함을 한 문장으로 간직한다면 뭐라고 쓸까요?']],
    ['peace','산책하며 바람을 쐬었다|잠깐 쉬니 마음이 가벼워졌다|밖을 걷다가 평온해졌다|창가에서 차를 마셨다|햇빛이 따스해서 기분이 편했다|바다를 보니 차분해졌다|오랜만에 조용히 쉬었다|마음이 놓여 안도했다|차분해요 평온해요 편안해요 안심돼요',
     ['마음이 잠깐 쉬어간 자리를 기록해 두었네요.','오늘의 편안함을 잠깐 더 느껴도 좋아요.'],
     ['그 순간 무엇이 마음을 편안하게 해주었나요?','오늘의 편안함에서 내일로 가져가고 싶은 것은 무엇인가요?']],
    ['anticipation','새로운 여행을 앞두고 설렌다|해보고 싶은 일을 발견했다|새로운 시작이 기대됐다|배워보니 호기심이 생겼다|처음 가는 곳이 기대된다|내일 만날 사람을 생각하며 들떴다|도전하고 싶어졌다|신나고 들뜨는 하루였다|설레요 기대돼요 신나요 호기심이 생겨요',
     ['앞으로 만날 무언가를 기다리는 마음이 느껴져요.','마음이 끌리는 방향을 오늘 기록해 두었네요.'],
     ['그중에서도 가장 기다려지는 한 장면은 어떤 모습인가요?','오늘 생긴 호기심을 내일 조금 이어가려면 무엇을 해보고 싶나요?'],'joy']
  ];
  const counts = (text) => {
    const map=new Map();
    for(const word of String(text).normalize('NFKC').toLowerCase().match(/[가-힣a-z0-9]+/g)||[]){
      for(const n of [2,3])for(let i=0;i+n<=word.length;i++){const gram=word.slice(i,i+n);map.set(gram,(map.get(gram)||0)+1);}
    }return map;
  };
  const docs=groups.flatMap((g,i)=>g[1].split('|').map(t=>({i,v:counts(t)}))),df=new Map();
  for(const {v} of docs)for(const k of v.keys())df.set(k,(df.get(k)||0)+1);
  function vector(map){const v=new Map();let ss=0;for(const [k,f] of map){if(!df.has(k))continue;const w=(1+Math.log(f))*(Math.log((docs.length+1)/(df.get(k)+1))+1);v.set(k,w);ss+=w*w;}if(ss)for(const [k,w] of v)v.set(k,w/Math.sqrt(ss));return v;}
  docs.forEach(d=>{d.v=vector(d.v)});
  function scores(value){const v=vector(counts(value)),all=groups.map(()=>[]);for(const d of docs){let sim=0;for(const [k,w] of d.v)sim+=w*(v.get(k)||0);all[d.i].push(sim);}
    return all.map(xs=>{xs.sort((a,b)=>b-a);return xs[0]*.77+xs[1]*.23;});}
  function read(text='',moods=[]){
    const labels=(Array.isArray(moods)?moods:[moods]).filter(v=>typeof v==='string');
    const raw=String(text||'').trim(),input=raw.slice(0,5000),a=scores(input),b=scores(labels.join(' '));
    const s=a.map((value,i)=>value+.24*b[i]);
    // A completed presentation and an unmet need for recognition can co-occur.
    if(/(애쓴|수고|노력|준비).{0,34}(몰라주|몰라줬|알아주지|알아줬으면|알아주길|알아주었으면)/su.test(input)){
      const recognition=groups.findIndex(group=>group[0]==='unseen');
      s[recognition]+=0.6;
    }
    const top=s.indexOf(Math.max(...s));
    const strong=s[top]>.13&&top>=0;
    const generic=['오늘 남긴 마음에서 조금 더 들여다보고 싶은 순간은 언제인가요?','지금 내 마음이 한마디 할 수 있다면 뭐라고 말할까요?'];
    const seed=Array.from(raw.slice(0,180)+labels.join('')).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,7);
    const g=strong?groups[top]:null;
    return {topic:g?.[0]||'open',insight:g?g[2][seed%g[2].length]:(labels.length?'오늘 고른 마음을 그 모습 그대로 남겨두어도 좋아요.':'오늘의 이야기를 여기에 잠시 두어도 괜찮아요.'),question:g?g[3][seed%g[3].length]:generic[seed%2],source:'기기 안에서 고른 질문',wisdom:g?.[4]?books[g[4]]:undefined};
  }
  globalThis.MalloReflect=Object.freeze({read});
})();
