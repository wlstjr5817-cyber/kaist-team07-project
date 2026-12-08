(() => {
  const quick = new Set(['calm', 'excited', 'proud', 'hurt', 'anxious', 'tired']);
  function source(id) {
    if (!globalThis.MalloFeelings.catalog.has(id)) return '';
    return 'art/' + (quick.has(id) ? 'quick/' : 'moods/') + id + '.webp';
  }
  function html(id) {
    const url = source(id);
    return url ? '<img class="mood-character" src="' + url + '" width="144" height="125" alt="" draggable="false">' : '';
  }
  function node(id) {
    const url = source(id);
    if (!url) return null;
    const image = document.createElement('img');
    image.className = 'mood-character';
    image.src = url;
    image.alt = '';
    image.draggable = false;
    return image;
  }
  globalThis.MalloCharacters = Object.freeze({html, node});
})();
