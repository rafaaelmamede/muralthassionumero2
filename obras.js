/* Obras: de onde vêm (banco, teste ou fixas) e como aparecem em texto. Usado pelo site e pelo painel. */
window.Obras = (() => {
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const teste = local && new URLSearchParams(location.search).has('teste'); // ?teste: banco do navegador, para experimentar
  const modo = FIREBASE && !teste ? 'firebase' : local ? 'teste' : 'fixo';
  const fixas = () => QUADROS.map(q => ({ ...q, fixa: true }));

  /* Leitura pública direto pelo endereço do Firestore: o visitante não baixa a biblioteca do Firebase */
  const base = FIREBASE && `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
  const valor = v => {
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(valor);
    if ('integerValue' in v) return +v.integerValue;
    if ('nullValue' in v) return null;
    return Object.values(v)[0];
  };
  const abre = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, valor(v)]));
  async function pede(caminho, corpo) {
    const r = await fetch(`${base}${caminho}?key=${FIREBASE.apiKey}`, corpo && { method: 'POST', body: JSON.stringify(corpo) });
    if (r.status === 404 && !corpo) return null;
    if (!r.ok) throw new Error('banco ' + r.status);
    return r.json();
  }
  const daNuvem = {
    async publicas(campos) { // campos: só os pedidos, para uma resposta leve
      const [estado, linhas] = await Promise.all([
        campos || pede('/site/estado'),
        pede(':runQuery', { structuredQuery: { ...(campos && { select: { fields: campos.map(fieldPath => ({ fieldPath })) } }), from: [{ collectionId: 'obras' }], where: { fieldFilter: { field: { fieldPath: 'noSite' }, op: 'EQUAL', value: { booleanValue: true } } } } })
      ]);
      if (!estado) return null; // ninguém começou a usar o painel
      return linhas.filter(l => l.document).map(l => ({ ...abre(l.document), id: l.document.name.split('/').pop() }));
    },
    async foto(id) { const d = await pede('/fotos/' + id); if (!d) throw new Error('sem foto'); return abre(d).dados; }
  };
  const fonte = modo === 'firebase' ? Promise.resolve(daNuvem) : modo === 'teste' ? import('./banco-teste.js') : null;

  /* a última lista fica guardada no aparelho: na próxima visita a vitrine abre na hora e só muda se o banco mudou */
  const CHAVE = 'obras-guardadas';
  const guardada = () => { if (modo !== 'firebase') return null; try { const l = JSON.parse(localStorage.getItem(CHAVE)); return l?.length ? l : null; } catch { return null; } };
  const guarda = l => { if (modo === 'firebase') try { l?.length ? localStorage.setItem(CHAVE, JSON.stringify(l)) : localStorage.removeItem(CHAVE); } catch {} };
  const emOrdem = l => l && l.sort((a, b) => a.ordem - b.ordem);
  let pedido = null; const busca = () => pedido ||= fonte.then(f => f.publicas()).then(emOrdem);
  /* chamado no começo da página: já pede a lista e entrega o primeiro quadro (nome e cores) antes de tudo */
  function adianta(pinta) {
    if (!fonte) return; busca().catch(() => {});
    const g = guardada(); if (g) return pinta(g[0]);
    if (modo === 'firebase') daNuvem.publicas(['nome', 'cor', 'corTexto', 'ordem', 'alt', 'larg', 'telas']).then(l => { if (l?.length) pinta(emOrdem(l)[0]); }).catch(() => {});
  }
  /* chama de volta com a lista: a guardada na hora, depois a do banco se for diferente. Sem nenhuma, espera 3 s e mostra as fixas */
  function carrega(mostra) {
    if (!fonte) return mostra(fixas());
    const antes = guardada(); let mostrou = !!antes; if (antes) mostra(antes);
    const espera = setTimeout(() => { if (!mostrou) { mostrou = true; mostra(fixas()); } }, 3000);
    busca().then(l => {
      clearTimeout(espera); guarda(l);
      if (!l) { if (!mostrou || antes) mostra(fixas()); } else if (!antes || JSON.stringify(l) !== JSON.stringify(antes)) mostra(l);
    }).catch(e => { console.warn('Obras do banco indisponíveis:', e.message); clearTimeout(espera); if (!mostrou) mostra(fixas()); });
  }
  const fotos = {};
  const foto = id => fotos[id] ||= fonte.then(f => f.foto(id)).catch(e => { delete fotos[id]; throw e; });

  const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: v % 1 ? 2 : 0 });
  const num = v => v.toLocaleString('pt-BR');
  const medida = o => o.alt && o.larg ? `${num(o.alt)} × ${num(o.larg)} cm${o.telas.length > 1 ? ' cada' : ''}` : '';
  const TELAS = ['', '', 'Duas telas', 'Três telas'];
  const info = o => [[o.tecnica && TELAS[o.telas.length] ? `${TELAS[o.telas.length]}, ${o.tecnica[0].toLowerCase()}${o.tecnica.slice(1)}` : TELAS[o.telas.length] || o.tecnica, medida(o)].filter(Boolean).join(', '), o.unica && 'Peça única', o.moldura && 'Com moldura', o.ano && `Pintado em ${o.ano}`].filter(Boolean).join('. ') + '.';
  const preco = o => ({ vendido: 'Vendido', reservado: 'Reservado', mostra: '' })[o.situacao] ?? (o.preco ? reais(o.preco) : 'Preço sob consulta');
  const botao = o => ({ vendido: 'Quero um parecido', mostra: 'Quero um parecido', reservado: 'Avise se liberar' })[o.situacao] || 'Quero este quadro';
  function mensagem(o) {
    const qual = (o.nome === 'Sem título' ? `o quadro sem título${o.desc && o.desc.length < 90 ? ` (${o.desc.toLowerCase()})` : ''}` : `o quadro ${o.nome}`) + (medida(o) ? `, ${medida(o)}` : '');
    if (o.situacao === 'vendido' || o.situacao === 'mostra') return `Oi, Thassio! Vim pelo site, vi ${qual}, e quero encomendar um parecido.`;
    if (o.situacao === 'reservado') return `Oi, Thassio! Vim pelo site e vi que ${qual}, está reservado. Se ele liberar, você me avisa?`;
    return o.preco ? `Oi, Thassio! Vim pelo site e quero comprar ${qual}, ${reais(o.preco)}. Ele ainda está disponível?`
      : `Oi, Thassio! Vim pelo site e quero ${qual}. Ele ainda está disponível? Qual é o preço?`;
  }
  /* Nome gigante e altura do quadro, calculados juntos: o quadro cobre sempre a base das letras (45% da altura delas; no celular, um quarto).
     Nome comprido quebra em duas linhas só quando, numa linha, a letra ficaria muito pequena. Devolve a altura e o topo do quadro, em pixels */
  function titulo(el, o, W, H, razao) {
    const cel = matchMedia('(max-width:720px)').matches, pai = cel ? { w: .82 * W, y: .19 * H, h: .42 * H } : { w: .46 * W, y: .27 * H, h: .67 * H }; // iguais ao .produto do estilo.css
    razao ||= o.alt && o.larg ? o.telas.length * o.larg / o.alt + (o.telas.length - 1) * .06 : 1;
    const alto = Math.min(pai.h, pai.w / razao) * (.86 + .14 * Math.min(1, (o.alt || 100) / 150)); // os maiores aparecem um pouco maiores
    const meio = pai.y + (pai.h - alto) / 2, maisBaixo = pai.y + pai.h - alto, caixaAlta = o.nome === o.nome.toUpperCase() ? .95 : 1, // maiúsculas parecem maiores: a letra diminui para igualar
      teto = H * (cel ? .2 : .42) * caixaAlta, cabe = cel ? W - 40 : W * .84 * caixaAlta, COBRE = cel ? .18 : .31, BASE = [0, .785, 1.575];
    const escreve = l => { el.replaceChildren(...l.map((t, n) => { const s = document.createElement('span'); s.style.display = 'block'; s.textContent = t + (n < l.length - 1 ? ' ' : ''); return s; })); el.style.lineHeight = l.length > 1 ? .86 : ''; };
    const largura = l => { escreve(l); return el.offsetWidth; };
    el.style.top = ''; const topo0 = parseFloat(getComputedStyle(el).top); el.style.fontSize = '100px'; el.style.right = 'auto'; el.style.width = 'max-content';
    const p = o.nome.split(/\s+/); let linhas = [o.nome], s = Math.min(teto, cabe / largura(linhas) * 100), melhor = null;
    for (let n = 1; n < p.length; n++) { const l = [p.slice(0, n).join(' '), p.slice(n).join(' ')], w = largura(l); if (!melhor || w < melhor.w) melhor = { l, w }; }
    if (melhor && s < teto * .38) { const s2 = Math.min(teto, cabe / melhor.w * 100, (maisBaixo - topo0) / (BASE[2] - COBRE)); if (s2 > s * 1.25) { linhas = melhor.l; s = s2; } }
    escreve(linhas); el.style.right = el.style.width = ''; el.style.fontSize = s + 'px';
    const quer = topo0 + (BASE[linhas.length] - COBRE) * s; let topo = meio;
    if (quer < meio) { const sobe = Math.min((meio - quer) * (cel ? .25 : .5), meio - pai.y); topo = meio - sobe; el.style.top = topo0 + meio - quer - sobe + 'px'; } // nome e quadro se aproximam
    else if (linhas.length > 1) topo = Math.min(quer, maisBaixo);
    return { alto, topo, desce: topo - meio };
  }
  return { modo, adianta, titulo, carrega, foto, medida, info, preco, botao, mensagem, reais };
})();
