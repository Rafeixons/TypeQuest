// Lista de textos sem pontuação ou acentos disponíveis para o teste
const textosExemplo = [
  "obrigado pela sua mensagem sobre a reuniao da proxima semana ja anexei a pauta inicial e o resumo mais recente do orcamento para sua analise por favor confirme os numeros ate sexta feira para que possamos enviar a versao final ao cliente",
  "a pratica diaria melhora bastante a velocidade e a confianca no teclado mantenha uma postura confortavel olhe sempre para a tela e tente manter um ritmo constante sem pressa nas primeiras palavras do exercicio",
  "o desenvolvimento de paginas simples ajuda a entender como a estrutura e o estilo trabalham juntos na web com poucos elementos visuais conseguimos criar uma experiencia clara rapida e agradavel para qualquer pessoa usar"
];

// Opções de duração do teste em segundos (60s = 1 min, 30s, 120s = 2 min)
const opcoesTempo =1;
let indiceOpcaoTempo = 0; // Índice da duração atual selecionada
let tempoMaximo = opcoesTempo[indiceOpcaoTempo]; // Tempo total configurado para o teste
let tempoRestante = tempoMaximo; // Tempo restante no cronômetro

// Variáveis de controle de estado do teste
let textoAtual = ""; // Texto completo carregado na rodada atual
let indiceCaractere = 0; // Posição do caractere atual que o usuário deve digitar
let erros = 0; // Contador total de teclas erradas
let totalTeclasPressionadas = 0; // Contador total de teclas pressionadas
let cronometro = null; // Armazena a referência do setInterval do cronômetro
let estaRodando = false; // Indica se o cronômetro já começou a rodar
let estaFinalizado = false; // Indica se o tempo já acabou
let temErroNoAtual = false; // Indica se o usuário acabou de errar a letra atual

// Variáveis de controle de áudio
let somAtivo = true; // Define se o efeito sonoro das teclas está ligado
let contextoAudio = null; // Instância da Web Audio API criada na primeira interação

// Referências aos elementos HTML (DOM) que serão atualizados na tela
const exibicaoTexto = document.getElementById("text-display");
const inputOculto = document.getElementById("hidden-input");
const elementoTempo = document.getElementById("time-left");
const elementoWpm = document.getElementById("wpm");
const elementoPrecisao = document.getElementById("accuracy");
const elementoErros = document.getElementById("errors");
const avisoFinalizado = document.getElementById("finished-banner");
const tituloCabecalho = document.getElementById("title-heading");
const botaoSom = document.getElementById("btn-som");

/**
 * Gera um efeito sonoro suave de tecla sem precisar de arquivos de áudio externos
 * @param {string} tipo - Pode ser "acerto", "espaco" ou "erro"
 */
function tocarSomTecla(tipo) {
  if (!somAtivo) return;

  // Inicializa o contexto de áudio no primeiro clique ou tecla (exigência dos navegadores)
  if (!contextoAudio) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    contextoAudio = new AudioCtx();
  }

  // Reativa o áudio caso o navegador o tenha suspendido
  if (contextoAudio.state === "suspended") {
    contextoAudio.resume();
  }

  const agora = contextoAudio.currentTime;
  const oscilador = contextoAudio.createOscillator();
  const ganho = contextoAudio.createGain();

  oscilador.connect(ganho);
  ganho.connect(contextoAudio.destination);

  if (tipo === "erro") {
    // Som grave e curto para indicar tecla errada
    oscilador.type = "triangle";
    oscilador.frequency.setValueAtTime(160, agora);
    oscilador.frequency.exponentialRampToValueAtTime(95, agora + 0.07);

    ganho.gain.setValueAtTime(0.08, agora);
    ganho.gain.exponentialRampToValueAtTime(0.001, agora + 0.07);

    oscilador.start(agora);
    oscilador.stop(agora + 0.07);
  } else if (tipo === "espaco") {
    // Clique um pouco mais encorpado para a barra de espaço
    oscilador.type = "sine";
    oscilador.frequency.setValueAtTime(340, agora);
    oscilador.frequency.exponentialRampToValueAtTime(180, agora + 0.045);

    ganho.gain.setValueAtTime(0.07, agora);
    ganho.gain.exponentialRampToValueAtTime(0.001, agora + 0.045);

    oscilador.start(agora);
    oscilador.stop(agora + 0.045);
  } else {
    // Toque suave e discreto para letras corretas (com leve variação de tom)
    const variacaoTom = (Math.random() - 0.5) * 40;
    oscilador.type = "sine";
    oscilador.frequency.setValueAtTime(520 + variacaoTom, agora);
    oscilador.frequency.exponentialRampToValueAtTime(260, agora + 0.035);

    ganho.gain.setValueAtTime(0.05, agora);
    ganho.gain.exponentialRampToValueAtTime(0.001, agora + 0.035);

    oscilador.start(agora);
    oscilador.stop(agora + 0.035);
  }
}

/**
 * Liga ou desliga o efeito sonoro das teclas e atualiza o texto do botão
 */
function alternarSom() {
  somAtivo = !somAtivo;
  botaoSom.textContent = somAtivo ? "Som: Ligado" : "Som: Mudo";
  if (somAtivo) tocarSomTecla("acerto");
  focarInput();
}

/**
 * Converte um valor em segundos para o formato visual "M:SS" (ex: 60 -> "1:00")
 */
function formatarTempo(segundos) {
  const minutos = Math.floor(segundos / 60);
  const segundosRestantes = segundos % 60;
  return `${minutos}:${segundosRestantes < 10 ? "0" : ""}${segundosRestantes}`;
}

/**
 * Escolhe aleatoriamente um dos parágrafos da lista textosExemplo
 */
function sortearTexto() {
  const indiceAleatorio = Math.floor(Math.random() * textosExemplo.length);
  textoAtual = textosExemplo[indiceAleatorio];
}

/**
 * Monta o texto na tela separando palavras, letras e espaços em elementos <span>
 * e aplica as classes visuais (correta, atual, erro, palavra ativa)
 */
function renderizarTexto() {
  exibicaoTexto.innerHTML = "";
  const palavras = textoAtual.split(" ");
  let indiceGlobal = 0; // Acompanha o índice real de cada caractere no texto inteiro

  palavras.forEach((palavra, indicePalavra) => {
    const spanPalavra = document.createElement("span");
    spanPalavra.className = "word";

    const inicioPalavra = indiceGlobal;
    const fimPalavra = indiceGlobal + palavra.length;

    // Destaca o fundo da palavra se o cursor estiver dentro dela
    if (indiceCaractere >= inicioPalavra && indiceCaractere <= fimPalavra && !estaFinalizado) {
      spanPalavra.classList.add("active-word");
    }

    // Cria um <span> para cada letra da palavra
    for (let i = 0; i < palavra.length; i++) {
      const spanLetra = document.createElement("span");
      spanLetra.className = "char";
      spanLetra.textContent = palavra[i];

      if (indiceGlobal < indiceCaractere) {
        // Letras anteriores ao cursor já foram acertadas
        spanLetra.classList.add("correct");
      } else if (indiceGlobal === indiceCaractere && !estaFinalizado) {
        // Letra exata onde o cursor está posicionado
        spanLetra.classList.add("current");
        if (temErroNoAtual) spanLetra.classList.add("error");
      }

      spanPalavra.appendChild(spanLetra);
      indiceGlobal++;
    }

    exibicaoTexto.appendChild(spanPalavra);

    // Adiciona o espaço entre as palavras (exceto após a última palavra)
    if (indicePalavra < palavras.length - 1) {
      const spanEspaco = document.createElement("span");
      spanEspaco.className = "space";
      spanEspaco.textContent = " ";

      if (indiceGlobal === indiceCaractere && !estaFinalizado) {
        spanEspaco.classList.add("current");
        if (temErroNoAtual) spanEspaco.classList.add("error");
      }

      exibicaoTexto.appendChild(spanEspaco);
      indiceGlobal++;
    }
  });
}

/**
 * Calcula e atualiza os cartões de WPM, Precisão e Erros na tela
 */
function atualizarEstatisticas() {
  const segundosDecorridos = tempoMaximo - tempoRestante;
  
  // Cálculo padrão de WPM: (caracteres corretos / 5) dividido pelos minutos decorridos
  if (segundosDecorridos > 0) {
    const wpm = Math.round((indiceCaractere / 5) / (segundosDecorridos / 60));
    elementoWpm.textContent = wpm;
  } else {
    elementoWpm.textContent = 0;
  }

  // Cálculo da porcentagem de precisão baseado no total de teclas pressionadas
  const precisao = totalTeclasPressionadas > 0
    ? Math.max(0, Math.round(((totalTeclasPressionadas - erros) / totalTeclasPressionadas) * 100))
    : 100;

  elementoPrecisao.textContent = `${precisao}%`;
  elementoErros.textContent = erros;
}

/**
 * Inicia a contagem regressiva de 1 em 1 segundo assim que a primeira tecla é pressionada
 */
function iniciarCronometro() {
  if (estaRodando) return;
  estaRodando = true;
  cronometro = setInterval(() => {
    tempoRestante--;
    elementoTempo.textContent = formatarTempo(tempoRestante);
    atualizarEstatisticas();

    // Encerra o teste quando o cronômetro chega a zero
    if (tempoRestante <= 0) {
      finalizarTeste();
    }
  }, 1000);
}

/**
 * Para o cronômetro, bloqueia novas digitações e mostra o aviso de fim de teste
 */
function finalizarTeste() {
  clearInterval(cronometro);
  estaRodando = false;
  estaFinalizado = true;
  avisoFinalizado.style.display = "block";
  renderizarTexto();
}

/**
 * Zera todas as variáveis, limpa o cronômetro, sorteia novo texto e prepara um novo teste
 */
function reiniciarTeste() {
  clearInterval(cronometro);
  estaRodando = false;
  estaFinalizado = false;
  tempoRestante = tempoMaximo;
  indiceCaractere = 0;
  erros = 0;
  totalTeclasPressionadas = 0;
  temErroNoAtual = false;

  elementoTempo.textContent = formatarTempo(tempoRestante);
  elementoWpm.textContent = "0";
  elementoPrecisao.textContent = "100%";
  elementoErros.textContent = "0";
  avisoFinalizado.style.display = "none";

  sortearTexto();
  renderizarTexto();
  focarInput();
}

/**
 * Alterna entre as opções de tempo (1 Minuto -> 30 Segundos -> 2 Minutos) e reinicia
 */
function alternarLimiteTempo() {
  indiceOpcaoTempo = (indiceOpcaoTempo + 1) % opcoesTempo.length;
  tempoMaximo = opcoesTempo[indiceOpcaoTempo];
  const rotulo = tempoMaximo === 60 ? "1 Minuto" : tempoMaximo === 30 ? "30 Segundos" : "2 Minutos";
  tituloCabecalho.textContent = `Teste de Digitação de ${rotulo}`};
