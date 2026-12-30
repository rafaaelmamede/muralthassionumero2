/* Abertura "Agulha e pincel": "Thassio" é riscado e pontilhado, como tatuagem; "Leal" é pintado com as cores do Nebula.
   Depois o nome encolhe até o canto do topo, o branco sai numa pincelada e o primeiro quadro entra girando.
   Aparece uma vez por visita (quem decide é o script no <head>, que põe a classe "abrindo").
   Teste: ?abertura=1 força, ?abertura=0 desliga. Um toque, uma tecla ou a rolagem pula. */
(async () => {
  const raiz = document.documentElement;
  if (!raiz.classList.contains('abrindo')) return;
  const TINTA = '#14061e', DURA = 3.9, CHEGA = 2.95;
  const k = (t, a, b) => entre((t - a) / (b - a), 0, 1), mix = (a, b, x) => a + (b - a) * x;
  const vaiVem = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, estica = x => Math.sin(Math.PI * x);
  const cria = (pai, css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;' + css; pai.append(d); return d; };
  const caixa = (no, de, ate) => { const r = document.createRange(); r.setStart(no, de); r.setEnd(no, ate); return r.getBoundingClientRect(); };

  let acabou = false, chegou = false, camada = null;
  const sinais = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'];
  const quadroChega = () => { if (!chegou) { chegou = true; Vitrine.chega(); } };
  function fim(pulou) {
    if (acabou) return; acabou = true;
    sinais.forEach(s => removeEventListener(s, pula));
    raiz.classList.add('abriu'); raiz.classList.remove('abrindo');
    if (camada && pulou) { quadroChega(); camada.style.pointerEvents = 'none'; camada.animate({ opacity: [1, 0] }, { duration: 250, fill: 'forwards' }).finished.then(() => camada.remove()); }
    else camada?.remove();
  }
  const pula = () => fim(true);
  if (scrollY > 10) return fim();
  sinais.forEach(s => addEventListener(s, pula, { passive: true }));

  try {
    /* espera a letra e a pintura; se demorarem, abre o site direto */
    const pintura = new Image(); pintura.src = 'fotos/nebula-m.jpg';
    const pronta = await Promise.race([
      Promise.all([document.fonts.load('700 100px "Radio Canada Big"', 'Thassio Leal'), pintura.decode()]).then(([f]) => f.length > 0, () => false),
      new Promise(r => setTimeout(r, 2500, false))
    ]);
    if (acabou) return;
    if (!pronta) return fim();

    const W = raiz.clientWidth, H = innerHeight, titulo = $('#topo h1 a'), F = getComputedStyle(titulo), menor = parseFloat(F.fontSize), espaco = (parseFloat(F.letterSpacing) || 0) / menor;
    const alvo = caixa(titulo.firstChild, 0, 12), fs = menor * Math.min(W - 40, W * .86) / alvo.width, escala = menor / fs, familia = `"Radio Canada Big",${F.fontFamily}`;
    camada = document.createElement('div'); camada.className = 'tela-abertura'; camada.setAttribute('aria-hidden', 'true');
    const fundo = cria(camada, 'inset:0;background:#fff'), g = cria(camada, `inset:0;transform-origin:0 0;color:${TINTA}`);
    const palavra = (pai, texto, x, y) => { const d = cria(pai, `left:${x}px;top:${y}px;white-space:nowrap;font:${F.fontWeight} ${fs}px/1.3 ${familia};letter-spacing:${espaco}em`); d.textContent = texto; return d; };
    document.body.append(camada);

    /* o nome inteiro, invisível, dá a posição de cada letra */
    const guia = palavra(g, 'Thassio Leal', 0, 0); guia.style.visibility = 'hidden';
    const G = guia.getBoundingClientRect(), X = (W - G.width) / 2, Y = (H - G.height) / 2; guia.style.left = X + 'px'; guia.style.top = Y + 'px';
    const R = caixa(guia.firstChild, 0, 12), pe = document.createElement('i'); pe.style.display = 'inline-block'; guia.append(pe); const base = pe.getBoundingClientRect().bottom; pe.remove();

    /* Thassio: contorno letra por letra e pontilhismo que cresce até fechar */
    const risco = cria(g, 'inset:0');
    risco.innerHTML = `<svg width="${W}" height="${H}"><g fill="#fff" paint-order="stroke" stroke="${TINTA}" stroke-width="${Math.max(2, fs / 60)}" stroke-linejoin="round">${[...'Thassio'].map((c, i) => `<text x="${caixa(guia.firstChild, i, i + 1).left}" y="${base}">${c}</text>`).join('')}</g></svg>`;
    risco.firstChild.style.font = `${F.fontWeight} ${fs}px ${familia}`;
    const riscos = [...risco.querySelectorAll('text')], L = fs * 4.6, ponto = Math.max(4, fs / 34), cheio = palavra(g, 'Thassio', X, Y);
    cheio.style.webkitMaskSize = cheio.style.maskSize = `${ponto}px ${ponto}px`;

    /* Leal: a pintura dentro das letras, revelada por uma pincelada da esquerda para a direita */
    const l = caixa(guia.firstChild, 8, 12), fw = l.width + fs * .3, fh = fs * 1.5, d = fs * .1;
    const espelho = cria(g, `left:${l.left - d}px;top:${Y - d}px;width:${fw}px;height:${fh}px;transform:scaleX(-1)`), dentro = cria(espelho, 'inset:0;transform:scaleX(-1)');
    const pintado = palavra(dentro, 'Leal', d, d), escuro = palavra(dentro, 'Leal', d, d);
    pintado.style.color = 'transparent'; pintado.style.background = `url(fotos/nebula-m.jpg) 50% 34%/${fw * 1.1}px auto`; pintado.style.webkitBackgroundClip = pintado.style.backgroundClip = 'text'; pintado.style.paddingRight = d + 'px';
    const fio = Pincel.cerdas(34, 5), fioFundo = Pincel.cerdas(110, 23);

    const quadro = t => {
      riscos.forEach((e, i) => { e.style.strokeDasharray = L; e.style.strokeDashoffset = L * (1 - k(t, .1 + i * .11, 1 + i * .11)); });
      const p = k(t, 1.05, 2.05), raio = p * ponto * .78;
      cheio.style.webkitMaskImage = cheio.style.maskImage = p < 1 ? `radial-gradient(circle,#000 ${raio}px,transparent ${raio + .6}px)` : 'none'; cheio.style.opacity = p > 0 ? 1 : 0; risco.style.opacity = 1 - k(t, 2.1, 2.35);
      const x = vaiVem(k(t, 1.5, 2.35)), amp = fs * .16, puxa = fs * .5;
      espelho.style.clipPath = Pincel.recorte(fio, { pos: mix(fw + amp * 2, -amp * 2 - puxa, x), W: fw, H: fh, amp, vel: puxa * estica(x) });
      /* encolhe até ficar exatamente em cima do título do topo */
      const e = vaiVem(k(t, 2.65, 3.55)), s = Math.pow(escala, e), u = (1 - s) / (1 - escala), nx = mix(R.left, alvo.left, u), ny = mix(R.top, alvo.top, u);
      g.style.transform = `translate(${nx - R.left * s}px,${ny - R.top * s}px) scale(${s})`;
      const sai = vaiVem(k(t, 2.75, 3.75)), beira = mix(-120, H + 260, sai), meio = ny + R.height * s / 2; escuro.style.opacity = k(t, 2.65, 3.05); pintado.style.opacity = 1 - k(t, 3.05, 3.2);
      fundo.style.clipPath = Pincel.recorte(fioFundo, { pos: beira, W, H, eixo: 'y', amp: 46, vel: -110 * estica(sai) });
      g.style.color = `color-mix(in srgb,${getComputedStyle(topo).color} ${k(beira, meio - 30, meio + 50) * 100}%,${TINTA})`; // vira a cor do topo quando o branco passa por trás
      if (t >= CHEGA) quadroChega();
    };
    const topo = $('#topo');
    quadro(0); raiz.classList.add('abriu'); // a camada já cobre a página: o fundo provisório do CSS pode sair
    let t0 = 0;
    requestAnimationFrame(function anda(agora) {
      if (acabou) return; t0 ||= agora; const t = (agora - t0) / 1000;
      if (t >= DURA) { quadroChega(); return fim(); }
      quadro(t); requestAnimationFrame(anda);
    });
    if (new URLSearchParams(location.search).get('abertura') === '1') window.quadroAbertura = quadro; // para conferir um instante parado
  } catch { fim(); }
})();
