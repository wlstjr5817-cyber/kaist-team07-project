(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const dailyFormat = new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'});
  const monthFormat = new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: 'long'});
  const today = () => new Date();
  const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const localDay = key => new Date(key + 'T12:00:00');
  const validDay = key => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && dateKey(localDay(key)) === key;
  const dayOf = entry => validDay(entry.diaryDate) ? entry.diaryDate : dateKey(new Date(entry.created));
  const moodName = id => window.MalloFeelings.catalog.get(id)?.label || '';
  const journal = () => window.MalloJournal;
  const monthStart = date => new Date(date.getFullYear(), date.getMonth(), 1, 12);
  let month = monthStart(today()), selectedDay = dateKey(today()), mode = 'calendar';
  let searching = false, query = '', mood = '', period = 'all', lastFocus = '';
  let entries = [], byDay = new Map(), legacyEntries = [], legacyLoad = null;
  const prefix = 'mallo.design.stamps.v1.entry.';

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function action(label, cls, onClick) {
    const node = el('button', cls, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  function focusId(id) {
    const target = $(id);
    target?.focus({preventScroll: true});
  }

  function thumbs(ids, cls) {
    const group = el('span', cls);
    group.setAttribute('aria-hidden', 'true');
    for (const id of ids) {
      if (!window.MalloFeelings.catalog.has(id)) continue;
      const holder = el('span', 'archive-emotion');
      const figure = window.MalloCharacters?.node?.(id);
      if (figure) holder.append(figure);
      else if (window.MalloCharacters?.html) holder.innerHTML = window.MalloCharacters.html(id);
      group.append(holder);
    }
    return group;
  }

  function highlight(node, text, term) {
    if (!term) { node.textContent = text; return; }
    const haystack = text.toLocaleLowerCase('ko'), needle = term.toLocaleLowerCase('ko');
    let from = 0, at = haystack.indexOf(needle);
    while (at !== -1) {
      node.append(document.createTextNode(text.slice(from, at)), el('mark', 'archive-hit', text.slice(at, at + needle.length)));
      from = at + needle.length;
      at = haystack.indexOf(needle, from);
    }
    node.append(document.createTextNode(text.slice(from)));
  }

  function row(entry, term = '') {
    const title = journal().title(entry);
    const labels = entry.moods.map(moodName).filter(Boolean).join(' · ');
    const button = action('', 'archive-item', () => {
      lastFocus = button.id;
      journal().openEntry(entry.id);
    });
    button.id = 'archive-entry-' + entry.id;
    button.dataset.entryId = entry.id;
    const copy = el('span', 'archive-copy'), heading = el('span', 'archive-item-title');
    highlight(heading, title, term);
    copy.append(heading);
    if (term) {
      const match = [entry.text, entry.answer, entry.revisit, entry.star].find(value =>
        typeof value === 'string' && value.toLocaleLowerCase('ko').includes(term.toLocaleLowerCase('ko')));
      if (match && match.trim() !== title) {
        const at = match.toLocaleLowerCase('ko').indexOf(term.toLocaleLowerCase('ko'));
        const start = Math.max(0, at - 12), end = Math.min(match.length, at + term.length + 25);
        const snippet = el('span', 'archive-item-sub');
        highlight(snippet, (start ? '…' : '') + match.slice(start, end) + (end < match.length ? '…' : ''), term);
        copy.append(snippet);
      }
    }
    if (labels) {
      const moods = el('span', 'archive-item-sub');
      highlight(moods, labels, term);
      copy.append(moods);
    }
    const arrow = el('span', 'archive-chevron', '›');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(thumbs(entry.moods, 'archive-thumbs'), copy, arrow);
    return button;
  }

  function dayGroup(key, rows, term = '') {
    const section = el('section', 'archive-group');
    const header = el('div', 'archive-period');
    const date = localDay(key);
    const text = (date.getFullYear() !== today().getFullYear() ? date.getFullYear() + '년 ' : '') + dailyFormat.format(date);
    header.append(el('h2', '', text), el('span', '', '기록 ' + rows.length + '개'));
    section.append(header);
    for (const entry of rows) section.append(row(entry, term));
    if (!rows.length) section.append(el('p', 'archive-empty', '이날 남긴 기록이 없어요.'));
    return section;
  }

  function groupEntries(items) {
    const groups = new Map();
    for (const entry of items) {
      const key = dayOf(entry);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }
    return groups;
  }

  function changeMonth(step) {
    const next = new Date(month.getFullYear(), month.getMonth() + step, 1, 12);
    const target = localDay(selectedDay).getDate();
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    month = next;
    selectedDay = dateKey(new Date(next.getFullYear(), next.getMonth(), Math.min(target, last), 12));
    render();
    focusId(step < 0 ? 'archivePrev' : 'archiveNext');
  }

  function monthChooser() {
    const bar = el('div', 'archive-month');
    for (const [symbol, id, name, step] of [['‹','archivePrev','이전 달',-1],['›','archiveNext','다음 달',1]]) {
      const button = action(symbol, 'archive-month-step', () => changeMonth(step));
      button.id = id;
      button.setAttribute('aria-label', name);
      if (step > 0) {
        const label = el('span', 'archive-month-label', monthFormat.format(month));
        label.setAttribute('aria-live', 'polite');
        bar.append(label);
      }
      bar.append(button);
    }
    return bar;
  }

  function renderCalendar() {
    const grid = el('div', 'archive-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', monthFormat.format(month) + ' 달력');
    for (const label of ['일','월','화','수','목','금','토']) grid.append(el('span', 'archive-weekday', label));
    for (let i = 0; i < month.getDay(); i++) grid.append(el('span', 'archive-blank'));
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const todayKey = dateKey(today());
    for (let day = 1; day <= last; day++) {
      const date = new Date(month.getFullYear(), month.getMonth(), day, 12);
      const key = dateKey(date), records = byDay.get(key) || [];
      const button = action('', 'archive-day', () => {
        selectedDay = key;
        render();
        focusId('archive-day-' + key);
      });
      button.id = 'archive-day-' + key;
      button.dataset.day = key;
      button.setAttribute('aria-pressed', String(key === selectedDay));
      button.setAttribute('aria-label', dailyFormat.format(date) + ', 기록 ' + records.length + '개');
      if (key === todayKey) button.setAttribute('aria-current', 'date');
      button.append(el('span', 'archive-num', String(day)));
      const colors = [...new Set(records.flatMap(entry => entry.moods))].slice(0, 2);
      if (colors.length) button.append(thumbs(colors, 'archive-dots'));
      else if (records.length) button.append(el('span', 'archive-dots', '•'));
      grid.append(button);
    }
    return grid;
  }

  function standardView(root) {
    root.append(el('h1', 'view-title archive-title', '마음 서랍'));
    const bar = el('div', 'archive-toolbar');
    const search = action('기록 찾기', 'archive-search-open', () => {
      searching = true; render(); focusId('archiveQuery');
    });
    search.id = 'archiveSearchOpen';
    const tabs = el('div', 'archive-tabs');
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', '서랍 보기');
    for (const [value, label] of [['calendar', '달력'], ['list', '목록']]) {
      const tab = action(label, '', () => { mode = value; render(); focusId('archive-tab-' + value); });
      tab.id = 'archive-tab-' + value;
      tab.setAttribute('aria-pressed', String(mode === value)); tabs.append(tab);
    }
    bar.append(search, tabs); root.append(bar, monthChooser());
    if (mode === 'calendar') {
      root.append(renderCalendar(), dayGroup(selectedDay, byDay.get(selectedDay) || []));
    } else {
      const key = dateKey(month).slice(0, 7);
      const days = [...byDay.keys()].filter(day => day.startsWith(key)).sort().reverse();
      if (!days.length) root.append(el('p', 'archive-empty', '이달에 남긴 기록이 없어요.'));
      for (const day of days) root.append(dayGroup(day, byDay.get(day)));
    }
    showImport(root);
  }

  function filterSelect(id, label, values, selected, change) {
    const select = el('select', 'archive-filter');
    select.id = id; select.setAttribute('aria-label', label);
    for (const [value, name] of values) {
      const option = el('option', '', name); option.value = value; select.append(option);
    }
    select.value = selected;
    select.addEventListener('change', () => { change(select.value); drawSearchResults(); });
    return select;
  }

  function drawSearchResults() {
    const target = $('archiveResults'); if (!target) return;
    const term = query.trim(), norm = term.toLocaleLowerCase('ko');
    const now = today(), cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    if (period === 'week') cutoff.setDate(cutoff.getDate() - 6);
    if (period === 'month') cutoff.setDate(cutoff.getDate() - 29);
    const begin = dateKey(cutoff), end = dateKey(now);
    const matches = entries.filter(entry => {
      const day = dayOf(entry);
      if (period !== 'all' && (day < begin || day > end)) return false;
      if (mood && !entry.moods.includes(mood)) return false;
      if (!term) return true;
      return [journal().title(entry), entry.text, entry.star, entry.answer, entry.revisit, ...(entry.moods.map(moodName))]
        .some(value => typeof value === 'string' && value.toLocaleLowerCase('ko').includes(norm));
    });
    const total = el('p', 'archive-result-count', '검색 결과 ' + matches.length + '개');
    total.setAttribute('role', 'status'); target.replaceChildren(total);
    for (const [day, records] of groupEntries(matches)) target.append(dayGroup(day, records, term));
    if (!matches.length) target.append(el('p', 'archive-empty', '찾은 기록이 없어요. 단어나 감정, 기간을 바꿔보세요.'));
  }

  function searchView(root) {
    const heading = el('div', 'archive-search-head');
    const back = action('‹', 'archive-back', () => { searching = false; render(); focusId('archiveSearchOpen'); });
    back.setAttribute('aria-label', '마음 서랍으로 돌아가기');
    heading.append(back, el('h1', 'view-title', '기록 찾기'));
    const input = el('input', 'archive-query');
    input.type = 'search'; input.id = 'archiveQuery'; input.placeholder = '제목이나 일기 내용 찾기';
    input.autocomplete = 'off'; input.value = query; input.setAttribute('aria-label', '기록 검색어');
    input.addEventListener('input', () => { query = input.value; drawSearchResults(); });
    const filters = el('div', 'archive-filters');
    filters.append(filterSelect('archivePeriod','검색 기간',[['all','모든 기간'],['week','최근 7일'],['month','최근 30일']], period, value => { period = value; }));
    const choices = [['', '모든 감정'], ...[...window.MalloFeelings.catalog.values()].map(item => [item.id, item.label])];
    filters.append(filterSelect('archiveMood','검색 감정',choices,mood,value => { mood = value; }));
    const results = el('div', 'archive-results'); results.id = 'archiveResults';
    root.append(heading, input, filters, results);
    drawSearchResults();
  }

  function render() {
    const root = $('archiveBody'); if (!root) return;
    root.replaceChildren();
    if (searching) searchView(root); else standardView(root);
  }

  function refresh() {
    entries = journal().records().slice().sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || b.created - a.created);
    byDay = groupEntries(entries);
    if (!$('archive')?.hidden) {
      if (searching && $('archiveQuery')) drawSearchResults(); else render();
    }
  }

  function open() {
    refresh();
    if (lastFocus) { focusId(lastFocus); lastFocus = ''; }
    if (!legacyLoad) legacyLoad = readOlderJournal().then(items => {
      legacyEntries = items;
      if (legacyEntries.length && !$('archive')?.hidden && !searching) showImport($('archiveBody'));
    }).catch(() => {});
  }

  // Older versions used IndexedDB. Open it read-only, without creating a database on fresh installs.
  async function readOlderJournal() {
    if (!window.indexedDB) return [];
    if (typeof indexedDB.databases === 'function') {
      const available = await indexedDB.databases();
      if (!available.some(db => db.name === 'mallo-diary')) return [];
    }
    return new Promise(resolve => {
      const req = indexedDB.open('mallo-diary');
      req.onupgradeneeded = () => req.transaction.abort();
      req.onerror = req.onblocked = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('entries')) { db.close(); resolve([]); return; }
        const tx = db.transaction('entries','readonly'), read = tx.objectStore('entries').getAll();
        read.onsuccess = () => resolve(read.result.filter(item =>
          typeof item.id === 'string' && validDay(item.date) && typeof item.original === 'string' &&
          (item.original.trim() || window.MalloFeelings.fromEntry(item).length)));
        tx.oncomplete = () => db.close();
        tx.onabort = tx.onerror = () => { db.close(); resolve([]); };
      };
    });
  }

  function showImport(root) {
    if (!root) return;
    $('archiveLegacyImport')?.remove();
    const legacyId = item => 'legacy-v14-' + item.id;
    const existing = new Set(entries.map(entry => entry.id));
    const pending = legacyEntries.filter(item => !existing.has(legacyId(item)));
    if (!pending.length) return;
    const wrapper = el('section', 'archive-legacy'); wrapper.id = 'archiveLegacyImport';
    const run = action('이전 일기 ' + pending.length + '개 가져오기', 'quiet-action', () => {
      let count = 0, failed = false;
      for (const item of pending) {
        const id = legacyId(item), key = prefix + id;
        try {
          if (localStorage.getItem(key) !== null) continue;
          const stamp = Number.isFinite(item.created) ? item.created : localDay(item.date).getTime();
          const createdDate = new Date(stamp), day = localDay(item.date);
          day.setHours(createdDate.getHours(), createdDate.getMinutes(), createdDate.getSeconds());
          const entry = {id, diaryDate:item.date, created:day.getTime(), moods:window.MalloFeelings.fromEntry(item),
            text:item.original, question:item.question || '', answer:item.answer || '', star:'', revisit:''};
          localStorage.setItem(key, JSON.stringify(entry)); count++;
        } catch { failed = true; break; }
      }
      refresh();
      const status = $('status');
      if (status) status.textContent = failed ? '저장 공간이 부족해요. 가져온 일기 ' + count + '개는 저장됐어요.' : '이전 일기 ' + count + '개를 가져왔어요.';
    });
    wrapper.append(run, el('p', 'archive-item-sub', '이 기기의 이전 일기에서 날짜·감정·원문·질문과 답을 복사해요.'));
    root.append(wrapper);
  }

  window.MalloArchive = {open, refresh};
})();
