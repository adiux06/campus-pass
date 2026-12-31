(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const style = document.createElement('style');
  style.textContent = `
    @media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) {
      main>h1 { background-position:calc(50% + var(--sky-x,0px)) calc(50% + var(--sky-y,0px)); background-size:calc(100% + 40px) auto; }
      .cursor-halo { position:absolute; inset:0; pointer-events:none; z-index:-1; opacity:0;
        background:radial-gradient(ellipse 160px 110px at var(--halo-x,50%) var(--halo-y,50%), #ffdfa08a, transparent);
        transition:opacity .18s; }
      main>h1:hover .cursor-halo { opacity:1; }
    }`;
  document.head.append(style);
  function reset(hero) {
    hero.style.removeProperty('--sky-x');
    hero.style.removeProperty('--sky-y');
  }
  document.addEventListener('pointermove', event => {
    const hero = event.target.closest?.('main>h1');
    if (!hero || event.pointerType !== 'mouse' || reduced.matches) return;
    if (!hero.querySelector('.cursor-halo')) {
      const halo = document.createElement('span');
      halo.className = 'cursor-halo';
      halo.setAttribute('aria-hidden','true');
      hero.append(halo);
    }
    const box = hero.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    hero.style.setProperty('--sky-x', (0.5-x)*32+'px');
    hero.style.setProperty('--sky-y', (0.5-y)*14+'px');
    hero.style.setProperty('--halo-x', x*100+'%');
    hero.style.setProperty('--halo-y', y*100+'%');
  });
  document.addEventListener('pointerout', event => {
    const hero = event.target.closest?.('main>h1');
    if (hero && !hero.contains(event.relatedTarget)) reset(hero);
  });
})();
