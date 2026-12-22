// Enregistrement du service worker (mode hors ligne + installation de la PWA).
// Fichier externe plutôt que script inline : compatible avec la politique de
// sécurité du contenu (CSP) qui interdit les scripts inline (voir vercel.json).
// Désactivé en local pour ne jamais servir un ancien bundle de développement.

// L'invite d'installation peut arriver avant le chargement de l'app : on la
// garde ici pour que l'écran « Installer l'application » puisse la proposer.
(function () {
  window.__athlyInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    window.__athlyInstallPrompt = event;
    window.dispatchEvent(new Event('athly:installprompt'));
  });
  window.addEventListener('appinstalled', function () {
    window.__athlyInstallPrompt = null;
    window.dispatchEvent(new Event('athly:appinstalled'));
  });
})();

(function () {
  if (!('serviceWorker' in navigator)) return;
  var host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(function () {
      // Sans service worker l'app fonctionne normalement, seulement sans mode hors ligne.
    });
  });
})();
