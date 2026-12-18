import { SUPABASE_URL, SUPABASE_ANON_KEY, TIEMPO_MAXIMO_MS } from './config.js';

export class ErrorDeRed extends Error {}

async function consultar(ruta) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
  try {
    const respuesta = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      signal: control.signal
    });
    if (!respuesta.ok) throw new ErrorDeRed(`HTTP ${respuesta.status}`);
    return await respuesta.json();
  } catch (error) {
    throw error instanceof ErrorDeRed ? error : new ErrorDeRed(error.message);
  } finally {
    clearTimeout(reloj);
  }
}

const eq = (valor) => `eq.${encodeURIComponent(valor)}`;
const CAMPOS_EPISODIO = 'id,temporada,numero,titulo,miniatura,url,url_latino,url_castellano,relleno';

export function listarSeries() {
  return consultar('series?select=slug,titulo,portada,tipo,anio&order=titulo.asc');
}

export async function buscarSerie(slug) {
  const filas = await consultar(`series?slug=${eq(slug)}&select=id,slug,titulo,portada,fondo,sinopsis,tipo,anio,estado,generos`);
  return filas[0] || null;
}

// Todos los episodios de la serie (para la ficha: temporadas y banderas)
export function listarTodosEpisodios(serieId) {
  return consultar(`episodios?serie_id=${eq(serieId)}&select=${CAMPOS_EPISODIO}&order=temporada.asc,numero.asc`);
}

export function listarEpisodios(serieId, temporada) {
  return consultar(`episodios?serie_id=${eq(serieId)}&temporada=${eq(temporada)}&select=${CAMPOS_EPISODIO}&order=numero.asc`);
}
