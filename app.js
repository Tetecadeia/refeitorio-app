// ===== CONTROLE DE ENTRADA E SAÍDA =====
const CHAVE = 'refeitorio-registros';
const LOTACAO = 60;

function hoje() {
  return new Date().toLocaleDateString('pt-BR');
}

function carregar() {
  try {
    const texto = localStorage.getItem(CHAVE);
    return texto ? JSON.parse(texto) : [];
  } catch (erro) {
    console.log('Erro ao ler os registros salvos:', erro);
    return [];
  }
}

function salvar(lista) {
  localStorage.setItem(CHAVE, JSON.stringify(lista));
}

// "todos" guarda o histórico completo; "registrosDeHoje()" filtra só o dia atual
let todos = carregar();

function registrosDeHoje() {
  return todos.filter((r) => r.dia === hoje());
}

function quemEstaDentro() {
  const dentro = new Map();
  registrosDeHoje().forEach((r) => {
    if (r.tipo === 'entrada') {
      dentro.set(r.matricula, r.nome);
    } else {
      dentro.delete(r.matricula);
    }
  });
  return dentro;
}

function mostrar() {
  const registros = registrosDeHoje();
  const dentro = quemEstaDentro();
  const entradas = registros.filter((r) => r.tipo === 'entrada').length;
  const saidas = registros.length - entradas;

  document.querySelector('#total-entradas').textContent = entradas;
  document.querySelector('#total-saidas').textContent = saidas;
  document.querySelector('#total-dentro').textContent = dentro.size;
  document.querySelector('#contador-dentro').textContent = dentro.size;

  const porcento = Math.min(100, Math.round((dentro.size / LOTACAO) * 100));
  const barra = document.querySelector('#barra-lotacao');
  barra.style.width = porcento + '%';
  barra.classList.toggle('cheio', porcento >= 80);

  const lista = document.querySelector('#lista-registros');
  lista.innerHTML = '';
  if (registros.length === 0) {
    const vazio = document.createElement('li');
    vazio.className = 'vazio';
    vazio.textContent = 'Nenhum registro hoje.';
    lista.appendChild(vazio);
    return;
  }
  registros.slice().reverse().forEach((r) => {
    const item = document.createElement('li');
    item.className = r.tipo;
    const acao = r.tipo === 'entrada' ? '⬇️ Entrou' : '⬆️ Saiu';
    item.textContent = `${r.hora} · ${acao} · ${r.nome} (${r.matricula})`;
    lista.appendChild(item);
  });
}

const form = document.querySelector('#form-registro');
const mensagem = document.querySelector('#mensagem');

function avisar(texto, tipo) {
  mensagem.textContent = texto;
  mensagem.className = 'mensagem ' + tipo;
}

// Plano B para navegadores antigos que não têm evento.submitter
let ultimoBotao = 'entrada';
form.querySelectorAll('button[value]').forEach((botao) => {
  botao.addEventListener('click', () => {
    ultimoBotao = botao.value;
  });
});

form.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const tipo = evento.submitter ? evento.submitter.value : ultimoBotao;
  const matricula = form.matricula.value.trim();
  const nomeDigitado = form.nome.value.trim();
  const dentro = quemEstaDentro();

  if (matricula === '') {
    avisar('Digite a matrícula.', 'erro');
    return;
  }

  if (tipo === 'entrada') {
    if (dentro.has(matricula)) {
      avisar(`A matrícula ${matricula} já está dentro do refeitório.`, 'erro');
      return;
    }
    if (nomeDigitado === '') {
      avisar('Digite o nome do aluno para registrar a entrada.', 'erro');
      return;
    }
    if (dentro.size >= LOTACAO) {
      avisar('Refeitório lotado! Aguarde alguém sair.', 'erro');
      return;
    }
  } else if (!dentro.has(matricula)) {
    avisar(`Não há entrada registrada hoje para a matrícula ${matricula}.`, 'erro');
    return;
  }

  const nome = tipo === 'entrada' ? nomeDigitado : dentro.get(matricula);
  todos.push({
    matricula: matricula,
    nome: nome,
    tipo: tipo,
    dia: hoje(),
    hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  });
  salvar(todos);
  mostrar();
  avisar(tipo === 'entrada' ? `✅ Entrada de ${nome} registrada.` : `👋 Saída de ${nome} registrada.`, 'ok');
  form.reset();
  form.matricula.focus();
});

// Mostra os dados assim que a página abre
mostrar();

// ===== Botão "Zerar registros do dia" =====
const botaoZerar = document.querySelector('#zerar');
if (botaoZerar) {
  botaoZerar.addEventListener('click', () => {
    if (!confirm('Apagar todos os registros de hoje?')) return;
    todos = todos.filter((r) => r.dia !== hoje());
    salvar(todos);
    mostrar();
    avisar('Registros de hoje apagados.', 'ok');
  });
}

// ===== Prato de hoje (segunda a sexta) =====
const diaSemana = new Date().getDay(); // 0 = domingo, 6 = sábado
const cardapioHoje = document.querySelector(`.dia-cardapio[data-dia="${diaSemana}"]`);
const pratoHoje = document.querySelector('#prato-hoje');
if (cardapioHoje && pratoHoje) {
  pratoHoje.textContent = cardapioHoje.querySelector('.prato').textContent;
  cardapioHoje.classList.add('hoje');
}

// ===== PWA: registrar o service worker =====
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('✅ Service worker registrado'))
      .catch((erro) => console.log('❌ Erro no service worker:', erro));
  });
}

// ===== PWA: convite de instalação (Android e computador) =====
let pedidoInstalacao = null;
const convite = document.querySelector('#convite');
const botaoInstalar = document.querySelector('#botao-instalar');
const botaoDepois = document.querySelector('#botao-depois');

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  pedidoInstalacao = evento;
  if (convite) convite.hidden = false;
});

if (botaoInstalar) {
  botaoInstalar.addEventListener('click', async () => {
    if (convite) convite.hidden = true;
    if (!pedidoInstalacao) return;
    pedidoInstalacao.prompt();
    await pedidoInstalacao.userChoice;
    pedidoInstalacao = null;
  });
}

if (botaoDepois) {
  botaoDepois.addEventListener('click', () => {
    if (convite) convite.hidden = true;
  });
}

window.addEventListener('appinstalled', () => {
  if (convite) convite.hidden = true;
  console.log('🎉 App instalado!');
});

// ===== PWA: aviso para iPhone e iPad =====
const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const jaInstalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const avisoIOS = document.querySelector('#aviso-ios');
const botaoFecharIOS = document.querySelector('#botao-fechar-ios');

if (avisoIOS && ehIOS && !jaInstalado) {
  avisoIOS.hidden = false;
}

if (botaoFecharIOS) {
  botaoFecharIOS.addEventListener('click', () => {
    if (avisoIOS) avisoIOS.hidden = true;
  });
}
