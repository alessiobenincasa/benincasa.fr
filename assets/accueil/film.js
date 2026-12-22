/* Une seule traversée du laboratoire : le défilement avance dans cinq trajets filmés.
   Chaque trajet part de l'image d'un poste et arrive sur celle du suivant. Sans vidéo, un fondu prend le relais. */
(function () {
  var film = document.querySelector('.film'); if (!film) return;
  var sc = [].slice.call(film.querySelectorAll('.scene')), n = sc.length;
  var txt = [].slice.call(film.querySelectorAll('.film__texte'));
  var boite = film.querySelector('.film__scenes');
  var calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var eco = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
  var noms = (film.getAttribute('data-trajets') || '').split(',').filter(Boolean);
  var petit = matchMedia('(max-width: 860px)').matches;
  // un seul plan : chaque trajet prend la suite du précédent pendant une pause, dans un fondu où presque rien ne bouge
  var joint = [1.35, 2.35, 3.35, 4.35], J = 0.07;
  var debut = [0].concat(joint.map(function (x) { return x - J; })), fin = joint.map(function (x) { return x + J; }).concat([5.45]);
  var cote = [1, 0, 1, 0, 1, 1], trajets = [], cible = 0, pos = -1, boucle = false;
  function borne(x) { return Math.min(1, Math.max(0, x)); }
  function lisse(x) { x = borne(x); return x * x * (3 - 2 * x); }
  function charger() {
    [].forEach.call(film.querySelectorAll('[data-srcset]'), function (e) { e.srcset = e.getAttribute('data-srcset'); e.removeAttribute('data-srcset'); var u = e.getAttribute('data-src'); if (u) { e.src = u; e.removeAttribute('data-src'); } });
    if (!calme && !eco && window.fetch) suivant(0);
  }
  // les trajets se chargent l'un après l'autre, une fois la page affichée
  function suivant(k) {
    if (k >= noms.length) return;
    fetch('/img/accueil/trajets/' + noms[k] + (petit ? '-m' : '') + '.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      var v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.preload = 'auto'; v.className = 'scene trajet'; v.style.opacity = 0; v.style.zIndex = 8;
      v.addEventListener('loadeddata', function () {
        var ok = function () { trajets[k] = v; v.voulu = -1; pos = -1; demander(); suivant(k + 1); };
        // iOS n'affiche une image cherchée qu'après une première lecture
        var pl = v.play(); if (pl && pl.then) pl.then(function () { v.pause(); ok(); }, ok); else { v.pause(); ok(); }
      }, { once: true });
      v.addEventListener('seeked', function () { v.cherche = false; pos = -1; demander(); });
      v.addEventListener('error', function () { suivant(k + 1); }, { once: true });
      v.src = URL.createObjectURL(b); boite.appendChild(v); v.load();
    }).catch(function () { suivant(k + 1); });
  }
  if (document.readyState === 'complete') charger(); else addEventListener('load', charger);
  function lire() { var r = film.getBoundingClientRect(); return borne(-r.top / Math.max(r.height - innerHeight, 1)) * n; }
  // la caméra ralentit aux postes sans jamais s'arrêter tout à fait
  function allure(x) { x = borne(x); return 0.25 * x + 0.75 * x * x * x * (x * (6 * x - 15) + 10); }
  function peindre(t) {
    var vg = cote[0], k, i;
    for (i = 1; i < n; i++) {
      var q = lisse((allure((t - debut[i - 1]) / (fin[i - 1] - debut[i - 1])) - 0.3) / 0.4);
      vg += (cote[i] - cote[i - 1]) * q;
      sc[i].style.zIndex = i;
      sc[i].style.opacity = trajets[i - 1] ? (t >= fin[i - 1] ? 1 : 0) : q;   // photo de repos : seulement si le trajet manque
    }
    for (k = 0; k < n - 1; k++) {
      var v = trajets[k]; if (!v) continue;
      var a = (t - debut[k]) / (fin[k] - debut[k]);
      if (a > -0.15 && a < 1.15) {
        var s = allure(a) * Math.max(0, v.duration - 0.05);
        if (!v.cherche && Math.abs(s - v.currentTime) > 0.012) { v.cherche = true; v.currentTime = s; }
      }
      var entre = k ? lisse((t - debut[k]) / (2 * J)) : 1;
      v.style.zIndex = 10 + k;
      v.style.opacity = (k < n - 2 && t > fin[k]) ? 0 : entre.toFixed(3);
    }
    txt.forEach(function (el, i) {
      var l = t - i, a = i ? lisse((l - 0.08) / 0.14) : 1, s = i < n - 1 ? lisse(((i ? 0.7 : 0.6) - l) / 0.16) : 1, o = Math.min(a, s);
      el.style.opacity = o.toFixed(3); el.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    });
    film.style.setProperty('--p', (t / n).toFixed(4));
    film.style.setProperty('--vg', vg.toFixed(3));
  }
  // la caméra rattrape la molette en douceur, au lieu de sauter d'un cran à l'autre
  function pas() {
    cible = lire();
    var d = cible - pos;
    if (pos < 0 || calme || Math.abs(d) < 0.0008 || Math.abs(d) > 1.5) pos = cible; else pos += d * 0.16;
    peindre(pos);
    if (pos !== cible) requestAnimationFrame(pas); else boucle = false;
  }
  function demander() { if (!boucle) { boucle = true; requestAnimationFrame(pas); } }
  addEventListener('scroll', demander, { passive: true });
  addEventListener('resize', function () { pos = -1; demander(); });
  addEventListener('load', demander);
  pos = cible = lire(); peindre(pos);
})();
