// Tema claro da app dos jovens e do painel de admin (lavanda quadriculada).
// Só o login fica escuro: tudo se aplica apenas dentro de `.tema-claro`.
import { useEffect } from "react";

export const temaClaro = () => true;

const FUNDO = "#e2e6f2";
const TOPO  = "#eef0f7";
const LINHA = "rgba(45,58,111,0.10)";
const grelha = (cor) => `linear-gradient(${LINHA} 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, ${LINHA} 1px, transparent 1px) 0 0 / 24px 24px, ${cor}`;

export const TT = {
  fundo:  FUNDO,
  linha:  LINHA,
  quadriculado:     grelha(FUNDO),
  quadriculadoTopo: grelha(TOPO),
  texto:  "#0b0e1c",
  texto2: "#1f2440",
  label:  "#2a2f4a",
  tinta:  "#2d3a6f",
  pill:   "#d9dbe7",
};

// Cores dos cartões: fundo, risca da esquerda, texto e texto secundário.
const cartao = (bg, dot) => ({ bg, border: "transparent", dot, text: TT.texto, sub: TT.texto2 });
export const CARTOES_CLARO = {
  azul:     cartao("#9fa8c9", "#2d3a6f"),
  verde:    cartao("#8ebfbc", "#1e5c57"),
  caramelo: cartao("#c8a882", "#7a5020"),
  lilas:    cartao("#af9ec0", "#49306a"),
  amarelo:  cartao("#e6cf7f", "#6b5210"),
  rosa:     cartao("#d9a5b8", "#7d2a4a"),
  salva:    cartao("#b5c497", "#4a5b25"),
  cinza:    cartao("#bcc0cd", "#454a5e"),
  coral:    cartao("#e0a28c", "#7a2f1c"),
  ceu:      cartao("#96c8e6", "#14506f"),
  laranja:  cartao("#f0b56e", "#73400a"),
  lima:     cartao("#d3dc84", "#505a10"),
  turquesa: cartao("#86d3d6", "#0d5056"),
  magenta:  cartao("#d6a2dc", "#66236c"),
};
// Ações Pendentes: cada tipo tem a sua cor, para não se confundirem.
export const ICONES_CLARO = {
  "📊": CARTOES_CLARO.azul,      // autoavaliação
  "💬": CARTOES_CLARO.amarelo,   // pergunta da semana
  "❓": CARTOES_CLARO.rosa,      // pergunta no fórum
  "😊": CARTOES_CLARO.verde,     // satisfação
  "🚀": CARTOES_CLARO.caramelo,  // PIA
  "🧠": CARTOES_CLARO.salva,     // dilema
  "🔒": CARTOES_CLARO.lilas, "🔐": CARTOES_CLARO.lilas, // cápsulas
  "🔔": CARTOES_CLARO.cinza,     // menções
  "🌸": CARTOES_CLARO.coral,     // Roda da Vida
  "🔍": CARTOES_CLARO.ceu,       // Raio-X do projeto
  "🎯": CARTOES_CLARO.laranja,   // missão especial
  "🗳️": CARTOES_CLARO.lima,      // votação
  "📅": CARTOES_CLARO.turquesa,  // evento proposto
  "📩": CARTOES_CLARO.magenta,   // sugestão de tarefa
};

// Caixas do painel de admin: as mesmas famílias de cor, um pouco mais claras
// porque levam letra pequena e botões dentro. Rodam por ordem na página.
export const CAIXAS_ADMIN = [
  ["#b9c2e0", CARTOES_CLARO.azul], ["#acd4d0", CARTOES_CLARO.verde], ["#e2caab", CARTOES_CLARO.caramelo],
  ["#cdbedc", CARTOES_CLARO.lilas], ["#eedd9f", CARTOES_CLARO.amarelo], ["#e8c1cf", CARTOES_CLARO.rosa],
];

export const VARS_CLARO = {
  "--card-bg": "#cdd3e8",
  "--card-text": TT.texto,
  "--card-border": "rgba(45,58,111,0.16)",
  "--card-shadow": "0 2px 10px rgba(45,58,111,0.10)",
  "--inp-bg": "rgba(255,255,255,0.62)",
  "--inp-border": "rgba(45,58,111,0.28)",
  "--sl-color": TT.label,
  "--subtabs-bg": "rgba(255,255,255,0.45)",
};

// Muitos componentes têm a cor do texto escrita à mão, a pensar no tema escuro.
// Aqui essas cores claras passam a tons escuros da mesma família, para se lerem.
const TROCAS = {
  [TT.texto]:  ["241, 245, 249", "226, 232, 240", "248, 250, 252", "203, 213, 225"],
  [TT.label]:  ["184, 199, 218", "148, 163, 184", "100, 116, 139", "90, 122, 154", "122, 143, 171", "122, 144, 176", "139, 163, 190", "125, 163, 196", "74, 96, 128", "156, 163, 175", "71, 85, 105", "74, 63, 128", "74, 56, 120", "109, 40, 217", "124, 58, 237"],
  "#1f4e8c":   ["50, 199, 255", "34, 211, 238", "169, 190, 255", "96, 165, 250", "33, 150, 243"],
  "#4c2f7d":   ["196, 184, 243", "167, 139, 250", "165, 180, 252", "185, 168, 245", "152, 128, 192", "129, 140, 248", "123, 92, 255", "124, 92, 191", "99, 102, 241", "168, 85, 247", "192, 132, 252"],
  "#5e3208":   ["255, 228, 77", "251, 191, 36", "245, 158, 11", "249, 115, 22", "251, 146, 60", "217, 119, 6", "240, 147, 43", "180, 83, 9"],
  "#14564a":   ["74, 222, 128", "52, 211, 153", "37, 211, 102", "45, 212, 191", "163, 230, 53", "132, 204, 22"],
  "#8a0d2c":   ["244, 63, 94", "248, 113, 113", "225, 29, 72", "253, 164, 175", "252, 165, 165", "239, 68, 68"],
  "#96205f":   ["255, 79, 163", "249, 168, 212", "232, 121, 249", "244, 114, 182", "251, 113, 133"],
};
// Fundos escuros escritos à mão que passam a claros (ex.: caixas dentro dos cartões).
const FUNDOS = {
  "rgba(255,255,255,0.50)": ["rgba(0, 0, 0, 0.", "rgba(18, 14, 38, 0.", "rgba(15, 23, 42, 0."],
  "#c3cae3": ["rgba(14, 36, 68, 0.", "rgb(15, 23, 42)"],
  [FUNDO]: ["rgba(7, 11, 20, 0."],
  "#f4f5fb": ["rgb(30, 41, 59)"],
  "#e9c9d0": ["rgba(80, 10, 30, 0."],
};

// `.fica-escuro` marca as janelas que continuam escuras também no tema claro.
const FORA = ":not(.fica-escuro *)";
const regra = (seletores, css) => seletores.map(x => `.tema-claro ${x}${FORA}`).join(",") + `{${css}}`;

export const CSS_CLARO = [
  ...Object.entries(TROCAS).map(([nova, velhas]) => regra(
    velhas.flatMap(v => [`[style^="color: rgb(${v})"]`, `[style*=" color: rgb(${v})"]`]),
    `color:${nova} !important`)),
  ...Object.entries(FUNDOS).map(([novo, velhos]) => regra(
    velhos.flatMap(v => [`[style^="background: ${v}"]`, `[style*=" background: ${v}"]`]),
    `background:${novo} !important`)),
  // Texto branco sem fundo próprio (títulos); botões e etiquetas de cor ficam brancos.
  regra(["rgb(255, 255, 255)", "white"].flatMap(b =>
    [`[style^="color: ${b}"]`, `[style*=" color: ${b}"]`].map(x => `${x}:not([style*="background"]):not(button):not(button *)`)),
    `color:${TT.texto} !important`),
  // Botões e etiquetas de fundo branco translúcido, que tinham letra branca.
  regra(["rgb(255, 255, 255)", "white"].map(b => `[style*="background: rgba(255, 255, 255, 0."][style*="color: ${b}"]`), `color:${TT.texto} !important`),
  // Listas de escolha: sem isto o browser abre-as com o fundo escuro.
  `.tema-claro select, .tema-claro input, .tema-claro textarea { color-scheme: light; color: ${TT.texto} !important; }`,
  `.tema-claro select option { background: #f4f5fb; color: ${TT.texto}; }`,
  regra(['[style^="color: rgba(50, 199, 255, 0."]', '[style*=" color: rgba(50, 199, 255, 0."]'], "color:#1f4e8c !important"),
  // Texto branco translúcido.
  regra(['[style^="color: rgba(255, 255, 255, 0."]', '[style*=" color: rgba(255, 255, 255, 0."]'], `color:${TT.label} !important`),
  // Contornos brancos translúcidos, que sobre fundo claro não se viam.
  regra(['[style*="solid rgba(255, 255, 255, 0."]:not([style*="border-left"])'], "border-color:rgba(45,58,111,0.22) !important"),
  // Botão "escuro" (Btn variant="dark"), que aqui fica claro.
  `.tema-claro button[style*="background: rgba(14, 36, 68"] { color: ${TT.texto} !important; }`,
  // Roda da Vida (SVG): nomes das áreas e teia.
  `.tema-claro svg text[fill="#B8C7DA"] { fill: ${TT.texto}; }`,
  `.tema-claro svg [stroke="rgba(50,199,255,0.08)"] { stroke: rgba(45,58,111,0.25); }`,
  ...CAIXAS_ADMIN.map(([bg, { dot }], i) =>
    `.admin-cores [style*="background: var(--card-bg"]:nth-child(${CAIXAS_ADMIN.length}n+${i + 1}) { background:${bg} !important; border-left:5px solid ${dot} !important; }`),
  // Secções do Dossier: a cor é escolhida por quem as desenha, não pela ordem.
  ...CAIXAS_ADMIN.map(([bg, { dot }], i) =>
    `.admin-cores .caixa-cor-${i}.caixa-cor-${i} [style*="background: var(--card-bg"] { background:${bg} !important; border-left:5px solid ${dot} !important; }`),
  `.tema-claro input::placeholder, .tema-claro textarea::placeholder { color: rgba(11,14,28,0.55) !important; }`,
].join("\n");


// Pinta o fundo da página (fora da coluna da app). Ao sair repõe o que lá estava:
// no Preview, a app do jovem fecha-se por cima do painel, que também é claro.
export function usarFundoClaro() {
  useEffect(() => {
    const st = document.body.style;
    const { backgroundColor, backgroundImage, backgroundSize } = st;
    st.backgroundColor = FUNDO;
    st.backgroundImage = `linear-gradient(${LINHA} 1px, transparent 1px), linear-gradient(90deg, ${LINHA} 1px, transparent 1px)`;
    st.backgroundSize = "24px 24px";
    return () => { Object.assign(st, { backgroundColor, backgroundImage, backgroundSize }); };
  }, []);
}
