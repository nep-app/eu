export function upd(obj, key, val) { let r = Object.assign({}, obj); r[key] = val; return r; }
export function scoreLabel(v) {
  if (v <= 2) return ["Insuficiente","#f43f5e"];
  if (v <= 4) return ["Abaixo do esperado","#fb923c"];
  if (v === 5) return ["Suficiente","#fbbf24"];
  if (v <= 7) return ["Bom","#60a5fa"];
  if (v <= 9) return ["Muito Bom","#a855f7"];
  return ["Excelente","#22d3ee"];
}
// Escala 1-5 usada na Satisfação
export function satisfLabel(v) {
  if (v <= 1) return ["Muito Insatisfeito","#f43f5e"];
  if (v <= 2) return ["Insatisfeito","#fb923c"];
  if (v <= 3) return ["Neutro","#fbbf24"];
  if (v <= 4) return ["Satisfeito","#60a5fa"];
  return ["Muito Satisfeito","#4ade80"];
}

// ── REGRA DE OURO: Mapear nota (1-10) para o texto certo (a-f) ──
export function getDimDesc(dim, v) {
  if (v <= 2) return dim.s.a; // 1-2
  if (v <= 4) return dim.s.b; // 3-4
  if (v === 5) return dim.s.c; // 5
  if (v <= 7) return dim.s.d; // 6-7
  if (v <= 9) return dim.s.e; // 8-9
  return dim.s.f; // 10
}

export const MTHS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
export function nowLabel() { let d = new Date(); return MTHS[d.getMonth()] + " " + d.getFullYear(); }
export function nowFull() {
  let d = new Date();
  let pad = n => n < 10 ? "0"+n : ""+n;
  return pad(d.getDate())+" "+MTHS[d.getMonth()]+" "+d.getFullYear()+", "+pad(d.getHours())+":"+pad(d.getMinutes());
}
export function fmtDate(s) {
  if (!s) return ""; let p = s.split("-"); if (p.length < 3) return s;
  return p[2] + " " + MTHS[parseInt(p[1], 10) - 1];
}
export function isOverdue(s) { return !s ? false : new Date(s) < new Date(); }
// Chave da semana de uma data qualquer, pela norma ISO: semanas de SEGUNDA a
// DOMINGO (como cá se conta) e sempre com dois dígitos, para "W05" ficar antes
// de "W10" ao ordenar. A fórmula antiga começava as semanas ao domingo e, na
// passagem de ano, partia a mesma semana em duas (W53 e W1 com as mesmas datas).
export function weekKeyFromTs(ts) {
  const d = new Date(ts);
  const q = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const diaDaSemana = q.getUTCDay() || 7;        // domingo = 7
  q.setUTCDate(q.getUTCDate() + 4 - diaDaSemana); // quinta-feira da mesma semana
  const jan1 = new Date(Date.UTC(q.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((q - jan1) / 86400000 + 1) / 7);
  return q.getUTCFullYear() + "-W" + String(wk).padStart(2, "0");
}

// Segunda-feira (00:00) da semana a que uma data pertence.
export function inicioDaSemana(ts) {
  const d = new Date(ts);
  const diaDaSemana = d.getDay() || 7;
  const seg = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (diaDaSemana - 1));
  seg.setHours(0, 0, 0, 0);
  return seg;
}

export function getWeekKey() {
  return weekKeyFromTs(Date.now());
}

export function buildAutoavEntry(uData, ciclo) {
  return {
    week: getWeekKey(), date: nowLabel(), ts: Date.now(),
    scores: uData.dScores || {}, notas: uData.dNotas || {},
    ...(ciclo && ciclo.id != null ? { ciclo: ciclo.id, cicloLabel: ciclo.label } : {}),
  };
}

export const ALLOWED_USERNAMES = ["nilton","erick","jucilina","carina","rudmilo","bruno","salimo","marisa","tamara","teresa","ricardo","demo"];
// Contas com o acesso desativado (saíram do programa): não entram, não se
// registam e deixam de aparecer como opção em coisas novas (votações, menções,
// mensagens, tarefas...). O que já existe fica guardado. Reversível: basta
// tirar daqui.
export const BLOCKED_USERNAMES = ["salimo", "erick", "nilton"];
export const SPECIAL_USERS = ["teresa","ricardo","demo"];
export const USERS = [
  { username:"nilton",   realName:"Nilton",   color:"#22d3ee" },
  { username:"erick",    realName:"Erick",    color:"#f472b6" },
  { username:"jucilina", realName:"Jucilina", color:"#a855f7" },
  { username:"carina",   realName:"Carina",   color:"#4ade80" },
  { username:"rudmilo",  realName:"Rudmilo",  color:"#fbbf24" },
  { username:"bruno",    realName:"Bruno",    color:"#60a5fa" },
  { username:"salimo",   realName:"Salimo",   color:"#f87171" },
  { username:"marisa",   realName:"Marisa",   color:"#fb923c" },
  { username:"tamara",   realName:"Tamara",   color:"#e879f9" },
  { username:"teresa",   realName:"Teresa",   color:"#e2e8f0" },
  { username:"ricardo",  realName:"Ricardo",  color:"#2dd4bf" },
  { username:"demo",     realName:"Demo JEEP",color:"#a3e635", isDemo:true },
];

export const JEEP_LIST = [
  { name:"Nilton",   username:"nilton",   color:"#22d3ee", entidade:"", estado:"verde" },
  { name:"Erick",    username:"erick",    color:"#f472b6", entidade:"", estado:"verde" },
  { name:"Jucilina", username:"jucilina", color:"#a855f7", entidade:"", estado:"verde" },
  { name:"Carina",   username:"carina",   color:"#4ade80", entidade:"", estado:"verde" },
  { name:"Rudmilo",  username:"rudmilo",  color:"#fbbf24", entidade:"", estado:"verde" },
  { name:"Bruno",    username:"bruno",    color:"#60a5fa", entidade:"", estado:"verde" },
  { name:"Salimo",   username:"salimo",   color:"#f87171", entidade:"", estado:"verde" },
  { name:"Marisa",   username:"marisa",   color:"#fb923c", entidade:"", estado:"verde" },
  { name:"Tamara",   username:"tamara",   color:"#e879f9", entidade:"", estado:"verde" },
  { name:"Teresa",   username:"teresa",   color:"#e2e8f0", entidade:"(teste)", estado:"verde" },
  { name:"Ricardo",  username:"ricardo",  color:"#2dd4bf", entidade:"(teste)", estado:"verde" },
];

// Jovens ATIVOS — usar em tudo o que seja escolher destinatários ou mostrar
// opções de pessoas. As listas completas (JEEP_LIST/ALLOWED_USERNAMES) ficam
// para ler dados antigos de quem já saiu.
export const JEEP_ATIVOS = JEEP_LIST.filter(j => !BLOCKED_USERNAMES.includes(j.username));
export const ALLOWED_ATIVOS = ALLOWED_USERNAMES.filter(u => !BLOCKED_USERNAMES.includes(u));
export const estaBloqueado = (u) => BLOCKED_USERNAMES.includes(u);

export const DIMS = [
  {
    id:"D1",
    label:"Comunicação, Assertividade e Relação em Equipa",
    desc:"Comunica de forma clara e adaptada a cada pessoa (crianças, colegas, coordenadores). Ouve o outro, mantém um ambiente de respeito e entreajuda, pede apoio quando necessário e lida bem com críticas. Colabora com a equipa e partilha responsabilidades.",
    s:{
      a:"Tenho muita dificuldade em comunicar com a equipa e com as crianças. Evito pedir ajuda e não me sinto à vontade para receber observações sobre o meu trabalho.",
      b:"Às vezes comunico mal, uso o tom errado ou evito conversas difíceis. Prefiro trabalhar sozinho/a e tenho dificuldade em aceitar críticas sem me defender.",
      c:"Consigo comunicar nas situações do dia a dia sem grandes problemas. Sou respeitoso/a com a equipa e as crianças. Aceito feedback, embora me custe um pouco. Só peço ajuda quando preciso mesmo.",
      d:"Adapto a forma como comunico consoante com quem estou. Trabalho bem em equipa, partilho responsabilidades e recebo feedback de forma construtiva. Peço apoio quando preciso.",
      e:"Comunico de forma assertiva mesmo em situações difíceis ou de tensão. Apoio ativamente a dinâmica da equipa e peço feedback por iniciativa própria, sem esperar que mo deem.",
      f:"A forma como comunico tem impacto visível no espaço — colegas e crianças procuram-me quando há tensão ou dificuldade. Contribuo para que a equipa funcione melhor e o ambiente seja mais positivo, e isso é reconhecido sem que eu precise de o dizer."
    }
  },
  {
    id:"D2",
    label:"Resiliência, Gestão da Frustração e Adaptação",
    desc:"Enfrenta dificuldades e o stress do dia a dia com maturidade, sem desistir à primeira ou ter reações desproporcionais. Controla a frustração quando as coisas não correm como planeado e adapta-se a imprevistos mantendo a calma.",
    s:{
      a:"Quando as coisas não correm bem, bloqueio, desisto ou fico muito agitado/a. Tenho muita dificuldade em lidar com imprevistos ou situações de stress.",
      b:"Às vezes as dificuldades afetam demasiado o meu estado de espírito e isso nota-se no trabalho. Tenho dificuldade em manter a calma quando as coisas não correm como esperava.",
      c:"Consigo manter-me estável na maior parte das situações do dia a dia. Quando há imprevistos, fico desconfortável, mas consigo continuar.",
      d:"Mantenho a calma em situações de tensão ou mudança e adapto-me a imprevistos sem comprometer o meu trabalho. Recupero com relativa facilidade quando as coisas correm mal.",
      e:"Enfrento situações difíceis com maturidade e serenidade. Mesmo quando está tudo a correr mal, mantenho uma postura estável que transmite segurança aos que estão à minha volta.",
      f:"Mesmo nas situações mais difíceis, mantenho um equilíbrio visível que ajuda a estabilizar os que estão à minha volta. A forma como lido com os problemas tem impacto na forma como a equipa responde às dificuldades."
    }
  },
  {
    id:"D3",
    label:"Autonomia, Proatividade e Cumprimento de Tarefas",
    desc:"Trabalha de forma independente e antecipa as necessidades do local. Identifica o que precisa de ser feito e age por iniciativa própria, sem esperar por ordens. Cumpre os compromissos a que se propõe até ao fim.",
    s:{
      a:"Preciso que me digam sempre o que fazer. Não tenho iniciativa própria e nem sempre consigo cumprir o que me comprometo a fazer.",
      b:"Faço o que me pedem, mas não costumo agir por iniciativa própria. Preciso de orientação frequente e nem sempre consigo cumprir os compromissos até ao fim.",
      c:"Consigo trabalhar de forma autónoma nas tarefas habituais. Não preciso que me estejam sempre a orientar e cumpro o que me comprometo a fazer.",
      d:"Trabalho de forma autónoma e às vezes antecipo o que precisa de ser feito sem que me peçam. Cumpro os compromissos de forma consistente e concluo o que começo.",
      e:"Identifico regularmente o que precisa de ser feito antes que me digam. Proponho e executo melhorias sem precisar de validação. Cumpro os compromissos com qualidade e regularidade.",
      f:"A minha iniciativa tem impacto visível no espaço — coisas que antes ficavam por fazer agora acontecem porque eu as identifico e executo. A equipa conta comigo de forma autónoma e isso nota-se no funcionamento do dia a dia."
    }
  },
  {
    id:"D4",
    label:"Autoconhecimento, Autocrítica e Clareza de Objetivos",
    desc:"Autorreflexão para reconhecer de forma realista as competências e limitações. Honestidade para assumir as falhas e procurar melhoria. Esforço em definir metas concretas e os passos para lá chegar.",
    s:{
      a:"Não penso muito sobre o que faço bem ou mal. Não tenho objetivos claros para o futuro nem sei o que fazer para lá chegar.",
      b:"Tenho alguma noção das minhas limitações, mas custa-me admiti-las. Tenho ideias para o futuro, mas são vagas e não sei como concretizá-las.",
      c:"Sei, de forma geral, o que faço bem e o que preciso de melhorar. Tenho alguns objetivos para o futuro, mas ainda não tenho um plano claro.",
      d:"Conheço bem as minhas competências e limitações e consigo falar sobre elas com honestidade. Defino objetivos concretos, sei os passos para os atingir e uso o feedback para ajustar o meu percurso.",
      e:"Identifico padrões no meu comportamento e trabalho ativamente nas minhas limitações. Tenho um projeto de vida concreto — não só planeado, mas em execução.",
      f:"O meu autoconhecimento traduz-se em decisões concretas e consistentes — nas escolhas que faço, na forma como lido com os outros e na forma como avanço no meu projeto de vida. Não é só saber quem sou, é agir de acordo com isso de forma visível e consistente."
    }
  },
  {
    id:"D5",
    label:"Literacia Digital e Autonomia Cívica",
    desc:"Domínio de ferramentas digitais e gestão das exigências práticas do dia a dia. Capacidade de usar a tecnologia de forma útil, navegar processos burocráticos e ser autónomo/a nestas áreas.",
    s:{
      a:"Tenho muita dificuldade com tecnologia e com processos burocráticos. Não consigo usar ferramentas digitais básicas nem tratar dos meus assuntos de forma autónoma.",
      b:"Consigo usar algumas ferramentas digitais, mas com dificuldade. Preciso frequentemente de ajuda para tratar de assuntos burocráticos ou usar ferramentas de trabalho online.",
      c:"Consigo usar as ferramentas digitais básicas no dia a dia. Trato dos meus assuntos administrativos simples de forma autónoma.",
      d:"Navego ferramentas digitais e processos burocráticos com facilidade. Conheço os meus direitos e sei como exercê-los. Trato das minhas responsabilidades cívicas e administrativas de forma autónoma.",
      e:"Uso a tecnologia de forma proativa para melhorar o meu trabalho e navego processos complexos com autonomia. Quando alguém à minha volta precisa de ajuda nestas áreas, apoio-os.",
      f:"A minha literacia digital e burocrática tem impacto direto no espaço — resolvo situações que outros não sabem tratar e sou a pessoa a quem recorrem quando há um problema deste tipo. Essa competência tem valor concreto e reconhecível para a equipa."
    }
  },
  {
    id:"D6",
    label:"Qualidade da Intervenção e Conhecimentos Profissionais",
    desc:"Capacidade de conceber e dinamizar atividades relevantes e ajustadas ao grupo. Postura profissional adequada, respeito pelas regras e alinhamento com a missão e objetivos da entidade.",
    s:{
      a:"Tenho muita dificuldade em fazer atividades adequadas para o grupo. Não me identifico com as regras e rotinas do espaço e não tenho clareza sobre o meu papel aqui.",
      b:"As atividades que faço ainda não estão bem ajustadas ao grupo. A minha postura profissional é inconsistente e tenho dificuldade em corresponder regularmente ao que é esperado.",
      c:"Consigo fazer atividades básicas adaptadas ao grupo. Cumpro as regras e rotinas e percebo o que é esperado de mim.",
      d:"Faço atividades relevantes e ajustadas às necessidades do grupo. Tenho uma postura profissional adequada e consistente e alinho-me com os objetivos do espaço.",
      e:"As atividades que faço têm impacto visível no grupo. Reflito sobre o que correu bem e menos bem e ajusto o que faço a seguir. A minha postura vai além do que é apenas esperado.",
      f:"A qualidade do meu trabalho é reconhecível no espaço — as atividades que faço ficam na memória do grupo, a minha presença muda a dinâmica do local, e a equipa reconhece o valor do que trago sem que precise de o demonstrar."
    }
  }
];

export const RODA_DIMS = [
  { id:"familia",  label:"Família",             icon:"🏠", desc:"Como te sentes nas relações com a tua família?" },
  { id:"amigos",   label:"Amigos",              icon:"👥", desc:"Tens amizades que te fazem bem?" },
  { id:"dinheiro", label:"Dinheiro",            icon:"💰", desc:"Como está a tua situação financeira?" },
  { id:"trabalho", label:"Trabalho",            icon:"💼", desc:"Como te sentes no local de colocação?" },
  { id:"cresc",    label:"Crescimento Pessoal", icon:"🌱", desc:"Estás a aprender coisas novas? Sentes que evoluís?" },
  { id:"saude",    label:"Saúde",               icon:"❤️", desc:"Como está a tua saúde física e mental?" },
  { id:"lazer",    label:"Lazer",               icon:"🎉", desc:"Tens tempo para ti? Fazes atividades que te dão prazer?" },
];

export const CHANNELS = [
  { id:"anuncios",  icon:"📢", label:"Anúncios",           desc:"Comunicações oficiais da Teresa — novidades, lembretes e informações importantes do programa EDUCA+", adminOnly:true },
  { id:"csi",       icon:"🔍", label:"CSI Ludotecas",      desc:"A tua linha de apoio 24/7. Usa este canal para expores desafios, desabafares sobre situações difíceis no terreno e procurares soluções em conjunto com a Teresa e os teus colegas." },
  { id:"monitor",   icon:"🏆", label:"Super Monitores",    desc:"O palco das tuas vitórias! Partilha as atividades que correram incrivelmente bem, os sorrisos que arrancaste e as pequenas conquistas diárias do teu trabalho." },
  { id:"olx",       icon:"🛒", label:"OLX EDUCA+",         desc:"O mercado do EDUCA+! Peçam e ofereçam cenas uns aos outros — materiais, ajuda, trocas, boleias, o que precisarem. Precisas de algo ou tens algo para dar? É aqui." },
  { id:"coffee",    icon:"☕", label:"Coffee Break",       desc:"A sala de convívio virtual! Um espaço livre de stress onde é literalmente proibido falar de trabalho. Partilha músicas, memes, séries e combinem coisas uns com os outros." },
];

// O fórum MOSTRA 3 canais, mas os posts continuam guardados nos 5 de sempre
// (forum/{canal}/posts): juntou-se só a vista, não se moveu nem apagou nada.
// `publica` = o canal onde entram os posts novos de cada grupo.
export const GRUPOS_FORUM = [
  { id:"anuncios", icon:"📢", label:"Anúncios", canais:["anuncios"], publica:"anuncios", adminOnly:true,
    desc:"Comunicações oficiais da Teresa: novidades, lembretes e informações importantes do programa EDUCA+" },
  { id:"trabalho", icon:"💼", label:"Trabalho", canais:["csi","monitor"], publica:"csi",
    desc:"Tudo o que é do terreno: as situações difíceis em que precisas de ajuda e as atividades que correram mesmo bem." },
  { id:"convivio", icon:"☕", label:"Convívio", canais:["coffee","olx"], publica:"coffee",
    desc:"Aqui não se fala de trabalho: músicas, memes, séries, planos, e também pedir, dar ou trocar coisas." },
];
// Aceita o id de um grupo ou de um canal antigo (as notificações antigas trazem este).
export const grupoForum = id => GRUPOS_FORUM.find(g => g.id === id || g.canais.includes(id)) || null;

// Roda da Vida e Raio-X: já foi feito desde que foi pedido? Antes de 31/12/2026
// nada marcava rodaSaved/swotSaved como feitos, por isso, para trás, conta o que
// ficou no histórico depois da data do pedido.
export function rodaFeita(ud = {}) {
  if (ud.rodaSaved === true) return true;
  const pedida = ud.rodaSavedAskedAt || 0;
  return (ud.history || []).some(h => (h.action || "").startsWith("Atualizou Roda da Vida") && (h.ts || 0) >= pedida);
}
const SWOT_CAMPOS = ["swotF", "swotFraq", "swotOp", "swotR"];
export const raioXPreenchido = (piaData = {}) => SWOT_CAMPOS.some(k => piaData?.s3b?.[k]?.trim?.());
export function raioXFeito(ud = {}) {
  if (ud.swotSaved === true) return true;
  const pedido = ud.swotSavedAskedAt || 0;
  return (ud.piaHistorico || []).some(h => (h.ts || 0) >= pedido && raioXPreenchido(h.piaData));
}

// O que falta entregar a um jovem, pelas regras das Ações Pendentes do Início
// (sem os dilemas e as perguntas do fórum, que vivem noutras coleções).
export function emFalta(ud = {}, features = {}) {
  const ligado = k => ud.featureOverrides?.[k] !== undefined ? ud.featureOverrides[k] : !!features[k];
  const piaAberto = Object.values(ud.piaUnlocked || {}).some(v => v === true);
  return [
    ligado("autoAvaliacao") && !ud.autoSaved,
    ligado("satisfacao") && !ud.sSaved,
    ligado("perguntaSemanal") && !ud.answered,
    piaAberto && !ud.piaSaved,
    ligado("rodaVida") && ud.rodaSaved === false && !rodaFeita(ud),
    ud.swotSaved === false && !raioXFeito(ud),
  ].flatMap((falta, i) => falta ? [EM_FALTA_TIPOS[i]] : []);
}
export const EM_FALTA_TIPOS = [
  { id:"auto",     nome:"📊 Autoavaliação",      lembrete:"lembreteAuto" },
  { id:"satisf",   nome:"😊 Satisfação",         lembrete:"lembreteSatisf" },
  { id:"pergunta", nome:"💬 Pergunta da Semana", lembrete:"pergunta" },
  { id:"pia",      nome:"🚀 PIA",                lembrete:"lembretePia" },
  { id:"roda",     nome:"🌸 Roda da Vida",       lembrete:"lembreteRoda" },
  { id:"swot",     nome:"🔍 Raio-X",             lembrete:"lembreteSwot" },
];

export const SURVEY_CATS = [
  { id:"ludoteca", icon:"🏢", label:"A tua Ludoteca",   q:"Como te sentes no teu local de trabalho?",                chips:["Boa equipa 🤝","Aprendo muito 📚","Sinto-me útil 💡","Boa energia ✨","Difícil integração 😓","Pouco apoio ⚡","Rotina chata 😐"] },
  { id:"teresa",   icon:"📞", label:"Apoio da Câmara",  q:"Sentes que a Teresa tem estado presente quando precisas?", chips:["Disponível quando preciso ✓","Reuniões úteis 🗓️","Bom acompanhamento 👍","Sinto-me apoiado/a 🤗","Difícil de contactar 📵","Preciso de mais apoio"] },
  { id:"equipa",   icon:"👥", label:"A tua Equipa",     q:"Sentes que a equipa do local te apoia?",                  chips:["Somos um bom grupo 💪","Aprendo com eles 🎓","Integrado/a ✨","Boa comunicação 📢","Há conflitos 😬","Sinto-me de fora 😔"] },
  { id:"geral",    icon:"⭐", label:"Satisfação Geral", q:"No geral, como estás a sentir o programa?",               chips:["Melhor do que esperava 🚀","Está a correr bem ✓","Estou a aprender 📚","Difícil mas vale a pena 💪","Podia ser melhor 🤔"] },
];

export const QUIZZES = [
  { id:"q1", title:"Dilema da Autonomia", badge:"D3 — Autonomia e Proatividade",
    scenario:"O Coordenador pediu-te para organizares os materiais de uma sala, mas teve de sair de urgência. O que fazes?",
    opts:[{ id:"A", text:"Faço tudo à minha maneira.", reveal:"Muita autonomia — mas risco de retrabalho." },
          { id:"B", text:"Paro e vou fazer outra tarefa até ele voltar.", reveal:"Respeito pela hierarquia — mas falta de iniciativa." },
          { id:"C", text:"Arrumo uma prateleira, tiro foto e mando WhatsApp.", reveal:"Iniciativa + comunicação proativa. A mais equilibrada." }], mock:{ A:28, B:15, C:57 } },
  { id:"q2", title:"O Desafio do PIA", badge:"D6 — Qualidade da Intervenção",
    scenario:"Preparaste uma atividade incrível. Mas os jovens dizem que estão com preguiça. Como dás a volta?",
    opts:[{ id:"A", text:"Sento-me com eles, crio ligação, depois puxo-os.", reveal:"Relação primeiro — boa estratégia." },
          { id:"B", text:"Relembro as regras e dou-lhes a escolher.", reveal:"Limites claros — pode criar resistência." },
          { id:"C", text:"Pergunto o que mudariam e adapto na hora.", reveal:"Cocriação — a forma mais genuína." }], mock:{ A:35, B:22, C:43 } },
];

export const SWOT_Q = [
  { id:"forcas",    label:"💪 Forças",        sub:"O que o projeto tem de bom",      color:"#4ade80", ph:"Ex: Tenho os materiais todos..." },
  { id:"fraquezas", label:"⚠️ Fraquezas",     sub:"O que pode falhar no projeto",    color:"#fb923c", ph:"Ex: O tempo é pouco..." },
  { id:"oprtns",    label:"🌟 Oportunidades", sub:"O que o local oferece de extra",  color:"#60a5fa", ph:"Ex: Há um jardim para usar..." },
  { id:"riscos",    label:"🚧 Riscos",        sub:"Ameaças externas ao plano",       color:"#f87171", ph:"Ex: Pode chover no dia..." },
];

export const ALL_MEDALS = [
  { id:"proativo",    icon:"🎯", label:"Proatividade",         desc:"Tomou iniciativa sem que ninguém pedisse — identificou uma necessidade e agiu." },
  { id:"equipa",      icon:"🤝", label:"Espírito de Equipa",   desc:"Apoiou os colegas de forma notável, colocando o grupo à frente do individual." },
  { id:"criativo",    icon:"💡", label:"Criatividade",         desc:"Propôs ou executou uma ideia original que fez a diferença no espaço." },
  { id:"destaque",    icon:"⭐", label:"Destaque da Semana",   desc:"Momento especial reconhecido pela GO — esta semana brilhaste." },
  { id:"pia",         icon:"📋", label:"PIA Completo",         desc:"Entregou e trabalhou o Plano Individual de Ação com rigor e comprometimento." },
  { id:"evolucao",    icon:"📈", label:"Evolução",             desc:"Progresso notável e visível desde o início do programa — estás a crescer." },
  { id:"pontual",     icon:"⏰", label:"Pontualidade",         desc:"Demonstrou consistência e respeito pelo tempo dos outros esta semana." },
  { id:"coragem",     icon:"🦁", label:"Coragem",              desc:"Enfrentou uma situação desafiante ou desconfortável com determinação." },
  { id:"presenca",    icon:"🌟", label:"Presença Marcante",    desc:"A tua energia e atitude positiva elevou o grupo esta semana." },
  { id:"curiosidade", icon:"🔍", label:"Curiosidade",          desc:"Fez perguntas, investigou e foi além do que foi pedido para aprender mais." },
  { id:"comunicacao", icon:"🗣", label:"Comunicação",          desc:"Comunicou de forma clara, assertiva e empática em situações difíceis." },
  { id:"superacao",     icon:"🏆", label:"Superação",              desc:"Ultrapassou um obstáculo pessoal ou profissional que parecia impossível." },
  { id:"persistencia",  icon:"🐢", label:"Persistente",             desc:"Não desistiu mesmo quando foi difícil — continuou em frente com determinação." },
  { id:"resolver",      icon:"🧗", label:"Resolução de Problemas",  desc:"Identificou um problema e encontrou uma solução em vez de ficar à espera." },
  { id:"organizado",    icon:"🗂️", label:"Organizado/a",            desc:"Demonstrou ordem, método e cuidado na gestão das suas tarefas e compromissos." },
  { id:"positivo",      icon:"☀️", label:"Positivo/a",              desc:"Manteve uma atitude construtiva e animou o grupo mesmo nos momentos mais difíceis." },
  { id:"zen",           icon:"🧘", label:"Mestre Zen",              desc:"Manteve a calma e o equilíbrio numa situação de pressão ou conflito." },
  { id:"techguru",      icon:"💻", label:"Tech Guru",               desc:"Mostrou aptidão e vontade de ajudar os outros com ferramentas digitais." },
  { id:"madrugador",    icon:"🌅", label:"Madrugador/a",            desc:"Foi dos primeiros a responder ou agir — não espera que as coisas aconteçam." },
  { id:"feras",         icon:"🦁", label:"Encantador/a de Feras",   desc:"Tem um jeito especial para lidar com pessoas difíceis ou situações tensas." },
  { id:"arrumado",      icon:"🧹", label:"Arrumadinho/a",           desc:"Deixa sempre os espaços melhor do que os encontrou — respeito pelo comum." },
  { id:"aviso",         icon:"🚨", label:"Aviso Prévio",            desc:"Avisou atempadamente de um imprevisto em vez de simplesmente não aparecer — responsabilidade e respeito pelos outros." },
  { id:"cumpridor",     icon:"✅", label:"Cumpridor/a",             desc:"Cumpre os compromissos que assume, no prazo e com qualidade — a palavra tem peso." },
  // Medalhas automáticas de streak de entradas (login) — atribuídas pela app, 1ª vez em cada patamar.
  { id:"streak5",   icon:"🔥", label:"5 Dias Seguidos",  desc:"Entrou na app 5 dias seguidos. Consistência é tudo!" },
  { id:"streak10",  icon:"🔥", label:"10 Dias Seguidos", desc:"Entrou na app 10 dias seguidos. Que ritmo!" },
  { id:"streak20",  icon:"⚡", label:"20 Dias Seguidos", desc:"Entrou na app 20 dias seguidos. Imparável!" },
  { id:"streak30",  icon:"🌟", label:"30 Dias Seguidos", desc:"Entrou na app 30 dias seguidos. Um mês inteiro!" },
  { id:"streak40",  icon:"💎", label:"40 Dias Seguidos", desc:"Entrou na app 40 dias seguidos. Dedicação de diamante!" },
  { id:"streak50",  icon:"👑", label:"50 Dias Seguidos", desc:"Entrou na app 50 dias seguidos. Lenda viva!" },
];

// Patamares de medalha do streak de entradas (ver src/streak.js).
export const STREAK_MEDALHAS = { 5:"streak5", 10:"streak10", 20:"streak20", 30:"streak30", 40:"streak40", 50:"streak50" };

// s1 removido (identificação do jovem não necessária)
// sub: "diag" = Diagnóstico, "atrib" = Atributos & Raio-X, "proj" = Projeto, "mon" = Monitorização
export const PIA_SECTIONS = [
  {
    id: "s2", title: "Diagnóstico da Instituição", icon: "🔍", sub: "diag",
    fields: [
      { key: "nomeInst",     label: "Nome da instituição",                   ph: "",                                                               rows: 1 },
      { key: "tipoServico",  label: "Tipo de serviço",                       ph: "Ex: ludoteca, polo comunitário",                                 rows: 1 },
      { key: "publicoAlvo",  label: "Público-alvo",                          ph: "Faixa etária, perfil...",                                        rows: 2 },
      { key: "missao",       label: "Missão e áreas de intervenção",         ph: "Principais objetivos da instituição...",                         rows: 3 },
      { key: "recHumanos",   label: "Recursos humanos",                      ph: "Técnicos, mediadores, voluntários...",                           rows: 3 },
      { key: "recMateriais", label: "Recursos materiais",                    ph: "Espaços, equipamentos, tecnologia...",                           rows: 3 },
      { key: "necInst",      label: "Necessidades — ótica da instituição",   ph: "O que falta? Falta de diversidade, recursos especializados...", rows: 3 },
      { key: "necUsers",     label: "Necessidades — ótica dos jovens",       ph: "Baixa motivação, déficit de competências, carências digitais...", rows: 3 },
    ]
  },
  {
    id: "s3", title: "Atributos", icon: "⭐", sub: "atrib",
    fields: [
      { key: "percPessoal",    label: "Percurso pessoal",        ph: "Experiências de vida relevantes, voluntariado...",         rows: 3 },
      { key: "percAcademico",  label: "Percurso académico",      ph: "Cursos concluídos, formações, áreas de interesse...",      rows: 3 },
      { key: "competencias",   label: "Competências formais",    ph: "Competências técnicas (informática, línguas)...",          rows: 2 },
      { key: "personalidade",  label: "Traços de personalidade", ph: "Comunicação, empatia, criatividade, liderança...",        rows: 2 },
      { key: "hobbies",        label: "Gostos / Hobbies",        ph: "Música, desporto, jogos, atividades culturais...",        rows: 2 },
    ]
  },
  {
    id: "s3b", title: "Raio-X do Projeto", icon: "📊", sub: "raiox",
    fields: [
      { key: "swot", label: "Raio-X do Projeto", type: "swot" },
    ]
  },
  {
    id: "s4", title: "Conceção do Projeto", icon: "🚀", sub: "proj",
    fields: [
      { key: "oQue",       label: "O QUÊ — Natureza / Temática",              ph: 'Ex: "Organizar sessões de cinema seguidas de debates."',                  rows: 2 },
      { key: "fundamento", label: "PORQUÊ — Fundamento",                      ph: 'Ex: "Porque muitos jovens não têm espaço para falar."',                  rows: 2 },
      { key: "objetivos",  label: "PARA QUÊ — Objetivos",                     ph: 'Ex: "Para promover reflexão, diálogo e consciência social."',             rows: 2 },
      { key: "metas",      label: "QUANTO — Metas concretas",                 ph: 'Ex: "Realizar 6 sessões de cinema com debate durante o ano."',            rows: 2 },
      { key: "onde",       label: "ONDE — Localização",                       ph: 'Ex: "Na sala polivalente da ludoteca."',                                  rows: 1 },
      { key: "atividadesList", label: "COMO E QUANDO — Atividades e Calendário", type: "activities" },
      { key: "recursos",   label: "COM O QUÊ — Recursos",                     ph: 'Ex: "Projetor, computador, filmes, cadeiras, cartazes."',                 rows: 2 },
      // "avaliacao" é perguntado no separador Monitorização (guardado aqui via sid:s4).
      // Fica no PDF, mas com semConclusao:true NÃO conta para o ✓ do Projeto — senão
      // o certinho do Projeto dependia de uma resposta dada noutro separador.
      { key: "avaliacao",  label: "COMO AVALIAR — Critérios", semConclusao: true, ph: 'Ex: "Contar quantos participaram e pedir opiniões."', rows: 2 },
    ]
  },
  {
    id: "s5", title: "Monitorização e Revisão", icon: "📈", sub: "mon",
    fields: [
      { key: "periodicidade",  label: "Periodicidade de revisão", ph: 'Ex: "Vou verificar todos os meses se as sessões estão a acontecer."', rows: 2 },
      { key: "revisoesList",   label: "REVISÕES — Registo de evolução e ajustes", type: "revisoes" },
    ]
  },
];

// Opções do PIA: são COMEÇOS DE FRASE — o jovem carrega e completa com as
// palavras dele (o "…" final sai e o cursor fica lá). Não são respostas prontas.
export const PIA_CHIPS = {
  swotF:      ["Sou bom/boa a…", "Os jovens daqui já confiam em mim porque…", "Já fiz uma coisa parecida quando…", "Conheço bem o bairro / a instituição porque…", "A equipa da instituição ajuda-me com…"],
  swotFraq:   ["Ainda tenho dificuldade em…", "Fico inseguro/a quando…", "Tenho pouco tempo para preparar porque…", "Ainda não conheço bem…", "Falta-me material para…"],
  swotOp:     ["A instituição já tem… que posso usar", "Os jovens já mostraram interesse em…", "Há um parceiro aqui perto que pode ajudar:…", "Há uma data especial que dá jeito aproveitar:…", "Há um espaço livre às… (dia e hora)"],
  swotR:      ["Os jovens podem faltar porque…", "Pode coincidir com… (escola, treinos, férias)", "Pode faltar material como…", "Pode haver confusão entre… e…", "Se o espaço estiver ocupado, faço…"],
  oQue:       ["Sessões de… com conversa no fim", "Ateliers de… (ex.: culinária, música, desenho)", "Um torneio de…", "Um clube de… que se junta à…-feira", "Um espaço para os jovens falarem sobre…"],
  fundamento: ["Reparei que os jovens daqui…", "Os jovens disseram-me que gostavam de…", "Na instituição ainda não há…", "A equipa da instituição contou-me que…", "Quando eu tinha a idade deles, faltou-me…"],
  objetivos:  ["Quero que, no fim, os jovens consigam…", "Quero que os jovens se conheçam melhor e…", "Quero que ganhem confiança para…", "Quero que aprendam a…", "Quero que participem mais em…"],
  metas:      ["Fazer … sessões por mês, de … a …", "Ter pelo menos … jovens em cada sessão", "Cada sessão dura … minutos", "No fim, ter feito… (ex.: uma exposição, um vídeo, um torneio)"],
  avaliacao:  ["Conto quantos jovens vêm a cada sessão e…", "No fim de cada sessão pergunto-lhes…", "Vou reparar se os jovens começam a…", "Peço à equipa da instituição que me diga se…", "Sei que correu bem se, no fim,…"],
  periodicidade: ["Depois de cada sessão, aponto…", "Todas as semanas, à…-feira, revejo…", "Uma vez por mês, revejo com a Teresa…"],
};

// O texto que o começo de frase escreve na resposta (sem o "…" final colado).
export function inicioDeFrase(chip) {
  return /[^\s]…$/.test(chip) ? chip.slice(0, -1) + " " : chip;
}

// Opções antigas (antes eram respostas prontas, coladas tal e qual). Servem só
// para a Teresa ver, no admin, que respostas foram apenas cliques.
const PIA_CHIPS_ANTIGOS = new Set([
  "Criatividade","Comunicação","Empatia","Conhecimento local","Boa equipa","Motivação","Rede de contactos",
  "Pouca experiência","Recursos limitados","Tempo curto","Equipa pequena","Pouca visibilidade",
  "Apoio da câmara","Parceiros locais","Interesse dos jovens","Espaços disponíveis","Financiamento disponível",
  "Falta de participação","Orçamento incerto","Conflitos de agenda","Resistência inicial","Falta de espaço",
  "Sessões de cinema + debate","Ateliers criativos","Workshops de competências","Atividades desportivas","Espaço de conversa aberto",
  "Vi uma necessidade nos jovens","Os jovens pediram","Faz parte do projeto de estágio","A instituição precisa de dinamismo","Não há espaço seguro para isso na comunidade",
  "Desenvolver competências sociais","Aumentar a autoestima","Criar laços entre jovens","Promover participação ativa","Reduzir comportamentos de risco","Capacitar para a vida adulta",
  "1 sessão por semana","2 sessões por mês","4 sessões por mês","6 sessões ao longo do ano","8+ participantes por sessão","10+ participantes",
  "Aumento da participação","Feedback positivo dos jovens","Objetivos cumpridos","Jovens voltam às sessões","Menos conflitos no espaço",
]);
const PIA_INICIOS = Object.values(PIA_CHIPS).flat();
// Uma linha ficou por acabar se é o começo de frase tal e qual, ou se começa
// como uma opção e ainda tem o "…" por preencher.
function linhaPorAcabar(l) {
  const t = l.trim();
  return PIA_INICIOS.some(c => t === inicioDeFrase(c).trim()
    || (c.includes("…") && t.startsWith(c.split("…")[0].trim()) && t.includes("…")));
}

// Para o admin: diz se uma resposta do PIA foi só cliques / tem frases por acabar.
// Devolve null se a resposta parece escrita pelo jovem.
export function avisoPia(texto) {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const pedacos = texto.split(/,|\n/).map(s => s.trim()).filter(Boolean);
  const clicadas = pedacos.filter(p => PIA_CHIPS_ANTIGOS.has(p));
  const porAcabar = texto.split("\n").some(linhaPorAcabar);
  if (clicadas.length && clicadas.length === pedacos.length)
    return `Só carregou em opções (${clicadas.join(", ")}) — pede-lhe uma frase dele.`;
  if (porAcabar) return "Começou uma frase mas não a completou.";
  if (clicadas.length) return `Inclui opções clicadas: ${clicadas.join(", ")}.`;
  return null;
}

export const PIA_FIELDS = [
  { key:"oQue",     title:"O QUÊ",    icon:"🎯", hint:"Título e natureza do projeto",   ph:"Que projeto ou atividade quero desenvolver?" },
  { key:"paraQue",  title:"PARA QUÊ", icon:"🏁", hint:"Objetivo global",                ph:"Qual é o propósito? O que vai mudar?" },
  { key:"quanto",   title:"QUANTO",   icon:"📊", hint:"Volume e frequência",            ph:"Quantas sessões? Com que frequência?" },
  { key:"onde",     title:"ONDE",     icon:"📍", hint:"Local e contexto",               ph:"Onde vai acontecer? Com que grupo?" },
  { key:"recursos", title:"RECURSOS", icon:"🧰", hint:"O que é necessário",             ph:"Materiais, pessoas, espaços." },
  { key:"comoSaber",title:"COMO SABER SE CORREU BEM", icon:"📏", hint:"Critérios de avaliação", ph:"O que vai ser diferente? Como vou medir?" },
];

export const COMPL = ["Esta semana aprendi que...","A maior dificuldade foi...","Surpreendi-me quando...","Da próxima vez vou...","Orgulhei-me quando..."];
export const MOODS = ["😴","😟","😐","🙂","😄","🔥"];
export const SEMOJIS = ["","😞","😕","😐","🙂","😄"];
export const FORUM_REACTIONS = [{ id:"heart", icon:"❤️" }, { id:"fire", icon:"🔥" }, { id:"clap", icon:"👏" }, { id:"think", icon:"🤔" }];
export const EVT_COLORS = { group:"#f472b6", visit:"#22d3ee", formacao:"#a78bfa", personal:"#4ade80" };
export const EVT_ICONS  = { group:"👥",      visit:"🏢",      formacao:"🎓",       personal:"📌" };

export const TASK_TYPES = [
  { id:"geral",    label:"Geral",     icon:"📋", color:"#94a3b8" },
  { id:"objetivo", label:"Objetivo",  icon:"🎯", color:"#f472b6" },
  { id:"estudo",   label:"Estudo",    icon:"📚", color:"#a78bfa" },
  { id:"reuniao",  label:"Reunião",   icon:"🤝", color:"#22d3ee" },
];
export const EC = { verde:"#4ade80", amarelo:"#fbbf24", vermelho:"#f87171" };

export const DEF_PIA   = { oQue:"",paraQue:"",quanto:"",onde:"",recursos:"",comoSaber:"" };
export const DEF_ACTS  = [{ oQue:"",quando:"",obj:"" },{ oQue:"",quando:"",obj:"" },{ oQue:"",quando:"",obj:"" },{ oQue:"",quando:"",obj:"" }];

// Valores por defeito: 0 em tudo
export const DEF_RODA  = { familia:0,amigos:0,dinheiro:0,trabalho:0,cresc:0,saude:0,lazer:0 };
export const DEF_DSCORES = { D1:0,D2:0,D3:0,D4:0,D5:0,D6:0 };
export const DEF_DNOTAS  = { D1:"",D2:"",D3:"",D4:"",D5:"",D6:"" };
export const DEF_SWOT  = { forcas:"",fraquezas:"",oprtns:"",riscos:"" };
export const DEF_CAP   = { text:"",locked:false,revealed:false,lockedDate:"" };

export const GDPR_TEXT = "Os dados recolhidos nesta plataforma destinam-se exclusivamente ao acompanhamento do Programa JEEP EDUCA+ pela Câmara Municipal de Cascais. Os teus dados pessoais serão tratados de forma confidencial. O armazenamento cumpre o RGPD.";

// Formatos de resposta das perguntas abertas do fórum. O admin escolhe quais
// são permitidos; se escolher só um, os jovens ficam obrigados a esse.
export const FORMATOS_PERGUNTA = [
  ["texto",     "✍️ Texto"],
  ["3palavras", "🔤 3 palavras"],
  ["audio",     "🎤 Voz"],
  ["rating",    "⭐ Avaliação"],
  ["media",     "📷 Foto/vídeo + texto"],
];

// A Cápsula de Meio-Caminho guarda a data de abertura como "dd/mm/aaaa"
// (ex.: "31/12/2026"). A partir das 00:00 desse dia abre sozinha para o jovem;
// antes não era aberta por ninguém e o jovem ficava a ver "selada" para sempre.
export function capsulaAbriu(lockedDate, agora = new Date()) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((lockedDate || "").trim());
  if (!m) return false;
  const abre = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 0, 0, 0, 0);
  return agora.getTime() >= abre.getTime();
}
