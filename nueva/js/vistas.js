import { enlaceAnime, enlaceEpisodio } from './router.js';
import { IDIOMAS, idiomasDe } from './idiomas.js';

// Crea elementos sin innerHTML: el texto de la base de datos nunca se interpreta como HTML
export function h(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (clave === 'class') el.className = valor;
    else if (clave === 'text') el.textContent = valor;
    else if (clave.startsWith('on')) el.addEventListener(clave.slice(2), valor);
    else el.setAttribute(clave, valor === true ? '' : valor);
  }
  for (const hijo of hijos.flat()) {
    if (hijo !== null && hijo !== undefined && hijo !== false) el.append(hijo);
  }
  return el;
}

const imagen = (src, alt, ancho, alto, clase, carga = 'lazy') =>
  h('img', { class: clase, src: src || '', alt, width: ancho, height: alto, loading: carga, decoding: 'async' });

// Banderas dibujadas con CSS (sin imágenes externas)
const bandera = (idioma) => h('span', { class: `flag flag--${idioma.id}`, 'aria-hidden': 'true' });

const banderas = (lista) => lista.length
  ? h('span', { class: 'flags', role: 'img', 'aria-label': `Idiomas: ${lista.map((i) => i.nombre).join(', ')}` }, lista.map(bandera))
  : null;

const marcaRelleno = (ep) => ep.relleno ? h('span', { class: 'tag-relleno', text: 'Relleno' }) : null;

export function vistaCargando() {
  return h('div', { class: 'state', role: 'status' }, h('p', { class: 'state__title', text: 'Cargando…' }));
}

export function vistaError(titulo, texto, { reintentar } = {}) {
  return h('div', { class: 'state', role: 'alert' },
    h('h1', { class: 'state__title', text: titulo }),
    h('p', { text: texto }),
    reintentar
      ? h('button', { class: 'btn btn--main', type: 'button', onclick: reintentar, text: 'Reintentar' })
      : h('a', { class: 'btn btn--main', href: '#/', text: 'Ir al inicio' })
  );
}

/* ---------- Inicio ---------- */

function filaSeguirViendo(items) {
  if (!items.length) return null;
  return h('section', { 'aria-labelledby': 'seguir' },
    h('h2', { class: 'h2', id: 'seguir', text: 'Seguir viendo' }),
    h('ul', { class: 'row' }, items.map((item) =>
      h('li', {},
        h('a', {
          class: 'resume',
          href: enlaceEpisodio(item.slug, item.temporada, item.numero),
          'aria-label': `Seguir viendo ${item.serie}, temporada ${item.temporada}, episodio ${item.numero}`
        },
          imagen(item.miniatura, '', 320, 180, 'resume__img'),
          h('div', { class: 'bar', 'aria-hidden': 'true' },
            h('span', { style: `width:${Math.round((item.progreso || 0) * 100)}%` })),
          h('div', { class: 'resume__body' },
            h('p', { class: 'resume__title', text: item.serie }),
            h('p', { class: 'resume__meta', text: `T${item.temporada} · E${item.numero}${item.titulo ? ` · ${item.titulo}` : ''}` }))
        ))))
  );
}

export function vistaInicio(series, seguirViendo) {
  return [
    h('h1', { class: 'h1', text: 'Series' }),
    filaSeguirViendo(seguirViendo),
    h('section', { 'aria-labelledby': 'todas' },
      h('h2', { class: 'h2', id: 'todas', text: 'Todas las series' }),
      series.length
        ? h('ul', { class: 'grid' }, series.map((serie) =>
            h('li', {},
              h('a', { class: 'card', href: enlaceAnime(serie.slug) },
                imagen(serie.portada, `Portada de ${serie.titulo}`, 300, 450, 'card__img'),
                h('p', { class: 'card__title', text: serie.titulo }),
                serie.tipo || serie.anio
                  ? h('p', { class: 'card__meta', text: [serie.tipo, serie.anio].filter(Boolean).join(' · ') })
                  : null))))
        : h('div', { class: 'state' }, h('p', { class: 'state__title', text: 'Aún no hay series' })))
  ];
}

/* ---------- Ficha del anime ---------- */

function sinopsisPlegable(texto) {
  if (!texto) return null;
  const p = h('p', { class: 'synopsis__text', id: 'sinopsis', text: texto });
  const boton = h('button', {
    class: 'synopsis__more', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'sinopsis', text: 'Ver más'
  });
  boton.addEventListener('click', () => {
    const abierta = p.classList.toggle('is-open');
    boton.setAttribute('aria-expanded', String(abierta));
    boton.textContent = abierta ? 'Ver menos' : 'Ver más';
  });
  // Solo se enseña el botón si el texto no cabe
  requestAnimationFrame(() => { boton.hidden = p.scrollHeight <= p.clientHeight + 2; });
  return h('div', { class: 'synopsis' }, p, boton);
}

export function vistaFicha(serie, episodios, temporada, ultimo) {
  const temporadas = [...new Set(episodios.map((ep) => ep.temporada))].sort((a, b) => a - b);
  const deLaTemporada = episodios.filter((ep) => ep.temporada === temporada);
  const idiomasSerie = IDIOMAS.filter((idioma) => episodios.some((ep) => idiomasDe(ep).includes(idioma)));
  const generos = (serie.generos || '').split(',').map((g) => g.trim()).filter(Boolean);
  const primero = episodios[0];

  const empezar = ultimo
    ? h('a', { class: 'btn btn--main btn--big', href: enlaceEpisodio(serie.slug, ultimo.temporada, ultimo.numero), text: `▶ Seguir · T${ultimo.temporada} E${ultimo.numero}` })
    : primero
      ? h('a', { class: 'btn btn--main btn--big', href: enlaceEpisodio(serie.slug, primero.temporada, primero.numero), text: `▶ Ver episodio ${primero.numero}` })
      : null;

  const datos = [
    serie.tipo && ['Tipo', serie.tipo],
    serie.anio && ['Año', String(serie.anio)],
    serie.estado && ['Estado', serie.estado],
    ['Episodios', String(episodios.length)]
  ].filter(Boolean);

  return [
    h('a', { class: 'back', href: '#/', text: '← Todas las series' }),
    h('section', { class: 'hero', 'aria-labelledby': 'titulo-anime' },
      h('div', { class: 'hero__bg', style: `background-image:url("${encodeURI(serie.fondo || serie.portada || '')}")`, 'aria-hidden': 'true' }),
      imagen(serie.portada, `Portada de ${serie.titulo}`, 300, 450, 'hero__poster', 'eager'),
      h('div', { class: 'hero__info' },
        serie.tipo || serie.anio
          ? h('p', { class: 'hero__kicker' },
              serie.tipo ? h('span', { class: 'hero__type', text: serie.tipo }) : null,
              serie.anio ? ` ${serie.anio}` : null)
          : null,
        h('h1', { class: 'h1', id: 'titulo-anime', text: serie.titulo }),
        generos.length ? h('ul', { class: 'chips', 'aria-label': 'Géneros' }, generos.map((g) => h('li', { class: 'chip', text: g }))) : null,
        idiomasSerie.length
          ? h('p', { class: 'langs' }, h('span', { class: 'langs__label', text: 'Idiomas:' }),
              idiomasSerie.map((i) => h('span', { class: 'lang-tag' }, bandera(i), i.nombre)))
          : null,
        empezar)),
    sinopsisPlegable(serie.sinopsis),
    h('dl', { class: 'facts' }, datos.map(([dt, dd]) => h('div', {}, h('dt', { text: dt }), h('dd', { text: dd })))),
    h('section', { 'aria-labelledby': 'episodios' },
      h('h2', { class: 'h2', id: 'episodios', text: 'Episodios' }),
      temporadas.length > 1
        ? h('nav', { class: 'tabs', 'aria-label': 'Temporadas' }, temporadas.map((t) =>
            h('a', { class: 'tab', href: enlaceAnime(serie.slug, t), 'aria-current': t === temporada ? 'page' : null, text: `Temporada ${t}` })))
        : null,
      deLaTemporada.length
        ? h('ol', { class: 'tiles' }, deLaTemporada.map((ep) =>
            h('li', {},
              h('a', {
                class: 'tile',
                href: enlaceEpisodio(serie.slug, ep.temporada, ep.numero),
                'aria-label': `Episodio ${ep.numero}${ep.relleno ? ' (relleno)' : ''}${ep.titulo ? `: ${ep.titulo}` : ''}`
              },
                imagen(ep.miniatura, '', 320, 180, 'tile__img'),
                h('span', { class: 'tile__body' },
                  h('span', { class: 'tile__num', text: `Ep. ${ep.numero}` }),
                  marcaRelleno(ep),
                  banderas(idiomasDe(ep))),
                ep.titulo ? h('span', { class: 'tile__title', text: ep.titulo }) : null))))
        : h('div', { class: 'state' }, h('p', { class: 'state__title', text: 'Sin episodios todavía' })))
  ];
}

/* ---------- Episodio ---------- */

export function vistaEpisodio(serie, temporada, episodios, actual, idioma, alCambiarIdioma, sinRelleno = false) {
  const indice = episodios.indexOf(actual);
  const anterior = episodios[indice - 1];
  const siguiente = episodios.slice(indice + 1).find((ep) => !(sinRelleno && ep.relleno));
  const titulo = actual.titulo || `Episodio ${actual.numero}`;
  const subtitulo = `Temporada ${temporada} · Episodio ${actual.numero}${actual.titulo ? ` · ${actual.titulo}` : ''}`;
  const disponibles = idiomasDe(actual);

  const boton = (ep, texto, principal) => ep
    ? h('a', { class: `btn${principal ? ' btn--main' : ''}`, href: enlaceEpisodio(serie.slug, temporada, ep.numero), text: texto })
    : h('a', { class: `btn${principal ? ' btn--main' : ''}`, 'aria-disabled': 'true', role: 'link', text: texto });

  const iframe = h('iframe', {
    src: idioma ? actual[idioma.campo] : 'about:blank',
    title: `Reproductor: ${serie.titulo}, ${titulo}${idioma ? `, ${idioma.nombre}` : ''}`,
    allow: 'fullscreen; autoplay; encrypted-media; picture-in-picture',
    allowfullscreen: true,
    referrerpolicy: 'origin'
  });

  const selector = disponibles.length > 1
    ? h('div', { class: 'langpick', role: 'group', 'aria-label': 'Idioma' }, disponibles.map((i) =>
        h('button', {
          class: `langpick__btn langpick__btn--${i.id}`,
          type: 'button',
          'aria-pressed': String(i === idioma),
          onclick: () => alCambiarIdioma(i)
        }, bandera(i), i.nombre)))
    : disponibles.length === 1
      ? h('p', { class: 'langs' }, h('span', { class: 'lang-tag' }, bandera(disponibles[0]), disponibles[0].nombre))
      : null;

  return {
    iframe,
    nodos: [
      h('a', { class: 'back', href: enlaceAnime(serie.slug, temporada), text: `← ${serie.titulo}` }),
      h('div', { class: 'watch' },
        h('section', { 'aria-labelledby': 'titulo-ep' },
          h('div', { class: 'player' }, iframe),
          selector,
          h('div', { class: 'ep-head' },
            h('h1', { class: 'h1', id: 'titulo-ep', text: serie.titulo }),
            h('p', { class: 'sub', text: subtitulo }),
          actual.relleno ? h('p', { class: 'sub' }, h('span', { class: 'tag-relleno', text: 'Relleno' })) : null),
          h('nav', { class: 'nav', 'aria-label': 'Episodios' },
            boton(anterior, '← Anterior', false),
            boton(siguiente, 'Siguiente →', true))),
        h('aside', { class: 'side', 'aria-labelledby': 'lista-ep' },
          h('h2', { class: 'h2', id: 'lista-ep', text: `Temporada ${temporada}` }),
          h('ol', { class: 'eps' }, episodios.map((ep) =>
            h('li', {},
              h('a', {
                class: 'ep',
                href: enlaceEpisodio(serie.slug, temporada, ep.numero),
                'aria-current': ep === actual ? 'page' : null
              },
                imagen(ep.miniatura, '', 128, 72, 'ep__img'),
                h('span', {},
                  h('span', { class: 'ep__num', text: `Episodio ${ep.numero}` }),
                  marcaRelleno(ep),
                  ep.titulo ? h('br') : null,
                  ep.titulo ? h('span', { class: 'ep__title', text: ep.titulo }) : null,
                  banderas(idiomasDe(ep)))))))))
    ]
  };
}

/* ---------- Ajustes ---------- */

export function vistaAjustes(sinRelleno, alCambiar) {
  const casilla = h('input', {
    type: 'checkbox',
    id: 'saltar-relleno',
    class: 'switch__input',
    role: 'switch',
    onchange: (evento) => alCambiar(evento.target.checked)
  });
  casilla.checked = sinRelleno;
  return [
    h('h1', { class: 'h1', text: 'Ajustes' }),
    h('div', { class: 'ajuste' },
      h('label', { class: 'switch', for: 'saltar-relleno' },
        casilla,
        h('span', { class: 'switch__track', 'aria-hidden': 'true' }),
        h('span', { class: 'switch__text' },
          h('strong', { text: 'Saltar relleno' }),
          h('span', { text: 'El botón «Siguiente» se salta los capítulos de relleno. Siguen saliendo en la lista, marcados.' })))),
    h('p', { class: 'sub', text: 'Se guarda en este navegador.' })
  ];
}
