/* VIDEON 2.0 · Perfil con experiencia, niveles, insignias y Spotter */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---- Experiencia ----
     Episodio terminado +10 · empezado +2 · favorito +5 · serie terminada +100
     Nivel N empieza en 50·(N-1)² XP */
  const XP = { done: 10, started: 2, fav: 5, series: 100 };
  const levelOf = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;
  const xpAt = (level) => 50 * (level - 1) ** 2;
  const RANKS = [[1, 'Novato'], [3, 'Aprendiz'], [5, 'Fan'], [8, 'Otaku'], [12, 'Sensei'], [17, 'Leyenda']];
  const rankOf = (level) => RANKS.filter(([min]) => level >= min).pop()[1];

  const BADGES = [
    ['first', 'Primer episodio', 'Termina tu primer episodio', (s) => s.done >= 1],
    ['ten', 'Enganchado', 'Termina 10 episodios', (s) => s.done >= 10],
    ['fifty', 'Maratoniano', 'Termina 50 episodios', (s) => s.done >= 50],
    ['hundred', 'Centenario', 'Termina 100 episodios', (s) => s.done >= 100],
    ['fivehundred', 'Imparable', 'Termina 500 episodios', (s) => s.done >= 500],
    ['series1', 'Final de temporada', 'Termina una serie entera', (s) => s.finished >= 1],
    ['series5', 'Coleccionista', 'Termina 5 series', (s) => s.finished >= 5],
    ['explorer', 'Explorador', 'Empieza 10 series distintas', (s) => s.series >= 10],
    ['favs', 'Con buen gusto', 'Guarda 5 favoritos', (s) => s.favs >= 5],
    ['day', 'Noche en vela', 'Termina 10 episodios en un día', (s) => s.bestDay >= 10],
    ['spotter', 'Conectado', 'Conecta tu cuenta con Spotter', (s) => s.spotter]
  ];
  /* Iconos: Tabler Icons (licencia MIT) */
  const BADGE_PATHS = {"first": "<path d=\"M7 4v16l13 -8l-13 -8\"/>", "ten": "<path d=\"M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235\"/>", "fifty": "<path d=\"M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/><path d=\"M4 17l5 1l.75 -1.5\"/><path d=\"M15 21v-4l-4 -3l1 -6\"/><path d=\"M7 12v-3l5 -1l3 3l3 1\"/>", "hundred": "<path d=\"M12 4v3m-4 -3v6m8 -6v6\"/><path d=\"M12 18.5l-3 1.5l.5 -3.5l-2 -2l3 -.5l1.5 -3l1.5 3l3 .5l-2 2l.5 3.5l-3 -1.5\"/>", "fivehundred": "<path d=\"M12 6l4 6l5 -4l-2 10h-14l-2 -10l5 4l4 -6\"/>", "series1": "<path d=\"M5 14h14l-4.5 -4.5l4.5 -4.5h-14v16\"/>", "series5": "<path d=\"M8 21l8 0\"/><path d=\"M12 17l0 4\"/><path d=\"M7 4l10 0\"/><path d=\"M17 4v8a5 5 0 0 1 -10 0v-8\"/><path d=\"M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/><path d=\"M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/>", "explorer": "<path d=\"M8 16l2 -6l6 -2l-2 6l-6 2\"/><path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\"/><path d=\"M12 3l0 2\"/><path d=\"M12 19l0 2\"/><path d=\"M3 12l2 0\"/><path d=\"M19 12l2 0\"/>", "favs": "<path d=\"M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572\"/>", "day": "<path d=\"M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008\"/><path d=\"M17 4a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2\"/><path d=\"M19 11h2m-1 -1v2\"/>", "spotter": "<path d=\"M9 15l6 -6\"/><path d=\"M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464\"/><path d=\"M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463\"/>"};
  const badgeIcon = (id) => `<span class="vx-medal" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${BADGE_PATHS[id] || ''}</svg></span>`;

  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  const state = { user: null, profile: null, rows: [], favs: [], spotter: null };

  /* ---- Cálculo de estadísticas a partir del progreso ---- */
  const computeStats = () => {
    const map = window.VIDEON_SPOTTER?.buildEpisodeMap?.() || new Map();
    const doneRows = state.rows.filter((r) => r.completed);
    const startedRows = state.rows.filter((r) => !r.completed);
    const seriesSeen = new Set();
    const doneBySeries = new Map();
    const perDay = new Map();
    state.rows.forEach((r) => { const info = map.get(r.episode_id); if (info) seriesSeen.add(info.title); });
    doneRows.forEach((r) => {
      const info = map.get(r.episode_id);
      if (info) doneBySeries.set(info.title, (doneBySeries.get(info.title) || 0) + 1);
      const day = String(r.updated_at || '').slice(0, 10);
      if (day) perDay.set(day, (perDay.get(day) || 0) + 1);
    });
    const totals = new Map();
    map.forEach((info) => totals.set(info.title, (totals.get(info.title) || 0) + 1));
    let finished = 0;
    doneBySeries.forEach((count, title) => { if (totals.get(title) && count >= totals.get(title)) finished += 1; });
    const stats = {
      done: doneRows.length,
      started: startedRows.length,
      series: seriesSeen.size,
      finished,
      favs: state.favs.length,
      bestDay: Math.max(0, ...perDay.values()),
      spotter: Boolean(state.spotter)
    };
    stats.xp = stats.done * XP.done + stats.started * XP.started + stats.favs * XP.fav + stats.finished * XP.series;
    return stats;
  };

  /* ---- Pintar ---- */
  const animateNumber = (el, value) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || value < 2) { el.textContent = value; return; }
    const start = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - start) / 700);
      el.textContent = Math.round(value * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const renderHeader = (stats) => {
    const name = state.profile?.username || (state.user ? 'Sin nombre' : 'Tu perfil');
    const avatar = $('pf-avatar');
    avatar.textContent = state.user ? (name[0] || '?').toUpperCase() : '?';
    const h = hue(name);
    avatar.style.background = `linear-gradient(135deg, hsl(${h} 80% 50%), #e3122c)`;
    $('pf-name').textContent = state.user ? name : 'Tu perfil';
    $('pf-handle').textContent = state.user
      ? (state.profile?.username ? `@${state.profile.username}` : 'Elige tu nombre de usuario')
      : 'Inicia sesión para empezar a subir de nivel';

    const level = levelOf(stats.xp);
    const from = xpAt(level);
    const to = xpAt(level + 1);
    $('pf-level').textContent = `Nivel ${level}`;
    $('pf-rank').textContent = `Nivel ${level} · ${rankOf(level)}`;
    $('pf-xp-text').textContent = `${stats.xp - from} / ${to - from} XP`;
    requestAnimationFrame(() => { $('pf-xp-bar').style.width = `${Math.round(((stats.xp - from) / (to - from)) * 100)}%`; });

    animateNumber($('pf-eps'), stats.done);
    animateNumber($('pf-series'), stats.series);
    animateNumber($('pf-done'), stats.finished);
    animateNumber($('pf-favs'), stats.favs);

    const actions = $('pf-actions');
    if (state.user) {
      actions.innerHTML = '<button class="auth-button primary" type="button" id="pf-edit-btn">Editar usuario</button>'
        + '<a class="auth-button secondary" href="catalogo.html">Seguir viendo</a>';
      $('pf-edit-btn').onclick = () => {
        const form = $('pf-edit');
        form.hidden = !form.hidden;
        if (!form.hidden) { $('pf-user-input').value = state.profile?.username || ''; $('pf-user-input').focus(); }
      };
    } else {
      actions.innerHTML = '<button class="auth-button primary" type="button" id="pf-login">Iniciar sesión</button>'
        + '<button class="auth-button secondary" type="button" id="pf-signup">Crear cuenta</button>';
      $('pf-login').onclick = () => window.VIDEON_AUTH?.openAuthModal?.('login');
      $('pf-signup').onclick = () => window.VIDEON_AUTH?.openAuthModal?.('register');
      $('pf-edit').hidden = true;
    }
  };

  const renderBadges = (stats) => {
    $('panel-badges').innerHTML = BADGES.map(([id, name, how, test]) => {
      const got = test(stats);
      return `<div class="vx-badge${got ? ' is-got' : ''}" data-b="${id}">${badgeIcon(id)}<b>${esc(name)}</b><span>${got ? 'Conseguida' : esc(how)}</span></div>`;
    }).join('');
  };

  const renderHistory = () => {
    const map = window.VIDEON_SPOTTER?.buildEpisodeMap?.() || new Map();
    const items = state.rows.slice(0, 30).map((r) => ({ r, info: map.get(r.episode_id) })).filter((x) => x.info);
    $('panel-history').innerHTML = items.length
      ? `<ol class="vx-history">${items.map(({ r, info }) => {
        const pct = r.duration ? Math.min(100, Math.round((r.progress_seconds / r.duration) * 100)) : (r.completed ? 100 : 0);
        const when = r.updated_at ? new Date(r.updated_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
        return `<li><div><b>${esc(info.title)}</b><span>${esc(info.seasonTitle)} · Episodio ${info.episode}${when ? ` · ${esc(when)}` : ''}</span></div><em class="${r.completed ? 'is-done' : ''}">${r.completed ? 'Visto' : `${pct}%`}</em></li>`;
      }).join('')}</ol>`
      : `<p class="vx-empty">${state.user ? 'Aún no has visto ningún episodio. ¡Empieza por el catálogo!' : 'Inicia sesión para ver tu historial.'}</p>`;
  };

  const renderFavs = () => {
    const data = typeof catalogData !== 'undefined' ? catalogData : {}; // eslint-disable-line no-undef
    const favs = state.favs.map((f) => ({ id: f.anime_id, anime: data[f.anime_id] })).filter((f) => f.anime);
    $('panel-favs').innerHTML = favs.length
      ? favs.map(({ id, anime }) => {
        const cover = anime.seasons?.[0]?.cover || '';
        return `<a class="vx-fav" href="categoria.html?catalogo=${encodeURIComponent(id)}">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : ''}<span>${esc(anime.title)}</span></a>`;
      }).join('')
      : `<p class="vx-empty">${state.user ? 'Pulsa el corazón de una serie en el catálogo para guardarla aquí.' : 'Inicia sesión para ver tus favoritos.'}</p>`;
  };

  const renderAll = () => {
    $('pf-danger').hidden = !state.user;
    const stats = computeStats();
    renderHeader(stats);
    renderBadges(stats);
    renderHistory();
    renderFavs();
  };

  /* ---- Datos ---- */
  const load = async () => {
    state.user = null; state.profile = null; state.rows = []; state.favs = [];
    try {
      const auth = window.VIDEON_AUTH;
      const user = auth ? await auth.getCurrentUser() : null;
      if (user) {
        state.user = user;
        const id = auth.getSessionIdentity();
        const results = await Promise.allSettled([
          window.VIDEON_DB.getOwnProfile(id.userId, id.generation),
          window.VIDEON_DB.getProgress(),
          window.VIDEON_DB.getFavorites(id.userId, id.generation)
        ]);
        state.profile = results[0].status === 'fulfilled' ? results[0].value : null;
        state.rows = results[1].status === 'fulfilled' ? (results[1].value || []) : [];
        state.favs = results[2].status === 'fulfilled' ? (results[2].value || []) : [];
      }
    } catch (e) {
      /* sin conexión: se muestra el perfil vacío */
    }
    try { state.spotter = await window.VIDEON_SPOTTER?.getAccount?.(); } catch (e) { state.spotter = null; }
    renderAll();
    renderSpotter();
  };

  /* ---- Cambiar usuario ---- */
  const bindEdit = () => {
    $('pf-edit').addEventListener('submit', async (event) => {
      event.preventDefault();
      const msg = $('pf-edit-msg');
      const value = $('pf-user-input').value.trim();
      if (!/^[A-Za-z0-9_]{3,20}$/.test(value)) { msg.textContent = 'De 3 a 20 caracteres: letras, números o guion bajo.'; return; }
      msg.textContent = 'Guardando…';
      try {
        const id = window.VIDEON_AUTH.getSessionIdentity();
        state.profile = await window.VIDEON_DB.updateUsername(value, id.userId, id.generation);
        msg.textContent = '¡Nombre cambiado!';
        $('pf-edit').hidden = true;
        renderAll();
        window.VIDEON_AUTH.renderAccountState?.();
      } catch (error) {
        const text = String(error?.message || '');
        msg.textContent = error?.code === '23505' || text.includes('duplicate') ? 'Ese nombre ya lo tiene otra persona.' : (text || 'No se pudo guardar. Inténtalo otra vez.');
      }
    });
  };

  /* ---- Borrar la cuenta (función borrar_mi_cuenta de Supabase: solo borra la de quien la llama) ---- */
  const bindDelete = () => {
    $('pf-del-open').addEventListener('click', () => {
      $('pf-del').hidden = !$('pf-del').hidden;
      if (!$('pf-del').hidden) $('pf-del-input').focus();
    });
    $('pf-del').addEventListener('submit', async (event) => {
      event.preventDefault();
      const msg = $('pf-del-msg');
      if ($('pf-del-input').value.trim().toUpperCase() !== 'BORRAR') { msg.textContent = 'Escribe BORRAR para confirmar.'; return; }
      const button = event.currentTarget.querySelector('button');
      button.disabled = true;
      msg.textContent = 'Borrando…';
      try {
        const client = window.VIDEON_AUTH.getClient();
        const { error } = await client.rpc('borrar_mi_cuenta');
        if (error) throw error;
        await client.auth.signOut({ scope: 'local' });
        Object.keys(localStorage).filter((k) => /^(videon|vx-)/.test(k)).forEach((k) => localStorage.removeItem(k));
        msg.textContent = 'Tu cuenta se ha borrado.';
        window.location.replace('index.html');
      } catch (error) {
        msg.textContent = 'No se pudo borrar la cuenta. Inténtalo otra vez o escribe a videonseries@gmail.com.';
        button.disabled = false;
      }
    });
  };

  /* ---- Spotter (la conexión está en spotter.html) ---- */
  const renderSpotter = () => {
    const status = $('sp-row-status');
    if (!status) return;
    status.textContent = state.spotter ? `Conectado como @${state.spotter.username}` : 'Sin conectar · Toca para conectar';
    $('sp-row').classList.toggle('is-on', Boolean(state.spotter));
  };

  /* ---- Pestañas ---- */
  const bindTabs = () => {
    const tabs = [...document.querySelectorAll('.vx-tabs [role="tab"]')];
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !on;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
          select(next); next.focus();
        }
      });
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindEdit();
    bindDelete();
    bindTabs();
    renderAll();
    load();
    window.VIDEON_AUTH?.onSessionChange?.(() => { load(); });
  });
})();
