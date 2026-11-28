// Zombie forums: the pages arrive fully rendered from the server (lib/forums-render.js). This only adds small extras:
// keeps "x minutes ago" texts current, the Share button, and a fallback for avatars that fail to load.
(function () {
  var root = document.getElementById('zombieForums');
  if (!root) return;
  var DEFAULT_AVATAR = '/images/avatars/methax.webp';

  function ago(iso) {
    var t = new Date(iso).getTime();
    if (!t) return null;
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    var plural = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's') + ' ago'; };
    if (s < 60) return plural(s, 'second');
    if (s < 3600) return plural(Math.floor(s / 60), 'minute');
    if (s < 86400) return plural(Math.floor(s / 3600), 'hour');
    if (s < 604800) return plural(Math.floor(s / 86400), 'day');
    return null; // older: keep the date the server wrote
  }
  function fullDate(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  }

  root.querySelectorAll('time[datetime]').forEach(function (el) {
    var iso = el.getAttribute('datetime');
    el.title = fullDate(iso);
    if (el.hasAttribute('data-kf-ago')) {
      var text = ago(iso);
      if (text && text !== el.textContent) el.textContent = text;
    }
  });

  function fixAvatar(img) {
    if (img.getAttribute('src') === DEFAULT_AVATAR) return;
    img.src = DEFAULT_AVATAR;
  }
  root.querySelectorAll('img[data-kf-avatar]').forEach(function (img) {
    if (img.complete && !img.naturalWidth) fixAvatar(img);
    else img.addEventListener('error', function () { fixAvatar(img); }, { once: true });
  });

  root.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-kf-share]');
    if (!btn) return;
    var url = location.origin + btn.getAttribute('data-kf-share');
    var label = btn.querySelector('[data-kf-share-text]');
    var done = function () {
      label.textContent = 'Link copied';
      setTimeout(function () { label.textContent = 'Share'; }, 2000);
    };
    if (navigator.share && /Mobi/i.test(navigator.userAgent)) {
      navigator.share({ title: btn.getAttribute('data-kf-share-title') || document.title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
    } else {
      window.prompt('Copy this link:', url);
    }
  });
})();
