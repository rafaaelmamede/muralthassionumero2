/* Ficha da obra: ao clicar no quadro, ele sai da parede, vem para a frente e um card branco abre atrás dele.
   de(): onde o quadro está na vitrine, { x, y, alto, giro }; some(sim): esconde o quadro da vitrine enquanto a ficha usa ele. */
window.Ficha = (() => {
  const jan = $('#ficha'), fundo = $('#fichaFundo'), folha = $('#folha'), foto = $('#fichaFoto'), det = $('#fichaDetalhes'), fecharX = $('#fichaFechar');
  const SAI = 'cubic-bezier(.3,0,.2,1)', POUSA = 'cubic-bezier(.2,.9,.25,1)'; let volta = null, ocupada = false, pediu = false, vez = 0;
  const roda = (el, q, op) => acaba(el.animate(q, { fill: 'both', ...op }), op.duration + (op.delay || 0));
  new ResizeObserver(() => { folha.style.setProperty('--h', foto.offsetHeight + 'px'); foto.style.setProperty('--e', Math.min(foto.offsetWidth, foto.offsetHeight) + 'px'); }).observe(foto);

  const SITUACAO = { venda: 'Disponível', reservado: 'Reservado', vendido: 'Vendido', mostra: 'Aceita encomenda' };
  function preenche(o, imgs) {
    $('#fichaNome').textContent = o.nome; $('#fichaDesc').textContent = o.desc || ''; $('#fichaDesc').hidden = !o.desc;
    const preco = !/^(vendido|reservado|mostra)$/.test(o.situacao) && Obras.preco(o); $('#fichaPreco').textContent = preco || ''; $('#fichaPreco').hidden = !preco;
    const linhas = [['Técnica', o.tecnica], ['Tamanho', Obras.medida(o)], ['Conjunto', o.telas.length > 1 && `${o.telas.length} telas`], ['Ano', o.ano], ['Exemplar', o.unica && 'Peça única'], ['Moldura', o.moldura && 'Com moldura'], ['Situação', SITUACAO[o.situacao]]].filter(l => l[1]);
    $('#fichaDados').replaceChildren(...linhas.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
    const z = $('#fichaZap'); z.textContent = Obras.botao(o); z.href = zap(Obras.mensagem(o));
    const inteira = () => imgs ? imgs.map(i => { const n = new Image(); n.src = i.src; return n; }) : o.telas.map(r => imagem(o, r, '80vw'));
    const mostra = l => { l.forEach(i => { i.alt = `Quadro ${o.nome}`; i.draggable = false; }); foto.classList.toggle('par', l.length > 1); foto.replaceChildren(...l, ...(o.situacao === 'vendido' ? [etiqueta ||= etiquetaVendido()] : [])); }; let etiqueta = null;
    vez++; mostra(inteira());
    /* a foto nova só entra depois de carregada: a de antes não some no meio */
    async function troca(ref) {
      const id = ++vez; if (!ref) return mostra(inteira());
      try { const i = new Image(); i.src = o.fixa ? `fotos/${ref}.jpg` : await Obras.foto(ref); await i.decode(); if (id === vez) mostra([i]); } catch {}
    }
    const vistas = o.detalhes?.length ? [null, ...o.detalhes] : []; det.hidden = !vistas.length;
    det.replaceChildren(...vistas.map((ref, n) => {
      const b = miniatura(o, ref || o.telas[0]); b.setAttribute('aria-label', n ? `Detalhe ${n}` : 'Obra inteira'); b.setAttribute('aria-pressed', !n);
      b.onclick = () => { [...det.children].forEach(x => x.setAttribute('aria-pressed', x === b)); troca(ref); }; return b;
    }));
  }
  /* transformação que põe a foto da ficha em cima do quadro da vitrine */
  function naVitrine() {
    const a = volta.de(), b = foto.getBoundingClientRect(), dx = a.x - b.left - b.width / 2, dy = a.y - b.top - b.height / 2;
    const em = (k, giro, s) => ({ transform: `translate(${dx * k}px,${dy * k}px) perspective(1500px) rotateY(${giro}rad) scale(${s})` });
    return { em, dx, dy, ini: em(1, a.giro, a.alto / b.height) };
  }
  async function abre(o, imgs, origem) {
    if (jan.open || ocupada) return; ocupada = true; volta = origem; preenche(o, imgs); jan.style.visibility = 'hidden'; jan.showModal(); jan.scrollTop = 0;
    await Promise.race([Promise.all([...foto.querySelectorAll('img')].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 500))]);
    folha.style.setProperty('--h', foto.offsetHeight + 'px'); jan.style.visibility = '';
    if (parado) await roda(jan, { opacity: [0, 1] }, { duration: 150 });
    else {
      const m = naVitrine(); origem.some(true);
      roda(fundo, { opacity: [0, 1] }, { duration: 420 }); roda(fecharX, { opacity: [0, 1] }, { duration: 250, delay: 600 });
      await Promise.all([
        roda(foto, [{ ...m.ini, easing: SAI }, { ...m.em(.3, .1, 1.18), offset: .48, easing: POUSA }, m.em(0, 0, 1)], { duration: 950 }),
        roda(folha, [{ opacity: 0, transform: `translate(${m.dx * .5}px,${m.dy * .3}px) perspective(1500px) translateZ(-900px) rotateX(24deg)`, easing: SAI }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'translate(0px,0px) perspective(1500px) translateZ(70px) rotateX(-2deg)', offset: .66, easing: 'ease-out' }, { opacity: 1, transform: 'translate(0px,0px) perspective(1500px) translateZ(0px) rotateX(0deg)' }], { duration: 800, delay: 200 })
      ]);
    }
    limpa(); ocupada = false; if (pediu) fecha();
  }
  const limpa = () => [jan, fundo, foto, folha, fecharX].forEach(e => e.getAnimations().forEach(a => a.cancel()));
  async function fecha() {
    if (!jan.open) return; if (ocupada) { pediu = true; return; } ocupada = true;
    if (parado) await roda(jan, { opacity: [1, 0] }, { duration: 120 });
    else {
      if (det.firstElementChild?.getAttribute('aria-pressed') === 'false') { det.firstElementChild.click(); await Promise.all([...foto.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); }
      const m = naVitrine();
      await Promise.all([
        roda(folha, [{ opacity: 1, transform: 'perspective(1500px) translateZ(0px)' }, { opacity: 0, transform: 'perspective(1500px) translateZ(-700px)' }], { duration: 300, easing: 'ease-in' }), roda(fecharX, { opacity: [1, 0] }, { duration: 120 }),
        roda(fundo, { opacity: [1, 0] }, { duration: 460 }), roda(foto, [m.em(0, 0, 1), m.ini], { duration: 520, easing: SAI })
      ]);
    }
    jan.close();
  }
  jan.addEventListener('close', () => { limpa(); volta?.some(false); volta = null; ocupada = pediu = false; });
  jan.addEventListener('cancel', e => { e.preventDefault(); fecha(); });
  jan.addEventListener('click', e => { if (!e.target.closest('#folha,#fichaFoto,#fichaFechar')) fecha(); });
  fecharX.onclick = fecha;
  return { abre };
})();
