'use strict';
const moods = {
  calm: '차분해요',
  joy: '기뻐요',
  okay: '그저 그래요',
  low: '가라앉아요',
  tired: '지쳤어요'
};
const scenes = {
  alps: {label: '알프스', title: '스위스 알프스'},
  japan: {label: '일본', title: '일본의 풍경'},
  jeju: {label: '제주', title: '제주의 풍경'}
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function moodFace(mood) {
  const face = element('span', 'mood-face face-' + mood);
  face.setAttribute('aria-hidden', 'true');
  face.append(element('i', 'eyes'), element('i', 'mouth'));
  return face;
}

function buildChoices(group, choices, attribute, choose) {
  for (const [key, item] of Object.entries(choices)) {
    const button = element('button');
    button.dataset[attribute] = key;
    button.setAttribute('aria-pressed', 'false');
    if (attribute === 'mood') {
      button.append(moodFace(key), element('span', '', item));
    } else {
      button.textContent = item.label;
      button.title = item.title;
    }
    button.addEventListener('click', () => choose(key));
    group.append(button);
  }
}

function showChoices(group, attribute, selected) {
  for (const button of group.children) {
    button.setAttribute('aria-pressed', String(button.dataset[attribute] === selected));
  }
}

function renderScenery(entry) {
  const selected = Object.hasOwn(scenes, entry.scene) ? entry.scene : '';
  const shown = selected || 'alps';
  const img = document.getElementById('sceneImage');
  img.src = 'scenery/' + shown + '.webp';
  img.alt = scenes[shown].alt || scenes[shown].title;
  document.getElementById('sceneOrigin').hidden = !scenes[shown].generated;
  showChoices(document.getElementById('scenes'), 'scene', selected);
}

async function loadSceneryCredits() {
  const list = document.getElementById('photoCredits');
  try {
    const response = await fetch('scenery/credits.json', {credentials:'omit'});
    if (!response.ok) throw Error('이미지 정보 읽기 실패');
    const credits = await response.json();
    for (const [id, scene] of Object.entries(scenes)) {
      const source = credits[id];
      if (!source) continue;
      scene.title = source.label || scene.title;
      scene.alt = source.alt || scene.title;
      scene.generated = source.generated === true;
      const button = document.getElementById('scenes').querySelector('[data-scene="' + id + '"]');
      button.title = scene.title;
      const row = element('li', '', scene.title + ' · ' + source.credit);
      for (const [label, url] of [['원본', source.url], [source.license || '이용 조건', source.licenseUrl]]) {
        if (!url || !url.startsWith('https://')) continue;
        const link = element('a', '', label);
        link.href = url; link.rel = 'noopener noreferrer'; link.target = '_blank';
        row.append(document.createTextNode(' · '), link);
      }
      list.append(row);
    }
    renderScenery(entry);
  } catch {
    list.append(element('li', '', '풍경 이미지 정보를 불러오지 못했어요.'));
  }
}

const yearMonth = date => date.slice(0, 7);
const dateAtNoon = date => new Date(date + 'T12:00:00');
const monthLabel = new Intl.DateTimeFormat('ko-KR', {year:'numeric', month:'long'});
const dayLabel = new Intl.DateTimeFormat('ko-KR', {month:'long', day:'numeric', weekday:'short'});
const timeLabel = new Intl.DateTimeFormat('ko-KR', {hour:'numeric', minute:'2-digit'});
let visibleMonth = '', selectedDay = '';

function selectMonth(month, items, preferredDay) {
  visibleMonth = month;
  const lastDayWithEntries = items.map(item => item.date).filter(date => yearMonth(date) === month).sort().pop();
  const today = localDay();
  selectedDay = preferredDay || lastDayWithEntries || (yearMonth(today) === month ? today : month + '-01');
}

function shiftMonth(by) {
  const day = dateAtNoon(visibleMonth + '-01');
  day.setMonth(day.getMonth() + by);
  selectMonth(yearMonth(localDay(day)), readEntries());
  list();
}

function renderCalendar(items) {
  const calendar = document.getElementById('calendar');
  const days = new Map();
  for (const item of items) {
    if (!days.has(item.date)) days.set(item.date, []);
    days.get(item.date).push(item);
  }
  const first = dateAtNoon(visibleMonth + '-01');
  document.getElementById('calendarMonth').textContent = monthLabel.format(first);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < first.getDay(); i++) fragment.append(element('span'));
  for (let day = 1; day <= count; day++) {
    const iso = visibleMonth + '-' + String(day).padStart(2, '0');
    const itemsForDay = days.get(iso) || [];
    const button = element('button', 'day');
    button.append(element('span', 'day-number', String(day)));
    button.dataset.date = iso;
    button.setAttribute('aria-pressed', String(iso === selectedDay));
    let description = day + '일, 기록 ' + itemsForDay.length + '개';
    if (iso === localDay()) button.setAttribute('aria-current', 'date');
    if (itemsForDay.length) {
      const markers = element('span', 'day-markers');
      markers.setAttribute('aria-hidden', 'true');
      const recent = itemsForDay.find(item => Object.hasOwn(moods, item.mood));
      if (recent) {
        markers.append(moodFace(recent.mood));
        description += ', 최근 남긴 기분 ' + moods[recent.mood];
      } else {
        markers.append(element('span', 'day-note'));
        description += ', 글만 남긴 날';
      }
      if (itemsForDay.length > 1) {
        const others = itemsForDay.length - 1;
        markers.append(element('small', 'day-extra', others > 99 ? '99+' : '+' + others));
      }
      button.append(markers);
    }
    button.setAttribute('aria-label', description);
    button.title = description;
    button.addEventListener('click', () => {
      selectedDay = iso;
      list();
      calendar.querySelector('[data-date="' + iso + '"]').focus({preventScroll:true});
    });
    fragment.append(button);
  }
  calendar.replaceChildren(fragment);
  const monthly = items.filter(item => yearMonth(item.date) === visibleMonth);
  const recordedDays = new Set(monthly.map(item => item.date)).size;
  document.getElementById('monthDays').textContent = recordedDays + '일 기록';
  const summary = document.getElementById('monthMoods');
  summary.replaceChildren();
  for (const [key, label] of Object.entries(moods)) {
    const count = monthly.filter(item => item.mood === key).length;
    const chip = element('span', 'stat');
    chip.append(element('i', 'dot dot-' + key), document.createTextNode(label + ' ' + count + '회'));
    summary.append(chip);
  }
}

function entryCard(item) {
  const button = element('button', 'entry');
  const type = Object.hasOwn(moods, item.mood) ? item.mood : '';
  if (type) button.append(moodFace(type));
  const copy = element('span', 'entry-copy');
  const timestamp = item.created || item.updated;
  const meta = [item.date, timestamp && timeLabel.format(new Date(timestamp)), scenes[item.scene]?.label, item.sample && '가상 시연'].filter(Boolean);
  copy.append(element('small', '', meta.join(' · ')));
  const line = item.original.trim() || item.polished?.trim();
  copy.append(element('strong', '', line ? line.slice(0, 95) : moods[type] || '기록'));
  if (line && type) copy.append(element('small', '', moods[type]));
  button.append(copy, element('span', 'chevron', '›'));
  button.addEventListener('click', () => { if (canReplace()) showWriter(item); });
  return button;
}

function renderArchive(items, term) {
  if (!visibleMonth) selectMonth(yearMonth(localDay()), items);
  const searching = Boolean(term);
  document.getElementById('calendarPanel').hidden = searching;
  if (!searching) renderCalendar(items);
  const matches = searching ? items.filter(item =>
    [item.date, item.original, item.polished, item.question, item.answer, moods[item.mood],
      scenes[item.scene]?.label, scenes[item.scene]?.title].filter(Boolean).join(' ').toLowerCase().includes(term)
  ) : items.filter(item => item.date === selectedDay);
  document.getElementById('listTitle').textContent = searching ? '검색 결과' : dayLabel.format(dateAtNoon(selectedDay)) + '의 기록';
  document.getElementById('count').textContent = matches.length + '개';
  const entries = document.getElementById('entries');
  entries.replaceChildren(...matches.map(entryCard));
  if (!matches.length) entries.append(element('p', 'empty', searching ? '찾으시는 기록이 없어요. 다른 단어로 찾아볼까요?' : '이날은 비어 있어요. 다른 날짜를 눌러 보세요.'));
}
