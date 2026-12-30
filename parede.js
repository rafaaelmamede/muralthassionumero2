/* Na sua parede: tudo acontece no aparelho, num canvas. Medidas em metros. */
window.Parede = (() => {
  const cv = document.querySelector('#cena'), c = cv.getContext('2d'), $ = s => document.querySelector(s);
  const CORES = [['Cinza-claro', '#e6e3e8', 'cinza'], ['Areia', '#d9c7ae', 'areia'], ['Verde', '#6f8577', 'verde'], ['Azul-escuro', '#2b3a55', 'azul']];
  const fotos = {}; let lista = [], quadro = null, parede = 'verde', sala = null, larguraSala = 3, px = .5, py = .36, vaga = false; // vaga: o quadro está na vitrine ou a caminho

  function carrega(f) {
    if (!fotos[f]) {
      const im = fotos[f] = new Image(); im.onload = () => desenha();
      if (quadro.fixa) im.src = `fotos/${f}.jpg`; else Obras.foto(f).then(u => im.src = u).catch(() => delete fotos[f]);
    }
    return fotos[f];
  }
  /* Ambientes. Os da casa vêm do Blender em três imagens de frente para a parede: a parede, a luz que cai no quadro e os móveis.
     w e h: metros que a imagem mostra; topo: altura do encosto ou da cabeceira, contada da base da imagem */
  const CASA = { w: 5.4, h: 3.24 }, AMBIENTES = [
    { id: 'pixel', nome: 'Ateliê', aviso: 'O sofá tem 2,10 m, para comparar. Medidas aproximadas.' },
    { id: 'estar', nome: 'Sala', topo: 1.42, aviso: 'O sofá tem 2,24 m, para comparar. Medidas aproximadas.' },
    { id: 'quarto', nome: 'Quarto', topo: 1.70, aviso: 'A cama tem 1,60 m de largura, para comparar. Medidas aproximadas.' }];
  let amb = AMBIENTES[0]; const casa = () => !sala && !!amb.topo, reto = () => !!sala || casa(); // reto: a parede está de frente, sem inclinação
  const larguraCena = () => sala ? larguraSala : casa() ? Math.min(CASA.w, CASA.h * cv.clientWidth / cv.clientHeight) : cv.clientWidth < 720 ? 3.6 : 5.4;

  /* centro (cx, cy) e inclinação: na sala, x' = a·u e y' = b·u + v; numa foto, sem inclinação */
  function caixa(W, H) {
    const m = W / larguraCena(), h = alturaDe(quadro) / 100 * m, ims = quadro.telas.map(carrega), vao = ims.length > 1 ? .06 * h : 0; // o mesmo vão do quadro da vitrine
    const ls = ims.map(i => i.naturalWidth ? h * i.naturalWidth / i.naturalHeight : 0), w = ls.reduce((a, b) => a + b, 0) + vao * (ims.length - 1);
    let cx = px * W, a = 1, b = 0; const cy = py * H;
    if (!reto()) {
      const quina = W / 2 + (SALA.quina - centro()) * m / SALA.m, folga = .06 * m;
      if (cx < quina) { a = SALA.pf; b = -SALA.kl * a; cx = Math.min(cx, quina - w * a / 2 - folga); } else { b = SALA.kf; cx = Math.max(cx, quina + w / 2 + folga); }
    }
    return { m, h, w, ims, ls, vao, cx, cy, a, b };
  }
  /* A sala vem de ferramentas/sala.py (mesmos números de lá). A parede fica atrás do quadro; chão e móveis, na frente. */
  const SALA = { w: 1120, h: 740, m: 200, quina: 250, kf: .12, kl: .45, pf: .667, meioSofa: 655, topoSofa: 436 }, pecas = {}, centro = () => cv.clientWidth < 720 ? 578 : 560;
  function peca(n) { // dobra os pixels sem borrar; depois o navegador ajusta ao tamanho da tela
    if (!pecas[n]) {
      const o = pecas[n] = { cv: null }, im = new Image();
      im.onload = () => { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = SALA.w * 2; k.height = SALA.h * 2; x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, k.width, k.height); o.cv = k; desenha(); };
      im.src = `fotos/sala-${n}.png`;
    }
    return pecas[n].cv;
  }
  function ambiente(n, W, H, m) { const k = m / SALA.m, i = peca(n); if (i) c.drawImage(i, W / 2 - centro() * k, H - SALA.h * k, SALA.w * k, SALA.h * k); }

  const prontas = {}; // imagens dos ambientes da casa, carregadas só quando a pessoa escolhe
  function traz(a) {
    const uma = n => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = `fotos/casa-${a.id}-${n}`; });
    return a.pedido ||= Promise.all(['parede.webp', 'frente.webp', 'luz.jpg'].map(uma)).then(([fundo, frente, luz]) => prontas[a.id] = { fundo, frente, luz }, e => { a.pedido = null; throw e; });
  }
  const naCasa = (im, W, H, m) => c.drawImage(im, W / 2 - CASA.w * m / 2, H - CASA.h * m, CASA.w * m, CASA.h * m);

  function desenha(escala) {
    const d = typeof escala === 'number' ? escala : Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight; if (!W || !quadro) return;
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingQuality = 'high';
    const b = caixa(W, H);
    if (sala) { const k = Math.max(W / sala.naturalWidth, H / sala.naturalHeight), w = sala.naturalWidth * k, h = sala.naturalHeight * k; c.drawImage(sala, (W - w) / 2, (H - h) / 2, w, h); }
    else if (casa()) {
      naCasa(prontas[amb.id].fundo, W, H, b.m); const cor = CORES.find(k => k[2] === parede);
      if (cor !== CORES[0]) { c.globalCompositeOperation = 'multiply'; c.fillStyle = cor[1]; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    }
    else { c.fillStyle = CORES.find(k => k[2] === parede)[1]; c.fillRect(0, 0, W, H); ambiente('parede-' + parede, W, H, b.m); }
    const base = c.getTransform(); let u = -b.w / 2;
    if (!vaga || typeof escala === 'number') b.ims.forEach((im, i) => {
      if (!im.naturalWidth) return;
      const poe = k => { c.setTransform(base); c.transform(b.a, b.b, 0, 1, b.cx + (reto() ? 0 : (b.a < 1 ? 1 : -1) * k), b.cy + (reto() ? 0 : k * (b.a < 1 ? SALA.kf : SALA.kl))); };
      const fundura = fundo(b.m); // a lateral da tela aparece na sala
      poe(0); c.save(); c.shadowColor = 'rgb(20 6 30/.45)'; c.shadowBlur = .07 * b.m * d; c.shadowOffsetX = .025 * b.m * d; c.shadowOffsetY = .035 * b.m * d;
      c.fillStyle = "#8d8279"; c.fillRect(u, -b.h / 2, b.ls[i], b.h); c.restore(); c.fillStyle = 'rgb(20 6 30/.3)';
      for (let k = 0; k < fundura; k += .5) { poe(k); c.drawImage(leve(im), u, -b.h / 2, b.ls[i], b.h); c.fillRect(u, -b.h / 2, b.ls[i], b.h); } // borda pintada, como na vitrine
      poe(fundura); c.drawImage(im, u, -b.h / 2, b.ls[i], b.h); u += b.ls[i] + b.vao;
      if (i === b.ims.length - 1 && quadro.situacao === 'vendido') etiqueta(u - b.vao, -b.h / 2, Math.min(b.w, b.h), d);
    });
    c.setTransform(base);
    if (casa()) {
      const P = prontas[amb.id];
      if (!vaga || typeof escala === 'number') { let x = b.cx - b.w / 2; c.save(); c.beginPath(); b.ls.forEach(l => { c.rect(x, b.cy - b.h / 2, l, b.h); x += l + b.vao; }); c.clip(); c.globalCompositeOperation = 'multiply'; naCasa(P.luz, W, H, b.m); c.restore(); }
      naCasa(P.frente, W, H, b.m);
    } else if (!sala) ambiente('frente', W, H, b.m);
  }
  /* etiqueta VENDIDO, no mesmo lugar e tamanho da que vem pendurada no quadro da vitrine (vitrine.js); e: menor lado do quadro */
  function etiqueta(direita, topo, e, d) {
    c.save(); c.translate(direita - e * .235, topo); c.scale(e / 1000, e / 1000);
    c.save(); c.shadowColor = 'rgb(20 6 30/.4)'; c.shadowBlur = .02 * e * d; c.shadowOffsetX = .005 * e * d; c.shadowOffsetY = .01 * e * d;
    c.fillStyle = '#c8102e'; c.beginPath(); [[32, 90], [118, 90], [150, 122], [150, 430], [0, 430], [0, 122]].forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); c.restore();
    c.fillStyle = '#7d0a1c'; c.beginPath(); c.arc(75, 114, 9, 0, 7); c.fill(); c.strokeStyle = '#d3142f'; c.lineWidth = 9; c.beginPath(); c.moveTo(75, 0); c.lineTo(75, 114); c.stroke();
    c.translate(75, 276); c.rotate(Math.PI / 2); c.fillStyle = '#fff'; c.font = '700 64px "Radio Canada Big",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.scale(260 / c.measureText('VENDIDO').width, 1); c.fillText('VENDIDO', 0, 4); c.restore();
  }
  const leves = new WeakMap(); // cópia pequena, só para pintar a lateral sem pesar
  function leve(im) { let k = leves.get(im); if (!k) { k = document.createElement('canvas'); k.height = 300; k.width = Math.max(1, Math.round(300 * im.naturalWidth / im.naturalHeight)); k.getContext('2d').drawImage(im, 0, 0, k.width, k.height); leves.set(im, k); } return k; }
  const fundo = m => reto() ? 0 : Math.max(3, .035 * m);
  /* onde o quadro vai encaixar, em pontos da janela; (dx, dy) leva da parede até a frente da tela */
  function pouso() {
    if (!quadro || !cv.clientWidth) return null; const b = caixa(cv.clientWidth, cv.clientHeight), r = cv.getBoundingClientRect(), f = fundo(b.m), esq = b.a < 1;
    return { id: quadro.id, x: r.left + b.cx, y: r.top + b.cy, h: b.h, a: b.a, b: b.b, dx: (esq ? 1 : -1) * f, dy: f * (esq ? SALA.kf : SALA.kl), pronto: b.ims.every(i => i.naturalWidth) };
  }
  function esvazia(sim) { if (sim !== vaga) { vaga = sim; desenha(); } }
  function move(x, y) { px = Math.min(.98, Math.max(.02, x)); py = Math.min(.98, Math.max(.02, y)); desenha(); }
  /* o quadro começa um palmo acima do sofá */
  function centraliza() {
    if (!quadro) return;
    if (sala) { px = .5; py = .4; }
    else if (casa()) { const H = cv.clientHeight, m = cv.clientWidth / larguraCena(), alt = alturaDe(quadro) / 100 * m; px = .5; py = Math.max(alt / 2 + .03 * m, H - (amb.topo + .16) * m - alt / 2) / H; }
    else { const W = cv.clientWidth, H = cv.clientHeight, m = W / larguraCena(), k = m / SALA.m, alt = alturaDe(quadro) / 100; px = .5 + (SALA.meioSofa - centro()) * k / W; py = Math.max(alt * m / 2 + .16 * m, H - (SALA.h - SALA.topoSofa) * k - .1 * m - alt * m / 2) / H; }
    desenha();
  }
  function escolhe(id) {
    quadro = lista.find(q => q.id === id) || quadro; if (!quadro) return;
    [...$('#escolhaParede').children].forEach((b, i) => b.setAttribute('aria-pressed', lista[i] === quadro));
    mostraNaFileira(); recado();
    cv.setAttribute('aria-label', `Quadro ${quadro.nome} na parede. Use as setas do teclado para mover.`);
    sala ? desenha() : centraliza();
  }
  /* miniaturas numa fileira só: as setas aparecem quando não cabem todas; no toque, basta arrastar */
  const faixa = $('#escolhaParede'), fileira = $('#fileira'), [menos, mais] = fileira.querySelectorAll('.seta');
  function pontas() { const sobra = faixa.scrollWidth - faixa.clientWidth; fileira.classList.toggle('sobra', sobra > 2); menos.disabled = faixa.scrollLeft < 2; mais.disabled = faixa.scrollLeft > sobra - 2; }
  function mostraNaFileira() { const b = faixa.children[lista.indexOf(quadro)]; if (b) faixa.scrollTo({ left: b.offsetLeft - (faixa.clientWidth - b.offsetWidth) / 2, behavior: parado ? 'auto' : 'smooth' }); }
  let alvo = null, folga = 0; // cliques seguidos somam, mesmo com a fileira ainda andando
  const passa = d => { alvo = entre((alvo ?? faixa.scrollLeft) + d * Math.max(64, Math.floor((faixa.clientWidth - 2) / 64) * 64), 0, faixa.scrollWidth - faixa.clientWidth); faixa.scrollTo({ left: alvo, behavior: parado ? 'auto' : 'smooth' }); clearTimeout(folga); folga = setTimeout(() => alvo = null, 700); };
  menos.onclick = () => passa(-1); mais.onclick = () => passa(1); faixa.addEventListener('scroll', pontas, { passive: true }); new ResizeObserver(pontas).observe(faixa);

  let querido = amb;
  function muda(a) { // só troca quando as imagens chegam; até lá fica o ambiente de antes
    querido = a; const poe = () => { if (querido !== a) return; amb = a; if (sala) { URL.revokeObjectURL(sala.src); sala = null; } modo(); centraliza(); };
    if (!a.topo) return poe();
    if (!prontas[a.id]) aviso('Abrindo o ambiente…');
    traz(a).then(poe, () => { if (querido === a) { querido = amb; aviso('Não consegui abrir esse ambiente. Tente de novo.'); } });
  }

  function inicia(l) {
    const id = quadro?.id; lista = l; quadro = null;
    $('#escolhaParede').replaceChildren(...lista.map(q => { const b = miniatura(q); b.onclick = () => { escolhe(q.id); Vitrine.vai(q.id); }; return b; }));
    if (lista.length) { quadro = lista[0]; escolhe(id); escolhe(Vitrine.atual()); }
    pontas();
  }
  CORES.forEach(([n, v, arq]) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.background = v; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', arq === parede);
    b.onclick = () => { parede = arq; [...$('#ajusteCor').children].forEach(o => o.setAttribute('aria-pressed', o === b)); desenha(); };
    $('#ajusteCor').append(b);
  });

  AMBIENTES.forEach(a => {
    const b = document.createElement('button'), im = new Image(240, 144); b.type = 'button'; im.src = `fotos/casa-${a.id}-mini.jpg`; im.alt = ''; im.loading = 'lazy'; b.append(im, a.nome); b.onclick = () => muda(a); $('#ajusteAmbiente').append(b);
  });

  /* arrastar: só quando o toque começa em cima do quadro, para a página continuar rolando */
  let pega = null;
  const ponto = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const dentro = (x, y) => { if (!quadro || vaga) return false; const b = caixa(cv.clientWidth, cv.clientHeight), f = 14, u = (x - b.cx) / b.a; return Math.abs(u) < b.w / 2 + f && Math.abs(y - b.cy - b.b * u) < b.h / 2 + f; };
  cv.addEventListener('touchstart', e => { if (dentro(...ponto(e.touches[0]))) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointerdown', e => { const [x, y] = ponto(e); if (!dentro(x, y)) return; pega = [x / cv.clientWidth - px, y / cv.clientHeight - py]; cv.setPointerCapture(e.pointerId); cv.classList.add('pegou'); });
  cv.addEventListener('pointermove', e => { if (!pega) return; const [x, y] = ponto(e); move(x / cv.clientWidth - pega[0], y / cv.clientHeight - pega[1]); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { pega = null; cv.classList.remove('pegou'); }));
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (d) { e.preventDefault(); move(px + d[0], py + d[1]); } });

  const aviso = t => $('#avisoParede').textContent = t;
  function recado() { aviso((sala ? 'Ajuste a largura da parede para o quadro ficar perto do tamanho real.' : amb.aviso) + (quadro && !quadro.alt ? ' Este quadro está sem medida: o tamanho é só uma ideia.' : '')); }
  function modo() { $('#ajusteLargura').hidden = !sala; $('#ajusteCor').hidden = !!sala; $('#tirar').hidden = !sala; recado(); [...$('#ajusteAmbiente').children].forEach((b, i) => b.setAttribute('aria-pressed', !sala && AMBIENTES[i] === amb)); }
  $('#foto').addEventListener('change', e => {
    const arq = e.target.files[0]; e.target.value = ''; if (!arq) return;
    const im = new Image(), u = URL.createObjectURL(arq);
    im.onload = () => { querido = amb; sala = im; modo(); centraliza(); cv.scrollIntoView({ block: 'center' }); };
    im.onerror = () => { URL.revokeObjectURL(u); aviso('Não consegui abrir essa foto. Tente uma em JPG ou PNG.'); };
    im.src = u;
  });
  $('#largura').addEventListener('input', e => { larguraSala = +e.target.value; $('#larguraValor').textContent = larguraSala.toLocaleString('pt-BR') + ' m'; desenha(); });
  $('#tirar').onclick = () => { URL.revokeObjectURL(sala.src); sala = null; modo(); centraliza(); };
  $('#salvar').onclick = () => {
    desenha(Math.max(2, 1600 / cv.clientWidth));
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${quadro.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-na-parede.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); desenha(); aviso('Imagem salva. Você pode mandar para mim no WhatsApp.'); }, 'image/jpeg', .9);
  };
  let larguraAntes = 0;
  new ResizeObserver(() => { const w = cv.clientWidth; if (w !== larguraAntes) { larguraAntes = w; sala ? desenha() : centraliza(); } }).observe(cv);
  modo();
  return { inicia, escolhe, pouso, esvazia };
})();

Obras.carrega(montaObras);
