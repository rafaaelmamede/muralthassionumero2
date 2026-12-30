/* Vitrine: um quadro por vez. O texto e o fundo passam com passagem.js; o quadro é um objeto 3D com espessura,
   lateral pintada, chassi de madeira e sombra. Sem 3D, ficam as fotos. 1 unidade = 1 pixel da tela.
   Com a rolagem, o quadro sai da vitrine e encaixa na parede da sala (parede.js); voltar desfaz. */
window.Vitrine = (() => {
const lugar = $('#quadros'), topo = $('#topo'), rampa = (t, a, b) => entre((t - a) / (b - a), 0, 1), freia = x => 1 - Math.pow(1 - x, 4), acelera = x => x * x * x;
const FUNDURA = 90; // distância da parede
let T = null, linho, madeira, desliga = () => {}, vaiPara = () => {}, chega = () => {}, ultimo = null;
const suave = x => x * x * (3 - 2 * x), mistura = (a, b, k) => a + (b - a) * k;
const biblioteca = import('./three.module.min.js').then(m => { T = m; linho = new T.MeshStandardMaterial({ color: '#cfc3ac', roughness: 1 }); madeira = new T.MeshStandardMaterial({ color: '#b98a58', roughness: .85 }); return true; }, () => false);

const abre = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const grande = (o, ref) => o.fixa ? abre(`fotos/${ref}.jpg`) : Obras.foto(ref).then(abre, () => null);
const pequena = o => abre(o.fixa ? `fotos/${o.telas[0]}${comMini(o.telas[0]) ? '-m' : ''}.jpg` : o.mini);
/* a caixa da tela: a lateral repete, espelhada, a beirada da pintura, como numa tela de borda pintada */
function caixaTela(w, h, d) {
  const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, mx = d / w, my = d / h;
  for (let k = 0; k < 4; k++) {
    uv.setX(k, 1 - uv.getX(k) * mx); uv.setX(4 + k, (1 - uv.getX(4 + k)) * mx);
    uv.setY(8 + k, 1 - uv.getY(8 + k) * my); uv.setY(12 + k, (1 - uv.getY(12 + k)) * my);
  }
  return g;
}
/* etiqueta VENDIDO pendurada por um cordão na beirada de cima. Mesmas proporções do desenho etiquetaVendido() em app.js,
   em frações do menor lado do quadro: cordão .09, cartão .15 x .34 */
let pecasSelo = null;
function etiqueta(W, H, d) {
  if (!pecasSelo) {
    const k = document.createElement('canvas'), x = k.getContext('2d'), tx = new T.CanvasTexture(k); k.width = 300; k.height = 680; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const pinta = () => { x.clearRect(0, 0, 300, 680); x.save(); x.translate(150, 372); x.rotate(Math.PI / 2); x.fillStyle = '#fff'; x.font = '700 128px "Radio Canada Big",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const l = x.measureText('VENDIDO').width; x.scale(520 / l, 1); x.fillText('VENDIDO', 0, 8); x.restore(); tx.needsUpdate = true; };
    pinta(); document.fonts?.load('700 128px "Radio Canada Big"').then(() => { pinta(); redesenhaTudo(); }, () => {});
    pecasSelo = { papel: new T.MeshStandardMaterial({ color: '#b00c26', roughness: .8 }), fio: new T.MeshStandardMaterial({ color: '#b80d28', roughness: .9 }), furo: new T.MeshBasicMaterial({ color: '#7d0a1c' }), letras: new T.MeshBasicMaterial({ map: tx, transparent: true }) };
  }
  const e = Math.min(W, H), s = new T.Group(), M = pecasSelo, l = e * .15, a = e * .34, topo = -e * .09, c = e * .032, grosso = Math.max(.8, e * .0045);
  const poe = (g, m, x, y, z, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = m !== M.letras && m !== M.furo; s.add(o); return o; };
  const f = new T.Shape(); f.moveTo(-l / 2 + c, topo); f.lineTo(l / 2 - c, topo); f.lineTo(l / 2, topo - c); f.lineTo(l / 2, topo - a); f.lineTo(-l / 2, topo - a); f.lineTo(-l / 2, topo - c); f.closePath();
  poe(new T.ExtrudeGeometry(f, { depth: 2, bevelEnabled: false }), M.papel, 0, 0, 0); poe(new T.PlaneGeometry(l, a), M.letras, 0, topo - a / 2, 2.4); poe(new T.CircleGeometry(e * .009, 20), M.furo, 0, topo - e * .024, 2.3);
  const fio = (de, ate, x = 0, x2 = x, r = grosso) => poe(new T.CylinderGeometry(r, r, Math.hypot(de - ate, x2 - x), 6), M.fio, (x + x2) / 2, (de + ate) / 2, 3, Math.atan2(x2 - x, de - ate));
  fio(0, topo - e * .024);
  const volta = poe(new T.CylinderGeometry(grosso, grosso, d + 8, 6), M.fio, 0, grosso, -d / 2 - 1); volta.rotation.x = Math.PI / 2; // o cordão passa por cima do quadro
  s.position.set(-e * .16, H / 2, d / 2 + 5); s.ang = s.vel = 0; return s;
}
let redesenhaTudo = () => {};
function quadro3d(imgs, H, o, r) {
  const g = new T.Group(), vao = imgs.length > 1 ? H * .06 : 0, ls = imgs.map(i => H * i.naturalWidth / i.naturalHeight), W = ls.reduce((a, b) => a + b, 0) + vao * (ls.length - 1), d = entre(H * 4 / (o.alt || 100), 14, 34); let x = -W / 2;
  imgs.forEach((im, n) => {
    const w = ls[n], tx = new T.Texture(im); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); tx.needsUpdate = true;
    const tinta = new T.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 1.2, roughness: .62 }), t = new T.Mesh(caixaTela(w, H, d), [tinta, tinta, tinta, tinta, tinta, linho]);
    t.castShadow = t.receiveShadow = true; t.position.set(x + w / 2, 0, n * d * .9); x += w + vao;
    const s = Math.min(w, H) * .09, barra = (bw, bh, bx, by) => { const b = new T.Mesh(new T.BoxGeometry(bw, bh, 5), madeira); b.position.set(bx, by, -d / 2 - 2); t.add(b); };
    barra(s, H - 4, -w / 2 + s / 2 + 2, 0); barra(s, H - 4, w / 2 - s / 2 - 2, 0); barra(w - 4, s, 0, H / 2 - s / 2 - 2); barra(w - 4, s, 0, -H / 2 + s / 2 + 2); barra(w - 2 * s, s * .8, 0, 0);
    g.add(t); if (n === imgs.length - 1 && o.situacao === 'vendido') { const s = etiqueta(W, H, d); s.position.x += w / 2; t.add(s); g.selo = s; }
  });
  g.larg = W; g.alto = H; g.prof = d; g.matrixAutoUpdate = false; return g;
}

function monta(lista) {
  desliga(); if (!lista.length) return;
  const id = ultimo, S = document.createElement('div'); S.className = 'vitrine'; S.setAttribute('role', 'group'); S.setAttribute('aria-roledescription', 'carrossel'); S.setAttribute('aria-label', 'Escolha um quadro');
  lista.forEach(o => {
    const c = document.createElement('article'); c.className = 'cena'; c.style.cssText = `--cor:${o.cor};--texto:${o.corTexto};--sobre:${o.corTexto === '#ffffff' ? '#14061e' : '#ffffff'}`;
    c.innerHTML = '<div class="fundo"></div><h2 class="nome" data-prof="1.5" data-ordem="-1" data-sai="190"></h2><button type="button" class="produto" data-prof=".9" aria-haspopup="dialog"></button><div class="info" data-prof="1.2" data-ordem="2"><p></p><p class="preco"></p><div class="acoes"><a class="botao cheio" target="_blank" rel="noopener"></a></div></div>';
    const q = s => c.querySelector(s), z = zap(Obras.mensagem(o)), preco = Obras.preco(o); q('.nome').textContent = o.nome; q('.info p').textContent = Obras.info(o); q('.preco').textContent = preco; q('.preco').hidden = !preco;
    q('.botao.cheio').textContent = Obras.botao(o); q('.botao.cheio').href = z; q('.produto').setAttribute('aria-label', `Ver os detalhes: ${o.nome}${o.desc ? `, ${o.desc}` : ''}`);
    S.append(c);
  });
  const planas = o => o.telas.map(r => imagem(o, r, '45vw')), minis = document.createElement('div'); minis.className = 'minis'; minis.setAttribute('role', 'group'); minis.setAttribute('aria-label', 'Escolher o quadro');
  lista.forEach((o, i) => { const b = miniatura(o); b.onclick = () => v.vai(i); minis.append(b); });
  const painel = document.createElement('div'), todos = Todos.botao(lista); painel.className = 'escolher-obra'; painel.append(minis, ...(todos ? [todos] : [])); S.append(painel); lugar.replaceChildren(S); lugar.style.background = 'none';
  const cenas = [...S.querySelectorAll('.cena')], pecas = lista.map(() => ({ g: null, imgs: null, boa: false })); let atual = 0, vivo = true, redesenha = () => {}, faz = () => {};
  /* só baixa a foto grande do quadro da vez e dos vizinhos */
  function prepara(i) {
    const p = pecas[i = (i + lista.length) % lista.length], o = lista[i]; if (p.pediu) return; p.pediu = true;
    const fotos = planas(o), lugarFoto = cenas[i].querySelector('.produto'); lugarFoto.append(...fotos);
    if (o.situacao === 'vendido') { // sem 3D, a etiqueta vai no canto da foto
      const s = etiquetaVendido(), f = fotos.at(-1), poe = () => { if (!f.offsetWidth) return; s.style.setProperty('--e', Math.min(f.offsetWidth, f.offsetHeight) + 'px'); s.style.setProperty('--d', lugarFoto.clientWidth - f.offsetLeft - f.offsetWidth + 'px'); s.style.top = f.offsetTop + Math.max(0, f.offsetHeight - f.offsetWidth * f.naturalHeight / f.naturalWidth) / 2 + 'px'; };
      lugarFoto.append(s); new ResizeObserver(poe).observe(f);
    }
    if (o.telas.length === 1) pequena(o).then(m => { if (vivo && m && !p.imgs) { p.imgs = [m]; faz(i); redesenha(); } });
    Promise.all(o.telas.map(r => grande(o, r))).then(l => { if (!vivo) return; if (l.some(x => !x)) { p.pediu = false; return; } p.imgs = l; faz(i); redesenha(); });
  }
  S.addEventListener('passagem', e => {
    atual = e.detail.indice; const o = lista[atual]; ultimo = o.id; [...minis.children].forEach((b, i) => { b.setAttribute('aria-pressed', i === atual); b.hidden = !Todos.noGrupo(i, atual, lista.length); });
    const m = minis.children[atual]; minis.scrollTo({ left: m.offsetLeft - minis.clientWidth / 2, top: m.offsetTop - minis.clientHeight / 2, behavior: parado ? 'auto' : 'smooth' });
    S.style.setProperty('--texto', o.corTexto); S.style.setProperty('--sobre', o.corTexto === '#ffffff' ? '#14061e' : '#ffffff'); topo.style.setProperty('--texto', o.corTexto); topo.style.setProperty('--sobre', o.corTexto === '#ffffff' ? '#14061e' : '#ffffff'); $('meta[name=theme-color]').content = o.cor;
    if (naParede(o)) Parede.escolhe(o.id); // o quadro da vitrine é o que vai para a parede
    prepara(atual); setTimeout(() => { if (vivo) { prepara(atual + 1); prepara(atual - 1); } }, 700);
  });
  const v = criarVitrine(S, { modo: 'fusao', borrao: false });
  let px0 = 0; S.addEventListener('pointerdown', e => px0 = e.clientX); S.addEventListener('click', e => {
    if (!e.target.closest('.produto') || e.detail && Math.abs(e.clientX - px0) > 10) return; // arrastar troca de quadro, não abre a ficha
    const i = atual, p = pecas[i], c = cenas[i], G = () => c.classList.contains('tem3d') && p.g;
    Ficha.abre(lista[i], p.imgs, {
      some(sim) { c.classList.toggle('na-ficha', sim); redesenha(); },
      de() {
        const s = S.querySelector('.tela3d')?.getBoundingClientRect(), g = G(); if (g?.pose) return { x: s.left + s.width / 2 + g.pose.x, y: s.top + s.height / 2 - g.pose.y, alto: g.alto * g.pose.s, giro: g.pose.giro };
        const b = (c.querySelector('.produto img') || c.querySelector('.produto')).getBoundingClientRect(), q = c.querySelector('.produto').getBoundingClientRect(); return { x: q.left + q.width / 2, y: b.top + b.height / 2, alto: b.height, giro: 0 };
      }
    });
  });

  /* nome e altura do quadro andam juntos (Obras.titulo) */
  const razaoDe = p => p.imgs && p.imgs.reduce((s, im) => s + im.naturalWidth / im.naturalHeight, 0) + (p.imgs.length - 1) * .06;
  function arruma(i) {
    const p = pecas[i], c = cenas[i], H = S.clientHeight, l = Obras.titulo(c.querySelector('.nome'), lista[i], S.clientWidth, H, razaoDe(p));
    p.y = H / 2 - l.topo - l.alto / 2; c.style.setProperty('--desce', l.desce + 'px'); return l;
  }
  function nomes() { if (S.clientWidth) { cenas.forEach((_, i) => arruma(i)); redesenha(); } }
  const roNomes = new ResizeObserver(nomes); roNomes.observe(S); document.fonts?.ready.then(nomes);
  desliga = () => { vivo = false; roNomes.disconnect(); };
  biblioteca.then(ok => { if (ok && vivo) liga3d(); });

  function liga3d() {
  let r; try { r = new T.WebGLRenderer({ alpha: true, antialias: true }); } catch { return; } // sem 3D, ficam as fotos
  r.domElement.className = 'tela3d'; r.domElement.setAttribute('aria-hidden', 'true'); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; S.append(r.domElement);
  const mundo = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 50, 8000), luz = new T.DirectionalLight('#fff6ea', 2.95), chapa = new T.ShadowMaterial({ opacity: .42 }), parede3 = new T.Mesh(new T.PlaneGeometry(1, 1), chapa);
  parede3.receiveShadow = true; parede3.position.z = -FUNDURA; luz.castShadow = true; luz.shadow.mapSize.set(1024, 1024); luz.shadow.bias = -.0006; luz.shadow.normalBias = 1.5; mundo.add(new T.AmbientLight('#fff', 1.05), luz, luz.target, parede3);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let W = 0, H = 0, perto = 0, alvoPerto = 0, troca = null, naVista = true, pedido = 0;
  faz = i => {
    const p = pecas[i]; if (!p.imgs || !H) return; if (p.g) { mundo.remove(p.g); solta(p.g); }
    const c = cenas[i].querySelector('.produto'), pai = { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }, o = lista[i];
    const { alto } = arruma(i); p.g = quadro3d(p.imgs, alto, o, r); p.x = pai.x + pai.w / 2 - W / 2; mundo.add(p.g); cenas[i].classList.add('tem3d');
  };
  const solta = g => g.traverse(m => { if (!m.isMesh) return; m.geometry.dispose(); if (Array.isArray(m.material)) { m.material[0].map.dispose(); m.material[0].dispose(); } });
  function mede4() {
    W = S.clientWidth; H = S.clientHeight; if (!W) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.setSize(W, H); cam.aspect = W / H; cam.position.z = H / 2 / Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix();
    luz.position.set(-W * .32, H * .62, 900); const s = luz.shadow.camera, m = Math.max(W, H) * .75; s.left = s.bottom = -m; s.right = s.top = m; s.near = 100; s.far = 2600; s.updateProjectionMatrix(); parede3.scale.set(W * 1.6, H * 1.6, 1);
    pecas.forEach((_, i) => faz(i)); pede();
  }
  /* voo: 0 na vitrine, 1 na parede. Enquanto voa, a tela 3D fica presa na janela e a página passa por baixo */
  const tela = r.domElement, secao = $('#parede'), M = new T.Matrix4(), R = new T.Matrix4(), EU = new T.Euler(); let rola = scrollY, voo = 0, antes = 0, pousouEm = 0;
  const viaja = i => !parado && innerHeight >= 560 && !secao.hidden && pecas[i].g && naParede(lista[i]);
  function mede5(agora) {
    const dt = Math.min(.05, (agora - antes) / 1000 || .016); antes = agora; rola = Math.abs(scrollY - rola) < .4 ? scrollY : rola + (scrollY - rola) * (1 - Math.exp(-dt * 11));
    const a = viaja(atual) ? Parede.pouso() : null; if (!a || a.id !== lista[atual].id) { voo = 0; pousouEm = 0; S.classList.remove('voa', 'pousou'); Parede.esvazia(false); return null; }
    const fim = Math.max(200, Math.min(a.y + scrollY - innerHeight * .45, secao.getBoundingClientRect().top + scrollY)); // encaixa antes de o menu "Na sua parede" parar
    voo = entre(rola / fim, 0, 1); a.y += scrollY - Math.max(scrollY, fim); const chegou = voo === 1 && a.pronto;
    if (chegou && !pousouEm) pousouEm = agora; if (!chegou) pousouEm = 0;
    S.classList.toggle('voa', voo > 0); S.classList.toggle('pousou', chegou); Parede.esvazia(!chegou); return a;
  }
  /* põe o quadro no lugar; k leva da perspectiva da vitrine para o desenho inclinado da sala */
  function poe(g, x, y, z, rx, ry, a) {
    let s = 1, k = 0, e = 0;
    if (a) { e = suave(voo); k = suave(rampa(voo, .4, 1)); const f = a.h / g.alto; s = mistura(1, f, e) * (1 + .1 * Math.sin(Math.PI * voo)); x = mistura(x, a.x + a.dx / 2 - W / 2, e); y = mistura(y, H / 2 - a.y - a.dy / 2, e); z *= 1 - e; rx = rx * (1 - e) - .3 * Math.sin(Math.PI * voo); ry = ry * (1 - e) - .45 * Math.sin(Math.PI * voo);
      M.set(mistura(1, a.a, k), 0, a.dx / g.prof / f * k, x, -a.b * k, 1, -a.dy / g.prof / f * k, y, 0, 0, 1 - .97 * k, z, 0, 0, 0, 1);
    } else M.makeTranslation(x, y, z);
    g.children.forEach((t, n) => t.position.z = n * g.prof * .9 * (1 - k)); R.makeRotationFromEuler(EU.set(rx, ry, 0)); g.matrix.copy(M).multiply(R).scale(new T.Vector3(s, s, s)); g.matrixWorldNeedsUpdate = true;
    if (g.selo && !parado) { // pêndulo: o movimento do quadro empurra a etiqueta, e ela volta ao prumo
      const q = g.selo, dt = Math.min(.034, (relogio - (q.t || relogio)) / 1000), p = g.pose; q.t = relogio;
      if (p) q.vel += entre((p.x - x) / W * 5 + (p.giro - ry) * .7, -.3, .3);
      q.vel += (-30 * q.ang - 2.4 * q.vel) * dt; q.ang = entre(q.ang + q.vel * dt, -.45, .45); q.rotation.z = q.ang + Math.sin(relogio / 1300) * .022;
    }
    g.pose = { x, y, s, giro: ry };
  }
  const sombra = i => new T.Color(lista[i].cor).multiplyScalar(.16);
  S.addEventListener('troca', e => { troca = { ...e.detail, t0: performance.now() }; pede(); });
  let relogio = 0;
  function desenha(agora) {
    relogio = agora;
    const t = troca ? agora - troca.t0 : 1e6, balanco = parado ? 0 : Math.sin(agora / 1900) * .055, sobe = parado ? 0 : Math.sin(agora / 1500) * 5;
    mouse.sx += (mouse.x - mouse.sx) * .07; mouse.sy += (mouse.y - mouse.sy) * .07; perto += (alvoPerto - perto) * .12;
    if (troca && t > 1500) troca = null; const alvo = mede5(agora); if (pousouEm && agora - pousouEm > 400) return;
    parede3.position.z = -FUNDURA * (1 - .85 * suave(rampa(voo, .5, 1)));
    pecas.forEach((p, i) => {
      if (!p.g) return; const entra = troca ? i === troca.para : i === atual, sai = troca && i === troca.de; p.g.visible = (entra || !!sai && t < 460 && !parado) && !cenas[i].classList.contains('na-ficha'); if (!p.g.visible) return;
      let x = p.x, z = perto * 70, giro = -.36 + balanco + mouse.sx * .3; const dir = troca?.dir || 1;
      if (sai) { const k = acelera(rampa(t, 0, 440)); x -= dir * k * (W * .5 + p.g.larg); giro -= dir * k * 1.5; }
      else if (troca && !parado) { const k = freia(rampa(t, 140, 1350)); x += dir * (1 - k) * (W * .5 + p.g.larg); giro += dir * (1 - k) * Math.PI * 1.15; z = (1 - k) * 120; } // chega mostrando as costas
      poe(p.g, x, p.y + sobe + (voo && i !== atual ? scrollY : 0), z, mouse.sy * .12, giro, i === atual && voo > 0 ? alvo : null);
    });
    const a = sombra(troca && troca.de >= 0 ? troca.de : atual); if (troca) a.lerp(sombra(troca.para), rampa(t, 90, 450)); chapa.color = a;
    r.render(mundo, cam);
  }
  redesenha = redesenhaTudo = () => pede();
  function pede() { if (!pedido && vivo) pedido = requestAnimationFrame(anda); }
  function anda(agora) { pedido = 0; if (!vivo) return; if (H) desenha(agora); if ((naVista && !pousouEm || rola !== scrollY || pousouEm && agora - pousouEm < 450) && !document.hidden && (!parado || troca) && !cenas[atual].classList.contains('na-ficha')) pede(); } // com a ficha aberta, a vitrine descansa
  S.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = S.getBoundingClientRect(); mouse.x = (e.clientX - b.left) / b.width * 2 - 1; mouse.y = (e.clientY - b.top) / b.height * 2 - 1; alvoPerto = +!!e.target.closest('.produto'); }); // o quadro se aproxima quando o mouse chega nele
  S.addEventListener('pointerleave', () => mouse.x = mouse.y = alvoPerto = 0);
  const io = new IntersectionObserver(e => { naVista = e[0].isIntersecting; if (naVista) pede(); }); io.observe(S); const ro = new ResizeObserver(mede4); ro.observe(S); document.addEventListener('visibilitychange', pede); addEventListener('scroll', pede, { passive: true });
  desliga = () => { vivo = false; roNomes.disconnect(); cancelAnimationFrame(pedido); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', pede); removeEventListener('scroll', pede); Parede.esvazia(false); pecas.forEach(p => p.g && solta(p.g)); r.dispose();  };
  }
  /* entrada do quadro da vez, sem outro para sair (abertura.js) */
  chega = () => {
    if (parado) return;
    cenas[atual].querySelectorAll('[data-prof]').forEach(el => {
      const delay = 140 + 70 * (+el.dataset.ordem || 0), fill = 'backwards';
      el.animate({ translate: [`${S.clientWidth * .3 * el.dataset.prof}px 0`, '0 0'] }, { duration: 900, delay, fill, easing: 'cubic-bezier(.16,1,.3,1)' }); el.animate({ opacity: [0, 1] }, { duration: 160, delay, fill });
    });
    S.dispatchEvent(new CustomEvent('troca', { detail: { de: -1, para: atual, dir: 1 } }));
  };
  vaiPara = id => { const i = lista.findIndex(o => o.id === id); if (i >= 0 && i !== atual) v.vai(i); };
  const j = lista.findIndex(o => o.id === id); if (j > 0) v.vai(j);
}
return { monta, chega: () => chega(), vai: id => vaiPara(id), atual: () => ultimo };
})();
