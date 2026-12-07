const byId=id=>document.getElementById(id);
byId('stamp').textContent=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date());
byId('open').onclick=async()=>{
  try{const result=await chrome.runtime.sendMessage({action:'open-journal'});if(!result?.ok)throw Error();window.close();}
  catch{byId('notice').textContent='일기장을 열지 못했습니다. 다시 눌러 주세요.';}
};
chrome.windows.getCurrent().then(win=>{
  if(!chrome.sidePanel||win.id===undefined)return;
  byId('side').disabled=false;
  byId('side').onclick=()=>chrome.sidePanel.open({windowId:win.id}).then(()=>window.close(),()=>{byId('notice').textContent='일기장 열기를 사용해 주세요.';});
});
