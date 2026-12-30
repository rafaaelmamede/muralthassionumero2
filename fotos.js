/* Fotos do painel: abrir, recortar o quadro pelos quatro cantos, diminuir e sugerir a cor do fundo. */
const Fotos = (() => {
  const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  function reduz(img, max) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = tela(w * k, h * k), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c;
  }
  const abre = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(reduz(i, 4096)); i.onerror = () => erro(new Error('foto')); i.src = src; });
  async function deArquivo(a) { const u = URL.createObjectURL(a); try { return await abre(u); } finally { URL.revokeObjectURL(u); } }

  /* largura ÷ altura do quadro dentro da foto, medida pelos lados do recorte */
  function proporcaoDe(foto, cantos) {
    if (!cantos) return foto.width / foto.height;
    const [a, b, c, d] = cantos.map(([x, y]) => [x * foto.width, y * foto.height]), lado = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    return (lado(a, b) + lado(d, c)) / (lado(a, d) + lado(b, c));
  }
  /* homografia do quadrado unitário para os quatro cantos (em fração da foto), na ordem: cima-esquerda, cima-direita, baixo-direita, baixo-esquerda */
  function endireita(foto, cantos, proporcao) {
    const W = foto.width, H = foto.height, [a, b, c, d] = cantos.map(([x, y]) => [x * (W - 1), y * (H - 1)]);
    const lado = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), larg = (lado(a, b) + lado(d, c)) / 2, alt = (lado(a, d) + lado(b, c)) / 2;
    /* a medida digitada só ajusta o corte quando combina com a foto; nunca espreme a imagem */
    const vista = larg / alt, r = proporcao && Math.abs(Math.log(proporcao / vista)) < .22 ? proporcao : vista, area = larg * alt, h0 = Math.sqrt(area / r), k = Math.min(1, 2400 / Math.max(h0, h0 * r));
    const w = Math.max(1, Math.round(h0 * r * k)), h = Math.max(1, Math.round(h0 * k));
    const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
    const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, j = (dx1 * sy - sx * dy1) / det;
    const m = [b[0] - a[0] + g * b[0], d[0] - a[0] + j * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + j * d[1], a[1]];
    const de = foto.getContext('2d').getImageData(0, 0, W, H).data, saida = tela(w, h), cx = saida.getContext('2d'), im = cx.createImageData(w, h), pa = im.data;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
      const u = (x + .5) / w, v = (y + .5) / h, z = g * u + j * v + 1;
      const X = Math.min(W - 1.001, Math.max(0, (m[0] * u + m[1] * v + m[2]) / z)), Y = Math.min(H - 1.001, Math.max(0, (m[3] * u + m[4] * v + m[5]) / z));
      const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = (y0 * W + x0) * 4, q = p + W * 4;
      for (let n = 0; n < 3; n++) pa[o + n] = (de[p + n] * (1 - fx) + de[p + 4 + n] * fx) * (1 - fy) + (de[q + n] * (1 - fx) + de[q + 4 + n] * fx) * fy;
      pa[o + 3] = 255;
    }
    cx.putImageData(im, 0, 0); return saida;
  }
  /* quadrilátero convexo e com tamanho mínimo */
  const vale = c => c.every((p, i) => { const q = c[(i + 1) % 4], r = c[(i + 2) % 4]; return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > .004; });

  /* JPEG em texto, até "limite" caracteres (o Firestore aceita 1 MB por documento) */
  function emTexto(c, max, limite) {
    for (let lado = max; ; lado *= .9) {
      const p = reduz(c, lado);
      for (const q of [.93, .9, .87, .84]) { const t = p.toDataURL('image/jpeg', q); if (t.length <= limite) return t; }
    }
  }
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const luz = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const textoSobre = h => 1.05 / (luz(h) + .05) > (luz(h) + .05) / (luz('#14061e') + .05) ? '#ffffff' : '#14061e';
  /* cores que mais aparecem, com preferência para as vivas, sem repetir parecidas */
  function cores(c) {
    const p = reduz(c, 70), d = p.getContext('2d').getImageData(0, 0, p.width, p.height).data, grupos = {};
    for (let i = 0; i < d.length; i += 4) {
      const k = [d[i], d[i + 1], d[i + 2]].map(v => v >> 5).join(), g = grupos[k] ||= [0, 0, 0, 0];
      g[0] += d[i]; g[1] += d[i + 1]; g[2] += d[i + 2]; g[3]++;
    }
    const achadas = [];
    Object.values(grupos).map(g => { const m = g.slice(0, 3).map(v => v / g[3]), viva = (Math.max(...m) - Math.min(...m)) / 255; return { m, peso: g[3] ** .6 * (.12 + viva) }; })
      .sort((a, b) => b.peso - a.peso).forEach(({ m }) => { if (achadas.length < 5 && achadas.every(o => Math.hypot(...o.map((v, i) => v - m[i])) > 70)) achadas.push(m); });
    return achadas.map(hex);
  }
  return { reduz, proporcaoDe, abre, deArquivo, endireita, vale, emTexto, cores, textoSobre };
})();
