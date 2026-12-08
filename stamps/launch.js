chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('index.html');
  const contexts = await chrome.runtime.getContexts({contextTypes: ['TAB']});
  const openJournal = contexts.find(context => context.documentUrl?.split(/[?#]/)[0] === url);
  if (openJournal) {
    await chrome.tabs.update(openJournal.tabId, {active: true});
    await chrome.windows.update(openJournal.windowId, {focused: true});
  } else {
    await chrome.tabs.create({url});
  }
});
