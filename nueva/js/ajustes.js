// Ajustes del usuario, guardados solo en este navegador.
const CLAVE_RELLENO = 'videon:saltar-relleno';

export function saltarRelleno() {
  try {
    return localStorage.getItem(CLAVE_RELLENO) === 'si';
  } catch {
    return false;
  }
}

export function guardarSaltarRelleno(activo) {
  try {
    localStorage.setItem(CLAVE_RELLENO, activo ? 'si' : 'no');
  } catch {
    /* sin almacenamiento: el ajuste dura solo esta visita */
  }
}
