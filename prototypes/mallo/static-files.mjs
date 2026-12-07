const routes = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'application/javascript; charset=utf-8']],
  ['/garden.js', ['garden.js', 'application/javascript; charset=utf-8']],
  ['/prompts.js', ['prompts.js', 'application/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/scenery/credits.json', ['scenery/credits.json', 'application/json; charset=utf-8']]
]);
for (const name of ['alps', 'japan', 'jeju']) {
  const file = 'scenery/' + name + '.webp';
  routes.set('/' + file, [file, 'image/webp']);
}
export const staticFiles = routes;
