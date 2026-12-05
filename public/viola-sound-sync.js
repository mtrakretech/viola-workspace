/* Viola apps: keep the phone's notification sound in sync with the Workspace "Notification sounds" dashboard.
   iPhone: saves the active sound into Library/Sounds (where iOS looks for push sounds).
   Android (1.0.6+): hands it to the app, which makes a notification channel with that sound. */
(function () {
  var W = window;
  if (W.__violaSoundSync) return;
  W.__violaSoundSync = true;
  var API = '/clients-calendar/workspace/notification-sounds/active', KEY = 'viola-sound-version', busy = false;

  function toB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = rej; r.readAsDataURL(blob);
    });
  }
  function platform() {
    if (W.ViolaAndroid && W.ViolaAndroid.setNotificationSound) return 'android';
    var P = W.Capacitor && W.Capacitor.Plugins;
    if (P && P.Filesystem && /ViolaWorkspaceApp/.test(navigator.userAgent)) return 'ios';
    return null;
  }
  function sync() {
    var p = platform();
    if (!p || busy) return;
    busy = true;
    fetch(API, { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (s) {
      var version = String(s.version || 0);
      if (p === 'android') {
        if (W.ViolaAndroid.notificationSoundId() !== String(s.id || 0)) W.ViolaAndroid.setNotificationSound(String(s.id || 0), s.url || '');
        return;
      }
      if (localStorage.getItem(KEY) === version || !s.id) { localStorage.setItem(KEY, version); return; }
      var P = W.Capacitor.Plugins;
      return fetch(s.url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then(toB64)
        .then(function (data) { return P.Filesystem.writeFile({ path: 'Sounds/' + s.file, data: data, directory: 'LIBRARY', recursive: true }); })
        .then(function () { localStorage.setItem(KEY, version); });
    }).catch(function () {}).then(function () { busy = false; });
  }
  // Capacitor's plugins appear shortly after load; try a few times, then on every return to the app.
  var tries = 0;
  (function wait() { if (platform()) sync(); else if (tries++ < 40) setTimeout(wait, 250); })();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sync(); });
})();
