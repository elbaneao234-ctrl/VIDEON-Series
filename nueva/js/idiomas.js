// Idiomas de cada episodio: una columna de la tabla por idioma
export const IDIOMAS = [
  { id: 'sub', campo: 'url', nombre: 'Subtitulado', corto: 'SUB' },
  { id: 'lat', campo: 'url_latino', nombre: 'Latino', corto: 'LAT' },
  { id: 'cas', campo: 'url_castellano', nombre: 'Castellano', corto: 'CAS' }
];

const CLAVE = 'videon:idioma';
const valida = (url) => typeof url === 'string' && /^https:\/\//i.test(url);

export function idiomasDe(episodio) {
  return IDIOMAS.filter((idioma) => valida(episodio[idioma.campo]));
}

export function idiomaPreferido() {
  try { return localStorage.getItem(CLAVE) || 'sub'; } catch { return 'sub'; }
}

export function guardarIdioma(id) {
  try { localStorage.setItem(CLAVE, id); } catch { /* sin almacenamiento */ }
}

// El preferido si existe; si no, subtitulado; si no, el primero que haya
export function idiomaPara(episodio, preferido = idiomaPreferido()) {
  const disponibles = idiomasDe(episodio);
  return disponibles.find((i) => i.id === preferido)
    || disponibles.find((i) => i.id === 'sub')
    || disponibles[0]
    || null;
}
