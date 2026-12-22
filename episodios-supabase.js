// VIDEON · Capítulos que ya viven en Supabase (tabla «episodios").
// Se carga ANTES de script.js. Guarda una copia en el navegador para que la página
// pinte al momento y la refresca por detrás. Las series que estén aquí ya no
// llevan su lista de capítulos dentro de script.js.
(function () {
  'use strict';

  // Series que se leen de Supabase. Para pasar otra: añádela aquí y quita su lista de script.js.
  var SERIES = ['mushoku-tensei', 'inazuma-eleven'];
  var CLAVE = 'videon-episodios-db-v1';
  var cfg = window.VIDEON_CONFIG || {
    supabaseUrl: 'https://xsirzfqcfqkvyrvdzajm.supabase.co',
    supabaseAnonKey: 'sb_publishable_9GwNFMhZaCW1vEuc4syKlg_AVYmrnuW'
  };

  var cache = null;
  try { cache = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { cache = null; }
  var datos = (cache && cache.series) || {};

  // Devuelve los capítulos de una temporada con el mismo formato que usan las listas de script.js:
  // [enlace, título, descripción, miniatura, 'iframe']. El título («Episodio N») no cambia
  // para que el progreso, los favoritos y «Seguir viendo» guardados sigan valiendo.
  window.episodiosDB = function (slug, temporada, titulo, miniaturaLocal) {
    var filas = (datos[slug] && datos[slug][temporada]) || [];
    return filas.map(function (ep) {
      return [
        ep.url || ep.url_castellano || ep.url_latino || '',
        titulo(ep.numero),
        ep.titulo || '',
        ep.miniatura || miniaturaLocal(ep.numero),
        'iframe'
      ];
    });
  };

  function agrupar(filas, ids) {
    var porSerie = {};
    filas.forEach(function (ep) {
      var slug = ids[ep.serie_id];
      if (!slug) return;
      porSerie[slug] = porSerie[slug] || {};
      (porSerie[slug][ep.temporada] = porSerie[slug][ep.temporada] || []).push(ep);
    });
    return porSerie;
  }

  function pedir(ruta) {
    return fetch(cfg.supabaseUrl + '/rest/v1/' + ruta, {
      headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey }
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function refrescar() {
    var lista = SERIES.map(encodeURIComponent).join(',');
    return pedir('series?slug=in.(' + lista + ')&select=id,slug').then(function (series) {
      var ids = {};
      series.forEach(function (s) { ids[s.id] = s.slug; });
      var idList = Object.keys(ids).join(',');
      if (!idList) return null;
      return pedir('episodios?serie_id=in.(' + idList + ')&select=serie_id,temporada,numero,titulo,miniatura,url,url_latino,url_castellano,relleno&order=temporada.asc,numero.asc&limit=5000')
        .then(function (filas) { return agrupar(filas, ids); });
    });
  }

  // ¿Esta página enseña ahora mismo capítulos de una de estas series?
  function paginaAfectada() {
    var p = new URLSearchParams(location.search);
    var clave = p.get('catalogo');
    if (!clave || !window.catalogData || !window.catalogData[clave]) return false;
    var titulo = String(window.catalogData[clave].title || '').toLowerCase();
    return /mushoku|inazuma/.test(titulo);
  }

  refrescar().then(function (nuevos) {
    if (!nuevos) return;
    var texto = JSON.stringify(nuevos);
    var antes = JSON.stringify(datos);
    try { localStorage.setItem(CLAVE, JSON.stringify({ fecha: Date.now(), series: nuevos })); } catch (e) { /* sin almacenamiento */ }
    if (texto === antes) return;
    // Primera visita (sin copia) o algo cambió en una serie que se está viendo: recargar una sola vez
    var yaRecargada = false;
    try { yaRecargada = sessionStorage.getItem('videon-episodios-recarga') === texto.length + ''; } catch (e) { /* nada */ }
    if (yaRecargada) return;
    if (!cache || paginaAfectada()) {
      try { sessionStorage.setItem('videon-episodios-recarga', texto.length + ''); } catch (e) { /* nada */ }
      location.reload();
    }
  }).catch(function () { /* sin conexión: se usa la copia guardada */ });
})();
