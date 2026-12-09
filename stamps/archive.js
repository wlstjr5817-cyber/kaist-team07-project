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
  let entries = [], byDay = new Map();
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
      const match = [entry.text, entry.answer, entry.revisit].find(value =>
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
    header.append(el('h2', '', text), el('span', '', '일기 ' + rows.length + '개'));
    section.append(header);
    for (const entry of rows) section.append(row(entry, term));
    if (!rows.length) section.append(el('p', 'archive-empty', '이날 쓴 일기가 없어요.'));
    return section;
  }

  // Same date one month and one year ago; 31st or Feb 29 fall back to the month's last day.
  function sameDayBefore(months) {
    const now = today(), first = new Date(now.getFullYear(), now.getMonth() - months, 1, 12);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12).getDate();
    return dateKey(new Date(first.getFullYear(), first.getMonth(), Math.min(now.getDate(), last), 12));
  }
  // Always-visible shortcuts: jump the calendar to the same day a month and a year ago,
  // whether or not a diary was written then.
  function lookBack() {
    const box = el('div', 'archive-lookback');
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', '지난 오늘로 가기');
    for (const [name, key] of [['한 달 전 오늘', sameDayBefore(1)], ['1년 전 오늘', sameDayBefore(12)]]) {
      const date = localDay(key), count = byDay.get(key)?.length || 0;
      const when = (date.getFullYear() !== today().getFullYear() ? date.getFullYear() + '년 ' : '') + (date.getMonth() + 1) + '월 ' + date.getDate() + '일';
      const jump = action('', 'archive-jump', () => {
        mode = 'calendar'; month = monthStart(date); selectedDay = key;
        render(); focusId('archive-day-' + key);
      });
      jump.setAttribute('aria-pressed', String(selectedDay === key));
      jump.append(el('span', 'archive-jump-name', name), el('span', 'archive-jump-sub', when + (count ? ' · 일기 ' + count + '개' : ' · 일기 없음')));
      box.append(jump);
    }
    return box;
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
      button.setAttribute('aria-label', dailyFormat.format(date) + ', 일기 ' + records.length + '개');
      if (key === todayKey) button.setAttribute('aria-current', 'date');
      button.append(el('span', 'archive-num', String(day)));
      const colors = [...new Set(records.flatMap(entry => entry.moods))].slice(0, 3);
      if (colors.length) button.append(thumbs(colors, 'archive-dots'));
      else if (records.length) button.append(el('span', 'archive-dots', '•'));
      grid.append(button);
    }
    return grid;
  }

  function standardView(root) {
    root.append(el('h1', 'view-title archive-title', '일기장'));
    const bar = el('div', 'archive-toolbar');
    const search = action('일기 찾기', 'archive-search-open', () => {
      searching = true;
      try { history.pushState({view: 'archive', search: true}, ''); } catch {}
      render(); focusId('archiveQuery');
    });
    search.id = 'archiveSearchOpen';
    const tabs = el('div', 'archive-tabs');
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', '일기장 보기 방식');
    for (const [value, label] of [['calendar', '달력'], ['list', '목록']]) {
      const tab = action(label, '', () => { mode = value; render(); focusId('archive-tab-' + value); });
      tab.id = 'archive-tab-' + value;
      tab.setAttribute('aria-pressed', String(mode === value)); tabs.append(tab);
    }
    bar.append(search, tabs); root.append(bar);
    root.append(lookBack());
    root.append(monthChooser());
    if (mode === 'calendar') {
      root.append(renderCalendar(), dayGroup(selectedDay, byDay.get(selectedDay) || []));
    } else {
      const key = dateKey(month).slice(0, 7);
      const days = [...byDay.keys()].filter(day => day.startsWith(key)).sort().reverse();
      if (!days.length) root.append(el('p', 'archive-empty', '이달에 쓴 일기가 없어요.'));
      for (const day of days) root.append(dayGroup(day, byDay.get(day)));
    }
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
      return [journal().title(entry), entry.text, entry.answer, entry.revisit, ...(entry.moods.map(moodName))]
        .some(value => typeof value === 'string' && value.toLocaleLowerCase('ko').includes(norm));
    });
    const total = el('p', 'archive-result-count', '검색 결과 ' + matches.length + '개');
    total.setAttribute('role', 'status'); target.replaceChildren(total);
    for (const [day, records] of groupEntries(matches)) target.append(dayGroup(day, records, term));
    if (!matches.length) target.append(el('p', 'archive-empty', '찾은 일기가 없어요. 단어나 감정, 기간을 바꿔보세요.'));
  }

  // Emotions actually used in diaries, most frequent first: tap one to gather its diaries.
  function moodChips() {
    const counts = new Map();
    for (const entry of entries) for (const id of new Set(entry.moods)) {
      if (window.MalloFeelings.catalog.has(id)) counts.set(id, (counts.get(id) || 0) + 1);
    }
    if (mood && !counts.has(mood)) mood = '';
    const box = el('div', 'archive-moods');
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', '감정별로 모아 보기');
    box.append(el('p', 'archive-moods-title', '감정별로 모아 보기'));
    const list = el('div', 'archive-mood-list');
    const chips = [];
    const chip = (id, name, count) => {
      const button = action('', 'archive-mood', () => {
        mood = mood === id ? '' : id;
        for (const [other, node] of chips) node.setAttribute('aria-pressed', String(other === mood));
        drawSearchResults();
      });
      button.setAttribute('aria-pressed', String(mood === id));
      if (id) button.append(thumbs([id], 'archive-mood-face'));
      button.append(el('span', 'archive-mood-name', name), el('span', 'archive-mood-count', String(count)));
      chips.push([id, button]); list.append(button);
    };
    chip('', '모든 감정', entries.length);
    for (const [id, count] of [...counts].sort((x, y) => y[1] - x[1])) chip(id, moodName(id), count);
    box.append(list);
    return box;
  }

  function searchView(root) {
    const heading = el('div', 'archive-search-head');
    const back = action('‹', 'archive-back', () => {
      if (history.state?.search) { history.back(); return; }
      searching = false; render(); focusId('archiveSearchOpen');
    });
    back.setAttribute('aria-label', '일기장으로 돌아가기');
    heading.append(back, el('h1', 'view-title', '일기 찾기'));
    const input = el('input', 'archive-query');
    input.type = 'search'; input.id = 'archiveQuery'; input.placeholder = '제목이나 일기 내용 찾기';
    input.autocomplete = 'off'; input.value = query; input.setAttribute('aria-label', '일기 검색어');
    input.addEventListener('input', () => { query = input.value; drawSearchResults(); });
    const filters = el('div', 'archive-filters');
    filters.append(filterSelect('archivePeriod','검색 기간',[['all','모든 기간'],['week','최근 7일'],['month','최근 30일']], period, value => { period = value; }));
    const results = el('div', 'archive-results'); results.id = 'archiveResults';
    root.append(heading, input, filters, moodChips(), results);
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

  // search: set when the browser back/forward button returns to 일기 찾기 or leaves it.
  function open(fresh = false, search) {
    if (fresh) { searching = false; query = ''; mood = ''; period = 'all'; }
    if (search !== undefined) searching = search;
    refresh();
    if (search === false && !fresh) focusId('archiveSearchOpen');
    if (lastFocus) { focusId(lastFocus); lastFocus = ''; }
  }

  window.MalloArchive = {open, refresh};
})();
