async function openJournal() {
  const url = chrome.runtime.getURL('index.html');
  const [existing] = await chrome.tabs.query({url});
  if(existing){await chrome.tabs.update(existing.id,{active:true});await chrome.windows.update(existing.windowId,{focused:true});}
  else await chrome.tabs.create({url});
}
chrome.runtime.onMessage.addListener((message,sender,reply) => {
  if(message?.action!=='open-journal'||sender.id!==chrome.runtime.id)return;
  openJournal().then(()=>reply({ok:true}),()=>reply({ok:false}));
  return true;
});
