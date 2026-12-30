/* Passagem entre produtos. Sem bibliotecas.
   const v = criarVitrine(elemento, {modo:'fusao'|'empurrar'|'subir', auto:5000, borrao:true})
   v.vai(indice) · v.proxima() · v.anterior() · v.congela(ms) para conferir quadros */
function criarVitrine(raiz, op = {}) {
  op = { modo: raiz.dataset.modo || 'fusao', auto: 0, borrao: true, ...op };
  const cenas = [...raiz.querySelectorAll('.cena')];
  const calmo = matchMedia('(prefers-reduced-motion:reduce)');
  const SAIDA = 'cubic-bezier(.55,0,.85,.5)', CHEGADA = 'cubic-bezier(.16,1,.3,1)', EMPURRA = 'cubic-bezier(.7,0,.15,1)';
  let atual = 0, anims = [], guias = [], limpa = null, relogio = 0, quadro = 0, parado = false, naTela = true;

  // Desfoque só na direção do movimento (o blur() do CSS borra para todos os lados).
  const id = 'borrao' + Math.random().toString(36).slice(2, 7);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  svg.innerHTML = ['s', 'e'].map(k => `<filter id="${id}${k}" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="0 0"/></filter>`).join('');
  raiz.append(svg);
  const gauss = svg.querySelectorAll('feGaussianBlur');

  const camadas = c => [...c.querySelectorAll('[data-prof]')];
  const num = (el, k, p) => el.dataset[k] === undefined ? p : +el.dataset[k];
  const anima = (el, de, para, t) => { const a = el.animate([de, para], { fill: 'both', ...t }); anims.push(a); return a; };

  function marca() {
    cenas.forEach((c, i) => { c.classList.toggle('ativa', i === atual); c.inert = i !== atual; });
    raiz.dispatchEvent(new CustomEvent('passagem', { detail: { indice: atual } }));
  }

  function mede(vertical) {
    guias.forEach((g, i) => {
      const p = g.a.effect.getComputedTiming().progress ?? 0;
      const v = Math.min(12, Math.abs(p - g.p) * g.dist * .3);
      g.p = p;
      gauss[i].setAttribute('stdDeviation', vertical ? `0 ${v.toFixed(1)}` : `${v.toFixed(1)} 0`);
    });
  }

  function vai(destino, dir) {
    destino = (destino + cenas.length) % cenas.length;
    if (limpa) limpa();               // clique no meio: termina a atual e segue, sem travar
    if (destino === atual) return;
    dir = dir || (destino > atual ? 1 : -1);
    const sai = cenas[atual], entra = cenas[destino];
    const vertical = op.modo === 'subir', tam = vertical ? raiz.clientHeight : raiz.clientWidth;
    const pos = n => vertical ? `0 ${n}px` : `${n}px 0`;
    atual = destino;
    marca();
    sai.classList.add('ativa'); entra.classList.add('entrando');

    raiz.dispatchEvent(new CustomEvent('troca', { detail: { de: cenas.indexOf(sai), para: destino, dir, modo: op.modo } }));

    if (calmo.matches) {
      anima(entra, { opacity: 0 }, { opacity: 1 }, { duration: 200 });
    } else if (op.modo === 'fusao') {
      const passo = Math.min(tam * .3, 420);
      anima(entra.querySelector('.fundo'), { opacity: 0 }, { opacity: 1 }, { duration: 360, delay: 90, easing: 'ease-in-out' });
      camadas(sai).forEach(el => {
        const d = passo * num(el, 'prof', 1);
        const ms = num(el, 'sai', el.hasAttribute('data-borrao') ? 420 : 320); // data-sai: saída mais curta
        const a = anima(el, { translate: '0 0' }, { translate: pos(-dir * d) }, { duration: ms, easing: SAIDA });
        // Some só no fim do trajeto: transparência longa lava as cores.
        anima(el, { opacity: 1 }, { opacity: 0 }, { duration: ms * .45, delay: ms * .55, easing: 'linear' });
        if (el.hasAttribute('data-borrao')) guia(0, el, a, d, 's');
      });
      camadas(entra).forEach(el => {
        const d = passo * num(el, 'prof', 1);
        const espera = 200 + 60 * num(el, 'ordem', 0);
        const a = anima(el, { translate: pos(dir * d) }, { translate: '0 0' }, { duration: 800, delay: espera, easing: CHEGADA });
        anima(el, { opacity: 0 }, { opacity: 1 }, { duration: 160, delay: espera, easing: 'linear' });
        if (el.hasAttribute('data-borrao')) guia(1, el, a, d, 'e');
      });
    } else {
      const t = { duration: 850, easing: EMPURRA };
      const a = anima(sai, { translate: '0 0' }, { translate: pos(-dir * tam) }, t);
      const b = anima(entra, { translate: pos(dir * tam) }, { translate: '0 0' }, t);
      [[0, sai, a, 's'], [1, entra, b, 'e']].forEach(([i, c, an, k]) => c.querySelectorAll('[data-borrao]').forEach(el => guia(i, el, an, tam, k)));
      camadas(entra).forEach(el => anima(el, { translate: pos(dir * tam * .14 * num(el, 'prof', 1)) }, { translate: '0 0' }, { duration: 1000, delay: 60 * num(el, 'ordem', 0), easing: EMPURRA }));
    }

    function guia(i, el, a, dist, k) {
      if (!op.borrao) return;
      el.style.filter = `url(#${id}${k})`;
      guias[i] = guias[i] || { a, dist: Math.abs(dist), p: 0 };
    }
    const minhas = anims;
    limpa = () => {
      limpa = null; cancelAnimationFrame(quadro);
      minhas.forEach(x => x.cancel()); anims = []; guias = [];
      cenas.forEach(c => { c.classList.remove('entrando'); c.querySelectorAll('[data-borrao]').forEach(e => e.style.filter = ''); });
      sai.classList.toggle('ativa', sai === cenas[atual]);
      agenda();
    };
    const fim = limpa;
    Promise.all(minhas.map(x => x.finished)).then(() => { if (limpa === fim) fim(); }, () => {});
    const gira = () => { mede(vertical); quadro = requestAnimationFrame(gira); };
    if (op.borrao && !calmo.matches) gira();
  }

  function agenda() {
    clearTimeout(relogio);
    if (op.auto && !parado && naTela && !document.hidden && !calmo.matches) relogio = setTimeout(() => vai(atual + 1, 1), op.auto);
  }
  const pausa = v => { parado = v; agenda(); };
  raiz.addEventListener('pointerenter', () => pausa(true));
  raiz.addEventListener('pointerleave', () => pausa(false));
  raiz.addEventListener('focusin', () => pausa(true));
  raiz.addEventListener('focusout', () => pausa(false));
  document.addEventListener('visibilitychange', agenda);
  new IntersectionObserver(e => { naTela = e[0].isIntersecting; agenda(); }).observe(raiz);
  raiz.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') vai(atual + 1, 1);
    if (e.key === 'ArrowLeft') vai(atual - 1, -1);
  });
  let x0 = null;
  raiz.addEventListener('pointerdown', e => { x0 = e.clientX; });
  addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) vai(atual + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  addEventListener('pointercancel', () => { x0 = null; });

  marca(); agenda();
  return {
    vai, proxima: () => vai(atual + 1, 1), anterior: () => vai(atual - 1, -1),
    get indice() { return atual; },
    set modo(m) { if (limpa) limpa(); op.modo = m; },
    congela(ms) {
      cancelAnimationFrame(quadro);
      const v = op.modo === 'subir';
      [Math.max(0, ms - 16), ms].forEach(t => { anims.forEach(a => { a.pause(); a.currentTime = t; }); mede(v); });
    }
  };
}
