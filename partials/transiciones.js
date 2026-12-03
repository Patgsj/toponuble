/* Portada por secciones: cada sección es una "pantalla" y solo se cambia pinchando un enlace.
 * - Con la rueda, el teclado o la barra de scroll se recorre la sección actual hasta su borde
 *   y no se pasa a la siguiente (solo escritorio con mouse).
 * - Al pinchar un enlace interno (menú, botones que apuntan a #sección) se cubre la pantalla con
 *   una transición propia de cada sección (cortina amarilla, curvas de nivel, radar, persianas,
 *   diagonal, parcelas), se cambia de sección debajo y se descubre. Funciona en cualquier pantalla.
 * Con movimiento reducido o sin Element.animate no hace nada: scroll normal y suave. */
(function () {
  if (!Element.prototype.animate) return;
  var reducido = matchMedia('(prefers-reduced-motion: reduce)');
  var escritorio = matchMedia('(min-width: 64rem) and (pointer: fine)');
  var ocupado = false;
  var activa = null;

  /* los paneles son 99 % opacos a propósito: una capa 100 % opaca hace que Chrome no pinte la sección de abajo
   y la pinta recién al descubrirla, con un tirón */
  var TINTA = 'rgba(14,13,11,0.99)';
  var ORO = 'color-mix(in srgb, var(--color-accent) 99%, transparent)';
  var EASE_IO = 'cubic-bezier(0.65,0,0.35,1)';
  var EASE_OUT = 'cubic-bezier(0.16,1,0.3,1)';
  var EASE_IN = 'cubic-bezier(0.7,0,0.84,0)';
  var EASE_DIAG = 'cubic-bezier(0.45,0,0.4,1)';

  /* qué transición lleva cada sección y cómo se llama en pantalla */
  var EFECTO_DE = { inicio: 'curvas', servicios: 'cortina', proceso: 'persianas', nosotros: 'diagonal',
                    cobertura: 'puertas', faq: 'parcelas', blog: 'curvas', contacto: 'cortinaAbajo' };
  var ETIQUETA = { inicio: 'Inicio', servicios: 'Servicios', proceso: 'Proceso', nosotros: 'Nosotros',
                   cobertura: 'Cobertura', faq: 'Preguntas', blog: 'Blog', contacto: 'Contacto' };

  /* ── utilidades ── */
  function anim(el, kf, ms, easing, delay) {
    return el.animate(kf, { duration: ms, easing: easing || EASE_IO, delay: delay || 0, fill: 'both' }).finished;
  }
  function capa(padre, css) {
    var d = document.createElement('div');
    d.style.cssText = 'position:absolute;inset:0;' + (css || '');
    padre.appendChild(d);
    return d;
  }
  /* espera a que el navegador pinte la sección nueva (dos cuadros), con tope por si la pestaña está en segundo plano */
  function pintado() {
    return new Promise(function (ok) {
      setTimeout(ok, 180);
      requestAnimationFrame(function () { requestAnimationFrame(ok); });
    });
  }
  /* las fotos de la sección nueva se cargan y decodifican mientras el panel la cubre, para que no aparezcan a tirones */
  function precargar(sec) {
    var lista = Array.prototype.map.call(sec.querySelectorAll('img'), function (im) {
      im.loading = 'eager';
      return im.decode ? im.decode().catch(function () {}) : Promise.resolve();
    });
    return Promise.all(lista);
  }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function volteo(o, vertical) { return o.inv ? (vertical ? 'transform:scaleY(-1);' : 'transform:scaleX(-1);') : ''; }

  /* ── las transiciones: cada una devuelve { dentro(), fuera() } ──
   * Todas son un panel oscuro del color del sitio con un filo amarillo fino en el borde que avanza. */
  var FILO = 3; /* grosor del filo amarillo, en px */
  var EFECTOS = {
    /* panel que cruza de lado, con filo amarillo en el borde que avanza */
    cortina: function (o) {
      var w = capa(o.ov, volteo(o));
      var p = capa(w, 'background:' + TINTA + ';transform:translateX(-100%);will-change:transform;');
      return {
        dentro: function () {
          p.style.boxShadow = FILO + 'px 0 0 var(--color-accent)';
          return anim(p, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }], 420);
        },
        fuera: function () {
          p.style.boxShadow = '-' + FILO + 'px 0 0 var(--color-accent)';
          return anim(p, [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], 420);
        }
      };
    },
    /* el mismo panel, subiendo desde abajo */
    cortinaAbajo: function (o) {
      var w = capa(o.ov, volteo(o, true));
      var p = capa(w, 'background:' + TINTA + ';transform:translateY(100%);will-change:transform;');
      return {
        dentro: function () {
          p.style.boxShadow = '0 -' + FILO + 'px 0 var(--color-accent)';
          return anim(p, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], 420);
        },
        fuera: function () {
          p.style.boxShadow = '0 ' + FILO + 'px 0 var(--color-accent)';
          return anim(p, [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], 420);
        }
      };
    },
    /* persianas verticales finas */
    persianas: function (o) {
      var n = 8, tiras = [];
      var w = capa(o.ov, 'display:flex;' + volteo(o));
      for (var i = 0; i < n; i++) {
        var t = document.createElement('div');
        t.style.cssText = 'flex:1;background:' + TINTA + ';box-shadow:inset -1px 0 0 rgba(245,197,0,0.55);transform:scaleY(0);transform-origin:top;';
        w.appendChild(t); tiras.push(t);
      }
      return {
        dentro: function () {
          tiras.forEach(function (t) { t.style.transformOrigin = 'top'; });
          return Promise.all(tiras.map(function (t, i) { return anim(t, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 300, EASE_IO, i * 26); }));
        },
        fuera: function () {
          tiras.forEach(function (t) { t.style.transformOrigin = 'bottom'; });
          return Promise.all(tiras.map(function (t, i) { return anim(t, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], 300, EASE_IO, i * 26); }));
        }
      };
    },
    /* franja diagonal con filo amarillo */
    diagonal: function (o) {
      var S = Math.round(innerWidth * 0.16), W = innerWidth + S;
      var w = capa(o.ov, volteo(o));
      var forma = 'inset:0 auto 0 0;width:' + W + 'px;will-change:transform;';
      var polA = 'polygon(0 0,100% 0,calc(100% - ' + S + 'px) 100%,0 100%)';   /* borde derecho inclinado */
      var polB = 'polygon(' + S + 'px 0,100% 0,100% 100%,0 100%)';             /* borde izquierdo inclinado */
      var oroA = capa(w, forma + 'background:' + ORO + ';clip-path:' + polA + ';transform:translateX(' + (-W + FILO) + 'px);');
      var tintaA = capa(w, forma + 'background:' + TINTA + ';clip-path:' + polA + ';transform:translateX(' + (-W) + 'px);');
      var oroB = capa(w, forma + 'background:' + ORO + ';clip-path:' + polB + ';visibility:hidden;');
      var tintaB = capa(w, forma + 'background:' + TINTA + ';clip-path:' + polB + ';visibility:hidden;');
      return {
        dentro: function () {
          return Promise.all([
            anim(oroA, [{ transform: 'translateX(' + (-W + FILO) + 'px)' }, { transform: 'translateX(' + FILO + 'px)' }], 420),
            anim(tintaA, [{ transform: 'translateX(' + (-W) + 'px)' }, { transform: 'translateX(0)' }], 420)
          ]);
        },
        fuera: function () {
          oroA.style.visibility = tintaA.style.visibility = 'hidden';
          oroB.style.visibility = tintaB.style.visibility = 'visible';
          return Promise.all([
            anim(oroB, [{ transform: 'translateX(' + (-S - FILO) + 'px)' }, { transform: 'translateX(' + (W - FILO) + 'px)' }], 420),
            anim(tintaB, [{ transform: 'translateX(' + (-S) + 'px)' }, { transform: 'translateX(' + W + 'px)' }], 420)
          ]);
        }
      };
    },
    /* dos puertas que se cierran en el centro y se abren, con un filo amarillo */
    puertas: function (o) {
      var izq = capa(o.ov, 'inset:0 50% 0 0;background:' + TINTA + ';box-shadow:' + FILO + 'px 0 0 var(--color-accent);transform:translateX(-100%);will-change:transform;');
      var der = capa(o.ov, 'inset:0 0 0 50%;background:' + TINTA + ';box-shadow:-' + FILO + 'px 0 0 var(--color-accent);transform:translateX(100%);will-change:transform;');
      return {
        dentro: function () {
          return Promise.all([
            anim(izq, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }], 420),
            anim(der, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], 420)
          ]);
        },
        fuera: function () {
          return Promise.all([
            anim(izq, [{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], 420),
            anim(der, [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], 420)
          ]);
        }
      };
    },
    /* curvas de nivel finas que se dibujan sobre la pantalla */
    curvas: function (o) {
      var W = 1600, H = 900, NS = 'http://www.w3.org/2000/svg';
      var c = capa(o.ov, 'background:' + TINTA + ';opacity:0;');
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
      c.appendChild(svg);
      var cx = W * (0.35 + Math.random() * 0.3), cy = H * (0.35 + Math.random() * 0.3);
      var f1 = Math.random() * 6, f2 = Math.random() * 6, anillos = [];
      for (var k = 0; k < 18; k++) {
        var r = 30 + k * 58, d = '';
        for (var a = 0; a <= 96; a++) {
          var t = a / 96 * Math.PI * 2;
          var rr = r * (1 + 0.14 * Math.sin(3 * t + f1 + k * 0.18) + 0.08 * Math.sin(5 * t + f2 - k * 0.1) + 0.04 * Math.sin(8 * t + k));
          d += (a ? 'L' : 'M') + (cx + rr * 1.25 * Math.cos(t)).toFixed(1) + ' ' + (cy + rr * 0.8 * Math.sin(t)).toFixed(1);
        }
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d + 'Z');
        p.setAttribute('pathLength', '1');
        p.setAttribute('fill', 'none');
        p.style.stroke = 'var(--color-accent)';
        p.style.strokeWidth = k % 5 === 0 ? '1.8' : '1';
        p.style.strokeOpacity = k % 5 === 0 ? '0.6' : '0.28';
        p.style.strokeDasharray = '1';
        p.style.strokeDashoffset = '1';
        svg.appendChild(p);
        anillos.push(p);
      }
      return {
        dentro: function () {
          var lista = [anim(c, [{ opacity: 0 }, { opacity: 1 }], 200)];
          anillos.forEach(function (p, i) {
            lista.push(anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 320, EASE_IO, i * 10));
          });
          return Promise.all(lista);
        },
        fuera: function () { return anim(c, [{ opacity: 1 }, { opacity: 0 }], 360); }
      };
    },
    /* parcelas oscuras con borde fino que aparecen y se retiran al azar */
    parcelas: function (o) {
      var cols = Math.max(6, Math.round(innerWidth / 150)), rows = Math.max(4, Math.round(innerHeight / 150));
      var g = capa(o.ov, 'display:grid;grid-template-columns:repeat(' + cols + ',1fr);grid-template-rows:repeat(' + rows + ',1fr);');
      var celdas = [];
      for (var i = 0; i < cols * rows; i++) {
        var d = document.createElement('div');
        d.style.cssText = 'transform:scale(0);background:' + TINTA + ';box-shadow:inset 0 0 0 1px rgba(245,197,0,0.4);';
        g.appendChild(d);
        celdas.push(d);
      }
      return {
        dentro: function () {
          return Promise.all(celdas.map(function (d) {
            return anim(d, [{ transform: 'scale(0)' }, { transform: 'scale(1.03)' }], 200, EASE_OUT, Math.random() * 200);
          }));
        },
        fuera: function () {
          return Promise.all(celdas.map(function (d) {
            return anim(d, [{ transform: 'scale(1.03)' }, { transform: 'scale(0)' }], 200, EASE_IN, Math.random() * 200);
          }));
        }
      };
    }
  };

  /* ── geometría de las secciones ── */
  function secciones() { return Array.prototype.slice.call(document.querySelectorAll('section[id]')); }
  /* el margen nunca es positivo: así el borde de la sección queda en o sobre el borde de la pantalla y no asoma la anterior */
  function margen(el) { return Math.min(0, parseFloat(getComputedStyle(el).scrollMarginTop) || 0); }
  function maxScroll() { return document.documentElement.scrollHeight - innerHeight; }
  function destino(el) {
    var y = el.getBoundingClientRect().top + scrollY - margen(el);
    return Math.max(0, Math.min(y, maxScroll()));
  }
  function actual() {
    var lista = secciones(), i = 0;
    for (var k = 0; k < lista.length; k++) {
      if (lista[k].getBoundingClientRect().top - margen(lista[k]) <= innerHeight * 0.4) i = k;
    }
    return lista[i];
  }
  /* rango de scroll permitido dentro de la sección actual */
  function limites() {
    if (!activa) activa = actual();
    var lista = secciones();
    var min = activa === lista[0] ? 0 : destino(activa);
    var ultima = activa === lista[lista.length - 1];
    var fin = ultima ? maxScroll() : activa.getBoundingClientRect().bottom + scrollY - innerHeight;
    return { min: min, max: Math.max(min, Math.min(fin, maxScroll())) };
  }
  function activo() { return !reducido.matches; }
  function mostrarVisibles() {
    document.querySelectorAll('[data-reveal]').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) el.classList.add('is-in');
    });
  }

  /* ── cambio de sección con transición ── */
  /* etiqueta central: número de sección, nombre y una línea que se dibuja */
  function etiqueta(ov, sec, modo) {
    var lista = secciones();
    var n = lista.indexOf(sec) + 1;
    var color = 'var(--color-accent)';
    var e = document.createElement('div');
    e.style.cssText = 'position:absolute;left:50%;top:50%;translate:-50% -50%;text-align:center;opacity:0;color:' + color + ';' +
      '';
    var num = document.createElement('div');
    num.textContent = (n < 10 ? '0' : '') + n + ' / ' + (lista.length < 10 ? '0' : '') + lista.length;
    num.style.cssText = 'font:600 0.7rem/1 var(--font-body);letter-spacing:0.24em;opacity:0.75;';
    var nom = document.createElement('div');
    nom.textContent = ETIQUETA[sec.id] || '';
    nom.style.cssText = 'font-family:var(--font-display);font-size:clamp(1.8rem,3.4vw,3rem);line-height:1.05;text-transform:uppercase;letter-spacing:0.04em;margin-top:0.45rem;white-space:nowrap;';
    var raya = document.createElement('div');
    raya.style.cssText = 'height:1px;margin:0.6rem auto 0;width:100%;background:' + color + ';transform:scaleX(0);transform-origin:left;';
    e.appendChild(num); e.appendChild(nom); e.appendChild(raya);
    ov.appendChild(e);
    return {
      entra: function () {
        anim(raya, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 300, EASE_OUT, 40);
        return anim(e, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200, EASE_OUT);
      },
      sale: function () { return anim(e, [{ opacity: 1 }, { opacity: 0 }], 110, EASE_IN); }
    };
  }

  /* entrada sutil de la sección nueva: sus bloques aparecen uno tras otro mientras el panel se retira */
  function bloques(sec) {
    var raiz = sec.querySelector('[data-reveal]') || sec.querySelector('.hero-slide-active .container') || sec.querySelector('.hero-slide-active') || sec;
    var lista = [];
    Array.prototype.forEach.call(raiz.children, function (h) {
      if (h.children.length >= 3 && h.children.length <= 12 && !h.matches('figure, form, p, h1, h2, h3')) Array.prototype.push.apply(lista, h.children);
      else lista.push(h);
    });
    return lista.slice(0, 24);
  }
  function entrada(sec) {
    bloques(sec).forEach(function (el, i) {
      el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
        { duration: 620, delay: 120 + Math.min(i, 8) * 55, easing: EASE_OUT, fill: 'backwards' });
    });
  }

  function ir(sec, y, dir, hash, pos) {
    if (ocupado) return;
    ocupado = true; objetivo = null; if (typeof pararInercia === 'function') pararInercia();
    var ov = document.createElement('div');
    ov.setAttribute('aria-hidden', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:auto;';
    document.body.appendChild(ov);
    var fx = (EFECTOS[EFECTO_DE[sec.id]] || EFECTOS.cortina)({ ov: ov, inv: dir < 0, x: pos.x, y: pos.y });
    var et = etiqueta(ov, sec, fx.etiqueta);
    var fotos = precargar(sec);
    var fin = function () { if (!ov.isConnected) return; ov.remove(); document.documentElement.classList.remove('tn-run'); ocupado = false; };
    document.documentElement.classList.add('tn-run');
    /* seguro: si la cadena se traba y ya no hay animaciones en curso, se libera la pantalla */
    (function armar() {
      setTimeout(function () {
        if (!ov.isConnected) return;
        if (ov.getAnimations({ subtree: true }).some(function (x) { return x.playState === 'running' || x.playState === 'paused'; })) { armar(); return; }
        activa = sec; window.scrollTo({ top: y, behavior: 'instant' }); mostrarVisibles(); fin();
      }, 2600);
    })();
    fx.dentro()
      .then(function () { return et.entra(); })
      .then(function () { return Promise.race([fotos, espera(900)]); })
      .then(function () {
        activa = sec;
        window.scrollTo({ top: y, behavior: 'instant' });
        mostrarVisibles();
        if (hash) history.pushState(null, '', hash);
        return pintado().then(function () { return espera(110); });
      })
      .then(function () { return et.sale(); })
      .then(function () { entrada(sec); return fx.fuera(); })
      .then(fin, fin);
  }

  /* al llegar con #sección (desde un artículo, un enlace externo, atrás/adelante) se parte en esa sección */
  var tocado = false;
  function alinearHash() {
    var h = location.hash, el = h && h !== '#' ? document.getElementById(decodeURIComponent(h.slice(1))) : null;
    if (!el || !el.matches('section[id]')) { activa = null; return; }
    activa = el;
    if (!ocupado && !tocado) window.scrollTo({ top: el === secciones()[0] ? 0 : destino(el), behavior: 'instant' });
  }
  ['wheel', 'keydown', 'pointerdown', 'touchstart'].forEach(function (k) {
    addEventListener(k, function () { tocado = true; }, { passive: true, capture: true });
  });
  alinearHash();
  addEventListener('load', alinearHash);
  addEventListener('hashchange', function () { tocado = false; alinearHash(); });
  addEventListener('pageshow', function (e) { if (e.persisted) { tocado = false; alinearHash(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alinearHash);

  /* desplazamiento propio dentro de la sección: suave, y siempre cortado en el borde (nunca se pasa) */
  var objetivo = null, cuadro = null;
  function acotar(y) { var l = limites(); return Math.max(l.min, Math.min(l.max, y)); }
  function paso() {
    cuadro = null;
    if (objetivo === null || ocupado) { objetivo = null; return; }
    var d = objetivo - scrollY;
    if (Math.abs(d) < 1) { window.scrollTo({ top: objetivo, behavior: 'instant' }); objetivo = null; return; }
    var m = d * 0.22; if (Math.abs(m) < 1) m = d > 0 ? 1 : -1;
    window.scrollTo({ top: scrollY + m, behavior: 'instant' });
    cuadro = requestAnimationFrame(paso);
  }
  function moverA(y) { objetivo = acotar(y); if (cuadro === null) cuadro = requestAnimationFrame(paso); }
  function delta(e) { return e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY; }

  /* rueda y trackpad: se calcula cada movimiento y se corta en el borde de la sección */
  addEventListener('wheel', function (e) {
    if (!activo() || e.ctrlKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.target.closest && e.target.closest('textarea, select')) return;
    e.preventDefault();
    if (ocupado) return;
    moverA((objetivo === null ? scrollY : objetivo) + delta(e));
  }, { passive: false });

  /* teclado, barra de scroll y cualquier otro medio: se devuelve al borde */
  addEventListener('scroll', function () {
    if (!activo() || ocupado) return;
    var l = limites();
    if (scrollY > l.max + 1) window.scrollTo({ top: l.max, behavior: 'instant' });
    else if (scrollY < l.min - 1) window.scrollTo({ top: l.min, behavior: 'instant' });
  }, { passive: true });

  /* clic en un enlace a una sección: transición */
  document.addEventListener('click', function (e) {
    if (reducido.matches || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.classList.contains('skip') || a.target === '_blank') return;
    var u;
    try { u = new URL(a.href, location.href); } catch (err) { return; }
    var limpiar = function (p) { return p.replace(/index(\.html)?$/, ''); };
    if (u.origin !== location.origin || limpiar(u.pathname) !== limpiar(location.pathname)) return;
    if (!u.hash || u.hash === '#') return;
    var el = document.getElementById(decodeURIComponent(u.hash.slice(1)));
    if (!el || !el.matches('section[id]')) return;
    e.preventDefault();
    var y = el === secciones()[0] ? 0 : destino(el);
    if (el === activa && Math.abs(y - scrollY) < 4) return;
    var pos = { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 };
    ir(el, y, y > scrollY ? 1 : -1, u.hash, pos);
  });

  /* ── escritorio por secciones: sin barra de scroll y con un indicador de secciones a la derecha ── */
  var root = document.documentElement;
  var puntos = null;
  function crearPuntos() {
    var lista = secciones(); if (!lista.length) return;
    puntos = document.createElement('nav');
    puntos.className = 'tn-puntos';
    puntos.setAttribute('aria-label', 'Secciones de la página');
    lista.forEach(function (sec) {
      var a = document.createElement('a');
      a.href = '#' + sec.id;
      a.dataset.n = ETIQUETA[sec.id] || sec.id;
      a.dataset.id = sec.id;
      a.setAttribute('aria-label', a.dataset.n);
      puntos.appendChild(a);
    });
    document.body.appendChild(puntos);
  }
  function marcarPunto() {
    if (!puntos) return;
    var sec = activo() && activa ? activa : actual();
    Array.prototype.forEach.call(puntos.children, function (a) {
      if (a.dataset.id === sec.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  function ajustarAlturas() {
    var on = activo();
    secciones().forEach(function (sec, i) {
      sec.style.minHeight = on && i > 0 ? Math.ceil(innerHeight - margen(sec)) + 'px' : '';
    });
  }
  function aplicarModo() { root.classList.toggle('tn-paginas', activo()); ajustarAlturas(); marcarPunto(); }
  var pendiente = false;
  addEventListener('scroll', function () {
    if (pendiente) return; pendiente = true;
    requestAnimationFrame(function () { pendiente = false; marcarPunto(); });
  }, { passive: true });
  reducido.addEventListener('change', aplicarModo);
  /* en el celular la barra del navegador sube y baja mientras se desliza y cambia solo el alto de la pantalla:
     eso no debe recalcular las alturas de las secciones (movería el contenido bajo el dedo) */
  var anchoPrev = innerWidth, tactil = matchMedia('(pointer: coarse)');
  addEventListener('resize', function () {
    if (tactil.matches && innerWidth === anchoPrev) { marcarPunto(); return; }
    anchoPrev = innerWidth; ajustarAlturas(); marcarPunto();
  });
  addEventListener('load', ajustarAlturas);
  crearPuntos();
  aplicarModo();

  /* teclado: AvPág, RePág, espacio, flechas, Inicio y Fin avanzan solo dentro de la sección actual (sin saltos hacia atrás) */
  addEventListener('keydown', function (e) {
    if (!activo() || ocupado || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === ' ' && t && t.closest && t.closest('button, a, summary')) return;
    var paso = innerHeight * 0.85, l = limites(), y = null;
    switch (e.key) {
      case 'PageDown': y = scrollY + paso; break;
      case 'PageUp': y = scrollY - paso; break;
      case ' ': y = scrollY + (e.shiftKey ? -paso : paso); break;
      case 'ArrowDown': y = scrollY + 70; break;
      case 'ArrowUp': y = scrollY - 70; break;
      case 'Home': y = l.min; break;
      case 'End': y = l.max; break;
      default: return;
    }
    e.preventDefault();
    y = Math.max(l.min, Math.min(l.max, y));
    moverA(y);
  });

  /* pantallas táctiles (celular, tableta): el arrastre y la inercia los maneja la página y se cortan en el borde de la sección */
  var dedo = null, inercia = null;
  function pararInercia() { if (inercia !== null) { cancelAnimationFrame(inercia); inercia = null; } }
  function correrInercia(v) {
    (function f() {
      if (ocupado) { inercia = null; return; }
      v *= 0.95;
      if (Math.abs(v) < 0.35) { inercia = null; return; }
      var y = scrollY + v, a = acotar(y);
      window.scrollTo({ top: a, behavior: 'instant' });
      if (a !== y) { inercia = null; return; }
      inercia = requestAnimationFrame(f);
    })();
  }
  document.addEventListener('touchstart', function (e) {
    pararInercia(); objetivo = null;
    if (!activo() || ocupado || e.touches.length !== 1) { dedo = null; return; }
    var t = e.target;
    if (t && t.closest && t.closest('#nav, textarea, select')) { dedo = null; return; }
    var p = e.touches[0];
    dedo = { x: p.clientX, y: p.clientY, ult: p.clientY, tu: performance.now(), v: 0, eje: null };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!dedo || ocupado || e.touches.length !== 1) return;
    var p = e.touches[0];
    if (dedo.eje === null) {
      var dx = Math.abs(p.clientX - dedo.x), dy = Math.abs(p.clientY - dedo.y);
      if (dx < 6 && dy < 6) return;
      dedo.eje = dy >= dx ? 'v' : 'h';
    }
    if (dedo.eje === 'h') return;                 /* el deslizamiento horizontal (carrusel) queda nativo */
    if (e.cancelable) e.preventDefault();
    var ahora = performance.now(), mov = dedo.ult - p.clientY, dt = Math.max(1, ahora - dedo.tu);
    window.scrollTo({ top: acotar(scrollY + mov), behavior: 'instant' });
    dedo.v = dedo.v * 0.7 + (mov / dt * 16) * 0.3;     /* píxeles por cuadro */
    dedo.ult = p.clientY; dedo.tu = ahora;
  }, { passive: false });
  function soltar() {
    var d = dedo; dedo = null;
    if (d && d.eje === 'v' && Math.abs(d.v) > 1 && performance.now() - d.tu < 90) correrInercia(d.v);
  }
  document.addEventListener('touchend', soltar, { passive: true });
  document.addEventListener('touchcancel', function () { dedo = null; }, { passive: true });
})();
