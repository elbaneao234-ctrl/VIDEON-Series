// Rutas por hash. Nunca se sale de la página.
//   #/                                 → inicio
//   #/anime/<slug>[/<temporada>]       → ficha del anime
//   #/ver/<slug>/<temporada>/<numero>  → episodio
//   #/ajustes                          → ajustes

const entero = (valor, porDefecto, minimo = 1) => {
  const n = Number(valor ?? porDefecto);
  return Number.isInteger(n) && n >= minimo ? n : null;
};

export function leerRuta(hash = location.hash) {
  let partes;
  try {
    partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { vista: 'no-encontrada' };
  }
  if (partes.length === 0) return { vista: 'inicio' };
  if (partes[0] === 'ajustes' && partes.length === 1) return { vista: 'ajustes' };

  if (partes[0] === 'anime' && partes[1]) {
    const temporada = partes[2] === undefined ? null : entero(partes[2]);
    if (partes[2] !== undefined && temporada === null) return { vista: 'no-encontrada' };
    return { vista: 'anime', slug: partes[1], temporada };
  }

  if (partes[0] === 'ver' && partes[1]) {
    const temporada = entero(partes[2], 1);
    const numero = entero(partes[3], 1, 0);   // el episodio 0 existe (p. ej. Mushoku Tensei)
    if (temporada !== null && numero !== null) return { vista: 'ver', slug: partes[1], temporada, numero };
    return { vista: 'episodio-inexistente', slug: partes[1] };
  }

  return { vista: 'no-encontrada' };
}

export const enlaceAnime = (slug, temporada) =>
  `#/anime/${encodeURIComponent(slug)}${temporada ? `/${temporada}` : ''}`;

export const enlaceEpisodio = (slug, temporada, numero) =>
  `#/ver/${encodeURIComponent(slug)}/${temporada}/${numero}`;

export function alCambiarRuta(callback) {
  window.addEventListener('hashchange', () => callback(leerRuta()));
  callback(leerRuta());
}
