import { listarSeries, buscarSerie, listarEpisodios, listarTodosEpisodios } from './api.js';
import { alCambiarRuta } from './router.js';
import { listarSeguirViendo, escucharReproductor, ultimoDe } from './historial.js';
import { idiomaPara, guardarIdioma } from './idiomas.js';
import { vistaCargando, vistaError, vistaInicio, vistaFicha, vistaEpisodio, vistaAjustes } from './vistas.js';
import { saltarRelleno, guardarSaltarRelleno } from './ajustes.js';

const main = document.getElementById('main');
let viendo = null;   // { ventana, episodio } del iframe que se está reproduciendo
let turno = 0;       // evita que una respuesta vieja pise una vista nueva

function pintar(nodos, titulo) {
  main.replaceChildren(...[].concat(nodos).filter(Boolean));
  document.title = titulo ? `${titulo} | VIDEON` : 'VIDEON';
}

function enfocar() {
  const h1 = main.querySelector('h1');
  (h1 || main).setAttribute('tabindex', '-1');
  (h1 || main).focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

const errorDeRed = (reintentar) =>
  vistaError('Sin conexión', 'No se ha podido cargar. Revisa tu conexión e inténtalo otra vez.', { reintentar });

const serieNoEncontrada = () =>
  pintar(vistaError('Serie no encontrada', 'Esta serie no existe o ha cambiado de nombre.'), 'Serie no encontrada');

async function mostrarInicio(mio) {
  const series = await listarSeries();
  if (mio !== turno) return;
  pintar(vistaInicio(series, listarSeguirViendo()));
}

async function mostrarFicha(mio, { slug, temporada }) {
  const serie = await buscarSerie(slug);
  if (mio !== turno) return;
  if (!serie) return serieNoEncontrada();
  const episodios = await listarTodosEpisodios(serie.id);
  if (mio !== turno) return;
  const temporadas = [...new Set(episodios.map((ep) => ep.temporada))];
  const ultimo = ultimoDe(serie.slug);
  const elegida = temporada ?? ultimo?.temporada ?? temporadas[0] ?? 1;
  if (temporada && !temporadas.includes(temporada)) {
    pintar(vistaError('Temporada no encontrada', `${serie.titulo} no tiene temporada ${temporada}.`), 'Temporada no encontrada');
    return;
  }
  pintar(vistaFicha(serie, episodios, elegida, ultimo), serie.titulo);
}

async function mostrarEpisodio(mio, { slug, temporada, numero }) {
  const serie = await buscarSerie(slug);
  if (mio !== turno) return;
  if (!serie) return serieNoEncontrada();
  const episodios = await listarEpisodios(serie.id, temporada);
  if (mio !== turno) return;
  const actual = episodios.find((ep) => Number(ep.numero) === numero);
  if (!actual) {
    pintar(vistaError('Episodio no encontrado', `${serie.titulo} no tiene el episodio ${numero} de la temporada ${temporada}.`), 'Episodio no encontrado');
    return;
  }

  const montar = (idioma) => {
    const { iframe, nodos } = vistaEpisodio(serie, temporada, episodios, actual, idioma, (nuevo) => {
      guardarIdioma(nuevo.id);
      montar(nuevo);
      main.querySelector('.langpick__btn[aria-pressed="true"]')?.focus();
    }, saltarRelleno());
    pintar(nodos, `${serie.titulo} T${temporada}E${numero}`);
    viendo = {
      ventana: iframe.contentWindow,
      episodio: { slug: serie.slug, serie: serie.titulo, temporada, numero, titulo: actual.titulo || '', miniatura: actual.miniatura || '' }
    };
    iframe.addEventListener('load', () => { if (viendo) viendo.ventana = iframe.contentWindow; });
  };
  montar(idiomaPara(actual));
}

async function mostrar(ruta) {
  const mio = ++turno;
  viendo = null;
  pintar(vistaCargando());
  try {
    if (ruta.vista === 'inicio') await mostrarInicio(mio);
    else if (ruta.vista === 'anime') await mostrarFicha(mio, ruta);
    else if (ruta.vista === 'ver') await mostrarEpisodio(mio, ruta);
    else if (ruta.vista === 'ajustes') pintar(vistaAjustes(saltarRelleno(), guardarSaltarRelleno), 'Ajustes');
    else if (ruta.vista === 'episodio-inexistente') pintar(vistaError('Episodio no encontrado', 'La dirección de este episodio no es válida.'));
    else pintar(vistaError('Página no encontrada', 'Esta dirección no existe en VIDEON.'));
  } catch {
    if (mio === turno) pintar(errorDeRed(() => mostrar(ruta)), 'Sin conexión');
  }
  if (mio === turno) enfocar();
}

// "Saltar al contenido" sin cambiar el hash (el hash es de las rutas)
document.querySelector('[data-skip]')?.addEventListener('click', (evento) => {
  evento.preventDefault();
  enfocar();
});

escucharReproductor(() => viendo);
alCambiarRuta(mostrar);
