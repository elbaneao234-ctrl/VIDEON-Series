/* VIDEON 2.0 · Conexión con Zorbo Spotter
   El usuario entra con su @usuario de Spotter. Se guarda solo la sesión de Spotter
   (nunca la contraseña) y los episodios terminados en VIDEON se mandan a su cola
   de importación (sp_import_push). La app de Spotter los marca al abrirse. */
window.VIDEON_SPOTTER = (() => {
  const URL_SP = 'https://rfkstpfeoczggejdbgex.supabase.co';
  const KEY_SP = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3N0cGZlb2N6Z2dlamRiZ2V4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzOTExNDEsImV4cCI6MjEwOTk2NzE0MX0.TY2Ytc3wBe2vJshy9y62MbcnO5edM5eW1kvjWshmTBQ';
  const SENT_KEY = 'videon-spotter-sent';
  const LAST_KEY = 'videon-spotter-last';
  const AUTO_EVERY_MS = 10 * 60 * 1000;
  let client = null;

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sin almacenamiento */ } }
  };

  const getClient = () => {
    if (client) return client;
    if (!window.supabase?.createClient) return null;
    client = window.supabase.createClient(URL_SP, KEY_SP, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'videon-spotter-auth' }
    });
    return client;
  };

  const cleanUser = (value) => String(value || '').trim().toLowerCase().replace(/^@/, '');

  const getAccount = async () => {
    const sp = getClient();
    if (!sp) return null;
    const { data } = await sp.auth.getSession();
    const session = data?.session;
    if (!session) return null;
    const meta = session.user?.user_metadata || {};
    const username = meta.username || String(session.user?.email || '').split('@')[0];
    return { id: session.user.id, username };
  };

  const connect = async (username, password) => {
    const sp = getClient();
    if (!sp) throw new Error('No se pudo cargar la conexión. Recarga la página.');
    const user = cleanUser(username);
    if (!/^[a-z0-9._]{3,20}$/.test(user)) throw new Error('Escribe tu @usuario de Spotter (3 a 20 letras, números, punto o guion bajo).');
    if (!password) throw new Error('Escribe tu contraseña de Spotter.');
    const { error } = await sp.auth.signInWithPassword({ email: `${user}@spotter.zorbo.invalid`, password });
    if (error) {
      const msg = String(error.message || '').toLowerCase();
      if (msg.includes('invalid')) throw new Error('Usuario o contraseña incorrectos.');
      throw new Error('No se pudo conectar con Spotter. Inténtalo en un rato.');
    }
    store.set(SENT_KEY, {});
    return getAccount();
  };

  const disconnect = async () => {
    const sp = getClient();
    if (sp) await sp.auth.signOut();
    store.set(SENT_KEY, {});
    store.set(LAST_KEY, 0);
  };

  /* Mapa episode_id -> {título del anime, temporada, episodio} a partir del catálogo */
  let episodeMap = null;
  const buildEpisodeMap = () => {
    if (episodeMap) return episodeMap;
    episodeMap = new Map();
    const data = typeof catalogData !== 'undefined' ? catalogData : null; // eslint-disable-line no-undef
    const makeId = window.generateEpisodeId;
    if (!data || !makeId) return episodeMap;
    Object.values(data).forEach((anime) => {
      (anime.seasons || []).forEach((season, seasonIndex) => {
        (season.videos || []).forEach((video, episodeIndex) => {
          const title = video?.[1];
          if (!title) return;
          episodeMap.set(makeId(anime.title, season.title, title), {
            title: anime.title,
            season: seasonIndex + 1,
            seasonTitle: season.title,
            episode: episodeIndex + 1
          });
        });
      });
    });
    return episodeMap;
  };

  /* Manda a Spotter los episodios terminados que aún no se habían mandado */
  const sync = async ({ force = false } = {}) => {
    const sp = getClient();
    const account = await getAccount();
    if (!sp || !account) return { sent: 0, pending: 0, connected: false };
    if (!force && Date.now() - Number(store.get(LAST_KEY, 0)) < AUTO_EVERY_MS) return { sent: 0, pending: 0, connected: true, skipped: true };

    const user = await window.VIDEON_AUTH?.getCurrentUser?.().catch(() => null);
    if (!user || !window.VIDEON_DB?.getProgress) return { sent: 0, pending: 0, connected: true, needsVideon: true };

    const rows = await window.VIDEON_DB.getProgress();
    const map = buildEpisodeMap();
    const sent = store.get(SENT_KEY, {});
    const items = [];
    rows.filter((row) => row.completed).forEach((row) => {
      if (sent[row.episode_id]) return;
      const info = map.get(row.episode_id);
      if (!info) return;
      items.push({ key: row.episode_id, title: info.title, season: info.season, episode: info.episode, watched_at: row.updated_at || null });
    });

    let total = 0;
    for (let i = 0; i < items.length; i += 200) {
      const chunk = items.slice(i, i + 200);
      const { data, error } = await sp.rpc('sp_import_push', {
        p_source: 'videon',
        p_items: chunk.map(({ title, season, episode, watched_at }) => ({ title, season, episode, watched_at }))
      });
      if (error) {
        const msg = String(error.message || '');
        if (msg.includes('cola_llena')) throw new Error('Spotter tiene muchos episodios pendientes. Abre la app de Spotter para que los marque y vuelve a probar.');
        if (msg.includes('perfil')) throw new Error('Esa cuenta no tiene perfil de Spotter. Créalo en la app de Spotter.');
        if (msg.includes('login')) throw new Error('La sesión de Spotter ha caducado. Vuelve a conectar.');
        throw new Error('No se pudieron enviar los episodios. Inténtalo en un rato.');
      }
      total += Number(data) || 0;
      chunk.forEach((item) => { sent[item.key] = 1; });
      store.set(SENT_KEY, sent);
    }
    store.set(LAST_KEY, Date.now());
    return { sent: total, pending: items.length, connected: true };
  };

  /* Sincronización automática y silenciosa en cada página (como mucho cada 10 minutos) */
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { sync().catch(() => {}); }, 2500);
  });

  return { getAccount, connect, disconnect, sync, buildEpisodeMap };
})();
