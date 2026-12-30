const $ = s => document.querySelector(s);
const parado = matchMedia('(prefers-reduced-motion:reduce)').matches;
const zap = t => `https://wa.me/${ZAP}?text=${encodeURIComponent(t)}`;
document.querySelectorAll('[data-zap]').forEach(a => { a.href = zap(a.dataset.zap); a.target = '_blank'; a.rel = 'noopener'; });

const entre = (v, a, b) => Math.min(b, Math.max(a, v));

/* Quadros */
let obras = [];
const comMini = f => !/conexao/.test(f); // as fotos de Conexão são pequenas e só têm um tamanho
/* foto de uma obra: fixa vem da pasta fotos/; do banco, mostra a miniatura até a grande chegar */
function imagem(o, ref, tamanho) {
  const im = new Image(); im.alt = ''; im.draggable = false;
  if (o.fixa) {
    if (tamanho && comMini(ref)) { im.srcset = `fotos/${ref}-m.jpg 700w, fotos/${ref}.jpg 1217w`; im.sizes = tamanho; }
    im.src = `fotos/${ref}${!tamanho && comMini(ref) ? '-m' : ''}.jpg`;
  } else {
    if (ref === o.telas[0]) im.src = o.mini;
    if (tamanho || ref !== o.telas[0]) Obras.foto(ref).then(u => im.src = u).catch(() => {});
  }
  return im;
}
function miniatura(o, ref = o.telas[0]) {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', o.nome); b.append(imagem(o, ref)); return b;
}
/* etiqueta VENDIDO pendurada, para o card e para a vitrine sem 3D (na vitrine 3D, ver vitrine.js). 1000 unidades = menor lado do quadro */
function etiquetaVendido() {
  const s = document.createElement('span'); s.className = 'etiqueta'; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 150 430"><path d="M32 90H118L150 122V430H0V122Z" fill="#c8102e"/><circle cx="75" cy="114" r="9" fill="#7d0a1c"/><path d="M75 0V114" stroke="#d3142f" stroke-width="9"/><text transform="translate(75 276) rotate(90)" text-anchor="middle" dominant-baseline="central" textLength="260" lengthAdjust="spacingAndGlyphs" font-size="64" font-weight="700" fill="#fff">VENDIDO</text></svg>`; return s;
}
const alturaDe = o => o.alt || 90; // em cm; obra sem medida cadastrada entra com 90
/* chamada quando a lista chega; pode ser chamada de novo se o banco responder tarde */
function montaObras(lista) {
  const aberta = $('dialog[open]'); if (aberta) return aberta.addEventListener('close', () => montaObras(lista), { once: true }); // não troca a vitrine por baixo de um card
  const muitas = /^(127\.0\.0\.1|localhost)\/|\/muralthassionumero2\//.test(location.hostname + location.pathname) && +new URLSearchParams(location.search).get('muitas'); // ?muitas=30, só no computador e na prévia muralthassionumero2: repete as obras para ver o site cheio
  if (muitas && lista.length) lista = Array.from({ length: muitas }, (_, i) => ({ ...lista[i % lista.length], id: 'repetida-' + i }));
  obras = lista; Vitrine.monta(lista);
  const vazia = !obras.length; $('#parede').hidden = vazia; $('.topo nav a[href="#parede"]').hidden = vazia;
  Parede.inicia(obras);
}

/* Tatuagens */
const janela = $('#janela'), janelaFundo = $('#janelaFundo'), janelaPalco = $('#janelaPalco'), grade = $('#grade'), verTodas = $('#verTodas');
const botoesJanela = [...janela.querySelectorAll('.botao')], VAIVEM = 'cubic-bezier(.65,0,.2,1)';
let naJanela = 0, solta = null, ocupada = false, querFechar = false; // querFechar: pediu para fechar no meio do movimento
/* espera a animação acabar, com um limite: aba lenta não deixa a janela presa */
const acaba = (a, ms) => Promise.race([a.finished.catch(() => {}), new Promise(ok => setTimeout(ok, ms + 80))]);
const anima1 = (el, q, duration, mais = {}) => acaba(el.animate(q, { duration, easing: VAIVEM, fill: 'both', ...mais }), duration + (mais.delay || 0));

/* Foto já no tamanho final. A miniatura fica por baixo, no lugar exato, enquanto a foto inteira carrega */
function montaFoto(i) {
  const t = TATUAGENS[i], [x, y, w, h, prop] = t.r, W = janela.clientWidth || innerWidth, H = janela.clientHeight || innerHeight, my = 78, mx = W < 720 ? 14 : 90;
  let fh = H - my * 2, fw = fh * prop; if (fw > W - mx * 2) { fw = W - mx * 2; fh = fw / prop; }
  const f = document.createElement('div'); f.className = 'foto-solta'; f.caixa = { x: (W - fw) / 2, y: (H - fh) / 2, w: fw, h: fh };
  f.style.cssText = `left:${f.caixa.x}px;top:${f.caixa.y}px;width:${fw}px;height:${fh}px`;
  f.innerHTML = `<img src="fotos/tatu-${t.foto}-m.jpg" alt="" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"><img src="fotos/tatu-${t.foto}.jpg" alt="${t.desc}">`;
  return f;
}
/* transformação que põe a foto exatamente em cima da miniatura da galeria */
function naGrade(f, i) {
  const [x, y, w, h] = TATUAGENS[i].r, c = grade.children[i].getBoundingClientRect(), s = c.width / (w * f.caixa.w);
  return { transform: `translate(${c.left - f.caixa.x - x * f.caixa.w * s}px,${c.top - f.caixa.y - y * f.caixa.h * s}px) scale(${s})`, clipPath: `inset(${y * 100}% ${(1 - x - w) * 100}% ${(1 - y - h) * 100}% ${x * 100}%)` };
}
const NO_LUGAR = { transform: 'translate(0px,0px) scale(1)', clipPath: 'inset(0% 0% 0% 0%)' };
/* As vizinhas saem pela borda mais próxima. Usa translate/rotate, que se somam ao movimento da rolagem */
let empurroes = [];
const soltaVizinhas = () => { empurroes.forEach(a => a.cancel()); empurroes = []; };
function vizinhas(i, volta) {
  const c = grade.children[i].getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2, longe = Math.max(innerWidth, innerHeight) * .95;
  const lista = [...grade.children].map((b, n) => ({ b, n, r: b.getBoundingClientRect() })).filter(o => o.n !== i && o.r.width && o.r.bottom > -300 && o.r.top < innerHeight + 300);
  empurroes = lista.map(({ b, r }) => {
    const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, d = Math.hypot(dx, dy) || 1, q = [{ translate: volta || getComputedStyle(b).translate === 'none' ? '0px 0px' : getComputedStyle(b).translate, rotate: '0deg' }, { translate: `${dx / d * longe}px ${dy / d * longe}px`, rotate: `${dx / d * 9}deg` }];
    return b.animate(volta ? q.reverse() : q, { duration: volta ? 620 : 800, delay: volta ? 0 : d * .06, easing: volta ? 'cubic-bezier(.16,1,.3,1)' : VAIVEM, fill: 'both' });
  });
  return Promise.all(empurroes.map(a => acaba(a, 900)));
}
async function amplia(i) {
  if (ocupada || janela.open) return; ocupada = true; naJanela = i; destaca();
  janela.showModal(); solta = montaFoto(i); janelaPalco.replaceChildren(solta);
  botoesJanela.forEach(b => anima1(b, [{ opacity: 0 }, { opacity: 1 }], 300, { delay: parado ? 0 : 550 }));
  if (parado) await anima1(janela, [{ opacity: 0 }, { opacity: 1 }], 150);
  else {
    const de = naGrade(solta, i); grade.style.zIndex = 6; grade.children[i].style.visibility = 'hidden';
    anima1(janelaFundo, [{ opacity: 0 }, { opacity: 1 }], 350, { delay: 480 });
    await Promise.all([vizinhas(i), anima1(solta, [de, NO_LUGAR], 850)]);
  }
  ocupada = false; if (querFechar) fechaFoto();
}
async function fechaFoto() {
  if (!janela.open) return; if (ocupada) { querFechar = true; return; } ocupada = true; const i = naJanela, b = grade.children[i];
  soltaVizinhas(); [...grade.children].forEach(o => o.style.visibility = ''); // atrás do fundo branco: ninguém vê
  if (!b.offsetParent) verTodas.click();
  const r = b.getBoundingClientRect(), fora = r.bottom < 80 || r.top > innerHeight - 80;
  if (fora) b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus({ preventScroll: true });
  botoesJanela.forEach(o => anima1(o, [{ opacity: 0 }], 120));
  if (parado || fora) await anima1(janela, [{ opacity: 1 }, { opacity: 0 }], parado ? 150 : 350);
  else {
    b.style.visibility = 'hidden';
    await Promise.all([anima1(janelaFundo, [{ opacity: 1 }, { opacity: 0 }], 300), anima1(solta, [NO_LUGAR, naGrade(solta, i)], 600), vizinhas(i, true)]);
  }
  b.style.visibility = ''; grade.style.zIndex = ''; soltaVizinhas(); janela.close();
  [janela, janelaFundo, ...botoesJanela].forEach(o => o.getAnimations().forEach(a => a.cancel())); janelaPalco.replaceChildren();
  b.focus({ preventScroll: true }); ocupada = querFechar = false;
}
async function passaFoto(d) {
  if (ocupada || !janela.open) return; ocupada = true; const velha = solta, x = parado ? 0 : 90 * d;
  naJanela = (naJanela + d + TATUAGENS.length) % TATUAGENS.length; solta = montaFoto(naJanela); janelaPalco.append(solta);
  await Promise.all([anima1(velha, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-x}px)` }], 220), anima1(solta, [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }], 420, { delay: 80, easing: 'cubic-bezier(.16,1,.3,1)' })]);
  velha.remove(); ocupada = false; if (querFechar) fechaFoto();
}
TATUAGENS.forEach((t, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Ampliar: ${t.desc}`);
  b.innerHTML = `<img src="fotos/tatu-${t.foto}-m.jpg" width="720" height="900" loading="lazy" alt="${t.desc}">`;
  b.onclick = () => amplia(i); b.addEventListener('pointerenter', () => { new Image().src = `fotos/tatu-${t.foto}.jpg`; }, { once: true }); grade.append(b);
});
/* Mouse em cima: a foto cresce e as da mesma linha abrem espaço */
let emCima = null;
function destaca(b = null) {
  if (b === emCima) return; emCima = b;
  const fotos = [...grade.children], n = fotos.indexOf(b), cols = getComputedStyle(grade).gridTemplateColumns.split(' ').length;
  fotos.forEach((o, i) => {
    o.classList.toggle('em-cima', o === b);
    o.style.translate = b && o !== b && Math.floor(i / cols) === Math.floor(n / cols) ? `${Math.sign(i - n) * b.offsetWidth * .1}px 0px` : '';
  });
}
grade.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && e.pointerType === 'mouse' && !ocupada && !janela.open) destaca(b); });
grade.addEventListener('pointerleave', () => destaca());
verTodas.textContent = `Ver todas as ${TATUAGENS.length}`;
verTodas.onclick = () => { grade.classList.add('toda'); verTodas.hidden = true; if (!janela.open) grade.children[4]?.focus({ preventScroll: true }); };
/* Rolagem: cada foto é pintada na página */
if (!parado) {
  const tatus = [...grade.children].map((b, i) => ({ b, img: b.firstElementChild, p: 0, fios: Pincel.cerdas(34, 11 + i * 17) }));
  let rolaAntes = scrollY, puxao = 0, viva = 0;
  tatus.forEach(t => t.b.addEventListener('focus', () => { t.ja = true; acorda(); }));
  function anima() {
    const vh = innerHeight, g = grade.getBoundingClientRect(), cols = getComputedStyle(grade).gridTemplateColumns.split(' ').length;
    puxao += (entre(scrollY - rolaAntes, -60, 60) - puxao) * .2; rolaAntes = scrollY;
    let mexendo = Math.abs(puxao) > .3;
    tatus.forEach((t, i) => {
      if (!t.b.offsetParent) return;
      const col = i % cols, W = t.b.offsetWidth, H = t.b.offsetHeight;
      if (t.p === 1) return;
      const quer = t.ja ? 1 : entre((vh * .97 - g.top - t.b.offsetTop - col * vh * .06) / (vh * .4), 0, 1); t.alvo = Math.max(t.alvo || 0, quer);
      t.p += (t.alvo - t.p) * .16; if (t.alvo - t.p > .002) mexendo = true; else if (t.alvo === 1) t.p = 1;
      const e = 1 - Math.pow(1 - t.p, 2);
      t.b.style.clipPath = t.p === 1 ? '' : Pincel.recorte(t.fios, { pos: W + 70 - e * (W + 150), W, H, amp: 40, vel: Math.abs(puxao) * 1.6 });
      t.img.style.transform = t.p === 1 ? '' : `scale(${(1.3 - .3 * e).toFixed(3)})`;
    });
    viva = mexendo ? requestAnimationFrame(anima) : 0;
  }
  function acorda() { if (!viva) viva = requestAnimationFrame(anima); }
  addEventListener('scroll', acorda, { passive: true }); addEventListener('resize', acorda); verTodas.addEventListener('click', acorda);
  anima();
}
$('#fechar').onclick = fechaFoto;
$('#anterior').onclick = () => passaFoto(-1);
$('#proxima').onclick = () => passaFoto(1);
janela.addEventListener('cancel', e => { e.preventDefault(); fechaFoto(); });
janela.addEventListener('click', e => { if (!e.target.closest('.botao,.foto-solta')) fechaFoto(); });
addEventListener('keydown', e => { if (!janela.open) return; if (e.key === 'ArrowLeft') passaFoto(-1); if (e.key === 'ArrowRight') passaFoto(1); });
janela.addEventListener('wheel', e => e.preventDefault(), { passive: false }); // a página não rola por trás
addEventListener('resize', () => { if (janela.open && !ocupada) { solta = montaFoto(naJanela); janelaPalco.replaceChildren(solta); } });

/* Fim: a pincelada divide quadro e tatuagem. Passar o mouse dá mais espaço ao escolhido e abre o leque;
   o clique faz a cor dele cobrir tudo e abre o WhatsApp. No celular, o leque abre quando a metade chega ao meio da tela */
const duas = $('#duas'), tintaAzul = $('#tintaAzul'), metades = [...duas.querySelectorAll('.metade')], fiosFim = Pincel.cerdas(110, 97), MEIO = .5;
let fimPos = parado ? MEIO : 1.12, fimAlvo = fimPos, fimVel = 0, fimVivo = 0, fimHora = 0, fimAberto = false, fimChegou = parado;
const emPe = () => matchMedia('(max-width:720px)').matches;
function pintaFim() {
  const y = emPe(), W = duas.clientWidth, H = duas.clientHeight;
  duas.style.setProperty('--p', entre(fimPos, .4, .6) * 100 + '%');
  tintaAzul.style.clipPath = Pincel.recorte(fiosFim, { pos: fimPos * (y ? H : W), W, H, eixo: y ? 'y' : 'x', amp: y ? 18 : 34, vel: fimVel });
}
function andaFim(t) {
  const T = emPe() ? duas.clientHeight : duas.clientWidth, antes = fimPos, dt = Math.min(.05, (t - fimHora) / 1000 || .016); fimHora = t;
  fimPos += (fimAlvo - fimPos) * (1 - Math.exp(-dt * 6.5)); fimVel += (entre((fimPos - antes) * T / dt * .06, -140, 140) - fimVel) * .3;
  const parou = Math.abs(fimAlvo - fimPos) < .0005 && Math.abs(fimVel) < .4; if (parou) { fimPos = fimAlvo; fimVel = 0; }
  pintaFim(); fimVivo = parou ? 0 : requestAnimationFrame(andaFim);
}
function vaiFim(v) { if (parado) return; fimAlvo = v; if (!fimVivo) { fimHora = performance.now(); fimVivo = requestAnimationFrame(andaFim); } }
function escolheFim(m) { // m: metade em destaque, ou nada
  if (fimAberto || !fimChegou) return;
  metades.forEach(x => x.classList.toggle('aberto', x === m));
  vaiFim(!m || emPe() ? MEIO : m === metades[0] ? .57 : .43);
}
if (!parado) {
  duas.classList.add('espera');
  new IntersectionObserver((e, io) => { if (!e.some(x => x.isIntersecting)) return; io.disconnect(); fimChegou = true; duas.classList.remove('espera'); vaiFim(MEIO); }, { threshold: .3 }).observe(duas);
}
const meioDaTela = new IntersectionObserver(e => e.forEach(x => { if (emPe()) x.target.classList.toggle('aberto', x.isIntersecting); }), { rootMargin: '-45% 0px -45% 0px' });
metades.forEach((m, i) => {
  meioDaTela.observe(m);
  m.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !emPe()) escolheFim(m); });
  m.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !emPe()) escolheFim(); });
  m.addEventListener('focus', () => { if (!emPe() && m.matches(':focus-visible')) escolheFim(m); });
  m.addEventListener('blur', () => { if (!emPe()) escolheFim(); });
  m.addEventListener('click', e => {
    if (parado || e.ctrlKey || e.metaKey || e.shiftKey) return; // abre direto
    e.preventDefault(); if (fimAberto) return; fimAberto = true; m.classList.add('escolhida', 'aberto'); duas.classList.add('cobre'); vaiFim(i ? -.3 : 1.3);
    setTimeout(() => { const w = window.open(m.href, '_blank'); if (w) w.opener = null; else location.href = m.href; }, 750);
    setTimeout(() => { fimAberto = false; duas.classList.remove('cobre'); m.classList.remove('escolhida'); if (emPe()) vaiFim(MEIO); else escolheFim(m.matches(':hover') ? m : null); }, 1700);
  });
});
new ResizeObserver(pintaFim).observe(duas);
