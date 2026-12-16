/* =====================================================
   VIDEON · Versión navideña (temporal)

   CÓMO QUITARLA:
   - No hace falta hacer nada: se apaga sola a partir del 7 de enero.
   - Para apagarla ya: cambia MODO a 'no' aquí abajo.
   - Para borrarla del todo: borra este archivo y la línea
     <script src="navidad.js"></script> de cada página.
===================================================== */
(function () {
  'use strict';

  const MODO = 'auto';     // 'auto' = solo entre las fechas · 'si' = siempre · 'no' = nunca
  const DESDE = '12-01';   // mes-día en que empieza (1 de diciembre)
  const HASTA = '01-07';   // mes-día del último día (7 de enero, incluido)

  // Para probar sin esperar a la fecha: abre cualquier página con ?navidad=si o ?navidad=no
  const prueba = new URLSearchParams(location.search).get('navidad');

  function estamosEnFechas() {
    const d = new Date();
    const hoy = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return DESDE <= HASTA ? (hoy >= DESDE && hoy <= HASTA) : (hoy >= DESDE || hoy <= HASTA);
  }

  const activa = prueba === 'si' || (prueba !== 'no' && (MODO === 'si' || (MODO === 'auto' && estamosEnFechas())));
  if (!activa) return;

  const quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Iconos (Tabler Icons, licencia MIT) ---------- */
  const svg = (paths, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICON = {
    tree: '<path d="M12 3l4 4l-2 1l4 4l-3 1l4 4h-14l4 -4l-3 -1l4 -4l-2 -1l4 -4"/><path d="M14 17v3a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-3"/>',
    gift: '<path d="M3 9a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1l0 -2"/><path d="M12 8l0 13"/><path d="M19 12v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0 -5a4.8 8 0 0 1 4.5 5a4.8 8 0 0 1 4.5 -5a2.5 2.5 0 0 1 0 5"/>',
    snow: '<path d="M10 4l2 1l2 -1"/><path d="M12 2v6.5l3 1.72"/><path d="M17.928 6.268l.134 2.232l1.866 1.232"/><path d="M20.66 7l-5.629 3.25l.01 3.458"/><path d="M19.928 14.268l-1.866 1.232l-.134 2.232"/><path d="M20.66 17l-5.629 -3.25l-2.99 1.738"/><path d="M14 20l-2 -1l-2 1"/><path d="M12 22v-6.5l-3 -1.72"/><path d="M6.072 17.732l-.134 -2.232l-1.866 -1.232"/><path d="M3.34 17l5.629 -3.25l-.01 -3.458"/><path d="M4.072 9.732l1.866 -1.232l.134 -2.232"/><path d="M3.34 7l5.629 3.25l2.99 -1.738"/>',
    x: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>'
  };

  /* ---------- Estilos ---------- */
  const css = `
  body.vx-xmas { --xmas-gold:#ffcf5a; --xmas-green:#1fbf6a; }
  .vx-xmas .vx-petals { display:none !important; }
  .vx-snow { position:fixed; inset:0; width:100%; height:100%; pointer-events:none; z-index:40; }
  /* Guirnalda de luces bajo la cabecera */
  .vx-lights { position:absolute; left:0; right:0; bottom:-9px; height:14px; pointer-events:none; overflow:hidden;
     display:flex; justify-content:space-around; padding:0 6px; }
  .vx-lights::before { content:""; position:absolute; left:0; right:0; top:2px; height:1px; background:rgba(255,255,255,.18); }
  .vx-lights i { position:relative; top:2px; width:7px; height:10px; border-radius:50% 50% 50% 50% / 40% 40% 60% 60%;
     background:var(--c); box-shadow:0 0 8px 2px var(--c); animation:vxBlink 2.4s ease-in-out infinite; animation-delay:var(--d); }
  .vx-lights i::before { content:""; position:absolute; top:-3px; left:2px; width:3px; height:3px; background:#555; border-radius:1px; }
  @keyframes vxBlink { 0%,100%{opacity:1} 50%{opacity:.25; box-shadow:none} }
  /* Logo con copo */
  .vx-xmas .logo { position:relative; }
  .vx-logo-snow { width:15px; height:15px; color:var(--xmas-gold); position:absolute; top:-6px; right:-13px;
     animation:vxSpin 9s linear infinite; }
  @keyframes vxSpin { to { transform:rotate(360deg); } }
  /* Etiqueta en la portada */
  .vx-xmas-pill { display:flex; width:fit-content; align-items:center; gap:8px; margin:0 0 14px; padding:7px 14px 7px 10px;
     border-radius:999px; font:700 13px/1 var(--body, sans-serif); letter-spacing:.02em; color:#fff;
     background:linear-gradient(90deg, rgba(227,18,44,.9), rgba(31,140,80,.9)); box-shadow:0 6px 22px rgba(227,18,44,.35); }
  .vx-xmas-pill svg { width:18px; height:18px; color:var(--xmas-gold); }
  .vx-xmas .hero::before { content:""; position:absolute; inset:auto 0 0 0; height:40%; pointer-events:none; z-index:-1;
     background:radial-gradient(60% 80% at 80% 100%, rgba(31,191,106,.14), transparent 70%); }
  .vx-xmas .hero h1 .vx-shine { background-image:linear-gradient(90deg,#fff 0%,#fff 38%,#ffcf5a 46%,#ff6b7a 54%,#fff 62%,#fff 100%); }
  /* Aviso que se puede cerrar */
  .vx-xmas-toast { position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:60; width:min(92vw,420px);
     display:flex; align-items:center; gap:12px; padding:12px 12px 12px 14px; border-radius:16px;
     background:rgba(20,20,24,.96); border:1px solid rgba(255,207,90,.35); box-shadow:0 14px 40px rgba(0,0,0,.5);
     color:#f4f4f6; font:500 14px/1.35 var(--body, sans-serif); animation:vxUp .5s ease both; }
  .vx-xmas-toast > svg { flex:none; width:30px; height:30px; color:var(--xmas-gold); }
  .vx-xmas-toast b { display:block; font-weight:800; }
  .vx-xmas-toast button { flex:none; margin-left:auto; width:34px; height:34px; border-radius:10px; border:0; cursor:pointer;
     background:rgba(255,255,255,.08); color:#fff; display:grid; place-items:center; }
  .vx-xmas-toast button svg { width:18px; height:18px; }
  @keyframes vxUp { from { opacity:0; transform:translate(-50%,16px); } }
  @media (max-width:760px) { .vx-xmas-toast { bottom:84px; } }
  body.video-is-open .vx-snow, body.video-is-open .vx-xmas-toast { display:none; }
  `;
  const style = document.createElement('style');
  style.id = 'vx-xmas-css';
  style.textContent = css;
  document.head.appendChild(style);

  function iniciar() {
    document.body.classList.add('vx-xmas');

    // Guirnalda
    const nav = document.querySelector('.navbar');
    if (nav && !nav.querySelector('.vx-lights')) {
      const colores = ['#ff3b4f', '#ffcf5a', '#1fbf6a', '#4aa8ff'];
      const n = window.innerWidth < 600 ? 14 : 28;
      const box = document.createElement('div');
      box.className = 'vx-lights';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML = Array.from({ length: n }, (_, k) =>
        `<i style="--c:${colores[k % 4]};--d:-${(k * 0.37) % 2.4}s"></i>`).join('');
      if (getComputedStyle(nav).position === 'static') nav.style.position = 'relative';
      nav.appendChild(box);
    }

    // Copo en el logo
    const logo = document.querySelector('.navbar .logo');
    if (logo && !logo.querySelector('.vx-logo-snow')) logo.insertAdjacentHTML('beforeend', svg(ICON.snow, 'vx-logo-snow'));

    // Etiqueta en la portada
    const heroTxt = document.querySelector('.hero .hero-content');
    if (heroTxt && !heroTxt.querySelector('.vx-xmas-pill')) {
      heroTxt.insertAdjacentHTML('afterbegin', `<p class="vx-xmas-pill">${svg(ICON.tree)}Especial Navidad · maratones de anime</p>`);
    }

    // Aviso de bienvenida (una vez por día, se puede cerrar)
    const clave = 'videon-xmas-toast';
    const hoy = new Date().toDateString();
    let visto = null;
    try { visto = localStorage.getItem(clave); } catch (e) {}
    if (visto !== hoy && document.querySelector('.hero')) {  // solo en la portada
      const t = document.createElement('div');
      t.className = 'vx-xmas-toast';
      t.setAttribute('role', 'status');
      t.innerHTML = `${svg(ICON.gift)}<span><b>¡Feliz Navidad desde VIDEON!</b>Manta, chocolate y a ponerse al día con tus series.</span>
        <button type="button" aria-label="Cerrar aviso">${svg(ICON.x)}</button>`;
      t.querySelector('button').addEventListener('click', () => {
        try { localStorage.setItem(clave, hoy); } catch (e) {}
        t.remove();
      });
      document.body.appendChild(t);
      setTimeout(() => { if (t.isConnected) t.remove(); }, 6000);
    }

    if (!quieto) nieve();
  }

  /* ---------- Nieve ---------- */
  function nieve() {
    const c = document.createElement('canvas');
    c.className = 'vx-snow';
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    let w = 0, h = 0, dpr = 1, copos = [];

    function medir() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const total = w < 600 ? 45 : 90;
      while (copos.length < total) copos.push(nuevo(true));
      copos.length = total;
    }
    function nuevo(arriba) {
      return { x: Math.random() * w, y: arriba ? Math.random() * h : -10, r: 1 + Math.random() * 2.4,
        v: 0.35 + Math.random() * 0.9, o: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.5 };
    }
    let ultimo = 0, parado = false;
    function frame(t) {
      if (parado) return;
      const dt = Math.min((t - ultimo) / 16.7 || 1, 3); ultimo = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of copos) {
        p.o += 0.01 * dt;
        p.y += p.v * dt;
        p.x += Math.sin(p.o) * 0.35 * dt;
        if (p.y > h + 6) Object.assign(p, nuevo(false));
        ctx.globalAlpha = p.a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    medir();
    window.addEventListener('resize', medir);
    document.addEventListener('visibilitychange', () => {
      parado = document.hidden;
      if (!parado) { ultimo = performance.now(); requestAnimationFrame(frame); }
    });
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
