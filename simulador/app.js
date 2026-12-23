'use strict';
/* Página do simulador: desenha a pista e o robô, controla a execução e mostra a tela, a luz, o som,
   os sensores, os motores, as variáveis e a linha do programa que está rodando.
   O programa vem de programa.js, gerado por simular.py. Na demonstração da página do projeto
   (ferramentas/publicar_simulador.py) o programa.js traz uma lista de exemplos; com mais de um,
   aparece o seletor. */
(function () {
const EST = globalThis.EST;
const DT = 0.002;                 // passo da simulação (s)
const MAX_PASSOS = 2500;          // passos por quadro de animação, no máximo
const MARGEM = 8;                 // cm de mesa em volta da pista
const LUPA = 3;                   // aumento da lupa
const CHAVE = 'est-simulador-v1';
const CORES_SENSOR = {1: '#2f8cff', 2: '#ff8a1f', 3: '#18b07a', 4: '#b27cff'};     // as do tema claro (--s1...)
const NOMES_LUZ = ['azul', 'roxo', 'vermelho'];
const MINHA = 'minha';            // id da pista que o aluno desenha (fica guardada no navegador)
const MINHA_OBR = 'obr-minha';    // id da arena da OBR que o aluno monta com ladrilhos (também fica guardada)
const SORTEADA = 'obr-sorteada';  // id da arena da OBR sorteada (obr.js, sortear): guarda só o número dela
const GRADE = 5;                  // cm: as pontas das linhas desenhadas grudam nesta grade
const CAIXA = 10;                 // cm: lado da caixa que o editor coloca
const MAX_ITENS = 500;            // linhas, quadrados ou caixas guardados na "Minha pista", no máximo

const COR_VERDE = `rgb(${EST.VERDE.slice(0, 3).map(v => Math.round(v * 255)).join(', ')})`;     // a mesma cor que o sensor vê

const $ = id => document.getElementById(id);
// dentro da página de programar (que deixa o programa em window.ESTPROGRAMA), a barra dela já diz o programa
try { if (window.parent !== window && window.parent.ESTPROGRAMA) document.documentElement.classList.add('embutido'); }
catch (e) { /* outra origem: página sozinha */ }
/* As opções do professor (liberar e zerar os desafios) só aparecem com ?professor no endereço, daqui ou da página de
   programar: no menu de todo mundo, o aluno liberava tudo ou apagava o próprio progresso sem querer. */
const enderecoDaPagina = document.documentElement.classList.contains('embutido') ? window.parent.location : window.location;
document.documentElement.classList.toggle('professor', new URLSearchParams(enderecoDaPagina.search).has('professor'));
const copia = o => JSON.parse(JSON.stringify(o));
const num = (v, casas = 1) => v.toLocaleString('pt-BR', {minimumFractionDigits: casas, maximumFractionDigits: casas});

// ---------------------------------------------------------------- o que fica guardado no navegador

function lerSalvo() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; }
}
const salvo = lerSalvo();
salvo.largadas = salvo.largadas || {};
salvo.caixas = salvo.caixas || {};
salvo.paradas = salvo.paradas && typeof salvo.paradas === 'object' ? salvo.paradas : {};
salvo.desafios = salvo.desafios && typeof salvo.desafios === 'object' ? salvo.desafios : {};     // id -> {feito, tempo}
let semGuardar = false;           // o navegador não deixou guardar: tudo vale só até fechar a página
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(salvo)); semGuardar = false; } catch (e) { semGuardar = true; }
}

// copia de 'origem' só os valores com o mesmo tipo do padrão
function mesclar(destino, origem) {
  for (const [k, v] of Object.entries(origem || {})) {
    if (!(k in destino)) continue;
    if (destino[k] && typeof destino[k] === 'object') { if (v && typeof v === 'object') mesclar(destino[k], v); }
    else if (typeof v === typeof destino[k] && (typeof v !== 'number' || Number.isFinite(v))) destino[k] = v;
  }
  return destino;
}

// ---------------------------------------------------------------- programa

// window.PROGRAMA: um programa (simular.py); window.PROGRAMAS: uma lista (a demonstração)
const PROGRAMAS = Array.isArray(globalThis.PROGRAMAS) ? globalThis.PROGRAMAS
  : globalThis.PROGRAMA ? [globalThis.PROGRAMA] : [];
let P = null, codigo = null, erroCarga = null, marcas = [], usaToque = false, usaBotoes = false;
let linhasComCodigo = new Set();     // linhas do arquivo do aluno que viraram blocos (podem ter ponto de parada)

function lerPrograma(dados) {
  P = dados || null;
  codigo = null; erroCarga = null; marcas = []; usaToque = false; usaBotoes = false;
  linhasComCodigo = new Set();
  if (!P) return;
  try {
    codigo = new Uint8Array(P.bytes.match(/../g).map(h => parseInt(h, 16)));
    const lista = EST.instrucoes(codigo);
    marcas = lista.filter(i => i.op === 0x48).map(i => i.pc);
    usaToque = lista.some(i => i.op === 0x30 && codigo[i.pc + 6] === 0x07);
    usaBotoes = lista.some(i => i.op === 0x32 && codigo[i.pc + 1] === 3);
    if (!P.linhas || P.linhas.length !== marcas.length) marcas = [];     // sem linhas: só não destaca
    if (marcas.length) linhasComCodigo = new Set(P.linhas.filter(n => n > 0));
  } catch (e) {
    erroCarga = e;
  }
}

// o endereço guarda o exemplo escolhido (simulador/#11_seguidor_dois_sensores), para recarregar e para links
const chaveDe = p => String(p.nome || '').replace(/\.py$/, '');
function exemploDoEndereco() {
  let h = '';
  try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* endereço estranho: nenhum */ }
  return PROGRAMAS.findIndex(p => chaveDe(p) === h);
}
function rotulo(p) {
  const n = /^(\d+)_/.exec(p.nome || '');
  return p.titulo ? (n ? `${n[1]}. ${p.titulo}` : p.titulo) : p.nome;
}

let exemplo = exemploDoEndereco();
if (exemplo < 0) exemplo = Math.max(0, PROGRAMAS.findIndex(p => p.inicial));     // sem #: o que abre primeiro
lerPrograma(PROGRAMAS[exemplo]);

function linhaDoPc(pc) {
  let lo = 0, hi = marcas.length - 1, r = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (marcas[m] <= pc) { r = m; lo = m + 1; } else hi = m - 1;
  }
  return r >= 0 ? P.linhas[r] || 0 : 0;
}

// ---------------------------------------------------------------- passo a passo e pontos de parada

let passoAPasso = false;          // "Próxima linha": pausa quando o programa chegar numa linha
let paradas = new Set();          // linhas com ponto de parada
let motivoParada = null;          // {linha, tipo: 'passo' | 'parada'}: por que a execução pausou sozinha

/* A VM chama no início de cada bloco; true = pausar ali (antes do bloco fazer alguma coisa).
   Blocos seguidos da mesma linha (painel, melodia...) contam como um só: pausa quando a thread chega numa
   linha nova ou volta para o começo da mesma linha (a volta seguinte de um laço). */
function aoBloco(pc, th) {
  const n = linhaDoPc(pc);
  const continua = n === th.linhaAnterior && pc > th.blocoAnterior;
  th.linhaAnterior = n;
  th.blocoAnterior = pc;
  if (!n || continua || !(passoAPasso || paradas.has(n))) return false;
  motivoParada = {linha: n, tipo: passoAPasso ? 'passo' : 'parada'};
  passoAPasso = false;
  return true;
}

function novaVM() {
  const v = codigo && !erroCarga ? new EST.VM(codigo, robo) : null;
  if (v) v.aoBloco = aoBloco;
  return v;
}

function carregarParadas() {
  const lista = P && salvo.paradas[chaveDe(P)];
  paradas = new Set(Array.isArray(lista) ? lista.filter(n => linhasComCodigo.has(n)) : []);
}

function alternarParada(n) {
  if (!linhasComCodigo.has(n)) return;
  if (paradas.has(n)) paradas.delete(n); else paradas.add(n);
  const el = $('fonte').children[n - 1], nl = el && el.querySelector('.nl');
  if (nl) { nl.classList.toggle('parada', paradas.has(n)); nl.setAttribute('aria-pressed', String(paradas.has(n))); }
  if (paradas.size) salvo.paradas[chaveDe(P)] = [...paradas].sort((a, b) => a - b);
  else delete salvo.paradas[chaveDe(P)];
  salvar();
}

// ---------------------------------------------------------------- pista, robô e VM

// largada da "Minha pista": no começo da primeira linha desenhada, virado para o lado dela
function largadaPadrao(p) {
  const t = p.linhas[0];
  if (!t) return {x: p.largura / 2, y: p.altura / 2, ang: 0};
  const [x1, y1, x2, y2] = t.seg, L = Math.hypot(x2 - x1, y2 - y1), d = Math.min(5, L / 2);
  return {x: x1 + (x2 - x1) / L * d, y: y1 + (y2 - y1) / L * d, ang: Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI};
}

// a "Minha pista" guardada: {largura, altura, linhas: [[x1, y1, x2, y2]], verdes: [[x, y]], caixas: [[x, y]]}
function pistaMinha() {
  const m = salvo.minha && typeof salvo.minha === 'object' ? salvo.minha : {};
  const medida = (v, min, max, padrao) => Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : padrao;
  const lista = (v, n) => (Array.isArray(v) ? v : [])
    .filter(a => Array.isArray(a) && a.length === n && a.every(Number.isFinite)).slice(0, MAX_ITENS);
  const Q = EST.QUADRADO_VERDE;
  const p = {
    id: MINHA, nome: 'Minha pista', largura: medida(m.largura, 60, 400, 200), altura: medida(m.altura, 60, 300, 150),
    linhas: lista(m.linhas, 4).map(s => ({seg: s.slice()})),
    verdes: lista(m.verdes, 2).map(([x, y]) => ({x, y, w: Q, h: Q})),
    caixas: lista(m.caixas, 2).map(([x, y]) => ({x, y, w: CAIXA, h: CAIXA})),
    paredes: [],
  };
  p.largada = largadaPadrao(p);
  return p;
}

// número da arena sorteada (guardado): a mesma semente dá a mesma arena em qualquer computador
const sementeOBR = () => (Number.isInteger(salvo.sementeOBR) && salvo.sementeOBR >= 1 && salvo.sementeOBR <= 9999
  ? salvo.sementeOBR : (salvo.sementeOBR = 1 + Math.floor(Math.random() * 9999)));

// arena da OBR (obr.js): uma das prontas, a sorteada ou a "Minha arena OBR" guardada no navegador
function pistaOBR(id) {
  if (id === SORTEADA) {
    const n = sementeOBR();
    const p = EST.OBR.montar(EST.OBR.sortear(n), SORTEADA, `Arena OBR sorteada nº ${n}`);
    p.dica = `Arena sorteada nº ${n}: interseções, verdes, gap, obstáculo e beco em lugares que mudam a cada sorteio, ` +
             'para o programa funcionar em qualquer pista, como no percurso da prova. Para a turma toda correr na mesma ' +
             'arena, todos digitam o mesmo número.';
    p.obr.erros = [];
    return p;
  }
  if (id === MINHA_OBR) {
    const arena = EST.OBR.arenaGuardada(salvo.arenaOBR);
    const p = EST.OBR.montar(arena, MINHA_OBR, 'Minha arena OBR (ladrilhos)');
    p.obr.erros = arena.percurso.length ? EST.OBR.conferir(arena) : [];
    return p;
  }
  const a = EST.OBR.ARENAS.find(q => q.id === id);
  const p = EST.OBR.montar(a.arena, a.id, a.nome);
  p.dica = a.dica;
  p.obr.erros = [];
  return p;
}
const ehOBR = id => id === MINHA_OBR || id === SORTEADA || EST.OBR.ARENAS.some(a => a.id === id);

function montarPista(id) {
  if (id === MINHA) return pistaMinha();
  if (ehOBR(id)) return pistaOBR(id);
  const base = EST.PISTAS.find(p => p.id === id) || EST.PISTAS[0];
  const pista = EST.copiaPista(base);
  const caixas = salvo.caixas[pista.id];
  if (Array.isArray(caixas) && caixas.length === pista.caixas.length) {
    caixas.forEach((c, i) => { if (Number.isFinite(c.x) && Number.isFinite(c.y)) Object.assign(pista.caixas[i], {x: c.x, y: c.y}); });
  }
  return pista;
}

let desafio = null, prova = null;     // desafio escolhido e a tentativa em andamento (ver "trilha de desafios")
let placar = null;                    // rodada da OBR em andamento (ver "arena da OBR")
let editandoOBR = false, escolhidoOBR = -1;     // montando a "Minha arena OBR" e o ladrilho escolhido nela
let pista = montarPista((P && P.pista) || salvo.pista);     // o exemplo da demonstração já diz a pista
const PISTA_DO_COMECO = salvo.pista;     // a pista de um extra só existe depois que o extra abre
// programa do VS Code (simular.py): as medidas do calibracao.py valem por cima das guardadas na página, porque o
// programa foi compilado com elas (o andar_cm vira graus com aquela roda)
const robo = new EST.Robo(mesclar(mesclar(copia(EST.ROBO_PADRAO), salvo.robo), P && P.robo), pista);
// as medidas do aluno; num desafio com robô próprio (giroscópio, derrapagem), o robô usa uma cópia com as do desafio
const configDoAluno = robo.config;
function aplicarRoboDoDesafio() {
  const extra = EST.EXTRAS[pista.id];       // uma pista dos extras também pode trazer o próprio robô
  robo.config = desafio && desafio.robo ? EST.roboDoDesafio(desafio, configDoAluno)
    : extra && extra.robo ? EST.roboDoDesafio(extra, configDoAluno) : configDoAluno;
  robo.cache.clear();
  montarMedidas();
}
let vm = novaVM();

function largada() {
  if (desafio) return desafio.largada;              // no desafio o robô sempre sai da largada dele
  if (pista.obr) return pista.largada;              // na arena da OBR, do ladrilho de partida
  const l = salvo.largadas[pista.id];
  return l && Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.ang) ? l : pista.largada;
}

let estado = vm ? 'pronto' : 'sem';      // sem | pronto | rodando | pausado | terminou | erro
let tSim = 0, tFim = 0, acumulado = 0, velocidade = 1;
let somAte = -1, somTexto = '';

// ---------------------------------------------------------------- som

let audio = null;
const osciladores = new Set();
function prepararAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tocar(freq, dur, vol) {
  if (!audio || !$('somLigado').checked) return;
  const real = dur / velocidade, agora = audio.currentTime;
  const o = audio.createOscillator(), g = audio.createGain();
  const v = 0.12 * Math.max(0, Math.min(100, Number.isFinite(vol) ? vol : 100)) / 100;
  o.type = 'square';
  o.frequency.value = Math.max(20, Math.min(12000, Number.isFinite(freq) ? freq : 440));
  g.gain.setValueAtTime(v, agora);
  g.gain.setValueAtTime(v, agora + Math.max(0, real - 0.01));
  g.gain.linearRampToValueAtTime(0, agora + real);
  o.connect(g).connect(audio.destination);
  o.start(agora);
  o.stop(agora + real + 0.02);
  osciladores.add(o);
  o.onended = () => osciladores.delete(o);
}
function silenciar() {
  for (const o of osciladores) { try { o.stop(); } catch (e) { /* já parou */ } }
  osciladores.clear();
}
let sonsTocados = 0;              // sons que o programa começou desde o Reiniciar (o desafio surpresa conta os bips)
robo.aoEvento = e => {
  if (e.tipo === 'som') {
    sonsTocados++;
    somAte = e.t + e.dur;
    somTexto = `♪ ${Math.round(e.freq)} Hz`;
    tocar(e.freq, e.dur, e.vol);
  }
};

// ---------------------------------------------------------------- execução

function colocarNaLargada() {
  const l = largada();
  robo.colocar(l.x, l.y, l.ang);
  robo.rastro = [[robo.x, robo.y]];
}

function reiniciar() {
  silenciar();
  robo.reiniciar();
  colocarNaLargada();
  if (vm) vm.reiniciar();
  tSim = 0; tFim = 0; acumulado = 0; somAte = -1; sonsTocados = 0;
  const extra = EST.EXTRAS[pista.id];
  if (extra && extra.reiniciar) extra.reiniciar(robo);
  registro.limpar();
  apontado = null;
  passoAPasso = false; motivoParada = null;
  estado = vm ? 'pronto' : 'sem';
  novaProva();
  placar = pista.obr && !editandoOBR && pista.obr.arena.percurso.length >= 2 && !pista.obr.erros.length
    ? new EST.OBR.Placar(pista) : null;
  desenharLcd(true);
  atualizarTudo();
}

// o desafio (ou a rodada da OBR) já teve resultado: Executar começa outra tentativa
const acabou = () => !!((prova && prova.resultado) || (placar && placar.fim));

/* Na página de programar: o programa do editor mudou, e este aqui é o de antes. Rodar é com o Testar dela, que traz o novo. */
function testarNaPagina() {
  if (!document.documentElement.classList.contains('antigo')) return false;
  try { window.parent.ESTTestar(); return true; } catch (e) { return false; }
}

function executarOuPausar() {
  if (testarNaPagina() || !vm) return;
  if (estado === 'rodando') {
    estado = 'pausado';
    passoAPasso = false; motivoParada = null;
    if (audio) audio.suspend();
  } else {
    if (estado === 'terminou' || estado === 'erro' || acabou()) reiniciar();
    prepararAudio();
    estado = 'rodando';
    motivoParada = null;
  }
  atualizarTudo();
}

// executa até o programa chegar numa linha (a próxima, ou a mesma de novo num laço) e pausa
function proximaLinha() {
  if (testarNaPagina() || !vm || !marcas.length) return;
  if (estado !== 'pausado') mostrarAba('programa');
  if (estado === 'terminou' || estado === 'erro' || acabou()) reiniciar();
  passoAPasso = true;
  motivoParada = null;
  if (estado !== 'rodando') { prepararAudio(); estado = 'rodando'; }
  atualizarTudo();
}

function passo() {
  if (estado === 'rodando') {
    vm.executar(tSim, DT);
    if (vm.parada) {                // "Próxima linha" ou ponto de parada
      estado = 'pausado';
      if (audio) audio.suspend();
      atualizarTudo();
    } else if (vm.erro) {
      estado = 'erro';
      tFim = tSim;
      robo.fim();
      atualizarTudo();
    } else if (vm.terminou) {
      estado = 'terminou';
      tFim = tSim + DT;
      atualizarTudo();
    }
  }
  robo.avancar(DT, tSim + DT, arraste !== null && (arraste.tipo === 'mover' || arraste.tipo === 'girar'));
  const extra = EST.EXTRAS[pista.id];
  if (extra && extra.passo) extra.passo(robo, DT, tSim);
  tSim += DT;
  if (estado === 'rodando') anotarSensores();
  if (soltarPendente && tSim >= soltarPendente.t) { const f = soltarPendente.soltar; soltarPendente = null; f(); }
  if (estado !== 'rodando' && estado !== 'terminou') return;
  if ((prova && !prova.resultado) || (placar && !placar.fim)) contarParado();
  if (prova && !prova.resultado) verificarDesafio();
  if (placar && !placar.fim) verificarOBR();
}

// há quanto tempo o robô está parado (desafios e rodada da OBR)
function contarParado() {
  if (Math.hypot(robo.x - posAnterior[0], robo.y - posAnterior[1]) > 1e-4 || Math.abs(robo.ang - posAnterior[2]) > 1e-5) {
    ultimoMovimento = tSim;
  }
  posAnterior = [robo.x, robo.y, robo.ang];
}

// ---------------------------------------------------------------- desenho da pista

const cena = $('cena');
const ctx = cena.getContext('2d');
let cores = {};
let vista = {escala: 4, x0: 0, y0: 0, base: 4};      // px (do canvas) por cm e deslocamento

function lerCores() {
  const s = getComputedStyle(document.documentElement);
  for (const nome of ['mesa', 'fg', 'muted', 'led-azul', 'led-roxo', 'led-vermelho', 'panel', 'line', 's1', 's2', 's3', 's4']) {
    cores[nome] = s.getPropertyValue('--' + nome).trim();
  }
}

function dimensionar() {
  const quadro = $('quadro');
  const larg = quadro.clientWidth || 600;
  const W = pista.largura + 2 * MARGEM, H = pista.altura + 2 * MARGEM;
  // a pista cresce até onde a tela do robô, logo embaixo dela, ainda aparece sem rolar a página
  const cima = e => e.getBoundingClientRect().top, palco = quadro.closest('.palco'), layout = palco.parentElement;
  const acima = cima(layout) + window.scrollY + parseFloat(getComputedStyle(layout).paddingTop) + cima(quadro) - cima(palco);
  const abaixo = quadro.parentElement.getBoundingClientRect().bottom - quadro.getBoundingClientRect().bottom;
  const maxAlt = Math.max(220, window.innerHeight - acima - abaixo - 10);
  let s = larg / W;
  if (H * s > maxAlt) s = maxAlt / H;
  const alt = Math.round(H * s);
  const dpr = window.devicePixelRatio || 1;
  cena.style.height = alt + 'px';
  cena.width = Math.round(larg * dpr);
  cena.height = Math.round(alt * dpr);
  vista.base = s * dpr;
}

// aumento extra (dois dedos no celular, ou os botões + e −) e o ponto da pista que fica no meio, em cm
const zoom = {fator: 1, cx: null, cy: null};
const ZOOM_MAXIMO = 6;
const comLupa = () => !!($('lupa') && $('lupa').checked);

// a lupa segue o robô; sem lupa, a pista inteira fica no meio (ou o ponto escolhido, com zoom)
function ajustarVista() {
  const lupa = comLupa();
  vista.escala = vista.base * (lupa ? LUPA : 1) * zoom.fator;
  const cx = lupa ? robo.x : zoom.cx ?? pista.largura / 2, cy = lupa ? robo.y : zoom.cy ?? pista.altura / 2;
  vista.x0 = cena.width / 2 - cx * vista.escala;
  vista.y0 = cena.height / 2 - cy * vista.escala;
}

/** Muda o zoom mantendo o ponto (px, py) da tela (pixels do canvas) no mesmo lugar da pista. */
function zoomEm(fator, px = cena.width / 2, py = cena.height / 2) {
  ajustarVista();
  const mx = (px - vista.x0) / vista.escala, my = (py - vista.y0) / vista.escala;
  zoom.fator = Math.max(1, Math.min(ZOOM_MAXIMO, fator));
  const escala = vista.base * (comLupa() ? LUPA : 1) * zoom.fator;
  zoom.cx = mx - (px - cena.width / 2) / escala;
  zoom.cy = my - (py - cena.height / 2) / escala;
  limitarZoom();
}

function limitarZoom() {
  if (zoom.fator <= 1.001) { zoom.fator = 1; zoom.cx = zoom.cy = null; }
  else {
    zoom.cx = Math.max(0, Math.min(pista.largura, zoom.cx ?? pista.largura / 2));
    zoom.cy = Math.max(0, Math.min(pista.altura, zoom.cy ?? pista.altura / 2));
  }
  $('btTudo').hidden = zoom.fator === 1;
  $('btMenos').disabled = zoom.fator === 1;
  $('btMais').disabled = zoom.fator >= ZOOM_MAXIMO;
}

function paraMundo(ev) {
  const r = cena.getBoundingClientRect();
  const px = (ev.clientX - r.left) * cena.width / r.width, py = (ev.clientY - r.top) * cena.height / r.height;
  return [(px - vista.x0) / vista.escala, (py - vista.y0) / vista.escala];
}

function retanguloArredondado(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function desenharPista(c) {
  const W = pista.largura, H = pista.altura;
  c.fillStyle = 'rgba(0, 0, 0, 0.14)';
  c.fillRect(0.5, 0.7, W, H);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, H);
  if (editando) {                 // desenhando a pista: grade de 5 cm, onde as pontas das linhas grudam
    const cor = v => v % 50 ? v % 10 ? '#eef1f6' : '#dfe4ec' : '#c6cedb';
    for (let x = GRADE; x < W; x += GRADE) linha(c, x, 0, x, H, cor(x), 0.2);
    for (let y = GRADE; y < H; y += GRADE) linha(c, 0, y, W, y, cor(y), 0.2);
  } else if (pista.quadriculado) {
    for (let x = 10; x < W; x += 10) linha(c, x, 0, x, H, x % 50 ? '#e6eaf1' : '#cfd6e2', 0.2);
    for (let y = 10; y < H; y += 10) linha(c, 0, y, W, y, y % 50 ? '#e6eaf1' : '#cfd6e2', 0.2);
  }
  if (pista.obr) desenharLadrilhos(c);
  // quadrados verdes (por baixo da linha preta, como no chão)
  c.fillStyle = COR_VERDE;
  for (const q of pista.verdes || []) c.fillRect(q.x, q.y, q.w, q.h);
  c.strokeStyle = '#111111';
  c.lineWidth = EST.LINHA;
  c.lineCap = 'round';
  for (const t of pista.linhas) {
    c.beginPath();
    if (t.seg) {
      c.moveTo(t.seg[0], t.seg[1]);
      c.lineTo(t.seg[2], t.seg[3]);
    } else {
      const [cx, cy, r, ini, varr] = t.arco, a0 = ini * Math.PI / 180, a1 = (ini + varr) * Math.PI / 180;
      c.arc(cx, cy, r, a0, a1, varr < 0);
    }
    c.stroke();
  }
  // faixa vermelha de chegada da arena da OBR (por cima da linha)
  c.fillStyle = '#d71f1f';
  for (const q of pista.vermelhos || []) c.fillRect(q.x, q.y, q.w, q.h);
  if (pista.obr) desenharMarcasOBR(c);
  // paredes: a face é o segmento; a espessura fica do lado de fora da mesa
  for (const [x1, y1, x2, y2] of pista.paredes) {
    const L = Math.hypot(x2 - x1, y2 - y1);
    let nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
    const mx = (x1 + x2) / 2 - W / 2, my = (y1 + y2) / 2 - H / 2;
    if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
    const e = EST.PAREDE / 2;
    linha(c, x1 + nx * e - (x2 - x1) / L * e * 2, y1 + ny * e - (y2 - y1) / L * e * 2,
          x2 + nx * e + (x2 - x1) / L * e * 2, y2 + ny * e + (y2 - y1) / L * e * 2, '#5d6577', EST.PAREDE, 'butt');
  }
  for (const cx of pista.caixas) {
    c.fillStyle = 'rgba(0, 0, 0, 0.18)';
    c.fillRect(cx.x + 0.8, cx.y + 1, cx.w, cx.h);
    c.fillStyle = '#c99f62';
    c.fillRect(cx.x, cx.y, cx.w, cx.h);
    c.strokeStyle = '#8b6837';
    c.lineWidth = 0.5;
    c.strokeRect(cx.x, cx.y, cx.w, cx.h);
    linha(c, cx.x + cx.w / 2, cx.y, cx.x + cx.w / 2, cx.y + cx.h, '#e0c08d', 1.6, 'butt');
  }
  const extra = EST.EXTRAS[pista.id];
  if (extra && extra.desenhar) { c.save(); extra.desenhar(c, robo); c.restore(); }
  if (desafio) desenharDesafio(c);
  // régua de 10 cm na margem de baixo
  const ry = H + MARGEM * 0.45;
  linha(c, 0, ry, 10, ry, cores.muted, 0.35, 'butt');
  linha(c, 0, ry - 0.8, 0, ry + 0.8, cores.muted, 0.35, 'butt');
  linha(c, 10, ry - 0.8, 10, ry + 0.8, cores.muted, 0.35, 'butt');
}

function linha(c, x1, y1, x2, y2, cor, larg, ponta = 'round') {
  c.strokeStyle = cor;
  c.lineWidth = larg;
  c.lineCap = ponta;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function desenharRastro(c) {
  const r = robo.rastro;
  if (!$('rastro').checked || r.length < 2) return;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  let novo = true;                // null no rastro = o robô foi levado com a mão: o traço recomeça
  for (const ponto of r) {
    if (!ponto) { novo = true; continue; }
    if (novo) c.moveTo(ponto[0], ponto[1]); else c.lineTo(ponto[0], ponto[1]);
    novo = false;
  }
  if (!novo) c.lineTo(robo.x, robo.y);
  c.strokeStyle = 'rgba(255, 255, 255, 0.85)';      // a borda clara deixa o caminho visível em cima da linha preta
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = '#2f6bff';
  c.lineWidth = 0.5;
  c.stroke();
}

function corDaLuz() {
  return robo.luz === null ? null : cores['led-' + NOMES_LUZ[robo.luz]];
}

function desenharRobo(c) {
  const cfg = robo.config, corpo = cfg.corpo;
  const comp = corpo.frente + corpo.tras, meiaL = corpo.largura / 2;

  // feixe do ultrassom, enquanto o programa estiver lendo
  for (const [p, s] of Object.entries(cfg.portas)) {
    if (s.tipo !== 'ultrassom' || tSim - (robo.lidas[p] ?? -9) > 0.3 || estado === 'pronto') continue;
    const u = robo.sensorUltrassom(p), d = Math.min(u.cm, 255), a = 10 * Math.PI / 180;
    c.fillStyle = 'rgba(178, 124, 255, 0.16)';
    c.beginPath();
    c.moveTo(u.x, u.y);
    c.arc(u.x, u.y, d, robo.ang - a, robo.ang + a);
    c.closePath();
    c.fill();
  }

  c.save();
  c.translate(robo.x, robo.y);
  c.rotate(robo.ang);            // aqui x é para a frente e y para a direita do robô

  c.fillStyle = 'rgba(0, 0, 0, 0.22)';
  retanguloArredondado(c, -corpo.tras + 0.7, -meiaL + 0.9, comp, corpo.largura, 2.2);
  c.fill();
  c.globalAlpha = 0.8;           // dá para ver a linha embaixo do robô
  c.fillStyle = '#283050';
  retanguloArredondado(c, -corpo.tras, -meiaL, comp, corpo.largura, 2.2);
  c.fill();
  c.strokeStyle = '#0d1120';
  c.lineWidth = 0.3;
  c.stroke();

  // rodas
  const rw = Math.max(cfg.roda_cm, 3), mr = cfg.entre_rodas_cm / 2;
  c.fillStyle = '#07090f';
  for (const lado of [-1, 1]) {
    retanguloArredondado(c, -rw / 2, lado * mr - 1.1, rw, 2.2, 0.6);
    c.fill();
  }

  // controladora com a luz
  const bx = -corpo.tras + 1.5, bw = Math.max(4, Math.min(11, comp - 6)), bh = Math.max(4, corpo.largura - 5);
  c.fillStyle = '#3b4468';
  retanguloArredondado(c, bx, -bh / 2, bw, bh, 1.2);
  c.fill();
  const luz = corDaLuz();
  c.save();
  if (luz) { c.shadowColor = luz; c.shadowBlur = 3 * vista.escala; }
  c.fillStyle = luz || '#59627a';
  retanguloArredondado(c, bx + bw / 2 - 1.4, -bh / 2 + 0.8, 2.8, bh - 1.6, 0.8);
  c.fill();
  c.restore();

  c.globalAlpha = 1;

  // seta da frente
  c.fillStyle = 'rgba(255, 255, 255, 0.8)';
  c.beginPath();
  c.moveTo(corpo.frente - 1.2, 0);
  c.lineTo(corpo.frente - 3.6, -1.5);
  c.lineTo(corpo.frente - 3.6, 1.5);
  c.closePath();
  c.fill();

  // sensores
  for (const [p, s] of Object.entries(cfg.portas)) {
    const cor = corDoSensor(p);
    const px = s.frente, py = -s.esquerda;
    if (s.tipo === 'cor') {
      const l = robo.sensorCor(p);
      c.fillStyle = '#11141f';
      c.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
      const g = Math.round(255 * (l ? l.luz : 0) / 100);
      c.fillStyle = `rgb(${g}, ${g}, ${g})`;
      c.beginPath();
      c.arc(px, py, 0.5, 0, 2 * Math.PI);
      c.fill();
      c.strokeStyle = cor;
      c.lineWidth = 0.32;
      c.stroke();
    } else if (s.tipo === 'ultrassom') {
      c.fillStyle = '#11141f';
      c.fillRect(px - 1.4, py - 2.4, 1.4, 4.8);
      c.fillStyle = cor;
      for (const o of [-1.2, 1.2]) { c.beginPath(); c.arc(px - 0.2, py + o, 0.8, 0, 2 * Math.PI); c.fill(); }
    } else if (s.tipo === 'giroscopio') {                // em cima do robô: um quadradinho com a borda da cor da porta
      c.fillStyle = '#11141f';
      c.fillRect(px - 1.1, py - 1.1, 2.2, 2.2);
      c.strokeStyle = cor;
      c.lineWidth = 0.32;
      c.strokeRect(px - 1.1, py - 1.1, 2.2, 2.2);
    }
  }
  c.restore();
}

// alça para girar: uma bolinha à frente do robô
function posicaoAlca() {
  return robo.ponto(robo.config.corpo.frente + 6, 0);
}

function desenharAlca(c) {
  if (desafio || (estado === 'rodando' && !(arraste && arraste.tipo === 'girar'))) return;     // no desafio não gira
  const [ax, ay] = posicaoAlca(), [fx, fy] = robo.ponto(robo.config.corpo.frente, 0);
  linha(c, fx, fy, ax, ay, 'rgba(34, 80, 255, 0.55)', 0.35);
  c.fillStyle = '#ffffff';
  c.strokeStyle = '#2250ff';
  c.lineWidth = 0.45;
  c.beginPath();
  c.arc(ax, ay, 1.6, 0, 2 * Math.PI);
  c.fill();
  c.stroke();
}

function desenhar() {
  ajustarVista();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = cores.mesa;
  ctx.fillRect(0, 0, cena.width, cena.height);
  ctx.setTransform(vista.escala, 0, 0, vista.escala, vista.x0, vista.y0);
  desenharPista(ctx);
  desenharEditor(ctx);
  desenharRastro(ctx);
  desenharRobo(ctx);
  const extra = EST.EXTRAS[pista.id];
  if (extra && extra.desenharPorCima) { ctx.save(); extra.desenharPorCima(ctx, robo); ctx.restore(); }
  desenharAlca(ctx);
  // texto da régua em pixels de tela, para ficar nítido
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dpr = window.devicePixelRatio || 1;
  ctx.fillStyle = cores.muted;
  ctx.font = `${11 * dpr}px "Segoe UI", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('10 cm', vista.x0 + 11.5 * vista.escala, vista.y0 + (pista.altura + MARGEM * 0.45) * vista.escala);
  // comprimento da linha que está sendo desenhada
  if (arraste && arraste.tipo === 'linha') {
    const [x1, y1, x2, y2] = arraste.seg, L = Math.round(Math.hypot(x2 - x1, y2 - y1) * 10) / 10;
    if (L > 0) {
      const texto = `${num(L, Number.isInteger(L) ? 0 : 1)} cm`, w = ctx.measureText(texto).width;
      const tx = vista.x0 + x2 * vista.escala + 10 * dpr, ty = vista.y0 + y2 * vista.escala - 12 * dpr;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fillRect(tx - 4 * dpr, ty - 9 * dpr, w + 8 * dpr, 18 * dpr);
      ctx.fillStyle = '#0d1222';
      ctx.fillText(texto, tx, ty);
    }
  }
}

// ---------------------------------------------------------------- editor da "Minha pista"

let editando = false, ferramenta = 'linha';
let mira = null, marcado = null;     // ponteiro sobre a pista e o item que o "Apagar" vai tirar
const historico = [];                // a pista antes de cada mudança, para o Desfazer

// a "Minha pista" como fica guardada no navegador
function dadosMinha() {
  const r = v => Math.round(v * 10) / 10;
  return {largura: pista.largura, altura: pista.altura, linhas: pista.linhas.map(t => t.seg.map(r)),
          verdes: pista.verdes.map(q => [r(q.x), r(q.y)]), caixas: pista.caixas.map(c => [r(c.x), r(c.y)])};
}

function guardarDesfazer(antes = JSON.stringify(dadosMinha())) {
  historico.push(antes);
  if (historico.length > 100) historico.shift();
}

function mudouMinha() {
  salvo.minha = dadosMinha();
  salvar();
  pista.largada = largadaPadrao(pista);
  robo.cache.clear();
  atualizarEditor();
}

function desfazer() {
  const antes = historico.pop();
  if (!antes || pista.id !== MINHA) return;
  salvo.minha = JSON.parse(antes);
  salvar();
  arraste = null;
  marcado = null;
  pista = pistaMinha();
  robo.pista = pista;
  robo.cache.clear();
  dimensionar();
  atualizarEditor();
}

// ponta de linha: na grade de 5 cm, ou de meio em meio centímetro com Shift
function encaixar(x, y, livre) {
  const g = livre ? 0.5 : GRADE, r = v => Math.round(v / g) * g;
  return [Math.max(0, Math.min(pista.largura, r(x))), Math.max(0, Math.min(pista.altura, r(y)))];
}

/* quadrado verde onde se clicou; perto de uma linha reta (de pé ou deitada) ele gruda nela, do lado do clique.
   Num cruzamento, grudando nas duas, fica no canto. */
function quadradoVerdeEm(x, y, livre) {
  const Q = EST.QUADRADO_VERDE, m = EST.LINHA / 2;
  let qx = Math.round((x - Q / 2) * 2) / 2, qy = Math.round((y - Q / 2) * 2) / 2;
  if (!livre) {
    let gx = null, gy = null;
    const perto = (novo, atual, melhor) => Math.abs(novo - atual) < 2.5 && (melhor === null || Math.abs(novo - atual) < Math.abs(melhor - atual));
    for (const {seg: [x1, y1, x2, y2]} of pista.linhas) {
      if (y1 === y2 && qx + Q > Math.min(x1, x2) - m && qx < Math.max(x1, x2) + m) {          // linha deitada
        const novo = y < y1 ? y1 - m - Q : y1 + m;
        if (perto(novo, qy, gy)) gy = novo;
      }
      if (x1 === x2 && qy + Q > Math.min(y1, y2) - m && qy < Math.max(y1, y2) + m) {          // linha de pé
        const novo = x < x1 ? x1 - m - Q : x1 + m;
        if (perto(novo, qx, gx)) gx = novo;
      }
    }
    if (gx !== null) qx = gx;
    if (gy !== null) qy = gy;
  }
  return {x: qx, y: qy, w: Q, h: Q};
}

function caixaEm(x, y) {
  return {x: Math.max(0, Math.min(pista.largura - CAIXA, Math.round(x - CAIXA / 2))),
          y: Math.max(0, Math.min(pista.altura - CAIXA, Math.round(y - CAIXA / 2))), w: CAIXA, h: CAIXA};
}

// o que o "Apagar" pega no ponto: {lista: 'caixas' | 'verdes' | 'linhas', i} ou null
function itemEm(x, y) {
  const folga = Math.max(1, 6 * (window.devicePixelRatio || 1) / vista.escala);
  const dentro = (q, f) => x >= q.x - f && x <= q.x + q.w + f && y >= q.y - f && y <= q.y + q.h + f;
  for (let i = pista.caixas.length - 1; i >= 0; i--) if (dentro(pista.caixas[i], 0)) return {lista: 'caixas', i};
  for (let i = pista.verdes.length - 1; i >= 0; i--) if (dentro(pista.verdes[i], folga / 2)) return {lista: 'verdes', i};
  let achou = null, dmin = EST.LINHA / 2 + folga;
  pista.linhas.forEach((t, i) => {
    const d = EST.distSegmento(x, y, ...t.seg);
    if (d < dmin) { dmin = d; achou = {lista: 'linhas', i}; }
  });
  return achou;
}

function apagarEm(x, y, a) {
  const item = itemEm(x, y);
  if (!item) return;
  if (!a.apagou) { guardarDesfazer(a.antes); a.apagou = true; }
  pista[item.lista].splice(item.i, 1);
  marcado = null;
  mudouMinha();
}

// quadrado verde ou caixa: um clique põe
function porItem(x, y, livre) {
  const verde = ferramenta === 'verde', lista = verde ? pista.verdes : pista.caixas;
  if (lista.length >= MAX_ITENS) return;
  guardarDesfazer();
  lista.push(verde ? quadradoVerdeEm(x, y, livre) : caixaEm(x, y));
  mudouMinha();
}

function terminarLinha(seg) {
  const [x1, y1, x2, y2] = seg;
  if (Math.hypot(x2 - x1, y2 - y1) < 1 || pista.linhas.length >= MAX_ITENS) return;
  guardarDesfazer();
  pista.linhas.push({seg});
  mudouMinha();
  // a primeira linha leva o robô para o começo dela (se a largada não foi escolhida)
  if (pista.linhas.length === 1 && !salvo.largadas[MINHA] && estado === 'pronto') colocarNaLargada();
}

function desenharEditor(c) {
  if (!editando) return;
  c.fillStyle = 'rgba(34, 80, 255, 0.6)';          // pontas das linhas, para emendar uma na outra
  for (const t of pista.linhas) {
    for (const k of [0, 2]) { c.beginPath(); c.arc(t.seg[k], t.seg[k + 1], 0.5, 0, 2 * Math.PI); c.fill(); }
  }
  const item = marcado && pista[marcado.lista][marcado.i];
  if (item && item.seg) linha(c, ...item.seg, 'rgba(226, 54, 58, 0.75)', EST.LINHA + 0.8);
  else if (item) { c.strokeStyle = '#e2363a'; c.lineWidth = 0.8; c.strokeRect(item.x, item.y, item.w, item.h); }
  if (arraste && arraste.tipo === 'linha') {
    linha(c, ...arraste.seg, 'rgba(17, 17, 17, 0.6)', EST.LINHA);
  } else if (mira && !arraste) {                   // onde a linha começa, ou onde o quadrado ou a caixa vai ficar
    c.globalAlpha = 0.55;
    if (ferramenta === 'linha') {
      const [px, py] = encaixar(mira.x, mira.y, mira.livre);
      c.fillStyle = '#2250ff';
      c.beginPath(); c.arc(px, py, 1, 0, 2 * Math.PI); c.fill();
    } else if (ferramenta === 'verde') {
      const q = quadradoVerdeEm(mira.x, mira.y, mira.livre);
      c.fillStyle = COR_VERDE; c.fillRect(q.x, q.y, q.w, q.h);
    } else if (ferramenta === 'caixa') {
      const q = caixaEm(mira.x, mira.y);
      c.fillStyle = '#c99f62'; c.fillRect(q.x, q.y, q.w, q.h);
    }
    c.globalAlpha = 1;
  }
}

const DICAS_EDITOR = {
  linha: 'Linha: arraste na pista para desenhar um trecho de linha preta. As pontas grudam na grade de 5 cm ' +
         '(segure Shift para soltar da grade); comece um trecho onde o outro termina para fazer o caminho.',
  verde: 'Quadrado verde: clique ao lado da linha, logo antes do cruzamento; ele gruda na linha (Shift: solto).',
  caixa: 'Caixa: clique para pôr um obstáculo de 10 cm em cima da linha; arraste a caixa para mudar de lugar.',
  apagar: 'Apagar: clique numa linha, num quadrado verde ou numa caixa (ou passe por cima com o botão apertado).',
};

function atualizarDica() {
  const arrastar = ' Arraste o robô para mudar a largada; a bolinha azul na frente gira o robô.';
  let texto;
  if (desafio) texto = 'No desafio o robô sempre sai da largada marcada (o contorno tracejado). Executar tenta; ' +
                       'Reiniciar volta para a largada. Para treinar com o robô e a caixa soltos, saia do desafio.';
  else if (pista.obr) texto = dicaOBR();
  else if (pista.id !== MINHA) texto = pista.dica + arrastar;
  else if (editando) texto = DICAS_EDITOR[ferramenta] + ' Ctrl+Z desfaz.';
  else if (!pista.linhas.length) texto = 'Pista em branco: aperte "Desenhar a pista" para fazer a sua.';
  else texto = 'A pista que você desenhou, guardada neste navegador.' + arrastar;
  if (pista.id === MINHA && semGuardar) texto += ' Atenção: este navegador não deixa guardar, a pista some quando a página fechar.';
  $('dica').textContent = texto;
  if (editando || (pista.id === MINHA && semGuardar)) $('dicaBloco').open = true;   // desenhando: o que cada ferramenta faz
}

function atualizarEditor() {
  const minha = pista.id === MINHA;
  if (!minha) editando = false;
  $('editor').hidden = !minha;
  $('itensEditor').hidden = !editando;
  $('btEditar').setAttribute('aria-pressed', String(editando));
  $('btEditar').textContent = editando ? 'Pronto' : 'Desenhar a pista';
  $('btDesfazer').disabled = !historico.length;
  $('btApagarTudo').disabled = !minha || !(pista.linhas.length + pista.verdes.length + pista.caixas.length);
  $('larguraMinha').value = pista.largura;
  $('alturaMinha').value = pista.altura;
  if (!editando) mira = marcado = null;
  atualizarEditorOBR();
  atualizarDica();
}

$('btEditar').addEventListener('click', () => { editando = !editando; atualizarEditor(); });
for (const el of document.querySelectorAll('input[name="ferramenta"]')) {
  el.addEventListener('change', () => { ferramenta = el.value; marcado = null; atualizarDica(); });
}
$('btDesfazer').addEventListener('click', desfazer);
$('btApagarTudo').addEventListener('click', () => {
  guardarDesfazer();
  pista.linhas = []; pista.verdes = []; pista.caixas = [];
  mudouMinha();
});
for (const [id, chave, min, max] of [['larguraMinha', 'largura', 60, 400], ['alturaMinha', 'altura', 60, 300]]) {
  $(id).addEventListener('change', ev => {
    const v = parseFloat(ev.target.value);
    const novo = Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : pista[chave];
    ev.target.value = novo;
    if (novo === pista[chave]) return;
    guardarDesfazer();
    pista[chave] = novo;
    mudouMinha();
    dimensionar();
  });
}

// ---------------------------------------------------------------- arrastar o robô e as caixas

let arraste = null;          // {tipo: 'mover' | 'girar' | 'caixa' | 'linha' | 'apagar', dx, dy, caixa, seg}

function dentroDoRobo(x, y) {
  const dx = x - robo.x, dy = y - robo.y, c = Math.cos(robo.ang), s = Math.sin(robo.ang);
  const f = dx * c + dy * s, l = -dx * s + dy * c;
  const corpo = robo.config.corpo;
  return f >= -corpo.tras - 1 && f <= corpo.frente + 1 && Math.abs(l) <= corpo.largura / 2 + 1;
}

function oQueTemAqui(x, y, toque = false) {
  const [ax, ay] = posicaoAlca();
  const raio = (toque ? 26 : 10) / vista.escala * (window.devicePixelRatio || 1);     // o dedo precisa de alvo maior
  if (Math.hypot(x - ax, y - ay) < Math.max(2.5, raio)) return {tipo: 'girar'};
  if (dentroDoRobo(x, y)) return {tipo: 'mover'};
  if (pista.obr) return null;               // na OBR os obstáculos são fixos no ladrilho
  const cx = pista.caixas.find(c => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  return cx ? {tipo: 'caixa', caixa: cx} : null;
}

// dois dedos na pista: aproximar e afastar (pinça), mantendo o ponto entre os dedos embaixo deles
const dedos = new Map();                    // pointerId -> {x, y} (pixels da tela)
let pinca = null;                           // {dist, fator, mundo: [x, y]} no começo da pinça

function meioDosDedos() {
  const [a, b] = [...dedos.values()], r = cena.getBoundingClientRect(), k = cena.width / r.width;
  return {px: ((a.x + b.x) / 2 - r.left) * k, py: ((a.y + b.y) / 2 - r.top) * k, dist: Math.hypot(a.x - b.x, a.y - b.y)};
}

function comecarPinca() {
  if (arraste && (arraste.tipo === 'mover' || arraste.tipo === 'girar')) soltar({type: 'pointercancel'});
  arraste = null;
  ajustarVista();
  const m = meioDosDedos();
  pinca = {dist: Math.max(1, m.dist), fator: zoom.fator, mundo: [(m.px - vista.x0) / vista.escala, (m.py - vista.y0) / vista.escala]};
}

function seguirPinca() {
  const m = meioDosDedos();
  zoom.fator = Math.max(1, Math.min(ZOOM_MAXIMO, pinca.fator * m.dist / pinca.dist));
  const escala = vista.base * (comLupa() ? LUPA : 1) * zoom.fator;
  zoom.cx = pinca.mundo[0] - (m.px - cena.width / 2) / escala;
  zoom.cy = pinca.mundo[1] - (m.py - cena.height / 2) / escala;
  limitarZoom();
}

cena.addEventListener('pointerdown', ev => {
  if (ev.pointerType === 'touch') {
    dedos.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (dedos.size === 2) { comecarPinca(); ev.preventDefault(); return; }
    if (dedos.size > 2) return;
  }
  const [x, y] = paraMundo(ev);
  const toque = ev.pointerType === 'touch';
  // com zoom, arrastar num lugar vazio da pista anda com a vista (também no desafio)
  const vazio = !oQueTemAqui(x, y, toque) || desafio;
  if (zoom.fator > 1 && !comLupa() && vazio && !editando && !(pista.obr && editandoOBR)) {
    ajustarVista();
    arraste = {tipo: 'vista', px: ev.clientX, py: ev.clientY, cx: zoom.cx, cy: zoom.cy};
    cena.setPointerCapture(ev.pointerId);
    cena.className = 'arrastando';
    ev.preventDefault();
    return;
  }
  if (desafio) return;                      // no desafio o robô e a caixa ficam onde o desafio manda
  if (pista.obr && editandoOBR) { cliqueOBR(x, y, ev.shiftKey); ev.preventDefault(); return; }
  let alvo = oQueTemAqui(x, y, toque);
  // editando: a alça de girar vale sempre; o robô e as caixas se arrastam, menos quando o "Apagar" pega algo
  if (editando && !(alvo && alvo.tipo === 'girar')) {
    if (ferramenta === 'apagar') {
      if (itemEm(x, y)) alvo = {tipo: 'apagar', antes: JSON.stringify(dadosMinha())};
    } else if (!alvo) {
      if (ferramenta !== 'linha') { porItem(x, y, ev.shiftKey); ev.preventDefault(); return; }
      const [px, py] = encaixar(x, y, ev.shiftKey);
      alvo = {tipo: 'linha', seg: [px, py, px, py]};
    }
  }
  if (!alvo) return;
  arraste = alvo;
  mira = marcado = null;
  if (alvo.tipo === 'mover') { alvo.dx = robo.x - x; alvo.dy = robo.y - y; }
  if (alvo.tipo === 'caixa') { alvo.dx = alvo.caixa.x - x; alvo.dy = alvo.caixa.y - y; alvo.antes = pista.id === MINHA && JSON.stringify(dadosMinha()); }
  if (alvo.tipo === 'apagar') apagarEm(x, y, alvo);
  cena.setPointerCapture(ev.pointerId);
  cena.className = alvo.tipo === 'linha' ? 'desenhar' : alvo.tipo === 'apagar' ? 'apagar' : 'arrastando';
  ev.preventDefault();
});

cena.addEventListener('pointermove', ev => {
  if (dedos.has(ev.pointerId)) {
    dedos.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (pinca && dedos.size === 2) { seguirPinca(); return; }
  }
  if (arraste && arraste.tipo === 'vista') {
    const r = cena.getBoundingClientRect(), k = cena.width / r.width;
    zoom.cx = arraste.cx - (ev.clientX - arraste.px) * k / vista.escala;
    zoom.cy = arraste.cy - (ev.clientY - arraste.py) * k / vista.escala;
    limitarZoom();
    return;
  }
  const [x, y] = paraMundo(ev);
  if (!arraste) {
    if (desafio) { cena.className = ''; return; }
    if (pista.obr && editandoOBR) { cena.className = 'desenhar'; return; }
    const alvo = oQueTemAqui(x, y, ev.pointerType === 'touch'), girar = alvo && alvo.tipo === 'girar';
    marcado = editando && ferramenta === 'apagar' && !girar ? itemEm(x, y) : null;
    mira = editando && ferramenta !== 'apagar' && !alvo ? {x, y, livre: ev.shiftKey} : null;
    cena.className = marcado ? 'apagar' : alvo ? (girar ? 'girar' : 'pega') : editando ? 'desenhar' : '';
    return;
  }
  if (arraste.tipo === 'linha') {
    const [px, py] = encaixar(x, y, ev.shiftKey);
    arraste.seg[2] = px; arraste.seg[3] = py;
    return;
  }
  if (arraste.tipo === 'apagar') { apagarEm(x, y, arraste); return; }
  if (arraste.tipo === 'mover') {
    robo.colocar(x + arraste.dx, y + arraste.dy, robo.angGraus);
  } else if (arraste.tipo === 'girar') {
    let a = Math.atan2(y - robo.y, x - robo.x) * 180 / Math.PI;
    if (!ev.shiftKey) a = Math.round(a / 5) * 5;          // de 5 em 5 graus (Shift: livre)
    robo.colocar(robo.x, robo.y, a);
  } else {
    const c = arraste.caixa;
    c.x = Math.max(-c.w / 2, Math.min(pista.largura - c.w / 2, x + arraste.dx));
    c.y = Math.max(-c.h / 2, Math.min(pista.altura - c.h / 2, y + arraste.dy));
    arraste.moveu = true;
  }
  if (arraste.tipo !== 'caixa') {
    if (estado === 'pronto') robo.rastro = [[robo.x, robo.y]];
    else if (robo.rastro[robo.rastro.length - 1] !== null) robo.rastro.push(null);
  }
});

function soltar(ev) {
  if (ev.pointerId !== undefined) {
    dedos.delete(ev.pointerId);
    if (dedos.size < 2) pinca = null;
  }
  if (!arraste) return;
  const a = arraste;
  arraste = null;
  if (a.tipo === 'vista') { cena.className = ''; return; }
  if (a.tipo === 'linha') {
    if (ev.type !== 'pointercancel') terminarLinha(a.seg);
  } else if (a.tipo === 'apagar') {
    // já apagou e guardou ao passar
  } else if (a.tipo === 'caixa' && pista.id === MINHA) {
    if (a.moveu) { guardarDesfazer(a.antes); mudouMinha(); }
  } else {
    if (a.tipo === 'caixa') {
      salvo.caixas[pista.id] = pista.caixas.map(c => ({x: c.x, y: c.y}));
    } else if (estado === 'pronto') {
      salvo.largadas[pista.id] = {x: robo.x, y: robo.y, ang: robo.angGraus};
    }
    salvar();
  }
  cena.className = editando ? 'desenhar' : '';
  atualizarPainel();
}
cena.addEventListener('pointerup', soltar);
cena.addEventListener('pointercancel', soltar);
cena.addEventListener('pointerleave', () => { if (!arraste) mira = marcado = null; });

// botões + − ⤢ e a pinça do touchpad (que o navegador manda como roda com Ctrl)
$('btMais').addEventListener('click', () => zoomEm(zoom.fator * 1.5));
$('btMenos').addEventListener('click', () => zoomEm(zoom.fator / 1.5));
$('btTudo').addEventListener('click', () => { zoom.fator = 1; limitarZoom(); });
cena.addEventListener('wheel', ev => {
  if (!ev.ctrlKey) return;                  // a roda sozinha continua rolando a página
  ev.preventDefault();
  const r = cena.getBoundingClientRect(), k = cena.width / r.width;
  zoomEm(zoom.fator * Math.exp(-ev.deltaY * 0.01), (ev.clientX - r.left) * k, (ev.clientY - r.top) * k);
}, {passive: false});

// ---------------------------------------------------------------- painel

function desenharLcd(forcar) {
  const lcd = $('lcd'), c = lcd.getContext('2d');
  if (!forcar && desenharLcd.versao === robo.telaVersao) return;
  desenharLcd.versao = robo.telaVersao;
  const s = getComputedStyle(document.documentElement);
  c.fillStyle = s.getPropertyValue('--lcd-bg').trim();
  c.fillRect(0, 0, lcd.width, lcd.height);
  c.fillStyle = s.getPropertyValue('--lcd-fg').trim();
  c.font = 'bold 30px Consolas, "Cascadia Mono", monospace';
  c.textBaseline = 'top';
  const tinta = c.fillStyle, fundo = s.getPropertyValue('--lcd-bg').trim();
  // desenhos (reta, circulo, retangulo) em pontos da tela do robô, 178 x 128, com a mesma escala nos dois sentidos
  const k = Math.min(lcd.width / 178, lcd.height / 128), ox = (lcd.width - 178 * k) / 2, oy = (lcd.height - 128 * k) / 2;
  const X = v => ox + v * k, Y = v => oy + v * k;
  for (const item of robo.tela) {
    if (item.texto !== undefined) {
      c.fillStyle = tinta;
      c.fillText(item.texto, item.x * 2, item.y * 2 + 2);   // o texto usa outra escala (y de 0 a 40, 3 linhas)
      continue;
    }
    const cor = item.branco ? fundo : tinta;
    c.fillStyle = cor; c.strokeStyle = cor; c.lineWidth = Math.max(1, k);
    c.beginPath();
    if (item.forma === 'reta') {
      c.moveTo(X(item.x1), Y(item.y1)); c.lineTo(X(item.x2), Y(item.y2)); c.stroke();
    } else if (item.forma === 'circulo') {
      c.arc(X(item.x), Y(item.y), Math.max(item.raio * k, 0.5), 0, 2 * Math.PI);
      if (item.cheio) c.fill(); else c.stroke();
    } else {
      c.rect(X(item.x), Y(item.y), item.largura * k, item.altura * k);
      if (item.cheio) c.fill(); else c.stroke();
    }
  }
  c.fillStyle = tinta;
}

function linhaSensor(p, s) {
  const bola = `<span class="amostra" style="background:${corDoSensor(p)}"></span>`;
  const lido = `<span class="lido${tSim - (robo.lidas[p] ?? -9) < 0.25 && estado !== 'pronto' ? ' sim' : ''}" title="lido pelo programa agora"></span>`;
  if (s.tipo === 'cor') {
    const l = robo.sensorCor(p);
    return `<tr><td>${bola}S${p}${lido}</td><td>cor</td><td class="num">luz ${l.luz}</td><td class="num">${EST.NOMES_COR[l.cor]} (${l.cor})</td></tr>`;
  }
  if (s.tipo === 'ultrassom') {
    const u = robo.sensorUltrassom(p);
    return `<tr><td>${bola}S${p}${lido}</td><td>ultrassom</td><td class="num" colspan="2">${num(u.cm)} cm</td></tr>`;
  }
  if (s.tipo === 'giroscopio') {
    return `<tr><td>${bola}S${p}${lido}</td><td>giroscópio</td><td class="num" colspan="2">${Math.round(robo.giro * 180 / Math.PI)}° `
      + `(${Math.round(robo.giroVel)}°/s)</td></tr>`;
  }
  return `<tr><td>S${p}</td><td colspan="3">sem sensor</td></tr>`;
}

function atualizarSensores() {
  $('sensores').innerHTML = Object.entries(robo.config.portas).map(([p, s]) => linhaSensor(p, s)).join('');
}

// ---------------------------------------------------------------- gráfico dos sensores no tempo

const corDoSensor = p => cores['s' + p] || CORES_SENSOR[p];
const registro = new EST.Grafico.Registro();
// um gráfico por grandeza, cada um com um eixo só: a luz refletida dos sensores de cor e a distância do ultrassom
const GRAFICOS = [
  {id: 'luz', tipo: 'cor', titulo: 'Luz refletida', explica: '0 = escuro, 100 = claro', unidade: ''},
  {id: 'dist', tipo: 'ultrassom', titulo: 'Distância', explica: 'em cm', unidade: ' cm'},
];
const MARGEM_G = {esq: 30, dir: 30, cima: 7, baixo: 18};
let janelaGrafico = 10;           // segundos mostrados (0 = desde o começo)
let apontado = null;              // {g: id do gráfico, t}: o instante apontado pelo mouse ou pelo teclado
let montados = '';                // quais gráficos e portas estão montados na página
let desenhado = -1;               // versão do registro já desenhada

function leiturasDosSensores() {
  const v = {};
  for (const [p, s] of Object.entries(robo.config.portas)) {
    if (s.tipo === 'cor') v[p] = robo.sensorCor(p).luz;
    else if (s.tipo === 'ultrassom') v[p] = robo.sensorUltrassom(p).cm;
  }
  return v;
}

function anotarSensores() { registro.anotar(tSim, leiturasDosSensores()); }

function portasDo(g) {
  return Object.entries(robo.config.portas).filter(([, s]) => s.tipo === g.tipo).map(([p]) => p);
}

/* monta (ou remonta, se as portas mudaram em "Medidas do robô") um <figure> por gráfico que tem sensor */
function montarGraficos() {
  const chave = GRAFICOS.map(g => g.id + portasDo(g).join('')).join('|');
  if (chave === montados) return;
  montados = chave;
  const caixa = $('graficos');
  caixa.textContent = '';
  for (const g of GRAFICOS) {
    const portas = portasDo(g);
    if (!portas.length) continue;
    const fig = document.createElement('figure');
    fig.className = 'grafico';
    fig.dataset.g = g.id;
    const cap = document.createElement('figcaption');
    const titulo = document.createElement('b');
    titulo.textContent = portas.length > 1 ? g.titulo : `${g.titulo} do S${portas[0]}`;
    const explica = document.createElement('span');
    explica.textContent = g.explica;
    cap.append(titulo, explica);
    if (portas.length > 1) {                          // legenda: a mesma linha colorida do gráfico e o nome
      const leg = document.createElement('span');
      leg.className = 'legenda';
      for (const p of portas) {
        const item = document.createElement('span');
        const chave = document.createElement('i');
        chave.className = 'chave';
        chave.dataset.porta = p;
        item.append(chave, `S${p}`);
        leg.append(item);
      }
      cap.append(leg);
    }
    const area = document.createElement('div');
    area.className = 'area';
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `${g.titulo} (${g.explica}) de ${portas.map(p => 'S' + p).join(', ')} ao longo do ` +
      'tempo. Use as setas para ler os valores de cada instante.');
    const dica = document.createElement('div');
    dica.className = 'dica-grafico';
    dica.hidden = true;
    area.append(canvas, dica);
    fig.append(cap, area);
    caixa.append(fig);
    ligarMira(canvas, g);
  }
  $('cartaoGrafico').hidden = !caixa.children.length;
  desenhado = -1;
}

/* o instante apontado: o mouse acha o tempo pela posição; o teclado anda pelas anotações */
function ligarMira(canvas, g) {
  const tempoDoX = x => {
    const {t0, t1} = registro.janela(janelaGrafico);
    const L = canvas.clientWidth - MARGEM_G.esq - MARGEM_G.dir;
    return t0 + Math.max(0, Math.min(1, (x - MARGEM_G.esq) / L)) * (t1 - t0);
  };
  const apontar = t => {
    const i = registro.perto(t);
    apontado = i < 0 ? null : {g: g.id, t: registro.amostras[i].t};
    desenharGraficos(true);
  };
  const xDoPonteiro = ev => ev.clientX - canvas.getBoundingClientRect().left;
  canvas.addEventListener('pointermove', ev => apontar(tempoDoX(xDoPonteiro(ev))));
  canvas.addEventListener('pointerdown', ev => apontar(tempoDoX(xDoPonteiro(ev))));
  canvas.addEventListener('pointerleave', () => {
    if (apontado && apontado.g === g.id && document.activeElement !== canvas) { apontado = null; desenharGraficos(true); }
  });
  canvas.addEventListener('focus', () => apontar(apontado && apontado.g === g.id ? apontado.t : registro.fim));
  canvas.addEventListener('blur', () => { apontado = null; desenharGraficos(true); });
  canvas.addEventListener('keydown', ev => {
    const {t0, t1} = registro.janela(janelaGrafico);
    const passo = Math.max(registro.intervalo, (t1 - t0) / 50) * (ev.shiftKey ? 5 : 1);
    const agora = apontado && apontado.g === g.id ? apontado.t : registro.fim;
    const novo = {ArrowLeft: agora - passo, ArrowRight: agora + passo, Home: t0, End: registro.fim}[ev.key];
    if (novo === undefined) return;
    ev.preventDefault();
    ev.stopPropagation();                            // com o gráfico em foco, as setas são só dele
    apontar(Math.max(t0, Math.min(t1, novo)));
  });
}

function desenharGraficos(forcar = false) {
  montarGraficos();
  if (!forcar && desenhado === registro.versao) return;
  desenhado = registro.versao;
  for (const fig of $('graficos').children) {
    const g = GRAFICOS.find(x => x.id === fig.dataset.g);
    for (const chave of fig.querySelectorAll('.chave')) chave.style.borderColor = corDoSensor(chave.dataset.porta);
    desenharGrafico(g, fig.querySelector('canvas'), fig.querySelector('.dica-grafico'));
  }
}

// marcas do eixo do tempo: um passo redondo que dá no máximo 6 marcas
function passoDoTempo(duracao) {
  return [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find(p => duracao / p <= 6) || 600;
}

function desenharGrafico(g, canvas, dica) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const M = MARGEM_G, L = w - M.esq - M.dir, A = h - M.cima - M.baixo;
  const {t0, t1} = registro.janela(janelaGrafico);
  const series = portasDo(g).map(p => ({p, pts: EST.Grafico.pontos(registro, p, t0, t1, L)}));
  let maior = 0;
  for (const s of series) for (const pt of s.pts) if (pt && pt[1] > maior) maior = pt[1];
  const ymax = g.tipo === 'cor' ? 100 : EST.Grafico.teto(maior);
  const X = t => M.esq + (t - t0) / (t1 - t0) * L;
  const Y = v => M.cima + A - Math.max(0, Math.min(ymax, v)) / ymax * A;
  const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono');

  // grade e eixos: linhas finas e textos apagados (os dados ficam na frente)
  c.font = `11px ${mono}`;
  c.lineWidth = 1;
  c.strokeStyle = cores.line;
  c.fillStyle = cores.muted;
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  for (const v of [0, ymax / 2, ymax]) {
    const y = Math.round(Y(v)) + 0.5;
    c.beginPath(); c.moveTo(M.esq, y); c.lineTo(M.esq + L, y); c.stroke();
    c.fillText(String(v), M.esq - 5, y);
  }
  c.textAlign = 'center';
  c.textBaseline = 'top';
  const passo = passoDoTempo(t1 - t0);
  for (let k = Math.ceil(t0 / passo - 1e-9); k * passo <= t1 + 1e-9; k++) {
    const t = k * passo || 0, x = Math.round(X(t)) + 0.5;          // || 0: sem o "-0 s"
    c.beginPath(); c.moveTo(x, M.cima + A); c.lineTo(x, M.cima + A + 3); c.stroke();
    c.fillText(`${num(t, passo < 1 ? 1 : 0)} s`, Math.min(Math.max(x, M.esq + 12), M.esq + L - 4), M.cima + A + 5);
  }
  if (!registro.amostras.length) {
    c.textBaseline = 'middle';
    c.fillText('as leituras aparecem aqui quando o robô anda', M.esq + L / 2, M.cima + A / 4);   // longe da linha do meio
  }

  // as linhas: 2 px, cantos redondos; um buraco (null) interrompe a linha
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const pontas = [];
  for (const s of series) {
    c.strokeStyle = corDoSensor(s.p);
    c.beginPath();
    let solto = true, ultimo = null;
    for (const pt of s.pts) {
      if (!pt) { solto = true; continue; }
      if (solto) c.moveTo(X(pt[0]), Y(pt[1])); else c.lineTo(X(pt[0]), Y(pt[1]));
      solto = false;
      ultimo = pt;
    }
    c.stroke();
    if (ultimo) pontas.push({p: s.p, y: Y(ultimo[1])});
  }

  // o nome de cada linha na ponta direita: texto na cor do texto, e uma marquinha colorida diz qual linha é
  pontas.sort((a, b) => a.y - b.y);
  for (let i = 1; i < pontas.length; i++) pontas[i].y = Math.max(pontas[i].y, pontas[i - 1].y + 11);
  const sobra = pontas.length ? pontas[pontas.length - 1].y - (M.cima + A) : 0;
  if (sobra > 0) for (const f of pontas) f.y -= sobra;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = `600 10px ${mono}`;
  for (const f of pontas) {
    c.strokeStyle = corDoSensor(f.p);
    c.beginPath(); c.moveTo(M.esq + L + 3, f.y); c.lineTo(M.esq + L + 8, f.y); c.stroke();
    c.fillStyle = cores.fg;
    c.fillText(`S${f.p}`, M.esq + L + 11, f.y);
  }

  // a mira: uma linha no instante apontado, um ponto em cada linha e a caixinha com os valores
  const i = apontado && apontado.g === g.id ? registro.perto(apontado.t) : -1;
  const amostra = i >= 0 ? registro.amostras[i] : null;
  if (!amostra || amostra.t < t0 - 1e-9 || amostra.t > t1 + 1e-9) { dica.hidden = true; return; }
  const x = Math.round(X(amostra.t)) + 0.5;
  c.strokeStyle = cores.muted;
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(x, M.cima); c.lineTo(x, M.cima + A); c.stroke();
  dica.textContent = '';
  const quando = document.createElement('div');
  quando.className = 'quando';
  quando.textContent = `${num(amostra.t, 2)} s`;
  dica.append(quando);
  for (const s of series) {
    const v = amostra.v[s.p];
    if (v === undefined) continue;
    c.fillStyle = corDoSensor(s.p);
    c.strokeStyle = cores.panel;
    c.lineWidth = 2;
    c.beginPath(); c.arc(x, Y(v), 4, 0, 2 * Math.PI); c.fill(); c.stroke();
    const linha = document.createElement('div');
    const chave = document.createElement('i');
    chave.className = 'chave';
    chave.style.borderColor = corDoSensor(s.p);
    const valor = document.createElement('strong');
    valor.textContent = `${g.tipo === 'cor' ? v : num(v)}${g.unidade}`;
    const nome = document.createElement('span');
    nome.className = 'nome';
    nome.textContent = `S${s.p}`;
    linha.append(chave, valor, nome);
    dica.append(linha);
  }
  dica.hidden = false;
  const larg = dica.offsetWidth;
  dica.style.left = `${x + 10 + larg <= w ? x + 10 : Math.max(0, x - 10 - larg)}px`;
}

function atualizarMotores() {
  const cfg = robo.config;
  const html = [];
  for (const [l, m] of Object.entries(robo.motores)) {
    const papel = l === cfg.motor_esquerdo ? 'esquerda' : l === cfg.motor_direito ? 'direita' : '';
    if (!papel && !m.cmd) continue;
    const p = Math.round(m.pot);
    const w = Math.min(50, Math.abs(p) / 2), x = p >= 0 ? 50 : 50 - w;
    html.push(`<div class="motor"><span><b>${l}</b> <span class="papel">${papel}</span></span><span class="barra"><i style="left:${x}%;width:${w}%"></i></span><span class="num">${p}</span></div>`);
  }
  $('motores').innerHTML = html.join('');
}

function atualizarVariaveis() {
  const nomes = P && vm ? Object.keys(P.variaveis || {}) : [];
  const mensagens = Object.entries(robo.mensagens);          // enviar_mensagem: o último valor de cada título
  mostrarAbaVariaveis(nomes.length > 0 || mensagens.length > 0);
  if (!nomes.length && !mensagens.length) return;
  const texto = v => (typeof v === 'number' ? EST.numeroParaTexto(v).replace('.', ',') : String(v));
  $('variaveis').innerHTML = nomes.map(n => {
    const v = vm.lerFloat(P.variaveis[n]);
    return `<tr><td>${escapar(n)}</td><td class="num">${texto(v)}</td></tr>`;
  }).join('') + mensagens.map(([titulo, m]) =>
    `<tr title="mensagem para ${escapar(m.para)}"><td>${escapar(titulo)} <small>(mensagem)</small></td><td class="num">${escapar(texto(m.valor))}</td></tr>`).join('');
}

function escapar(s) {
  return String(s).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
}

// ---------------------------------------------------------------- abas do painel

let abaAtual = 'programa';
function mostrarAba(nome, guardar = false) {
  const botao = document.querySelector(`.abas-painel [data-aba="${nome}"]`);
  if (!botao || botao.hidden) return;
  abaAtual = nome;
  for (const b of document.querySelectorAll('.abas-painel [role="tab"]')) {
    const sim = b === botao;
    b.setAttribute('aria-selected', String(sim));
    b.tabIndex = sim ? 0 : -1;
    $(b.getAttribute('aria-controls')).hidden = !sim;
  }
  // o gráfico se redesenha sozinho quando a aba aparece (ResizeObserver do #graficos)
  if (guardar) { salvo.abaPainel = nome; salvar(); }
}
function mostrarAbaVariaveis(sim) {
  if ($('abaVariaveis').hidden === !sim) return;
  $('abaVariaveis').hidden = !sim;
  if (!sim && abaAtual === 'variaveis') mostrarAba($('abaPrograma').hidden ? 'sensores' : 'programa');
}
for (const b of document.querySelectorAll('.abas-painel [role="tab"]')) {
  b.addEventListener('click', () => mostrarAba(b.dataset.aba, true));
  b.addEventListener('keydown', ev => {                  // setas trocam de aba, como nas abas do sistema
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    ev.preventDefault();
    ev.stopPropagation();
    const abas = [...document.querySelectorAll('.abas-painel [role="tab"]')].filter(x => !x.hidden);
    const i = (abas.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : abas.length - 1)) % abas.length;
    mostrarAba(abas[i].dataset.aba, true);
    abas[i].focus();
  });
}

function montarFonte() {
  const pre = $('fonte');
  if (!P) {
    pre.outerHTML = `<p class="vazio" id="fonte">Nenhum programa carregado. No VS Code, abra o seu programa e escolha
      <b>Terminal → Executar Tarefa → Simular no computador</b>. Pelo terminal:
      <code>python simular.py meu_programa.py</code></p>`;
    return;
  }
  pre.innerHTML = P.fonte.replace(/\r/g, '').split('\n').map((t, i) => {
    let html = escapar(t);
    const k = t.indexOf('#');
    if (k >= 0 && !/['"]/.test(t.slice(0, k))) html = escapar(t.slice(0, k)) + `<span class="c">${escapar(t.slice(k))}</span>`;
    const n = i + 1, p = paradas.has(n);
    // o número de uma linha com código liga e desliga o ponto de parada
    const nl = linhasComCodigo.has(n)
      ? `<span class="nl cod${p ? ' parada' : ''}" role="button" tabindex="0" aria-pressed="${p}" aria-label="Ponto de parada na linha ${n}">${n}</span>`
      : `<span class="nl">${n}</span>`;
    return `<span class="ln" data-n="${n}">${nl}${html || ' '}</span>`;
  }).join('');
  pre.scrollTop = 0;
  linhasMarcadas = [];
}

/* Dentro da página de programar, a linha que está rodando acende no editor dela (ESTLinhasDoSimulador). */
let ultimoAviso = '';
function avisarEditor() {
  if (!document.documentElement.classList.contains('embutido')) return;
  const linhas = {estado, ativa: [], dentro: [], erro: []};
  if (estado === 'erro' && vm.erro) linhas.erro.push(linhaDoPc(vm.erro.pc));
  else if (estado === 'rodando' || estado === 'pausado') {
    for (const th of vm.ativas()) linhas[th.esperandoThread ? 'dentro' : 'ativa'].push(linhaDoPc(th.pc));
  }
  const texto = JSON.stringify(linhas);
  if (texto === ultimoAviso) return;
  ultimoAviso = texto;
  try { if (window.parent.ESTLinhasDoSimulador) window.parent.ESTLinhasDoSimulador(linhas); } catch (e) { /* outra origem */ }
}
/* A página de programar já mostra o código ao lado: a aba Programa sai (os pontos de parada ficam no editor dela). */
function esconderFonte(sim) {
  $('abaPrograma').hidden = sim;
  if (sim && abaAtual === 'programa') mostrarAba('sensores');
}

let linhasMarcadas = [];
function marcarLinhas() {
  const pre = $('fonte');
  if (!vm || !pre || pre.tagName !== 'PRE') return;
  avisarEditor();
  for (const el of linhasMarcadas) el.classList.remove('ativa', 'dentro', 'erro');
  linhasMarcadas = [];
  const marcar = (n, classe) => {
    const el = pre.children[n - 1];
    if (el) { el.classList.add(classe); linhasMarcadas.push(el); }
    return el;
  };
  if (estado === 'erro' && vm.erro) { marcar(linhaDoPc(vm.erro.pc), 'erro'); return; }
  if (estado !== 'rodando' && estado !== 'pausado') return;
  let principal = null;
  for (const th of vm.ativas()) {
    const n = linhaDoPc(th.pc);
    if (!n) continue;
    const el = marcar(n, th.esperandoThread ? 'dentro' : 'ativa');
    if (!th.esperandoThread) principal = el;
  }
  // mantém a linha que está rodando visível dentro da caixa do programa
  if (principal && (principal.offsetTop < pre.scrollTop || principal.offsetTop > pre.scrollTop + pre.clientHeight - 20)) {
    pre.scrollTop = principal.offsetTop - pre.clientHeight / 3;
  }
}

function atualizarAvisos() {
  // os da compilação já aparecem nas mensagens da página de programar: ao lado do código, só os da corrida
  const daCompilacao = P && P.avisos ? P.avisos : [], daCorrida = [...robo.avisos];
  const caixa = $('avisos');
  caixa.hidden = !daCompilacao.length && !daCorrida.length;
  caixa.classList.toggle('so-compilacao', !daCorrida.length);
  caixa.innerHTML = daCompilacao.map(a => `<p class="da-compilacao">${escapar(a)}</p>`).join('') +
                    daCorrida.map(a => `<p>${escapar(a)}</p>`).join('');
}

const TEXTO_ESTADO = {
  sem: 'Nenhum programa',
  pronto: 'Pronto para executar',
  rodando: 'Executando',
  pausado: 'Pausado',
};

function atualizarEstado() {
  const bt = $('btExecutar');
  bt.disabled = !vm;
  $('btProxima').disabled = !vm || !marcas.length;
  bt.textContent = {rodando: 'Pausar', pausado: 'Continuar', terminou: 'Executar de novo', erro: 'Executar de novo'}[estado] || 'Executar';
  if (acabou() && estado !== 'rodando') bt.textContent = 'Executar de novo';
  $('btPausar').disabled = !(estado === 'rodando' || (estado === 'pausado' && !acabou()));
  $('btPausar').textContent = estado === 'pausado' && !acabou() ? 'Continuar' : 'Pausar';
  const el = $('estado');
  el.title = '';
  el.className = 'estado' + (estado === 'terminou' ? ' ok' : estado === 'erro' ? ' erro' : '');
  if (erroCarga) { el.textContent = `Este programa não pode ser simulado: ${erroCarga.message}`; el.title = `byte ${erroCarga.pc}`; }
  else if (prova && prova.resultado && estado !== 'rodando' && estado !== 'erro') {
    el.textContent = prova.resultado.ok ? 'Desafio cumprido!' : 'Desafio não cumprido';
    el.className = 'estado ' + (prova.resultado.ok ? 'ok' : 'erro');
  } else if (estado === 'terminou') el.textContent = `O programa terminou em ${num(tFim)} s`;
  else if (estado === 'erro') {
    const n = linhaDoPc(vm.erro.pc);
    el.textContent = `Erro${n ? ` na linha ${n}` : ''}: ${vm.erro.message}`;
    el.title = `byte ${vm.erro.pc}`;
  }
  else if (estado === 'pausado' && motivoParada) {
    el.textContent = motivoParada.tipo === 'parada' ? `Ponto de parada: pausado na linha ${motivoParada.linha}`
      : `Pausado na linha ${motivoParada.linha}: aperte Próxima linha ou Continuar`;
  } else if (estado === 'rodando' && passoAPasso) el.textContent = 'Executando até a próxima linha';
  else el.textContent = TEXTO_ESTADO[estado];
  if (erroCarga) el.className = 'estado erro';
}

function atualizarRelogio() {
  $('relogio').textContent = `${num(estado === 'terminou' || estado === 'erro' ? tFim : tSim)} s`;
}

function atualizarLuzSom() {
  const luz = corDaLuz(), el = $('luz');
  el.className = 'luz' + (luz ? ' acesa' : '');
  el.style.background = luz || '';
  el.style.color = luz || '';
  $('luzNome').textContent = robo.luz === null ? 'luz apagada' : `luz ${NOMES_LUZ[robo.luz]}`;
  $('som').textContent = tSim < somAte && estado !== 'pronto' ? somTexto : '';
}

function atualizarPainel() {
  atualizarSensores();
  desenharGraficos();
  atualizarMotores();
  atualizarVariaveis();
  atualizarLuzSom();
  atualizarRelogio();
  marcarLinhas();
  atualizarStatusDesafio();
  atualizarOBR();
  atualizarResultado();
  if (atualizarPainel.avisos !== robo.avisos.size) { atualizarPainel.avisos = robo.avisos.size; atualizarAvisos(); }
}

function atualizarTudo() {
  atualizarEstado();
  atualizarPainel();
  desenharLcd();
}

// ---------------------------------------------------------------- medidas do robô

const CAMPOS_ROBO = [
  ['roda_cm', 'Diâmetro da roda', 1, 20, 0.1],
  ['entre_rodas_cm', 'Entre as rodas', 3, 40, 0.1],
  ['rpm_max', 'Rotação com potência 100 (rpm)', 10, 600, 1],
];
const CAMPOS_CORPO = [['frente', 'à frente'], ['tras', 'atrás'], ['largura', 'largura']];

function montarMedidas() {
  const cfg = robo.config;
  const motor = (chave) => `<select data-chave="${chave}">${'ABCD'.split('').map(l => `<option${cfg[chave] === l ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  let html = P && P.robo ? '<p class="nota">O tamanho da roda, a distância entre as rodas, os motores, o invertido e o ' +
    'preto de cada sensor vêm do <code>calibracao.py</code> da sua pasta, com que o programa foi compilado (cada porta com ' +
    'preto lá vira um sensor de cor).</p>' : '';
  html += '<table class="medidas"><tbody>';
  for (const [k, rotulo, min, max, passo] of CAMPOS_ROBO) {
    html += `<tr><td colspan="3" class="rotulo">${rotulo}</td><td colspan="2"><input type="number" data-chave="${k}" min="${min}" max="${max}" step="${passo}" value="${cfg[k]}"></td></tr>`;
  }
  html += `<tr><td colspan="3" class="rotulo">Motor da roda esquerda / direita</td><td>${motor('motor_esquerdo')}</td><td>${motor('motor_direito')}</td></tr>`;
  html += `<tr><td colspan="5" class="rotulo"><label class="marcar"><input type="checkbox" data-chave="invertido"${cfg.invertido ? ' checked' : ''}> Motores invertidos (potência positiva anda de ré)</label></td></tr>`;
  html += '</tbody></table><table class="medidas"><thead><tr><th>Porta</th><th>Sensor</th><th>à frente</th><th>à esquerda</th><th>preto</th></tr></thead><tbody>';
  for (const [p, s] of Object.entries(cfg.portas)) {
    const tipo = [['cor', 'cor'], ['ultrassom', 'ultrassom'], ['giroscopio', 'giroscópio'], ['nenhum', 'nenhum']]
      .map(([t, nome]) => `<option value="${t}"${s.tipo === t ? ' selected' : ''}>${nome}</option>`).join('');
    html += `<tr><td><span class="amostra" style="background:${corDoSensor(p)}"></span>S${p}</td>
      <td><select data-porta="${p}" data-chave="tipo">${tipo}</select></td>
      <td><input type="number" data-porta="${p}" data-chave="frente" min="-30" max="40" step="0.1" value="${s.frente}"></td>
      <td><input type="number" data-porta="${p}" data-chave="esquerda" min="-20" max="20" step="0.1" value="${s.esquerda}"></td>
      <td><input type="number" data-porta="${p}" data-chave="preto" min="0" max="90" step="1" value="${s.preto ?? 10}"${s.tipo === 'cor' ? '' : ' disabled'}></td></tr>`;
  }
  html += '</tbody></table><table class="medidas"><thead><tr><th>Corpo</th>' + CAMPOS_CORPO.map(c => `<th>${c[1]}</th>`).join('') + '</tr></thead><tbody><tr><td></td>';
  for (const [k] of CAMPOS_CORPO) html += `<td><input type="number" data-corpo="${k}" min="1" max="60" step="0.5" value="${cfg.corpo[k]}"></td>`;
  html += '</tr></tbody></table>';
  const doDesafio = robo.config !== configDoAluno;
  if (doDesafio) html = '<p class="nota">Neste desafio o robô é o do desafio (veja o objetivo). As suas medidas voltam quando ' +
    'você sai dele.</p>' + html;
  $('formMedidas').innerHTML = html;
  for (const el of $('formMedidas').querySelectorAll('input, select')) if (doDesafio) el.disabled = true;
  $('btPadrao').disabled = doDesafio;
}

$('formMedidas').addEventListener('change', ev => {
  if (robo.config !== configDoAluno) { montarMedidas(); return; }      // no desafio com robô próprio, não muda
  const el = ev.target, cfg = robo.config, chave = el.dataset.chave;
  let v = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' ? el.value : parseFloat(el.value);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) { montarMedidas(); return; }
    v = Math.max(+el.min, Math.min(+el.max, v));
  }
  if (el.dataset.corpo) cfg.corpo[el.dataset.corpo] = v;
  else if (el.dataset.porta) {
    const s = cfg.portas[el.dataset.porta];
    s[chave] = v;
    if (chave === 'tipo' && v === 'cor' && !Number.isFinite(s.preto)) s.preto = 10;
  } else cfg[chave] = v;
  salvo.robo = cfg;
  salvar();
  robo.cache.clear();
  if (chave === 'tipo') montarMedidas();          // liga/desliga o campo "preto"
  else if (typeof v === 'number') el.value = v;
  atualizarPainel();
});

$('btPadrao').addEventListener('click', () => {
  const padrao = copia(EST.ROBO_PADRAO);
  for (const k of Object.keys(configDoAluno)) delete configDoAluno[k];
  Object.assign(configDoAluno, padrao);
  delete salvo.robo;
  salvar();
  aplicarRoboDoDesafio();
  atualizarPainel();
});

// ---------------------------------------------------------------- controles

// troca a pista do robô, avisando os extras da pista que sai e da que entra
function usarPista(nova) {
  const antes = EST.EXTRAS[pista.id];
  if (antes && antes.desativar) antes.desativar();
  pista = nova;
  robo.pista = pista;
  const extra = EST.EXTRAS[pista.id];
  if (extra && extra.ativar) extra.ativar(robo);
}

function trocarPista(id) {
  usarPista(montarPista(id));
  if (!desafio) aplicarRoboDoDesafio();
  if (!P || !P.pista) {             // a pista de um exemplo da demonstração não fica guardada
    salvo.pista = pista.id;
    salvar();
  }
  $('pista').value = pista.id;
  marcarOnde();
  if (pista.id === MINHA && !pista.linhas.length) editando = true;      // pista em branco: já abre desenhando
  if (pista.id === MINHA_OBR && !pista.obr.arena.percurso.length) editandoOBR = true;
  zoom.fator = 1;                           // pista nova: vista inteira
  limitarZoom();
  atualizarEditor();
  dimensionar();
  reiniciar();
}

// nome no topo, programa no painel, botão de toque e avisos de compilação do programa atual
function mostrarPrograma() {
  if (P) {
    const gerado = P.gerado ? ` · gerado em ${escapar(P.gerado)}` : '';
    $('arquivo').innerHTML = `<strong>${escapar(P.nome)}</strong> · ${codigo ? codigo.length : 0} bytes${gerado}`;
    document.title = `${P.nome}: simulador do robô EST`;
  }
  carregarParadas();
  montarFonte();
  btToque.hidden = !usaToque;
  soltarPendente = null;
  apertar(false);
  $('botoes').hidden = !usaBotoes;
  apertarBotao(0);
  atualizarAvisos();
}

/** Outro programa na mesma pista e no mesmo desafio (o Testar da página de programar): o robô volta para a largada. */
function novoPrograma(dados) {
  lerPrograma(dados);
  vm = novaVM();
  reiniciar();
  mostrarPrograma();
}

function trocarExemplo(i) {
  exemplo = i;
  lerPrograma(PROGRAMAS[i]);
  vm = novaVM();
  try { location.replace('#' + encodeURIComponent(chaveDe(P))); } catch (e) { /* fica sem guardar */ }
  if (!desafio && P.pista && EST.PISTAS.some(p => p.id === P.pista)) trocarPista(P.pista);
  else reiniciar();
  mostrarPrograma();
}

// ---------------------------------------------------------------- arena da OBR (obr.js)

// as marcas de lápis entre os ladrilhos (montando: a grade inteira, para escolher onde vai cada um)
function desenharLadrilhos(c) {
  const {LADO, BORDA} = EST.OBR, a = pista.obr.arena;
  c.save();
  c.lineWidth = 0.3;
  if (editandoOBR) {
    c.setLineDash([1, 1]);
    c.strokeStyle = '#c6cedb';
    for (let col = 0; col < a.colunas; col++) {
      for (let lin = 0; lin < a.linhas; lin++) c.strokeRect(BORDA + col * LADO, BORDA + lin * LADO, LADO, LADO);
    }
    c.setLineDash([]);
  }
  c.strokeStyle = '#d2d8e2';
  for (const t of a.percurso) c.strokeRect(BORDA + t.c * LADO, BORDA + t.r * LADO, LADO, LADO);
  c.restore();
}

// checkpoints (marcador laranja), partida, números do percurso (montando) e o ladrilho onde o robô está (rodada)
function desenharMarcasOBR(c) {
  const {LADO, BORDA} = EST.OBR, perc = pista.obr.arena.percurso;
  const canto = t => [BORDA + t.c * LADO, BORDA + t.r * LADO];
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const t of perc) {
    if (!t.checkpoint) continue;
    const [x0, y0] = canto(t);
    c.fillStyle = '#f08a24';
    c.strokeStyle = '#a4520c';
    c.lineWidth = 0.3;
    c.beginPath(); c.arc(x0 + 4, y0 + 4, 2, 0, 2 * Math.PI); c.fill(); c.stroke();
  }
  if (perc.length) {
    const [x0, y0] = canto(perc[0]);
    c.fillStyle = '#586079';
    c.font = 'bold 2.6px "Segoe UI", system-ui, sans-serif';
    c.fillText('PARTIDA', x0 + LADO / 2, y0 + 3);
  }
  c.font = 'bold 2.8px "Segoe UI", system-ui, sans-serif';
  if (editandoOBR) {
    perc.forEach((t, i) => {
      const [x0, y0] = canto(t);
      const vez = perc.slice(0, i).filter(q => q.c === t.c && q.r === t.r).length;    // passa de novo: ao lado
      const x = x0 + LADO - 4 - vez * 5.5, y = y0 + LADO - 4;
      c.fillStyle = i === escolhidoOBR ? '#e8792b' : 'rgba(34, 80, 255, 0.85)';
      c.beginPath(); c.arc(x, y, 2.4, 0, 2 * Math.PI); c.fill();
      c.fillStyle = '#ffffff';
      c.fillText(String(i + 1), x, y + 0.1);
    });
    const t = perc[escolhidoOBR];
    if (t) {
      const [x0, y0] = canto(t);
      c.strokeStyle = '#e8792b';
      c.lineWidth = 0.8;
      c.strokeRect(x0 + 0.4, y0 + 0.4, LADO - 0.8, LADO - 0.8);
    }
  } else if (placar && !placar.fim && estado !== 'pronto' && perc[placar.k]) {
    const [x0, y0] = canto(perc[placar.k]);
    c.setLineDash([1.2, 0.8]);
    c.strokeStyle = 'rgba(34, 80, 255, 0.7)';
    c.lineWidth = 0.5;
    c.strokeRect(x0 + 0.5, y0 + 0.5, LADO - 1, LADO - 1);
  }
  c.restore();
}

function dicaOBR() {
  const rodada = ' Executar começa a rodada de 5 minutos; Reiniciar recomeça. O robô sai sempre do ladrilho de partida.';
  if (pista.id !== MINHA_OBR) return pista.dica + rodada;
  if (editandoOBR) {
    return 'Clique nos quadrados da grade, um depois do outro, para fazer o caminho do robô: o primeiro é a partida e o ' +
           'último é a chegada (faixa vermelha). "Meia-volta" faz um beco sem saída; Shift + clique passa de novo por um ' +
           'ladrilho (cruzamento). Clique num ladrilho já colocado para escolher o perigo dele ou pôr um checkpoint.';
  }
  if (!pista.obr.arena.percurso.length) return 'Arena em branco: aperte "Montar o percurso" para fazer a sua com ladrilhos de 30 cm.';
  return 'A arena que você montou, guardada neste navegador.' + rodada;
}

function atualizarEditorOBR() {
  // imprimir: qualquer arena da OBR que esteja certa (a pronta, a sorteada ou a montada)
  $('imprimirOBR').hidden = !(pista.obr && pista.obr.arena.percurso.length >= 2 && !pista.obr.erros.length);
  $('sorteioOBR').hidden = pista.id !== SORTEADA;
  if (pista.id === SORTEADA && document.activeElement !== $('sementeOBR')) $('sementeOBR').value = sementeOBR();
  const minha = pista.id === MINHA_OBR;
  if (!minha) { editandoOBR = false; escolhidoOBR = -1; }
  $('editorOBR').hidden = !minha;
  $('itensOBR').hidden = !editandoOBR;
  $('btMontarOBR').setAttribute('aria-pressed', String(editandoOBR));
  $('btMontarOBR').textContent = editandoOBR ? 'Pronto' : 'Montar o percurso';
  if (!minha) return;
  const a = pista.obr.arena, t = a.percurso[escolhidoOBR];
  $('btTirarOBR').disabled = !a.percurso.length;
  $('btBecoOBR').disabled = a.percurso.length < 2;
  $('btApagarOBR').disabled = !a.percurso.length;
  $('colunasOBR').value = a.colunas;
  $('linhasOBR').value = a.linhas;
  $('nivelOBR').value = String(a.nivel);
  $('escolhidoOBR').hidden = !t;
  if (t) {
    const n = escolhidoOBR + 1, papel = n === 1 ? ' (partida)' : n === a.percurso.length ? ' (chegada)' : '';
    $('numeroOBR').textContent = `Ladrilho ${n}${papel}`;
    $('elementoOBR').value = t.elemento === 'gap' ? `gap${t.gap}` : t.elemento === 'T' && t.ramo ? `T${t.ramo}` : t.elemento;
    $('checkpointOBR').checked = !!t.checkpoint;
    $('suaveOBR').checked = t.curva === 'suave';
    $('verdeDepoisOBR').value = t.verdeDepois || '';
  }
  const erros = pista.obr.erros;
  $('errosOBR').hidden = !erros.length;
  $('errosOBR').textContent = erros.length ? `Para valer a rodada, corrija: ${erros.join('; ')}.` : '';
}

// montando a arena: clique num quadrado da grade encostado no último ladrilho para pôr o próximo; num ladrilho já
// colocado, escolhe ele (se o percurso passa mais de uma vez, cada clique escolhe uma das vezes); Shift: passa de novo
function cliqueOBR(x, y, shift) {
  const {LADO, BORDA} = EST.OBR, a = pista.obr.arena, perc = a.percurso;
  const c = Math.floor((x - BORDA) / LADO), r = Math.floor((y - BORDA) / LADO);
  if (c < 0 || r < 0 || c >= a.colunas || r >= a.linhas) return;
  const ultimo = perc[perc.length - 1], encosta = !ultimo || EST.OBR.vizinhos(ultimo, {c, r});
  const vezes = perc.map((t, i) => (t.c === c && t.r === r ? i : -1)).filter(i => i >= 0);
  if (vezes.length && !(shift && encosta)) {
    const k = vezes.indexOf(escolhidoOBR);
    escolhidoOBR = k < 0 ? vezes[vezes.length - 1] : vezes[(k + vezes.length - 1) % vezes.length];
    atualizarEditor();
    return;
  }
  if (!encosta) return;
  perc.push({c, r, elemento: ''});
  escolhidoOBR = -1;
  mudouArenaOBR();
}

function mudouArenaOBR() {
  salvo.arenaOBR = copia(pista.obr.arena);
  salvar();
  const antes = [pista.largura, pista.altura];
  pista = montarPista(MINHA_OBR);
  robo.pista = pista;
  robo.cache.clear();
  if (antes[0] !== pista.largura || antes[1] !== pista.altura) dimensionar();
  reiniciar();
  atualizarEditor();
}

const ladrilhoEscolhido = () => pista.obr && pista.obr.arena.percurso[escolhidoOBR];

// a faixa vermelha está embaixo do robô (de trás até a frente, pela linha do meio)?
function sobreVermelho() {
  const corpo = robo.config.corpo;
  for (let f = -corpo.tras; f <= corpo.frente; f += 1) {
    const [px, py] = robo.ponto(f, 0);
    if (pista.vermelhos.some(q => px >= q.x && px <= q.x + q.w && py >= q.y && py <= q.y + q.h)) return true;
  }
  return false;
}

function verificarOBR() {
  const r = placar.passo({t: tSim, x: robo.x, y: robo.y, parado: tSim - ultimoMovimento, sobreVermelho: sobreVermelho()});
  if (!r) return;
  if (r.falha) {
    falhaDeProgresso(r);
  } else if (r.fim) {
    if (estado === 'rodando') { estado = 'pausado'; if (audio) audio.suspend(); }     // o robô para onde acabou
    silenciar();
    atualizarTudo();
  }
}

// falha de progresso: o robô volta ao último checkpoint e o programa recomeça do início (como na OBR)
function falhaDeProgresso(r) {
  silenciar();
  robo.reiniciar();
  robo.colocar(r.largada.x, r.largada.y, r.largada.ang);
  robo.rastro = [[robo.x, robo.y]];
  if (vm) vm.reiniciar();
  if (estado === 'terminou') estado = 'rodando';
  ultimoMovimento = tSim;
  posAnterior = [robo.x, robo.y, robo.ang];
  desenharLcd(true);
  atualizarTudo();
}

function atualizarOBR() {
  const mostra = !!pista.obr && !desafio;
  $('cartaoOBR').hidden = $('obrStatus').hidden = !mostra;
  if (!mostra) return;
  let pontos = '0', tempo = '5:00', conta = '', texto, classe = 'desafio-status';
  if (!placar) {
    texto = editandoOBR ? 'Montando a arena: aperte "Pronto" para correr.'
      : pista.obr.erros.length ? 'A arena tem problemas: veja a lista em cima da pista.' : 'Monte o percurso para correr.';
  } else {
    const p = placar.pontos, resta = Math.max(0, EST.OBR.RODADA - tSim);
    pontos = String(placar.total);
    tempo = `${Math.floor(resta / 60)}:${String(Math.floor(resta % 60)).padStart(2, '0')}`;
    conta = `ladrilhos ${p.ladrilhos} · perigos ${p.perigos} · chegada ${p.chegada} · falhas de progresso ${placar.falhas} · ` +
            `ladrilho ${placar.k + 1} de ${placar.percurso.length} · ${placar.tentativa}ª tentativa`;
    texto = estado === 'pronto' ? 'Aperte Executar para começar a rodada.' : placar.ultimo;
    if (placar.fim) classe += placar.pontos.chegada ? ' ok' : ' falhou';
  }
  $('obrPontos').textContent = pontos;
  $('obrTempo').textContent = tempo;
  $('obrConta').textContent = conta;
  if ($('obrStatus').textContent !== texto) $('obrStatus').textContent = texto;
  $('obrStatus').className = classe;
  $('btFalhaOBR').disabled = !placar || !!placar.fim || estado === 'pronto';
}

$('btFalhaOBR').addEventListener('click', () => {
  if (placar && !placar.fim && estado !== 'pronto') falhaDeProgresso(placar.falha('declarada pelo capitão'));
});
$('btMontarOBR').addEventListener('click', () => {
  editandoOBR = !editandoOBR;
  escolhidoOBR = -1;
  reiniciar();
  atualizarEditor();
});
$('btTirarOBR').addEventListener('click', () => { pista.obr.arena.percurso.pop(); escolhidoOBR = -1; mudouArenaOBR(); });
$('btImprimirOBR').addEventListener('click', () => {
  const titulo = pista.id === SORTEADA ? `Arena OBR sorteada nº ${sementeOBR()}` : pista.nome;
  EST.ImprimirArena.abrir(pista, titulo);
});
// arena sorteada: outro número ao acaso, ou o número que a turma combinou
$('btSortearOBR').addEventListener('click', () => {
  let n;
  do { n = 1 + Math.floor(Math.random() * 9999); } while (n === salvo.sementeOBR);
  salvo.sementeOBR = n;
  salvar();
  trocarPista(SORTEADA);
});
$('sementeOBR').addEventListener('change', ev => {
  const n = Number(ev.target.value);
  if (Number.isInteger(n) && n >= 1 && n <= 9999) {
    salvo.sementeOBR = n;
    salvar();
    trocarPista(SORTEADA);
  } else {
    ev.target.value = sementeOBR();
  }
});
$('btBecoOBR').addEventListener('click', () => {
  const perc = pista.obr.arena.percurso;
  if (perc.length < 2) return;
  const antes = perc[perc.length - 2];
  perc.push({c: antes.c, r: antes.r, elemento: ''});
  mudouArenaOBR();
});
$('btApagarOBR').addEventListener('click', () => {
  if (!window.confirm('Apagar o percurso inteiro desta arena?')) return;
  pista.obr.arena.percurso = [];
  escolhidoOBR = -1;
  mudouArenaOBR();
});
for (const [id, campo, min, max] of [['colunasOBR', 'colunas', 2, 12], ['linhasOBR', 'linhas', 2, 9]]) {
  $(id).addEventListener('change', ev => {
    const v = parseInt(ev.target.value, 10);
    if (Number.isFinite(v)) pista.obr.arena[campo] = Math.max(min, Math.min(max, v));
    escolhidoOBR = -1;
    mudouArenaOBR();
  });
}
$('nivelOBR').addEventListener('change', ev => { pista.obr.arena.nivel = ev.target.value === '2' ? 2 : 1; mudouArenaOBR(); });
$('elementoOBR').addEventListener('change', ev => {
  const t = ladrilhoEscolhido(), v = ev.target.value;
  if (!t) return;
  delete t.gap;
  delete t.ramo;
  if (v.startsWith('gap')) { t.elemento = 'gap'; t.gap = Number(v.slice(3)); }
  else if (v === 'Tdireita' || v === 'Treto') { t.elemento = 'T'; t.ramo = v === 'Tdireita' ? 'direita' : 'reto'; }
  else t.elemento = v;
  mudouArenaOBR();
});
$('checkpointOBR').addEventListener('change', ev => {
  const t = ladrilhoEscolhido();
  if (!t) return;
  if (ev.target.checked) t.checkpoint = true; else delete t.checkpoint;
  mudouArenaOBR();
});
$('suaveOBR').addEventListener('change', ev => {
  const t = ladrilhoEscolhido();
  if (!t) return;
  if (ev.target.checked) t.curva = 'suave'; else delete t.curva;
  mudouArenaOBR();
});
$('verdeDepoisOBR').addEventListener('change', ev => {
  const t = ladrilhoEscolhido();
  if (!t) return;
  if (ev.target.value) t.verdeDepois = ev.target.value; else delete t.verdeDepois;
  mudouArenaOBR();
});

// ---------------------------------------------------------------- trilha de desafios

let ultimoMovimento = 0, posAnterior = null;      // para saber há quanto tempo o robô está parado

const cumprido = id => !!(salvo.desafios[id] && salvo.desafios[id].feito);
// um desafio destrava quando o anterior é cumprido (ou quando o professor libera todos); o que já foi cumprido fica
// liberado mesmo se um desafio novo entrar antes dele na trilha. O desafio que veio num link de programa também.
const liberadoNa = (lista, i) => i === 0 || salvo.desafiosLivres === true || cumprido(lista[i].id)
  || lista[i].id === salvo.desafioDoLink || cumprido(lista[i].depois || lista[i - 1].id);     // depois: o que abre este
const liberado = i => liberadoNa(EST.DESAFIOS, i);

/* Trilhas a mais, que os extras com código acrescentam (EST.app.desafiosExtras): aparecem separadas no seletor, com
   a própria numeração, e cada uma destrava na ordem dela. */
const trilhasExtras = [];
function acharDesafio(id) {
  for (const t of [{titulo: '', desafios: EST.DESAFIOS}, ...trilhasExtras]) {
    const i = t.desafios.findIndex(d => d.id === id);
    if (i >= 0) return {d: t.desafios[i], lista: t.desafios, i, trilha: t};
  }
  return null;
}
const proximoDesafio = d => {
  const a = !d || d.surpresa ? null : acharDesafio(d.id);
  return a ? a.lista[a.i + 1] || null : null;
};
// o desafio surpresa (arena sorteada e uma tarefa a mais) abre depois do percurso completo da OBR
const surpresaLiberada = () => salvo.desafiosLivres === true || cumprido('obr');
const surpresasCumpridas = () => Object.values(salvo.surpresas && typeof salvo.surpresas === 'object' ? salvo.surpresas : {})
  .filter(v => v && v.feito).length;
// o que ficou guardado da tentativa (cumprido, melhor tempo): na surpresa, de cada arena
const guardadoDo = d => (d.surpresa ? (salvo.surpresas || {})[d.semente] : salvo.desafios[d.id]);

function pistaDoDesafio(d) {
  const p = EST.copiaPista(typeof d.pista === 'string' ? EST.PISTAS.find(q => q.id === d.pista) : d.pista);
  p.largada = d.largada;
  return p;
}

function novaProva() {
  prova = desafio ? {} : null;
  ultimoMovimento = 0;
  posAnterior = [robo.x, robo.y, robo.ang];
  $('avisoDesafio').textContent = '';
  mostrarDesafio();
}

function montarSeletorDesafio() {
  $('desafio').innerHTML = '<option value="">Nenhum (treino livre)</option>' + EST.DESAFIOS.map((d, i) => {
    const livre = liberado(i);
    return `<option value="${d.id}"${livre ? '' : ' disabled'}>${i + 1}. ${escapar(d.titulo)}${cumprido(d.id) ? ' ✓' : ''}</option>`;
  }).join('') + `<option value="surpresa"${surpresaLiberada() ? '' : ' disabled'}>Surpresa: tarefa sorteada na arena da OBR`
    + `${surpresasCumpridas() ? ` (${surpresasCumpridas()} ✓)` : ''}</option>`
    + trilhasExtras.map(t => `<optgroup label="${escapar(t.titulo)}">` + t.desafios.map((d, i) =>
      `<option value="${d.id}"${liberadoNa(t.desafios, i) ? '' : ' disabled'}>${i + 1}. ${escapar(d.titulo)}`
      + `${cumprido(d.id) ? ' ✓' : ''}</option>`).join('') + '</optgroup>').join('');
  $('desafio').value = desafio ? desafio.id : '';
  montarOnde();
}

/* doLink: o desafio veio no link de um programa (a página de programar), e abre mesmo que ainda não esteja
   destravado aqui; semente: o número da arena do desafio surpresa; forcar: já estava nele (os extras trocaram a
   trilha). */
function entrarDesafio(id, {doLink = false, semente = 0, forcar = false} = {}) {
  if (id === 'surpresa') {
    if (!surpresaLiberada() && !doLink && !forcar) return;
    if (Number.isInteger(semente) && semente >= 1 && semente <= 9999) salvo.sementeOBR = semente;
    desafio = EST.desafioSurpresa(sementeOBR());
  } else {
    const a = acharDesafio(id);
    if (!a || !(doLink || forcar || liberadoNa(a.lista, a.i))) return;
    desafio = a.d;
  }
  if (doLink) salvo.desafioDoLink = id;
  salvo.desafio = id;                       // o simular.py abre a página de novo: volta neste desafio
  salvar();
  usarPista(pistaDoDesafio(desafio));
  aplicarRoboDoDesafio();
  $('pista').value = 'desafio';
  montarSeletorDesafio();
  zoom.fator = 1;
  limitarZoom();
  atualizarEditor();
  dimensionar();
  reiniciar();
}

function sairDesafio() {
  desafio = null;
  salvo.desafio = '';
  salvar();
  aplicarRoboDoDesafio();
  montarSeletorDesafio();
  trocarPista((P && P.pista) || salvo.pista);
}

function verificarDesafio() {
  const r = desafio.verificar(prova, {
    t: tSim, x: robo.x, y: robo.y, frente: robo.ponto(robo.config.corpo.frente, 0), parado: tSim - ultimoMovimento,
    terminou: estado === 'terminou', batidas: robo.batidas, pista, sobreVermelho: !!pista.vermelhos && sobreVermelho(),
    luz: robo.luz, sons: sonsTocados, tela: robo.tela.filter(o => o.texto !== undefined).map(o => o.texto),
  });
  if (!r) return;
  prova.resultado = r;
  prova.tempo = tSim;
  if (r.ok) {
    const antes = guardadoDo(desafio);
    const melhor = Math.min(antes && Number.isFinite(antes.tempo) ? antes.tempo : Infinity, Math.round(tSim * 10) / 10);
    if (desafio.surpresa) {
      if (!salvo.surpresas || typeof salvo.surpresas !== 'object') salvo.surpresas = {};
      salvo.surpresas[desafio.semente] = {feito: true, tempo: melhor};
    } else {
      salvo.desafios[desafio.id] = {feito: true, tempo: melhor};
    }
    salvar();
    montarSeletorDesafio();
  }
  if (estado === 'rodando') { estado = 'pausado'; if (audio) audio.suspend(); }      // o robô para onde acabou
  $('avisoDesafio').textContent = r.ok ? 'Desafio cumprido!' : `Desafio não cumprido: ${r.motivo}`;
  mostrarDesafio();
  atualizarTudo();
}

// só aparece se o robô ou a caixa foi arrastado nesta pista
function mostrarVoltarLugar() {
  $('btLargada').hidden = !!desafio || !!pista.obr || !(salvo.largadas[pista.id] || salvo.caixas[pista.id]);
}

function mostrarDesafio() {
  $('cartaoDesafio').hidden = !desafio;
  $('pista').disabled = !!desafio;
  mostrarVoltarLugar();
  $('desafioStatus').hidden = !desafio;
  if (!desafio) return;
  $('surpresaOpcoes').hidden = !desafio.surpresa;
  if (desafio.surpresa) {
    $('desafioNum').textContent = `Desafio surpresa · arena nº ${desafio.semente}`;
    $('desafioProgresso').textContent = surpresasCumpridas() ? `surpresas cumpridas: ${surpresasCumpridas()}` : '';
    $('sementeSurpresa').value = desafio.semente;
  } else {
    const {lista, i, trilha} = acharDesafio(desafio.id), total = lista.length;
    $('desafioNum').textContent = `${trilha.titulo ? `${trilha.titulo} · desafio` : 'Desafio'} ${i + 1} de ${total}`;
    $('desafioProgresso').textContent = `cumpridos: ${lista.filter(d => cumprido(d.id)).length} de ${total}`;
  }
  $('btLinkDesafio').hidden = !paginaDeProgramar();
  $('linkDesafio').hidden = true;
  $('desafioTitulo').textContent = desafio.titulo;
  $('desafioObjetivo').textContent = desafio.objetivo;
  $('desafioDicaBloco').hidden = !desafio.dica;
  if ($('desafioDica').textContent !== (desafio.dica || '')) {      // outro desafio: a dica volta fechada
    $('desafioDica').textContent = desafio.dica || '';
    $('desafioDicaBloco').open = false;
  }
  atualizarStatusDesafio();
}

// o que está valendo, embaixo do estado; o resultado sai grande em cima da pista (atualizarResultado)
function atualizarStatusDesafio() {
  if (!desafio || !prova) return;
  let texto = '';
  if (prova.resultado) texto = '';
  else if (estado === 'pronto') {
    const feito = guardadoDo(desafio);
    if (feito && feito.feito) texto = `Já cumprido, melhor tempo ${num(feito.tempo)} s`;
  } else texto = prova.texto ? `Valendo: ${prova.texto}` : 'Valendo!';
  const el = $('desafioStatus');
  if (el.textContent !== texto) el.textContent = texto;
  $('cartaoDesafio').classList.toggle('cumprido', !!(prova.resultado && prova.resultado.ok));
}

const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1).replace(/\.$/, '');
function atualizarResultado() {
  const caixa = $('resultado'), r = prova && prova.resultado;
  let titulo = '', texto = '', ok = false;
  if (desafio && r) {
    const proximo = proximoDesafio(desafio);
    ok = r.ok;
    titulo = ok ? 'Desafio cumprido!' : 'Ainda não';
    texto = ok ? `Em ${num(prova.tempo)} s.` + (proximo || desafio.surpresa ? '' : ' Você completou a trilha!') : maiuscula(r.motivo) + '.';
    $('btProximoDesafio').hidden = !(ok && proximo);
  } else if (!desafio && placar && placar.fim) {
    ok = !!placar.pontos.chegada;
    titulo = `Fim da rodada: ${placar.total} pontos`;
    texto = maiuscula(placar.fim.motivo) + '.';
    $('btProximoDesafio').hidden = true;
  }
  if (titulo && ($('resultadoTitulo').textContent !== titulo || $('resultadoTexto').textContent !== texto)) {
    $('resultadoTitulo').textContent = titulo;
    $('resultadoTexto').textContent = texto;
  }
  // na página de programar, quem não cumpriu precisa mexer no programa: tentar o mesmo de novo dá no mesmo
  const mudar = embutido && !ok;
  $('btMudarPrograma').hidden = !mudar;
  $('btTentarDeNovo').hidden = mudar;
  caixa.className = `resultado ${ok ? 'ok' : 'falhou'}`;
  caixa.hidden = !titulo || estado === 'rodando';
}
const embutido = document.documentElement.classList.contains('embutido');
function mudarPrograma() { try { window.parent.ESTMudarPrograma(); } catch (e) { /* outra origem */ } }
$('btTentarDeNovo').addEventListener('click', () => { reiniciar(); executarOuPausar(); });
$('btMudarPrograma').addEventListener('click', () => { reiniciar(); mudarPrograma(); });

// faixas onde parar, marcos para passar (o número fica verde quando o robô passa) e o contorno da largada
function desenharDesafio(c) {
  c.save();
  c.setLineDash([1.2, 0.8]);
  c.font = '3px "Segoe UI", system-ui, sans-serif';
  c.textAlign = 'center';
  for (const z of desafio.zonas || []) {
    c.fillStyle = 'rgba(34, 80, 255, 0.14)';
    c.fillRect(z.x, z.y, z.w, z.h);
    c.strokeStyle = '#2250ff';
    c.lineWidth = 0.35;
    c.strokeRect(z.x, z.y, z.w, z.h);
    if (z.rotulo) {                       // pelo menos 13 px na tela, em qualquer tamanho de pista
      c.font = `600 ${Math.max(3, 13 * (window.devicePixelRatio || 1) / vista.escala)}px "Segoe UI", system-ui, sans-serif`;
      c.fillStyle = '#2250ff';
      c.textBaseline = 'bottom';
      c.fillText(z.rotulo, z.x + z.w / 2, z.y - 0.8);
    }
  }
  if (desafio.marcos) {
    const seq = (prova && prova.seq) || 0, feitos = prova && prova.marcos ? prova.marcos[seq] : 0;
    desafio.marcos[seq].forEach(([x, y], k) => {
      const cor = k < feitos ? '#1d7f4e' : '#2250ff';
      c.setLineDash([1.2, 0.8]);
      c.strokeStyle = cor;
      c.lineWidth = 0.4;
      c.beginPath(); c.arc(x, y, desafio.raio, 0, 2 * Math.PI); c.stroke();
      const nx = x + desafio.raio * 0.72, ny = y - desafio.raio * 0.72;
      c.fillStyle = cor;
      c.beginPath(); c.arc(nx, ny, 2.2, 0, 2 * Math.PI); c.fill();
      c.fillStyle = '#ffffff';
      c.font = 'bold 2.8px "Segoe UI", system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.fillText(k < feitos ? '✓' : String(k + 1), nx, ny + 0.1);
    });
  }
  if (desafio.surpresa) {                   // os ladrilhos onde vale a tarefa surpresa
    const {LADO, BORDA} = EST.OBR;
    c.setLineDash([2, 1]);
    c.strokeStyle = '#8a3ffc';
    c.lineWidth = 0.6;
    c.fillStyle = '#8a3ffc';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.font = '3px "Segoe UI", system-ui, sans-serif';
    for (const k of desafio.lugares) {
      const [col, lin] = k.split(',').map(Number), x = BORDA + col * LADO, y = BORDA + lin * LADO;
      c.strokeRect(x + 0.6, y + 0.6, LADO - 1.2, LADO - 1.2);
      c.fillText('surpresa', x + 1.6, y + 1.4);
    }
  }
  const l = desafio.largada, corpo = robo.config.corpo;
  c.setLineDash([1.2, 0.8]);
  c.translate(l.x, l.y);
  c.rotate(l.ang * Math.PI / 180);
  c.strokeStyle = 'rgba(88, 96, 121, 0.85)';
  c.lineWidth = 0.35;
  c.strokeRect(-corpo.tras, -corpo.largura / 2, corpo.frente + corpo.tras, corpo.largura);
  c.restore();
}

$('desafio').addEventListener('change', ev => { if (ev.target.value) entrarDesafio(ev.target.value); else sairDesafio(); });
$('btSairDesafio').addEventListener('click', sairDesafio);
// desafio surpresa: outra arena (e outra tarefa) ao acaso, ou o número que a turma combinou
function trocarSurpresa(n) {
  salvo.sementeOBR = n;
  salvar();
  entrarDesafio('surpresa');
}
$('btSortearSurpresa').addEventListener('click', () => {
  let n;
  do { n = 1 + Math.floor(Math.random() * 9999); } while (n === salvo.sementeOBR);
  trocarSurpresa(n);
});
$('sementeSurpresa').addEventListener('change', ev => {
  const n = Number(ev.target.value);
  if (Number.isInteger(n) && n >= 1 && n <= 9999) trocarSurpresa(n);
  else ev.target.value = desafio && desafio.surpresa ? desafio.semente : sementeOBR();
});
$('btProximoDesafio').addEventListener('click', () => {
  const proximo = proximoDesafio(desafio);
  if (proximo) entrarDesafio(proximo.id);
  if (proximo && document.documentElement.classList.contains('ao-lado')) mudarPrograma();
});

// dentro da página de programar: o link do programa leva junto o desafio aberto (quem abrir vê o programa nele)
function paginaDeProgramar() {
  try { return window.parent !== window && typeof window.parent.ESTLinkDoPrograma === 'function' ? window.parent : null; }
  catch (e) { return null; }       // outra origem
}
$('btLinkDesafio').addEventListener('click', async () => {
  const pai = paginaDeProgramar(), caixa = $('linkDesafio');
  if (!pai || !desafio) return;
  let link;
  try {
    link = await pai.ESTLinkDoPrograma(desafio.surpresa ? {desafio: 'surpresa', semente: desafio.semente} : {desafio: desafio.id});
  } catch (e) {
    caixa.textContent = 'Não consegui criar o link. Feche o simulador e use Baixar .py no menu Arquivo.';
    caixa.hidden = false;
    return;
  }
  let copiou = false;
  try { await navigator.clipboard.writeText(link); copiou = true; } catch (e) { /* sem permissão: mostra o link */ }
  caixa.innerHTML = copiou
    ? 'Link copiado. Cole no WhatsApp ou no e-mail: quem abrir vê este programa neste desafio.'
    : 'Copie o link: <input class="link" type="text" readonly aria-label="Link do programa">';
  const campo = caixa.querySelector('input');
  if (campo) { campo.value = link; campo.addEventListener('focus', () => campo.select()); }
  caixa.hidden = false;
});
$('btLiberar').addEventListener('click', () => {
  salvo.desafiosLivres = true;
  salvar();
  montarSeletorDesafio();
});
$('btZerar').addEventListener('click', () => {
  if (!window.confirm('Apagar o progresso dos desafios guardado neste navegador?')) return;
  salvo.desafios = {};
  salvo.desafiosLivres = false;
  delete salvo.desafioDoLink;
  salvar();
  const a = desafio && !desafio.surpresa ? acharDesafio(desafio.id) : null;
  if (desafio && (desafio.surpresa ? !surpresaLiberada() : !liberadoNa(a.lista, a.i))) sairDesafio();
  else { montarSeletorDesafio(); mostrarDesafio(); }
});

// modo projetor: letras e controles maiores (a página de programar usa a mesma chave)
function modoProjetor(ligar) {
  document.documentElement.classList.toggle('projetor', ligar);
  $('btProjetor').setAttribute('aria-pressed', String(ligar));
  try { localStorage.setItem('est-projetor', ligar ? '1' : ''); } catch (e) { /* sem armazenamento */ }
  dimensionar();
}
$('btProjetor').addEventListener('click', () => modoProjetor(!document.documentElement.classList.contains('projetor')));
try { if (localStorage.getItem('est-projetor') === '1') document.documentElement.classList.add('projetor'); } catch (e) { /* nada */ }
$('btProjetor').setAttribute('aria-pressed', String(document.documentElement.classList.contains('projetor')));

// progresso num arquivo (progresso.js): para levar a outro computador ou guardar antes de limpar o navegador
$('btSalvarProgresso').addEventListener('click', () => {
  salvar();
  if (semGuardar) { window.alert('Este navegador não deixa guardar nada (janela anônima?): não há progresso para salvar.'); return; }
  const partes = EST.Progresso.baixar();
  avisarProgresso(`Progresso salvo: ${EST.Progresso.juntarComVirgulas(partes) || 'as configurações'}.`);
});
$('btCarregarProgresso').addEventListener('click', () => EST.Progresso.escolherECarregar());
function avisarProgresso(texto) {
  const el = $('avisoDesafio');
  if (el) el.textContent = texto;
  $('btSalvarProgresso').title = texto;
}

function montarSeletorPista() {
  $('pista').innerHTML = [...EST.PISTAS, {id: MINHA, nome: 'Minha pista'}, ...EST.OBR.ARENAS,
                          {id: SORTEADA, nome: 'Arena OBR sorteada'}, {id: MINHA_OBR, nome: 'Minha arena OBR (ladrilhos)'}]
    .map(p => `<option value="${p.id}">${escapar(p.nome)}</option>`).join('') +
    '<option value="desafio" hidden>Pista do desafio</option>';
  $('pista').value = desafio ? 'desafio' : pista.id;
  montarOnde();
}

/* O seletor da pista: as de treino, as da arena da OBR, as feitas pelo aluno e o treino livre das trilhas dos extras.
   Num desafio, ele diz qual é (a primeira opção); escolher uma pista sai do desafio. Os desafios ficam na janela da
   trilha. Os seletores #pista e #desafio continuam guardando o estado. */
function montarOnde() {
  const opcao = (valor, texto) => `<option value="${valor}">${escapar(texto)}</option>`;
  const pistas = [...$('pista').options].filter(o => o.value !== 'desafio');
  const daTrilha = id => trilhasExtras.some(t => t.id === id);
  const feitas = [MINHA, MINHA_OBR];
  const lista = quais => pistas.filter(quais).map(o => opcao('p:' + o.value, o.textContent));
  const grupos = [
    ['Pistas para treinar', lista(o => !ehOBR(o.value) && !feitas.includes(o.value) && !daTrilha(o.value))],
    ['Arena da OBR', lista(o => ehOBR(o.value) && !feitas.includes(o.value))],
    ['Feitas por você', lista(o => feitas.includes(o.value))],
    ...trilhasExtras.map(t => [t.titulo, pistas.some(o => o.value === t.id) ? [opcao('p:' + t.id, 'Treino livre')] : []]),
  ];
  $('onde').innerHTML = (desafio ? opcao('d:' + idDoDesafio(), 'Pista do desafio') : '')
    + grupos.filter(([, itens]) => itens.length)
      .map(([rotulo, itens]) => `<optgroup label="${escapar(rotulo)}">${itens.join('')}</optgroup>`).join('');
  marcarOnde();
  montarTrilha();
}
const idDoDesafio = () => (desafio.surpresa ? 'surpresa' : desafio.id);
function marcarOnde() {
  $('onde').value = desafio ? 'd:' + idDoDesafio() : 'p:' + pista.id;
}
$('onde').addEventListener('change', ev => {
  const valor = ev.target.value, id = valor.slice(2);
  if (valor.startsWith('d:')) return;
  if (desafio) { sairDesafio(); if (pista.id !== id) trocarPista(id); }
  else trocarPista(id);
  marcarOnde();
});

/* A trilha de desafios: uma linha como a da pista, com uma parada por desafio. Mostra os cumpridos, o próximo e, nos
   trancados, o que falta para abrir. */
function montarTrilha() {
  const feitos = EST.DESAFIOS.filter(d => cumprido(d.id)).length, total = EST.DESAFIOS.length;
  $('contaTrilha').textContent = `${feitos}/${total}`;
  $('contaTrilha').title = `${feitos} de ${total} cumpridos`;
  $('resumoTrilha').textContent = feitos === total ? 'Trilha completa!' : `${feitos} de ${total} cumpridos`;
  const atual = desafio ? idDoDesafio() : '';
  const parada = ({id, marca, titulo, livre, feito, detalhe}) => {
    const classe = ['parada', feito ? 'feita' : livre ? 'aberta' : 'trancada', id === atual ? 'atual' : ''].join(' ');
    return `<li class="${classe}"><button type="button" data-desafio="${escapar(id)}"${livre ? '' : ' disabled'}`
      + `${id === atual ? ' aria-current="step"' : ''}><span class="marco" aria-hidden="true">${feito ? '✓' : marca}</span>`
      + `<span class="nome">${escapar(titulo)}</span><span class="detalhe">${escapar(detalhe)}</span></button></li>`;
  };
  const daLista = lista => lista.map((d, i) => {
    const livre = liberadoNa(lista, i), g = salvo.desafios[d.id], antes = d.depois ? lista.findIndex(q => q.id === d.depois) : i - 1;
    return parada({id: d.id, marca: i + 1, titulo: d.titulo, livre, feito: cumprido(d.id),
                   detalhe: cumprido(d.id) ? (Number.isFinite(g.tempo) ? `cumprido, melhor tempo ${num(g.tempo)} s` : 'cumprido')
                     : livre ? 'aberto' : `abre depois do ${antes + 1}`});
  }).join('');
  const n = surpresasCumpridas();
  $('listaTrilha').innerHTML = `<ol class="paradas">${daLista(EST.DESAFIOS)}`
    + parada({id: 'surpresa', marca: '?', titulo: 'Surpresa: tarefa sorteada na arena da OBR', livre: surpresaLiberada(), feito: false,
              detalhe: surpresaLiberada() ? (n ? `${n} ${n === 1 ? 'cumprida' : 'cumpridas'}` : 'aberto')
                : `abre depois do ${EST.DESAFIOS.findIndex(d => d.id === 'obr') + 1}`}) + '</ol>'
    + trilhasExtras.map(t => `<h3>${escapar(t.titulo)}</h3><ol class="paradas">${daLista(t.desafios)}</ol>`).join('');
}
$('btTrilha').addEventListener('click', () => {
  montarTrilha();
  $('janelaTrilha').showModal();
  // começa no desafio aberto agora ou no próximo a cumprir
  const alvo = $('listaTrilha').querySelector('.atual button') || $('listaTrilha').querySelector('.aberta button');
  if (alvo) { alvo.focus(); alvo.scrollIntoView({block: 'nearest'}); }
});
$('btFecharTrilha').addEventListener('click', () => $('janelaTrilha').close());
$('janelaTrilha').addEventListener('click', ev => {
  if (ev.target === $('janelaTrilha')) { $('janelaTrilha').close(); return; }        // clicou fora
  const bt = ev.target.closest('button[data-desafio]');
  if (!bt) return;
  $('janelaTrilha').close();
  entrarDesafio(bt.dataset.desafio);
  $('btExecutar').focus();
});
montarSeletorPista();

// ---------------------------------------------------------------- painel da direita: esconde e mostra (fica guardado)
function mostrarPainel(mostrar) {
  document.documentElement.classList.toggle('sem-painel', !mostrar);
  $('btMostrarPainel').hidden = mostrar;
  salvo.semPainel = !mostrar;
  salvar();
  if (mostrar) desenharGraficos(true);
}
$('btEsconderPainel').addEventListener('click', () => { mostrarPainel(false); $('btMostrarPainel').focus(); });
$('btMostrarPainel').addEventListener('click', () => { mostrarPainel(true); $('btEsconderPainel').focus(); });
if (salvo.semPainel === true) { document.documentElement.classList.add('sem-painel'); $('btMostrarPainel').hidden = false; }

// Ctrl+Enter testa também com o foco aqui dentro, como no editor da página de programar
document.addEventListener('keydown', ev => {
  if (!embutido || ev.key !== 'Enter' || !(ev.ctrlKey || ev.metaKey) || ev.shiftKey || ev.altKey) return;
  ev.preventDefault();
  ev.stopPropagation();
  try { window.parent.ESTTestar(); } catch (e) { /* outra origem */ }
}, true);

// na página de programar o painel começa recolhido: "Sensores e medidas" abre (fica guardado)
function mostrarLeituras(sim) {
  document.documentElement.classList.toggle('com-leituras', sim);
  $('btLeituras').setAttribute('aria-expanded', String(sim));
}
$('btLeituras').addEventListener('click', () => {
  salvo.leituras = !document.documentElement.classList.contains('com-leituras');
  salvar();
  mostrarLeituras(salvo.leituras);
  if (salvo.leituras) $('painelRobo').scrollIntoView({block: 'nearest'});
});
mostrarLeituras(salvo.leituras === true);

// ---------------------------------------------------------------- gravar a pista em vídeo
// O canvas da pista vira um vídeo (MediaRecorder): mp4 quando o navegador grava mp4 (abre no WhatsApp), senão webm.
const VIDEO_MAXIMO = 180;            // s: para sozinho, para o arquivo não ficar enorme
const TIPOS_VIDEO = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
let gravacao = null;                 // {gravador, inicio, relogio}
function tipoDeVideo() {
  return (window.MediaRecorder && TIPOS_VIDEO.find(t => MediaRecorder.isTypeSupported(t))) || '';
}
function textoGravando() {
  const s = gravacao.inicio === null ? 0 : Math.floor((performance.now() - gravacao.inicio) / 1000);
  $('btPararVideo').textContent = gravacao.parando ? 'Salvando o vídeo…'
    : gravacao.inicio === null ? 'Preparando o vídeo…' : `Parar e baixar (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`;
  $('btPararVideo').disabled = gravacao.parando || gravacao.inicio === null;
  if (s >= VIDEO_MAXIMO) pararVideo();
}
function gravarVideo() {
  const tipo = tipoDeVideo();
  if (gravacao) return;
  if (!tipo || !cena.captureStream) {
    $('estado').textContent = 'Este navegador não grava vídeo da pista: use o Chrome ou o Edge.';
    return;
  }
  const fluxo = cena.captureStream(30), pedacos = [];
  const gravador = new MediaRecorder(fluxo, {mimeType: tipo, videoBitsPerSecond: 2500000});
  gravador.ondataavailable = ev => { if (ev.data.size) pedacos.push(ev.data); };
  // a primeira gravação demora uns 2 s para começar de verdade; parar antes do 'start' dava um arquivo vazio
  gravador.onstart = () => { if (gravacao) { gravacao.inicio = performance.now(); textoGravando(); } };
  const encerrar = () => {
    if (gravacao) clearInterval(gravacao.relogio);
    gravacao = null;
    fluxo.getTracks().forEach(t => t.stop());
    $('btPararVideo').hidden = true;
    $('btGravar').disabled = false;
  };
  gravador.onerror = () => { encerrar(); $('estado').textContent = 'Não consegui gravar o vídeo. Tente de novo.'; };
  gravador.onstop = () => {
    encerrar();
    if (!pedacos.length) { $('estado').textContent = 'O vídeo saiu vazio. Grave de novo.'; return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(pedacos, {type: tipo.split(';')[0]}));
    const nome = String((P && P.nome) || 'simulador').replace(/\.py$/, '').replace(/[^\w-]+/g, '_');
    a.download = `${nome}-${String(pista.id).replace(/[^\w-]+/g, '_')}.${tipo.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  gravacao = {gravador, inicio: null, parando: false, relogio: setInterval(textoGravando, 500)};
  gravador.start(1000);
  $('btGravar').disabled = true;
  $('btPararVideo').hidden = false;
  textoGravando();
}
function pararVideo() {
  if (!gravacao || gravacao.parando || gravacao.inicio === null) return;
  gravacao.parando = true;
  $('btPararVideo').textContent = 'Salvando o vídeo…';
  $('btPararVideo').disabled = true;
  gravacao.gravador.stop();
}
$('btGravar').addEventListener('click', gravarVideo);
$('btPararVideo').addEventListener('click', pararVideo);
if (!tipoDeVideo()) $('btGravar').hidden = true;           // navegador sem gravação: o botão nem aparece

// ---------------------------------------------------------------- menu Opções
function abrirOpcoes(abrir) {
  $('menuOpcoes').classList.toggle('aberto', abrir);
  $('btOpcoes').setAttribute('aria-expanded', String(abrir));
  mostrarVoltarLugar();
  $('btOpcoes').textContent = `Opções ${abrir ? '▴' : '▾'}`;
  if (abrir) $('menuOpcoes').querySelector('input, button').focus();
}
$('btOpcoes').addEventListener('click', () => abrirOpcoes(!$('menuOpcoes').classList.contains('aberto')));
for (const b of $('menuOpcoes').querySelectorAll('button')) b.addEventListener('click', () => abrirOpcoes(false));
document.addEventListener('click', e => {
  if ($('menuOpcoes').classList.contains('aberto') && !e.target.closest('.menu-opcoes')) abrirOpcoes(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('menuOpcoes').classList.contains('aberto')) { abrirOpcoes(false); $('btOpcoes').focus(); }
});

// ---------------------------------------------------------------- extras com código (cifra.js)
// Um arquivo cifrado (extras.dat) que só abre com o código de quem o fez. Endereço com #codigo mostra a janela do
// código; com "Lembrar", o código fica neste navegador e os extras abrem sozinhos da próxima vez.
// O que os extras podem usar da página:
EST.app = {robo, pista: () => pista, pistaGuardada: () => PISTA_DO_COMECO, trocarPista, montarSeletorPista, reiniciar,
           desafio: () => desafio, desafiosExtras,
           // falha de progresso: o robô vai para a largada dada e o programa recomeça (o tempo e a pista continuam)
           falhaDeProgresso: largada => falhaDeProgresso({largada}),
           // fim de uma rodada dos extras: o robô para onde está
           pausar: () => { if (estado === 'rodando') { estado = 'pausado'; if (audio) audio.suspend(); } silenciar(); atualizarTudo(); },
           rodando: () => estado === 'rodando',
           // para a página de programar, com o código dela ao lado:
           novoPrograma, estado: () => estado, esconderFonte, alternarParada, paradas: () => [...paradas], linhasComCodigo: () => [...linhasComCodigo]};
/* Uma trilha de desafios a mais: {id, titulo, desafios: [{id, titulo, objetivo, dica, pista, largada, limite,
   verificar, ...}]}, como os de desafios.js. Se a página abriu num desafio dela (da última vez, ou pelo link de um
   programa), entra nele agora. Devolve true quando entrou. */
function desafiosExtras(trilha) {
  const i = trilhasExtras.findIndex(t => t.id === trilha.id);
  if (i >= 0) trilhasExtras[i] = trilha; else trilhasExtras.push(trilha);
  montarSeletorDesafio();
  if (desafio && trilha.desafios.some(d => d.id === desafio.id)) { entrarDesafio(desafio.id, {forcar: true}); return true; }
  if (desafio || !desafioPendente.id || !trilha.desafios.some(d => d.id === desafioPendente.id)) return false;
  const {id, doLink} = desafioPendente;
  desafioPendente.id = '';
  entrarDesafio(id, {doLink});
  return desafio !== null;
}
const CHAVE_CODIGO = 'est-codigo-extras';
let extrasAbertos = false;
async function abrirExtras(codigo) {
  const resposta = await fetch('extras.dat', {cache: 'no-cache'});
  if (!resposta.ok) throw new Error('não há extras neste simulador');
  const texto = await EST.Cifra.abrir(await resposta.json(), codigo);
  new Function(texto)();
  extrasAbertos = true;
  montarSeletorPista();
}
function janelaDoCodigo() {
  if (extrasAbertos || !$('janelaCodigo').showModal) return;
  $('erroCodigo').textContent = '';
  $('campoCodigo').value = '';
  $('janelaCodigo').showModal();
}
$('formCodigo').addEventListener('submit', async ev => {
  ev.preventDefault();
  try {
    await abrirExtras($('campoCodigo').value);
    try { if ($('lembrarCodigo').checked) localStorage.setItem(CHAVE_CODIGO, $('campoCodigo').value); } catch (e) { /* nada */ }
    $('janelaCodigo').close();
    history.replaceState(null, '', location.pathname + location.search);
  } catch (e) {
    $('erroCodigo').textContent = e.message === 'código errado' ? 'Código errado.' : `Não abriu: ${e.message}.`;
  }
});
$('btCancelarCodigo').addEventListener('click', () => $('janelaCodigo').close());
window.addEventListener('hashchange', () => { if (location.hash === '#codigo') janelaDoCodigo(); });
(async () => {
  let guardado = null;
  try { guardado = localStorage.getItem(CHAVE_CODIGO); } catch (e) { /* sem armazenamento */ }
  if (guardado) {
    try { await abrirExtras(guardado); } catch (e) { try { localStorage.removeItem(CHAVE_CODIGO); } catch (e2) { /* nada */ } }
  }
  if (location.hash === '#codigo') janelaDoCodigo();
})();
$('pista').addEventListener('change', ev => { if (!desafio) trocarPista(ev.target.value); });
$('btExecutar').addEventListener('click', executarOuPausar);
$('btPausar').addEventListener('click', executarOuPausar);
$('btProxima').addEventListener('click', proximaLinha);
$('fonte').addEventListener('click', ev => {
  const el = ev.target.closest && ev.target.closest('.nl.cod');
  if (el) alternarParada(+el.parentElement.dataset.n);
});
$('fonte').addEventListener('keydown', ev => {
  const el = ev.target.closest && ev.target.closest('.nl.cod');
  if (el && (ev.key === 'Enter' || ev.key === ' ')) { alternarParada(+el.parentElement.dataset.n); ev.preventDefault(); }
});
$('btReiniciar').addEventListener('click', reiniciar);
$('velocidade').addEventListener('change', ev => { velocidade = parseFloat(ev.target.value) || 1; salvo.velocidade = velocidade; salvar(); });
$('rastro').addEventListener('change', ev => { salvo.rastro = ev.target.checked; salvar(); });
$('somLigado').addEventListener('change', ev => { salvo.som = ev.target.checked; salvar(); if (!ev.target.checked) silenciar(); });
$('btLargada').addEventListener('click', () => {
  delete salvo.largadas[pista.id];
  delete salvo.caixas[pista.id];
  salvar();
  trocarPista(pista.id);
});

$('lupa').addEventListener('change', ev => { salvo.lupa = ev.target.checked; salvar(); });

// ruído nos sensores: a luz refletida varia alguns pontos a cada leitura, como no robô de verdade
function aplicarRuido() {
  robo.ruido = $('ruido').checked ? EST.RUIDO : 0;
  robo.cache.clear();
  $('etiquetaRuido').hidden = !robo.ruido;
}
$('ruido').addEventListener('change', ev => { salvo.ruido = ev.target.checked; salvar(); aplicarRuido(); atualizarPainel(); });

// sensor de toque: aparece se o programa lê um
/* Um botão da página aperta enquanto segura. Um clique rápido fica apertado pelo menos APERTO_MIN segundos
   da simulação, para o programa (que lê o botão a cada volta do laço) chegar a ver. */
const APERTO_MIN = 0.15;
let soltarPendente = null;          // {soltar, t}: solta quando o tempo simulado chegar em t
function segurando(el, apertarFn, soltarFn) {
  let desde = 0;
  const aperta = () => { soltarPendente = null; desde = tSim; apertarFn(); };
  const solta = () => {
    if (estado === 'rodando' && tSim - desde < APERTO_MIN) soltarPendente = {soltar: soltarFn, t: desde + APERTO_MIN};
    else soltarFn();
  };
  el.addEventListener('pointerdown', ev => { aperta(); el.setPointerCapture(ev.pointerId); });
  el.addEventListener('pointerup', solta);
  el.addEventListener('pointercancel', solta);
  el.addEventListener('keydown', ev => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) { aperta(); ev.preventDefault(); } });
  el.addEventListener('keyup', ev => { if (ev.key === ' ' || ev.key === 'Enter') solta(); });
}

const btToque = $('btToque');
const apertar = v => { robo.toque = v; btToque.classList.toggle('apertado', v); };
segurando(btToque, () => apertar(true), () => apertar(false));

// botões da controladora: aparecem se o programa lê algum
function apertarBotao(n) {
  robo.botao = n;
  for (const b of document.querySelectorAll('#botoes button')) b.classList.toggle('apertado', +b.dataset.botao === n);
}
for (const b of document.querySelectorAll('#botoes button')) {
  segurando(b, () => apertarBotao(+b.dataset.botao), () => apertarBotao(0));
}

document.addEventListener('keydown', ev => {
  const tag = ev.target.tagName;
  const digitando = tag === 'TEXTAREA' || (tag === 'INPUT' && !['radio', 'checkbox'].includes(ev.target.type));
  if (editando && (ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === 'z' || ev.key === 'Z') && !digitando) {
    desfazer();
    ev.preventDefault();
    return;
  }
  if (ev.key === 'Escape' && arraste && arraste.tipo === 'linha') { arraste = null; return; }   // desiste da linha
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SUMMARY') return;
  if (ev.key === ' ') { executarOuPausar(); ev.preventDefault(); }
  else if (ev.key === 'r' || ev.key === 'R') reiniciar();
  else if (ev.key === 'n' || ev.key === 'N') proximaLinha();
});

// ---------------------------------------------------------------- início

if (typeof salvo.velocidade === 'number' && [...$('velocidade').options].some(o => +o.value === salvo.velocidade)) {
  velocidade = salvo.velocidade;
  $('velocidade').value = String(velocidade);
}
if (typeof salvo.rastro === 'boolean') $('rastro').checked = salvo.rastro;
if (typeof salvo.som === 'boolean') $('somLigado').checked = salvo.som;
if (typeof salvo.lupa === 'boolean') $('lupa').checked = salvo.lupa;
if (typeof salvo.ruido === 'boolean') $('ruido').checked = salvo.ruido;
aplicarRuido();
mostrarAba(['programa', 'sensores', 'medidas'].includes(salvo.abaPainel) ? salvo.abaPainel : P && P.fonte ? 'programa' : 'sensores');
if ([5, 10, 30, 0].includes(salvo.janelaGrafico)) { janelaGrafico = salvo.janelaGrafico; $('janelaGrafico').value = String(janelaGrafico); }
$('janelaGrafico').addEventListener('change', ev => {
  janelaGrafico = +ev.target.value;
  salvo.janelaGrafico = janelaGrafico;
  salvar();
  desenharGraficos(true);
});
new ResizeObserver(() => desenharGraficos(true)).observe($('graficos'));

if (Array.isArray(globalThis.PROGRAMAS)) $('notaDemo').hidden = false;    // demonstração da página do projeto
if (PROGRAMAS.length > 1) {
  $('exemplo').innerHTML = PROGRAMAS.map((p, i) => `<option value="${i}">${escapar(rotulo(p))}</option>`).join('');
  $('exemplo').value = String(exemplo);
  $('exemplo').addEventListener('change', ev => trocarExemplo(+ev.target.value));
  window.addEventListener('hashchange', () => {        // link para outro exemplo na mesma página
    const i = exemploDoEndereco();
    if (i >= 0 && i !== exemplo) { $('exemplo').value = String(i); trocarExemplo(i); }
  });
  $('campoExemplo').hidden = false;
}
lerCores();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { lerCores(); desenharLcd(true); desenharGraficos(true); });
mostrarPrograma();
montarMedidas();
const observador = new ResizeObserver(dimensionar);
for (const el of [$('quadro'), ...document.querySelectorAll('.comandos, #cartaoDesafio, #cartaoOBR, .ferramentas-pista, .vista-barra, #botoes, #btToque')]) observador.observe(el);
window.addEventListener('resize', dimensionar);
montarSeletorDesafio();
// o desafio que a página abre: o do link do programa (página de programar) ou o da última vez
const desafioPendente = P && typeof P.desafio === 'string' && P.desafio
  ? {id: P.desafio, doLink: true} : {id: typeof salvo.desafio === 'string' ? salvo.desafio : '', doLink: false};
const ultimoDesafio = desafioPendente.id && desafioPendente.id !== 'surpresa' ? acharDesafio(desafioPendente.id) : null;
if (desafioPendente.id === 'surpresa' && (desafioPendente.doLink || surpresaLiberada())) {
  entrarDesafio('surpresa', {doLink: desafioPendente.doLink, semente: P && P.semente});
} else if (ultimoDesafio && (desafioPendente.doLink || liberadoNa(ultimoDesafio.lista, ultimoDesafio.i))) {
  entrarDesafio(desafioPendente.id, {doLink: desafioPendente.doLink});
} else {
  trocarPista(pista.id);
}
if (desafio) desafioPendente.id = '';      // senão, pode ser um desafio dos extras, que abrem depois

let anterior = null, ultimoPainel = 0;
function quadro(agora) {
  const real = anterior === null ? 0 : Math.min(0.1, (agora - anterior) / 1000);
  anterior = agora;
  if (estado === 'rodando' || estado === 'terminou' || estado === 'erro') {
    acumulado += real * velocidade;
    let n = 0;
    while (acumulado >= DT && n < MAX_PASSOS && estado !== 'pausado') { passo(); acumulado -= DT; n++; }
    if (n >= MAX_PASSOS || estado === 'pausado') acumulado = 0;
    desenharLcd();
  }
  desenhar();
  if (agora - ultimoPainel > 100) { ultimoPainel = agora; atualizarPainel(); }
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
})();
