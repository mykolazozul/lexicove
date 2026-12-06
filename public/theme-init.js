// Applies the saved theme before the first paint so the page never flashes the wrong colours.
// Kept as a separate file so the Content-Security-Policy doesn't need to allow inline scripts.
;(function () {
  var root = document.documentElement
  var theme = 'midnight'
  var ui = 'classic'
  try {
    var saved = JSON.parse(localStorage.getItem('lexicove-settings') || '{}').state || {}
    theme = saved.theme || theme
    ui = saved.uiStyle || ui
    if (saved.locale) root.lang = saved.locale
  } catch (e) {}
  // The Apple-style layer is always on.
  root.dataset.style = 'apple'
  if (theme === 'auto') {
    theme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'daylight' : 'midnight'
  }
  root.dataset.theme = theme
  root.dataset.ui = ui
})()

// A watchdog for a page that never starts: when the installed app's cache still holds an older
// page whose scripts are gone after an update, the screen stays empty. If nothing has been drawn
// after 8 seconds, drop the service worker and its caches and load the page fresh, once.
;(function () {
  var KEY = 'lexicove-fresh-start'
  setTimeout(function () {
    var root = document.getElementById('root')
    if (root && root.childElementCount > 0) {
      try {
        sessionStorage.removeItem(KEY)
      } catch (e) {}
      return
    }
    try {
      if (sessionStorage.getItem(KEY)) return
      sessionStorage.setItem(KEY, '1')
    } catch (e) {
      return
    }
    var jobs = []
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      jobs.push(
        navigator.serviceWorker.getRegistrations().then(function (list) {
          return Promise.all(list.map(function (r) { return r.unregister() }))
        }),
      )
    }
    if (window.caches && caches.keys) {
      jobs.push(
        caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k) }))
        }),
      )
    }
    Promise.all(jobs).then(
      function () { location.reload() },
      function () { location.reload() },
    )
  }, 8000)
})()
