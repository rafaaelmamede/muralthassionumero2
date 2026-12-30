/* Ver todos: com mais de 12 quadros, o painel da vitrine mostra 10 por vez e este botão abre a galeria:
   uma parede com todos os quadros. Começa com as miniaturas que já vieram na lista. */
window.Todos = (() => {
  const LIMITE = 12, GRUPO = 10, jan = $('#todos'), grade = $('#todosGrade');
  const abreFecha = (de, ate, ms) => acaba(jan.animate({ opacity: [de, ate] }, { duration: parado ? 0 : ms, fill: 'both' }), ms);
  let fechando = false;
  /* A parede: cada quadro na sua proporção e no seu porte (medidas em cm), pendurado pela linha do meio.
     O porte é suavizado: os maiores são maiores, mas o pequeno continua fácil de ver */
  const razao = f => f.naturalWidth ? f.naturalWidth / f.naturalHeight : 0;
  let pecas = [];
  function cartao(o) {
    const b = document.createElement('button'), foto = document.createElement('span'), texto = document.createElement('span'), nome = document.createElement('strong'), preco = document.createElement('span');
    b.type = 'button'; foto.className = 'obra-foto'; texto.className = 'obra-texto'; nome.textContent = o.nome; preco.textContent = Obras.preco(o) || 'Aceita encomenda'; texto.append(nome, preco);
    const fotos = o.telas.map((ref, n) => { const im = n && !o.fixa ? new Image() : imagem(o, ref); im.alt = ''; im.onload = () => arruma(); return im; });
    foto.append(...fotos); if (o.situacao === 'vendido') foto.append(etiquetaVendido());
    b.append(foto, texto); if (o.id === Vitrine.atual()) b.setAttribute('aria-current', 'true');
    b.onclick = async () => { await fecha(); Vitrine.vai(o.id); }; return { o, b, foto, fotos };
  }
  /* a foto grande só é baixada quando o quadro chega perto da tela */
  const olho = new IntersectionObserver(l => l.forEach(e => {
    if (!e.isIntersecting) return; olho.unobserve(e.target); const p = pecas.find(p => p.b === e.target); if (!p) return;
    p.o.telas.forEach(async (ref, n) => { try { const i = new Image(); i.src = p.o.fixa ? `fotos/${ref}.jpg` : await Obras.foto(ref); await i.decode(); p.fotos[n].src = i.src; } catch {} });
  }), { root: jan, rootMargin: '200px' });

  let marcado = 0; const arruma = () => { cancelAnimationFrame(marcado); marcado = requestAnimationFrame(pendura); };
  function pendura() {
    const W = grade.clientWidth; if (!W || !pecas.length) return;
    const cel = W < 640, base = cel ? W * .43 : entre(W * .205, 190, 390), vao = cel ? 26 : entre(W * .055, 44, 110), minimo = cel ? 112 : 150;
    pecas.forEach(p => {
      const n = p.o.telas.length, r = razao(p.fotos[0]) || (p.o.alt && p.o.larg ? p.o.larg / p.o.alt : .8), alt = alturaDe(p.o), junta = n > 1 ? .06 : 0, R = r * n + junta * (n - 1);
      const lado = base * Math.pow(alt * Math.sqrt(R) / 100, .6); let h = lado / Math.sqrt(R), w = h * R; if (w > W) { h *= W / w; w = W; }
      p.w = w; p.h = h; p.l = Math.max(w, minimo);
      p.foto.style.cssText = `width:${w}px;height:${h}px;gap:${h * junta}px;--e:${Math.min(w, h)}px`; p.b.style.width = p.l + 'px';
    });
    /* divide em fileiras na ordem em que o Thassio deixou, procurando a divisão com menos parede vazia, sem quadro sozinho no fim */
    const N = pecas.length, custo = [0], corte = [0];
    for (let b = 1; b <= N; b++) {
      custo[b] = Infinity; let soma = -vao;
      for (let a = b - 1; a >= 0; a--) { soma += vao + pecas[a].l; if (soma > W + 1 && a < b - 1) break; const c = custo[a] + Math.max(0, W - soma) ** 2; if (c < custo[b]) { custo[b] = c; corte[b] = a; } }
    }
    const fileiras = []; for (let b = N; b > 0; b = corte[b]) fileiras.unshift({ l: pecas.slice(corte[b], b) });
    const foco = document.activeElement;
    grade.replaceChildren(...fileiras.map(f => { const d = document.createElement('div'); d.className = 'fila'; d.style.setProperty('--alto', Math.max(...f.l.map(p => p.h)) + 'px'); d.style.gap = vao + 'px'; d.append(...f.l.map(p => p.b)); return d; }));
    if (grade.contains(foco)) foco.focus({ preventScroll: true });
  }
  let larg = 0; new ResizeObserver(() => { if (grade.clientWidth !== larg) { larg = grade.clientWidth; arruma(); } }).observe(grade);
  function abre(lista) {
    const vendido = o => o.situacao === 'vendido'; // vendidos no fim, cada grupo na ordem do painel
    pecas = [...lista.filter(o => !vendido(o)), ...lista.filter(vendido)].map(cartao); grade.replaceChildren();
    jan.showModal(); jan.scrollTop = 0; pendura(); olho.disconnect(); pecas.forEach(p => olho.observe(p.b)); abreFecha(0, 1, 220);
  }
  async function fecha() { if (fechando || !jan.open) return; fechando = true; await abreFecha(1, 0, 160); jan.close(); jan.getAnimations().forEach(a => a.cancel()); fechando = false; }
  jan.addEventListener('cancel', e => { e.preventDefault(); fecha(); });
  $('#todosFechar').onclick = fecha;
  /* onde começa o grupo de miniaturas que contém o quadro i */
  const inicio = (i, n) => n <= LIMITE ? 0 : Math.min(Math.floor(i / GRUPO) * GRUPO, n - GRUPO);
  const noGrupo = (k, i, n) => n <= LIMITE || k >= inicio(i, n) && k < inicio(i, n) + GRUPO;
  function botao(lista) {
    if (lista.length <= LIMITE) return null;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'botao ver-obras'; b.setAttribute('aria-haspopup', 'dialog'); b.textContent = `Ver todos (${lista.length})`; b.onclick = () => abre(lista); return b;
  }
  return { botao, noGrupo };
})();
