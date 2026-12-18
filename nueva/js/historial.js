// "Seguir viendo": se guarda en localStorage a partir de los mensajes del reproductor.
const CLAVE = 'videon:seguir-viendo';
const LIMITE_VISTO = 0.95;
const MAXIMO = 20;

function leer() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

function guardar(lista) {
  try { localStorage.setItem(CLAVE, JSON.stringify(lista.slice(0, MAXIMO))); } catch { /* sin almacenamiento */ }
}

// Más reciente primero, sin lo que ya pasó del 95 %
export function listarSeguirViendo() {
  return leer()
    .filter((item) => !(item.progreso >= LIMITE_VISTO))
    .sort((a, b) => b.fecha - a.fecha);
}

const numero = (valor) => (typeof valor === 'number' && Number.isFinite(valor) ? valor : Number(valor));

function progresoDe(datos) {
  const actual = numero(datos.currentTime ?? datos.time ?? datos.position);
  const total = numero(datos.duration ?? datos.total);
  if (Number.isFinite(actual) && Number.isFinite(total) && total > 0) return Math.min(actual / total, 1);
  const pct = numero(datos.progress ?? datos.percent);
  if (Number.isFinite(pct)) return pct > 1 ? pct / 100 : pct;
  return null;
}

// Una entrada por serie: el último episodio que se estaba viendo
export function registrar(episodio, datos) {
  const progreso = progresoDe(datos);
  const lista = leer().filter((item) => item.slug !== episodio.slug);
  if (progreso !== null && progreso >= LIMITE_VISTO) {
    guardar(lista);
    return;
  }
  lista.unshift({ ...episodio, progreso: progreso ?? 0, fecha: Date.now() });
  guardar(lista);
}

// Escucha los mensajes { action: 'history_play', ... } del iframe del reproductor
export function escucharReproductor(obtenerEpisodioActual) {
  window.addEventListener('message', (evento) => {
    let datos = evento.data;
    if (typeof datos === 'string') {
      try { datos = JSON.parse(datos); } catch { return; }
    }
    if (!datos || datos.action !== 'history_play') return;
    const actual = obtenerEpisodioActual();
    if (!actual || evento.source !== actual.ventana) return; // solo el iframe que se está viendo
    registrar(actual.episodio, datos);
  });
}

// Último episodio que se estaba viendo de una serie (para «Seguir viendo» en la ficha)
export function ultimoDe(slug) {
  return listarSeguirViendo().find((item) => item.slug === slug) || null;
}
