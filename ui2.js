/* VIDEON 2.0 · detalles de interfaz (cabecera, barra inferior, pétalos, apariciones) */
(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const icons = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="9" rx="2"/><rect x="3" y="15" width="7" height="6" rx="2"/><rect x="14" y="15" width="7" height="6" rx="2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2 0 3.6 1.1 5.2 3 1.6-1.9 3.2-3 5.2-3 3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
  };

  const addTabbar = () => {
    const isCatalog = ['catalogo.html', 'temporadas.html', 'categoria.html'].includes(page);
    const tabs = [
      ['index.html', 'Inicio', icons.home, page === 'index.html' || page === ''],
      ['catalogo.html', 'Anime', icons.grid, isCatalog && location.hash !== '#favoritos'],
      ['catalogo.html#favoritos', 'Favoritos', icons.heart, page === 'catalogo.html' && location.hash === '#favoritos'],
      ['perfil.html', 'Perfil', icons.user, page === 'perfil.html' || page === 'spotter.html']
    ];
    const nav = document.createElement('nav');
    nav.className = 'vx-tabbar';
    nav.setAttribute('aria-label', 'Accesos rápidos');
    nav.innerHTML = tabs.map(([href, label, icon, on]) =>
      `<a href="${href}"${on ? ' aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('');
    document.body.appendChild(nav);
  };

  const styleLogo = () => {
    document.querySelectorAll('.logo').forEach((logo) => {
      if (logo.textContent.trim() === 'VIDEON') {
        logo.innerHTML = 'VIDE<span class="vx-o">O</span>N';
        logo.setAttribute('aria-label', 'VIDEON, inicio');
      }
    });
  };

  const bindHeader = () => {
    const header = document.querySelector('.navbar');
    if (!header) return;
    const update = () => header.classList.toggle('vx-scrolled', window.scrollY > 30);
    window.addEventListener('scroll', update, { passive: true });
    update();
  };

  const addPetals = () => {
    const hero = document.querySelector('.hero');
    if (!hero || still) return;
    const box = document.createElement('div');
    box.className = 'vx-petals';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = Array.from({ length: 14 }, (_, k) =>
      `<i class="vx-petal" style="left:${(k * 53) % 100 + 8}%;animation-duration:${9 + (k * 7) % 9}s;animation-delay:-${(k * 13) % 17}s;transform:scale(${0.6 + (k % 4) * 0.2})"></i>`).join('');
    hero.appendChild(box);
  };

  const bindReveal = () => {
    const targets = document.querySelectorAll('main > section:not(.hero), .vx-about');
    if (still || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('vx-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) return; // lo que ya se ve, no se esconde
      el.classList.add('vx-reveal');
      observer.observe(el);
    });
  };

  const bindFavoritesHash = () => {
    if (page !== 'catalogo.html') return;
    const apply = () => {
      if (location.hash !== '#favoritos') return;
      const button = document.querySelector('[data-catalog-filter="favorites"]');
      if (button) {
        button.click();
        document.querySelector('.videos-section')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
      }
    };
    window.addEventListener('hashchange', apply);
    setTimeout(apply, 600);
  };

  /* Sinopsis de la serie: 4 líneas y «Ver más» */
  const bindSynopsis = () => {
    const d = document.getElementById('category-description');
    if (!d || !document.getElementById('video-grid')) return;
    setTimeout(() => {
      if (d.scrollHeight <= d.clientHeight + 4) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vx-more';
      btn.textContent = 'Ver más';
      const toggle = () => {
        const open = d.classList.toggle('is-open');
        btn.textContent = open ? 'Ver menos' : 'Ver más';
      };
      btn.addEventListener('click', toggle);
      d.addEventListener('click', toggle);
      d.after(btn);
    }, 50);
  };

  document.addEventListener('DOMContentLoaded', () => {
    styleLogo();
    bindSynopsis();
    addTabbar();
    bindHeader();
    addPetals();
    bindReveal();
    bindFavoritesHash();
    const count = document.getElementById('vx-count');
    if (count && typeof catalogData !== 'undefined') count.textContent = Object.keys(catalogData).length; // eslint-disable-line no-undef
  });
})();
