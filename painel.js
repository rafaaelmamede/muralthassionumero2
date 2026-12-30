/* Painel das obras: só a conta do Thassio passa daqui (quem garante são as regras do banco). */
const $ = s => document.querySelector(s), ficha = $('#ficha'), campo = ficha.elements;
const SITUACOES = { venda: 'À venda', reservado: 'Reservado', vendido: 'Vendido', mostra: 'Só exposição', oculta: 'Fora do site' };
const opcoes = sel => sel.append(...Object.entries(SITUACOES).map(([v, t]) => new Option(t, v)));
opcoes(campo.situacao);
let banco, obras = [], aberta = null, itens = [], vista = 0, recortando = false, corEscolhida = null, corAuto = true, sujo = false, ocupado = false;
const novoId = () => crypto.randomUUID().replaceAll('-', '');
const erroDe = e => /network|offline|unavailable|Failed to fetch/i.test(e?.code + e?.message) ? 'Sem internet. Tente de novo.' : e?.code === 'permission-denied' ? 'Esta conta não pode mudar as obras.' : 'Não deu certo. Tente de novo.';

/* ---------- entrada ---------- */
function porta(texto, { entrar = false, trocar = false } = {}) { $('#porta').hidden = false; $('#mesa').hidden = true; $('#portaTexto').textContent = texto; $('#entrar').hidden = !entrar; $('#trocar').hidden = !trocar; }
async function conta(c, erro) {
  if (erro) return porta(erroDe(erro), { entrar: true });
  if (!c) return porta('Entre para cuidar das obras do site.', { entrar: true });
  if (!c.dono) return porta(`A conta ${c.nome} não tem acesso.`, { trocar: true });
  try { obras = await banco.lista(); } catch (e) { return porta(erroDe(e), { entrar: true }); }
  $('#porta').hidden = true; $('#mesa').hidden = false; $('#teste').hidden = Obras.modo !== 'teste'; desenhaLista();
}
$('#entrar').onclick = async () => { try { await banco.entra(); } catch (e) { if (!/popup-closed|cancelled-popup/.test(e.code)) porta(/popup-blocked/.test(e.code) ? 'O navegador bloqueou a janela do Google. Libere e tente de novo.' : erroDe(e), { entrar: true }); } };
$('#trocar').onclick = async () => { await banco.sai(); };
$('#sair').onclick = async () => { if (!podeSair()) return; fecha(); await banco.sai(); };

/* ---------- lista ---------- */
const ordenadas = () => obras.sort((a, b) => a.ordem - b.ordem);
function desenhaLista() {
  ordenadas(); $('#vazia').hidden = !!obras.length;
  $('#obras').replaceChildren(...obras.map((o, i) => {
    const li = document.createElement('li'), abre = document.createElement('button'), im = new Image(), txt = document.createElement('span'), n = document.createElement('b'), d = document.createElement('span');
    li.classList.toggle('atual', aberta?.id === o.id); li.classList.toggle('fora', !o.noSite);
    abre.type = 'button'; abre.className = 'abre'; abre.setAttribute('aria-label', `Editar ${o.nome}`); abre.onclick = () => podeSair() && edita(o);
    im.src = o.mini; im.alt = ''; n.textContent = o.nome; d.textContent = [Obras.medida(o), o.preco ? Obras.reais(o.preco) : o.situacao !== 'mostra' && 'Sob consulta'].filter(Boolean).join(', '); txt.append(n, d); abre.append(im, txt);
    const s = document.createElement('select'); opcoes(s); s.value = o.situacao; s.setAttribute('aria-label', `Situação de ${o.nome}`);
    s.onchange = () => grava([[o.id, { situacao: s.value, noSite: s.value !== 'oculta' }]]);
    const move = (dir, nome, seta) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'move'; b.disabled = !obras[i + dir]; b.setAttribute('aria-label', `${nome} ${o.nome}`); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${seta}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`; b.onclick = () => grava([[o.id, { ordem: obras[i + dir].ordem }], [obras[i + dir].id, { ordem: o.ordem }]]); return b; };
    li.append(abre, s, move(-1, 'Subir', 'M6 15l6-6 6 6'), move(1, 'Descer', 'M6 9l6 6 6-6')); return li;
  }));
}
async function grava(varias) {
  if (ocupado) return desenhaLista();
  ocupado = true;
  try {
    await banco.muda(varias); varias.forEach(([id, c]) => Object.assign(obras.find(o => o.id === id), c));
    const c = varias.find(([id, c]) => id === aberta?.id && c.situacao); if (c) { campo.situacao.value = c[1].situacao; mensagem(); }
  } catch (e) { alert(erroDe(e)); }
  ocupado = false; desenhaLista();
}
$('#trazer').onclick = async e => {
  const b = e.currentTarget; if (ocupado) return; ocupado = true; b.disabled = true;
  try {
    for (const [i, q] of QUADROS.entries()) {
      b.textContent = `Trazendo ${i + 1} de ${QUADROS.length}…`;
      const cs = await Promise.all(q.telas.map(f => Fotos.abre(`fotos/${f}.jpg`))), novas = cs.map(c => ({ id: novoId(), dados: Fotos.emTexto(c, 2400, 980000) }));
      const o = { id: novoId(), nome: q.nome, tecnica: q.tecnica, alt: q.alt || null, larg: q.larg || null, preco: null, ano: q.ano || null, unica: !!q.unica, moldura: false, desc: q.desc, situacao: q.situacao, noSite: true, cor: q.cor, corTexto: q.corTexto, ordem: i, telas: novas.map(f => f.id), detalhes: [], mini: Fotos.emTexto(cs[0], 360, 60000) };
      await banco.salva(o, novas); obras.push(o);
    }
  } catch (x) { alert(erroDe(x)); }
  ocupado = false; b.disabled = false; b.textContent = 'Trazer os quadros de antes'; desenhaLista();
};

/* ---------- ficha ---------- */
const podeSair = () => !ocupado && (!sujo || confirm('Sair sem salvar o que você mudou?'));
addEventListener('beforeunload', e => { if (sujo) e.preventDefault(); });
const aviso = (t, erro) => { $('#aviso').textContent = t; $('#aviso').classList.toggle('erro', !!erro); };
const mudou = () => { sujo = true; aviso(''); desarma(); mensagem(); };
function edita(o, mantidos) { // mantidos: as fotos originais desta sessão, para recortar de novo sem perder qualidade
  aberta = o || { id: novoId(), nova: true }; itens = []; vista = 0; recortando = false; sujo = false; corEscolhida = o?.cor || null; corAuto = !o;
  ficha.reset(); ficha.hidden = false; document.body.classList.add('editando'); $('#fichaTitulo').textContent = o ? 'Editar obra' : 'Nova obra'; $('#apagar').hidden = !o; aviso(''); desarma();
  const n = v => v == null ? '' : v.toLocaleString('pt-BR', { useGrouping: false });
  campo.nome.value = o?.nome || ''; campo.alt.value = n(o?.alt); campo.larg.value = n(o?.larg); campo.preco.value = o?.preco == null ? '' : o.preco.toLocaleString('pt-BR', { minimumFractionDigits: o.preco % 1 ? 2 : 0 }); campo.ano.value = o?.ano || '';
  campo.tecnica.value = o ? o.tecnica : 'Acrílica sobre tela'; campo.desc.value = o?.desc || ''; campo.unica.checked = o ? o.unica : true; campo.moldura.checked = !!o?.moldura; campo.situacao.value = o?.situacao || 'venda';
  if (o) {
    itens = mantidos || [...o.telas.map(id => ({ id, tipo: 'tela' })), ...o.detalhes.map(id => ({ id, tipo: 'detalhe' }))];
    itens.filter(it => !it.foto).forEach(async it => { try { it.foto = await Fotos.abre(await banco.foto(it.id)); if (itens.includes(it)) desenhaFotos(); } catch { if (itens.includes(it)) aviso('Uma foto não abriu. Feche e tente de novo.', true); } });
  }
  desenhaFotos(); mensagem(); desenhaLista(); ficha.scrollTop = 0;
}
function fecha() { aberta = null; sujo = false; itens = []; ficha.hidden = true; document.body.classList.remove('editando'); desenhaLista(); }
$('#nova').onclick = () => podeSair() && edita(null);
$('#voltar').onclick = () => podeSair() && fecha();

/* número escrito à brasileira: 1.200,50, 1200 ou 80,5; undefined quando não dá para entender */
function numero(t) {
  t = t.replace(/R\$|\s|cm/gi, ''); if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replaceAll('.', '');
  t = t.replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(t) && +t > 0 ? +t : undefined;
}
const telas = () => itens.filter(i => i.tipo === 'tela'), detalhes = () => itens.filter(i => i.tipo === 'detalhe');
const lida = () => ({ nome: campo.nome.value.trim(), tecnica: campo.tecnica.value.trim(), alt: numero(campo.alt.value), larg: numero(campo.larg.value), preco: numero(campo.preco.value), ano: numero(campo.ano.value), unica: campo.unica.checked, moldura: campo.moldura.checked, desc: campo.desc.value.trim(), situacao: campo.situacao.value, telas: telas().map(i => i.id), detalhes: detalhes().map(i => i.id) });
function mensagem() { const o = lida(); $('#mensagem').textContent = o.nome && o.situacao !== 'oculta' ? 'O comprador envia: “' + Obras.mensagem(o) + '”' : ''; }
ficha.addEventListener('input', e => { if (e.target.name) mudou(); });
ficha.addEventListener('change', e => { if (/^(alt|larg)$/.test(e.target.name)) { telas().forEach(i => { if (i.cantos) i.nova = true; }); desenhaFotos(); } });

/* ---------- fotos ---------- */
const proporcao = () => { const a = numero(campo.alt.value), l = numero(campo.larg.value); return a && l ? l / a : 0; };
const pronta = it => it.cantos ? Fotos.endireita(it.foto, it.cantos, it.tipo === 'tela' && proporcao()) : it.foto;
function pinta(c, foto) { c.width = foto.width; c.height = foto.height; c.getContext('2d').drawImage(foto, 0, 0); }
function desenhaFotos() {
  const it = itens[vista], tem = !!itens.length;
  $('#escolher').hidden = tem; $('#moldura').hidden = !it?.foto; $('#fotos').hidden = !tem;
  if (it?.foto) { const f = recortando ? it.foto : pronta(it); pinta($('#grande'), Fotos.reduz(f, 1000)); $('#moldura').style.setProperty('--r', f.width / f.height); }
  $('#tiras').replaceChildren(...itens.map((o, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', i === vista); b.setAttribute('aria-label', o.tipo === 'tela' ? `Tela ${telas().indexOf(o) + 1}` : `Detalhe ${detalhes().indexOf(o) + 1}`);
    if (o.foto) { b.append(Fotos.reduz(o.foto, 160)); } b.onclick = () => { if (recortando) terminaRecorte(); vista = i; desenhaFotos(); }; return b;
  }));
  $('#tiras').hidden = itens.length < 2;
  $('#recortar').textContent = recortando ? 'Pronto' : 'Recortar o quadro'; $('#recortar').classList.toggle('cheio', recortando); $('#recortar').disabled = !it?.foto;
  $('#tirarFoto').textContent = itens.length > 1 ? 'Tirar esta foto' : 'Trocar a foto';
  ['#tirarFoto', '#maisDetalhe', '#maisTela'].forEach(s => $(s).hidden = recortando);
  $('#maisDetalhe').hidden ||= detalhes().length >= 3; $('#maisTela').hidden ||= telas().length >= 3;
  $('#cantos').hidden = $('#contorno').toggleAttribute('hidden', !recortando); escondeLupa(); if (recortando) desenhaCantos(); desenhaCores();
}
function desenhaCores() {
  const t = telas()[0]; $('#cores').hidden = !t?.foto || recortando; $('#previa').style.background = itens.length && corEscolhida || '';
  if (!t?.foto) return;
  const chave = JSON.stringify(t.cantos || 0); if (t.chave !== chave) { t.chave = chave; t.cores = Fotos.cores(pronta(t)); t.todas = null; if (corAuto) corEscolhida = t.cores[0]; }
  if (!corEscolhida) corEscolhida = t.cores[0]; const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), longe = c => Math.hypot(...rgb(c).map((v, i) => v - rgb(corEscolhida)[i])) > 30;
  const todas = [corEscolhida, ...t.cores.filter(longe)].slice(0, 6);
  if (t.todas?.includes(corEscolhida)) todas.splice(0, todas.length, ...t.todas); t.todas = todas;
  $('#previa').style.background = corEscolhida;
  $('#cores').replaceChildren(...todas.map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', `Fundo ${i + 1}`); b.setAttribute('aria-pressed', c === corEscolhida); b.onclick = () => { corEscolhida = c; corAuto = false; mudou(); desenhaCores(); }; return b; }));
}
async function recebe(e, tipo) {
  const arq = e.target.files[0]; e.target.value = ''; if (!arq) return; const de = aberta;
  aviso('Abrindo a foto…');
  try {
    const foto = await Fotos.deArquivo(arq); if (aberta !== de) return;
    const it = { id: novoId(), tipo, foto, nova: true }; tipo === 'tela' ? itens.splice(telas().length, 0, it) : itens.push(it); vista = itens.indexOf(it); mudou(); desenhaFotos();
    if (Math.max(foto.width, foto.height) < 1800) aviso('Foto pequena. A original do celular, sem passar pelo WhatsApp, fica mais nítida.');
  } catch { aviso('Não consegui abrir essa foto. Tente uma em JPG ou PNG.', true); }
}
$('#arqTela').onchange = $('#arqMais').onchange = e => recebe(e, 'tela'); $('#arqDetalhe').onchange = e => recebe(e, 'detalhe');
$('#tirarFoto').onclick = () => {
  const it = itens[vista]; if (it.tipo === 'tela' && telas().length === 1 && itens.length > 1) return aviso('A obra precisa de uma foto inteira. Tire os detalhes primeiro.', true);
  itens.splice(vista, 1); vista = Math.max(0, vista - 1); if (!telas().length) { corEscolhida = null; corAuto = true; } mudou(); desenhaFotos(); if (!itens.length) $('#arqTela').click();
};

/* recorte: arrastar os quatro cantos até os do quadro */
function terminaRecorte() { recortando = false; const it = itens[vista]; if (it.cantos?.every(([x, y], i) => Math.abs(x - +(i === 1 || i === 2)) + Math.abs(y - +(i > 1)) < .01)) it.cantos = null; }
$('#recortar').onclick = () => {
  const it = itens[vista];
  if (recortando) { terminaRecorte(); aviso(''); } else { recortando = true; it.cantos ||= [[0, 0], [1, 0], [1, 1], [0, 1]]; aviso('Arraste os cantos até os do quadro.'); }
  desenhaFotos();
};
/* lupa: a foto original ampliada em volta do canto, sempre fora de baixo do dedo */
function mostraLupa(it, i) {
  const l = $('#lupa'), g = l.getContext('2d'), r = $('#cantos').getBoundingClientRect(), T = l.width, f = it.foto, naTela = r.width / f.width;
  const amp = Math.min(naTela * 4, Math.max(naTela * 2, 3)) * T / 150, [x, y] = it.cantos[i].map((v, e) => v * (e ? f.height : f.width)), p = ([a, b]) => [(a * f.width - x) * amp + T / 2, (b * f.height - y) * amp + T / 2];
  g.fillStyle = '#14061e'; g.fillRect(0, 0, T, T); g.imageSmoothingQuality = 'high';
  const x0 = Math.max(0, x - T / 2 / amp), y0 = Math.max(0, y - T / 2 / amp), x1 = Math.min(f.width, x + T / 2 / amp), y1 = Math.min(f.height, y + T / 2 / amp);
  if (x1 > x0 && y1 > y0) g.drawImage(f, x0, y0, x1 - x0, y1 - y0, (x0 - x) * amp + T / 2, (y0 - y) * amp + T / 2, (x1 - x0) * amp, (y1 - y0) * amp);
  g.beginPath(); g.moveTo(...p(it.cantos[(i + 3) % 4])); g.lineTo(T / 2, T / 2); g.lineTo(...p(it.cantos[(i + 1) % 4]));
  g.lineWidth = 6; g.strokeStyle = 'rgb(20 6 30/.55)'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
  g.beginPath(); g.arc(T / 2, T / 2, 7, 0, 7); g.lineWidth = 3; g.strokeStyle = '#ad2f63'; g.stroke();
  const cx = r.left + it.cantos[i][0] * r.width, cy = r.top + it.cantos[i][1] * r.height, larg = document.documentElement.clientWidth;
  l.style.left = Math.min(larg - 82, Math.max(82, cx)) - r.left + 'px'; l.style.top = cy + (cy > 195 ? -115 : 115) - r.top + 'px'; l.hidden = false;
}
const escondeLupa = () => $('#lupa').hidden = true;
function desenhaCantos() {
  const it = itens[vista], area = $('#cantos'), pinta = () => { $('#contorno polygon').setAttribute('points', it.cantos.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')); [...area.children].forEach((b, i) => { b.style.left = it.cantos[i][0] * 100 + '%'; b.style.top = it.cantos[i][1] * 100 + '%'; }); };
  const poe = (i, x, y) => { const c = it.cantos.map(p => [...p]); c[i] = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]; if (!Fotos.vale(c)) return; it.cantos = c; it.nova = true; pinta(); mostraLupa(it, i); sujo = true; };
  area.replaceChildren(...['de cima, à esquerda', 'de cima, à direita', 'de baixo, à direita', 'de baixo, à esquerda'].map((nome, i) => {
    const b = document.createElement('button'); let pega = null; b.type = 'button'; b.setAttribute('aria-label', `Canto ${nome}`);
    b.onpointerdown = e => { const r = area.getBoundingClientRect(); pega = [e.clientX - r.left - it.cantos[i][0] * r.width, e.clientY - r.top - it.cantos[i][1] * r.height]; b.setPointerCapture(e.pointerId); mostraLupa(it, i); };
    b.onpointermove = e => { if (!pega) return; const r = area.getBoundingClientRect(); poe(i, (e.clientX - r.left - pega[0]) / r.width, (e.clientY - r.top - pega[1]) / r.height); };
    b.onpointerup = b.onpointercancel = () => { pega = null; escondeLupa(); }; b.onblur = escondeLupa;
    b.onkeydown = e => { const passo = e.shiftKey ? .01 : .001, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); poe(i, it.cantos[i][0] + d[0] * passo, it.cantos[i][1] + d[1] * passo); } };
    return b;
  })); pinta();
}

/* ---------- salvar e apagar ---------- */
function falta(o) {
  if (!telas().length) return ['Escolha a foto do quadro.', $('#arqTela')];
  if (itens.some(i => !i.foto)) return ['Espere as fotos abrirem.'];
  if (!o.nome) return ['Escreva o nome da obra.', campo.nome];
  for (const [k, t] of [['alt', 'a altura'], ['larg', 'a largura']]) { if (o[k] === undefined || o[k] > 1000) return [`Confira ${t}, em centímetros.`, campo[k]]; }
  if (!o.alt !== !o.larg) return ['Preencha a altura e a largura.', o.alt ? campo.larg : campo.alt];
  if (!o.alt && ['venda', 'reservado'].includes(o.situacao)) return ['Para vender, preencha a altura e a largura.', campo.alt];
  const t = telas()[0], foto = Fotos.proporcaoDe(t.foto, t.cantos), dita = o.alt && o.larg / o.alt;
  if (dita && (foto > 1.12 && dita < .9 || foto < .9 && dita > 1.12)) return [`O quadro está ${foto > 1 ? 'deitado' : 'em pé'} na foto. Confira se trocou a altura com a largura.`, campo.alt];
  if (o.preco === undefined || o.preco > 1e7) return ['Confira o preço. Exemplo: 1.200,00.', campo.preco];
  if (o.ano === undefined || o.ano && (o.ano % 1 || o.ano < 1900 || o.ano > 2200)) return ['Confira o ano, com quatro números.', campo.ano];
}
ficha.onsubmit = async e => {
  e.preventDefault(); if (ocupado) return; if (recortando) { terminaRecorte(); desenhaFotos(); }
  const o = lida(), f = falta(o); if (f) { aviso(f[0], true); f[1]?.focus(); return; }
  ocupado = true; $('#salvar').disabled = true; $('#salvar').textContent = 'Salvando…'; await new Promise(r => setTimeout(r, 30));
  try {
    /* foto nova ou recortada ganha outro endereço; a antiga sai no mesmo salvamento */
    const novas = [], finais = itens.map(it => { if (!it.nova) return it.id; const id = novoId(); novas.push({ id, dados: Fotos.emTexto(pronta(it), it.tipo === 'tela' ? 2400 : 1600, it.tipo === 'tela' ? 980000 : 500000) }); return id; });
    const n = telas().length, antes = aberta.nova ? [] : [...aberta.telas, ...aberta.detalhes];
    const obra = { ...o, id: aberta.id, noSite: o.situacao !== 'oculta', cor: corEscolhida, corTexto: Fotos.textoSobre(corEscolhida), ordem: aberta.nova ? Math.min(0, ...obras.map(x => x.ordem)) - 1 : aberta.ordem, telas: finais.slice(0, n), detalhes: finais.slice(n), mini: Fotos.emTexto(pronta(telas()[0]), 360, 60000) };
    await banco.salva(obra, novas, antes.filter(id => !finais.includes(id)));
    obras = [...obras.filter(x => x.id !== obra.id), obra]; ocupado = false; edita(obra, itens.map((it, i) => ({ id: finais[i], tipo: it.tipo, foto: it.foto, cantos: it.cantos }))); const t = telas()[0], torta = obra.alt && Math.abs(Math.log(obra.larg / obra.alt / Fotos.proporcaoDe(t.foto, t.cantos))) > .22;
    aviso((obra.noSite ? 'Salvo. Já está no site.' : 'Salvo, fora do site.') + (torta ? ' As medidas não combinam com a foto; confira.' : ''));
  } catch (x) { console.error(x); aviso(erroDe(x), true); }
  ocupado = false; $('#salvar').disabled = false; $('#salvar').textContent = 'Salvar';
};
let armado = 0;
const desarma = () => { clearTimeout(armado); armado = 0; $('#apagar').textContent = 'Apagar'; };
$('#apagar').onclick = async () => {
  if (ocupado) return;
  if (!armado) { $('#apagar').textContent = 'Apagar de vez?'; armado = setTimeout(desarma, 4000); return; }
  desarma(); ocupado = true;
  try { await banco.apaga(aberta); obras = obras.filter(o => o.id !== aberta.id); ocupado = false; fecha(); } catch (e) { ocupado = false; aviso(erroDe(e), true); }
};

/* ---------- começo ---------- */
if (Obras.modo === 'fixo') porta('O painel ainda não está ligado ao banco das obras.');
else try { banco = await import(Obras.modo === 'teste' ? './banco-teste.js' : './banco-firebase.js'); banco.aoTrocarConta(conta); } catch (e) { console.error(e); porta('Não consegui abrir. Confira a internet e recarregue a página.'); }
