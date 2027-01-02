# CLAUDE.md

Guia do projeto para o Claude. Contém tudo o que já foi aprendido sobre a
app: estrutura, o que cada ficheiro faz, escolhas de design, preferências
da autora e as secções que existem.

---

## O que é

**JEEP EDUCA+** — PWA de acompanhamento de um programa educativo. A
"Teresa" (gestora) acompanha um grupo de jovens: desafios, reflexões,
plano individual (PIA), fórum, agenda, gamificação (XP/medalhas) e
notificações. React + Vite + Firebase, publicada no GitHub Pages.

- **Idioma do projeto:** português (código, UI, comentários e commits).
- **Branch de produção/deploy:** `haha` (cada push faz deploy automático).

---

## Convenções do projeto (IMPORTANTE — manter)

- Projeto em JavaScript (**React + Firebase**).
- As notificações de recursos devem navegar para a secção **Recursos** e
  ser etiquetadas de forma fiável com `tipo: "recurso"`.
- Cada tipo de notificação usa um campo `tipo` para saber para onde navegar
  (ex.: `recurso`, `pia`, `roda`, `auto`, `proposta`, ...). Ao criar novas
  notificações, define sempre o `tipo` correto.

## Testes & Commits

- Executa a build (`npm run build`) e verifica que passa **antes de qualquer
  commit**, sobretudo depois de mexer na lógica de **notificações** ou de
  **navegação**.
- Mensagens de commit curtas, em português, no estilo convencional
  (`fix:`, `feat:`, `docs:`...).
- Não abrir Pull Requests a menos que seja pedido explicitamente.

---

## Stack técnica

| Camada | Tecnologia |
|---|---|
| Frontend | React 18 + Vite |
| PWA / Service Worker | `vite-plugin-pwa` (`src/sw.js`) |
| Auth | Firebase Auth (email/password, `username@jeep.app`) |
| Base de dados | Cloud Firestore (tempo real via `onSnapshot`) |
| Ficheiros | Firebase Storage (fotos/áudio) |
| Push | Firebase Cloud Messaging (FCM) |
| Servidor | Firebase Cloud Functions (`functions/index.js`) |
| Hosting | GitHub Pages (GitHub Actions) |

---

## Estrutura de pastas

```
src/
  App.jsx            # Login + roteamento: escolhe JovensApp ou TeresaAdmin
  JovensApp.jsx      # App dos jovens: liga ao Firestore, define as 5 tabs
  TeresaAdmin.jsx    # Painel de admin (componente separado)
  firebase.js        # Config Firebase + registo de push (token por aparelho)
  data.js            # Constantes: utilizadores, dimensões, canais, medalhas, helpers de data
  theme.jsx          # Paleta, CSS global, componentes de UI partilhados
  sw.js              # Service worker (push em segundo plano)
  piaPrint.js        # Impressão/exportação do PIA
  logo.png
  tabs/
    HomeTab.jsx        # Início
    DesafiosTab.jsx    # Um ecrã de cada vez (abre pelas Ações Pendentes; não está na barra)
    ForumTab.jsx       # Fórum (3 canais à vista, ver GRUPOS_FORUM)
    RecursosTab.jsx    # Dois separadores num ficheiro: modo="pia" e modo="recursos"
    PiaTab.jsx         # Plano Individual de Ação
    perfil/MinhasRespostas.jsx  # O jovem revê o que já respondeu
    PerfilTab.jsx      # Perfil, Roda da Vida, medalhas, ativar push
    home/
      HomeTodo.jsx      # «Para fazer»: cartões de missões e votações (abrem no sítio) + Ações Pendentes
      HomeMissoes.jsx, HomeVotacoes.jsx   # O que abre dentro desses cartões
      HomeAgenda.jsx    # Agenda; leva dentro HomePropostas (por responder) e HomeLista (tarefas)
      HomeNovidades.jsx # Notificações (3 à vista) e destaques da semana
      HomeCapsula.jsx   # Cartão «a tua cápsula de fim de ano já abriu»
      HomeMensagem.jsx  # Botão «Falar com a Teresa (pode ser anónimo)»
    desafios/
      PerguntaSemanal.jsx  # Pergunta da semana (texto/3 palavras/rating/media)
      AutoAvaliacao.jsx    # Autoavaliação por dimensões
      Satisfacao.jsx       # Satisfação (anónima)
      QuizCenarios.jsx     # Dilemas/quiz
    forum/
      ForumComposer.jsx    # Criar post
      ForumPost.jsx        # Render de post + reações/comentários
    admin/
      AdminJovens, AdminPrograma, AdminPia, AdminGeral, AdminMsgs,
      AdminMural, AdminAgenda, AdminMissoes, AdminPerguntas,
      AdminQuizzes, AdminRecursos, AdminRelatorio, AdminSatisfacao,
      AdminTarefas, AdminUsers, AdminVotacoes,
      AdminLancar (separador Lançar), AdminPedidos (pedidos e lembretes),
      AdminDefinicoes, QuemFalta (Geral), ListaJovens (ex-jovens num grupo fechado)
functions/
  index.js           # Cloud Functions: notificarAdmin, notificarJovem
.github/workflows/
  deploy.yml         # Build + deploy Pages + deploy Functions (branch haha)
```

---

## Perfis / contas

- **Jovens** (`ALLOWED_USERNAMES`): nilton, erick, jucilina, carina,
  rudmilo, bruno, salimo, marisa.
- **teresa** — usa a app dos jovens (mesmo tema claro); também recebe
  as notificações de admin.
- **admin** — o painel `TeresaAdmin.jsx` (conta `admin@jeep.app`).
- **demo / ricardo** — contas de demonstração/observação. A conta demo usa
  um fórum isolado (`forum_demo`).

---

## Secções / páginas

**App dos jovens** — navegação por 5 tabs (barra inferior):
`🏠 Início` · `🌐 Fórum` · `🚀 PIA` · `📚 Recursos` · `👤 Perfil`.

- **Início** — três blocos: Para fazer, Agenda e lista, Novidades; por cima, os
  avisos em destaque e, a quem trancou a cápsula de fim de ano, o cartão de que já
  abriu (`HomeCapsula`); no fim, o botão para falar com a Teresa. Uma pergunta que
  esteja num aviso não se repete em Para fazer, e das outras só aparece lá uma de
  cada vez, a mais recente por responder.
  **Mensagens anónimas:** o nome nunca pode chegar ao alerta, ao push nem à linha do
  tempo do Dossier (`jovem: "anonimo"`, histórico `private: true`).
- **Desafios** — já não é separador: Pergunta da Semana, Autoavaliação (uma pergunta
  por ecrã), Satisfação e Dilemas abrem a partir das Ações Pendentes.
- **Fórum** — 3 canais à vista: Anúncios, Trabalho e Convívio (`GRUPOS_FORUM` em
  `data.js`). Os posts continuam nos 5 canais do Firestore (`csi`+`monitor`,
  `coffee`+`olx`); `usePostsForum` junta-os e cada post sabe o seu `canal`: ao
  gravar numa publicação usar sempre `post.canal`, nunca o grupo.
  Os posts do admin em qualquer canal podem ser **destacados no Início**
  (`destaque: true`): no máximo 1 por canal, Anúncios sempre primeiro.
- **PIA** — o plano, a Roda da Vida e as cápsulas do tempo.
- **Recursos** — guias, jogos (só a quem os tem ligados), sites e documentos.
- **Perfil** — medalhas/XP, «As minhas respostas», guia da app,
  **ativação das notificações push** (mostra o estado: ativo/bloqueado/por ativar).

**Painel de admin** — separadores:
`📊 Geral` (alertas e quem está em falta) · `🚀 Lançar` (o sítio único para mandar
coisas) · `👥 Jovens` · `📋 PIA +` · `🌐 Fórum` · `😊 Satisfação` · `💬 Msgs` ·
`👁️ Preview` (ver a app como um jovem a vê) · `⚙️ Definições` (manutenção,
funcionalidades, cápsulas, demo). O que falta a cada jovem calcula-se em
`emFalta()` (`data.js`); tem de bater certo com as Ações Pendentes do Início.

---

## Design / estilo (em `src/theme.jsx`)

**Fonte:** `Inter` (Google Fonts), pesos 400–900. Fallback system-ui.

**Paleta** (cores de base; o login usa-as em tema escuro — estética "neon sobre navy"):
| Nome | Hex | Uso |
|---|---|---|
| `BG` | `#071529` | fundo (navy profundo) |
| `CYN` | `#32C7FF` | cor primária (cyan neon) |
| `BLUE` | `#2196F3` | botões principais |
| `PRP` | `#7B5CFF` | roxo, profundidade/acentos |
| `PNK` | `#FF4FA3` | rosa, só detalhe (~5%) |
| `YLW` | `#FFE44D` | amarelo, badges/energia |
| `GRN` | `#4ade80` | verde, estados de sucesso |
| `TXT_MAIN` | `#FFFFFF` | texto principal |
| `TXT_MUT` | `#B8C7DA` | texto secundário |

Cada jovem tem uma **cor própria** (`JEEP_LIST`) usada em avatares/nomes.

**Layout & aparência:**
- Cartões (`CARD`) com cantos muito arredondados (raio 20px), `backdrop-blur`,
  borda cyan translúcida e sombra suave. Variante `CARD_SOLID` e `AccentCard`
  (borda de topo colorida).
- Fundo com **grelha subtil** (linhas cyan a 4% de opacidade, 32px).
- **Labels de secção** (`SL`) minúsculas→maiúsculas, 10px, `letter-spacing` 2,
  a cinzento-azulado.
- Inputs (`INP`) arredondados (14px), fundo azul-escuro translúcido.
- **Animações** suaves: `fadeUp`, `pop-in`, `pulse-glow`, `fire-pulse`,
  `shimmer`, `cyan-pulse`. Botões encolhem ligeiramente ao carregar
  (`button:active { scale(0.96) }`). Scrollbars escondidas.
- Estados (`PS`): `urgent` (vermelho), `pending` (amarelo), `new` (roxo),
  cada um com dot + badge.
- **App dos jovens e painel de admin: tema claro** (desde 31/12/2026), todo em `src/temaClaro.js`:
  lavanda quadriculada, cartões azul/verde/caramelo/lilás, letras quase pretas e
  sempre o logo verdadeiro. Sobrepõe as variáveis `--card-*` e troca por CSS as
  cores claras escritas à mão nos componentes (uma cor nova pode ter de entrar lá).
  `.fica-escuro` marca as janelas que continuam escuras. Nas Ações Pendentes cada
  tipo tem a sua cor (`ICONES_CLARO`): não repetir cores entre tipos. Missões e votações
  são cartões lavanda com cor só na faixa do título (`CARTOES_SUAVES`), para não parecerem Ações Pendentes.
- **Só o login fica no tema escuro** (a paleta acima).

**Preferências de UX observadas:**
- UI simples e direta; explicações claras em português para os jovens.
- Feedback visível ao utilizador (estados de "ativo", mensagens de sucesso/erro
  legíveis, nada de botões ambíguos que "dão sempre" sem indicar estado).
- Emojis nos títulos/labels como parte da linguagem visual.

---

## Notificações push (área sensível — histórico de decisões)

Arquitetura: token FCM por **aparelho** guardado em `fcmTokens/{username}`
(mapa `tokens`, chave = hash do token) → Cloud Functions enviam → service
worker mostra.

Regras que já custaram bugs (não reverter sem pensar):
- **Um token por aparelho**, não por utilizador (senão PC e telemóvel
  apagam o token um do outro, porque `teresa`/`admin` entram em vários sítios).
- Mensagens **data-only** (sem `notification`) + service worker a mostrar →
  evita **duplicados**.
- Header **`Urgency: high`** nas mensagens webpush → senão o Android/MIUI
  segura o push em segundo plano.
- Handler de **primeiro plano** (`onMessage` + `registration.showNotification`,
  **não** `new Notification()` que rebenta no Android) → mostra o push com a
  app aberta.
- `notificarAdmin` → dispara em `adminNotificacoes`, envia para `teresa` e `admin`.
- `notificarJovem` → dispara em `notifications/{u}/items`, envia **só** se
  `push: true`.

Limitações de dispositivo (não são bugs da app):
- **iPhone/iOS**: push só com a app **instalada no ecrã principal** (Safari →
  Partilhar → Adicionar ao ecrã principal) e **iOS 16.4+**.
- **Android/Xiaomi (MIUI)**: pode falhar o registo (`AbortError`) ou a
  entrega em segundo plano por gestão de bateria.

---

## Base de dados (Firestore) — coleções principais

| Coleção | Conteúdo |
|---|---|
| `users` | Consentimento/GDPR |
| `userData/{username}` | Dados pessoais: respostas, scores, XP, histórico, PIA |
| `todos/{username}/items` | Tarefas do jovem |
| `events` | Eventos/agenda |
| `forum/{canal}/posts` · `forum_demo/...` | Posts do fórum (demo isolado) |
| `recursos` | Recursos partilhados |
| `messages` | Mensagens para a Teresa |
| `notifications/{username}/items` | Notificações recebidas (com flag `push` e `tipo`) |
| `adminNotificacoes` | Ações dos jovens que notificam a Teresa |
| `fcmTokens/{username}` | Tokens de push (mapa `tokens`, um por aparelho) |
| `config` | Configuração global (pergunta ativa, features) |
| `medals`, `polls`, `missions`, `quizzes`, `satisfacao`, `perguntasArquivo` | Gamificação e conteúdos |

Regras: cada jovem só acede aos seus dados; áreas de admin exigem
`admin@jeep.app`. As Cloud Functions usam o Admin SDK (não passam pelas regras).

---

## Datas (helpers em `data.js`)

- `nowLabel()` → `"Jun 2026"` (mês + ano; formato **antigo**, sem hora).
- `nowFull()` → `"09 Jul 2026, 16:44"` (completo, usado nos posts recentes).
- Ao ordenar por data, ter em conta que há registos nos dois formatos e sem
  `ts` — usar `ts` quando existe e fazer parse de ambos os formatos como fallback.

---

## Deploy / desenvolvimento

```bash
npm install
npm run dev     # desenvolvimento
npm run build   # produção (dist/)
```

### Modo de teste (entrar na app sem tocar nos dados verdadeiros)

```bash
npm run teste   # base de dados a fingir + app ligada a ela
```

- Arranca os emuladores do Firebase (auth, firestore, storage) e cria contas
  inventadas: `demo`, `admin`, `teresa`, `carina` — password de todas: `teste123`.
- A app liga-se **só** à base a fingir (projeto `demo-jeep`); não precisa de `.env`
  nem de passwords verdadeiras. A base começa vazia a cada arranque.
- O interruptor vive em `src/firebase.js` (`MODO_TESTE`) e só existe em
  desenvolvimento (`import.meta.env.DEV`): **a app publicada nunca entra aqui**.
- Usa `firebase-tools@14` (a versão seguinte exige Java 25). Não testa push nem
  Cloud Functions.
- Contas em `BLOCKED_USERNAMES` (ex.: nilton) não entram nem no modo de teste.

- Push para `haha` → GitHub Actions faz build + deploy no Pages e deploy das
  Functions.
- O job `deploy` (GitHub Pages) falha às vezes de forma **transitória**;
  basta voltar a correr os jobs falhados (rerun) — não é problema de código.
- Chaves Firebase vêm dos **secrets** do GitHub (`VITE_FIREBASE_*`), não estão
  no repositório. Localmente usar `.env` (ver `.env.example`).
