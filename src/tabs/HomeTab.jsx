import React, { useRef, useState } from 'react';
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { MTHS, CHANNELS } from "../data.js";
import HomeTodo from './home/HomeTodo.jsx';
import HomeAgenda from './home/HomeAgenda.jsx';
import HomePropostas, { propostasDe } from './home/HomePropostas.jsx';
import HomeLista from './home/HomeLista.jsx';
import HomeNovidades from './home/HomeNovidades.jsx';
import HomeMensagem from './home/HomeMensagem.jsx';
import HomeAvisos from './home/HomeAvisos.jsx';
import HomeCapsula from './home/HomeCapsula.jsx';

// Textos que correspondem a ações que já aparecem em Ações Pendentes
const ACAO_PENDENTE_TEXTS = [
  "Nova Autoavaliação", "Nova Avaliação de Satisfação", "Nova Roda da Vida",
  "pergunta da semana", "Dilema (Quiz)", "Atualização do PIA", "Raio-X do Projeto",
  "propôs-te uma tarefa", "adicionou uma tarefa", "propôs um evento", "evento agendado",
];

function isRelevant(n) {
  // soPush = notificação que só serve para disparar push (não aparece na lista).
  return !n.soPush && n.tipo !== "proposta" && !n.mencao && !ACAO_PENDENTE_TEXTS.some(t => n.text?.includes(t));
}

function parseDateStr(str) {
  if (!str) return 0;
  try {
    // "12 Jun 2026, 14:30"
    const m1 = str.match(/^(\d{1,2})\s+([A-Za-zÀ-ú]+)\s+(\d{4}),\s*(\d{1,2}):(\d{2})/);
    if (m1) {
      const mon = MTHS.findIndex(m => m.toLowerCase() === m1[2].toLowerCase().substring(0,3));
      if (mon >= 0) return new Date(+m1[3], mon, +m1[1], +m1[4], +m1[5]).getTime();
    }
    // "12/06/2026, 12:06"
    const m2 = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),\s*(\d{1,2}):(\d{2})/);
    if (m2) return new Date(+m2[3], +m2[2]-1, +m2[1], +m2[4], +m2[5]).getTime();
  } catch(e) {}
  return 0;
}

const Titulo = ({ children, extra }) => (
  <div style={{ fontSize:18, fontWeight:900, color:"#12162b", letterSpacing:-0.3, margin:"6px 2px 12px", display:"flex", alignItems:"center", gap:10 }}>
    {children}
    {extra && <span style={{ fontSize:11, fontWeight:800, letterSpacing:0, color:"#ffffff", background:"#0d5056", borderRadius:20, padding:"4px 11px" }}>{extra}</span>}
  </div>
);

// Três blocos: o que há para fazer, a agenda e as novidades. Os avisos em
// destaque ficam por cima de tudo.
export default function HomeTab({ user, data, setTab, setDesafiosSubTab, setForumCanal, setPiaAtividade, setRecursoAlvo, previewMode }) {
  const agendaRef = useRef(null);
  const [nosAvisos, setNosAvisos] = useState([]); // ids dos posts que estão agora nos avisos do topo
  const porResponder = propostasDe(user, data).total;
  // Na conta demo escondemos as notificações do fórum (são mais privadas).
  const isDemo = user?.isDemo || user?.username === "demo";
  const isForumN = (n) => !!n.canal || n.mencao || CHANNELS.some(ch => n.text?.startsWith(ch.icon))
    || n.text?.startsWith("🌐") || n.text?.startsWith("📢")
    || n.text?.includes("reagiu à tua partilha") || n.text?.includes("comentou a tua partilha")
    || n.text?.includes("publicação no Fórum");
  const allRelev = (data.myNotifs || []).filter(isRelevant).filter(n => !(isDemo && isForumN(n)));
  const notifs = allRelev
    .filter(n => !n.read)
    .sort((a, b) => {
      const ta = a.ts || parseDateStr(a.date);
      const tb = b.ts || parseDateStr(b.date);
      return tb - ta;
    });
  const mencaoNotifs = isDemo ? [] : (data.myNotifs || []).filter(n => n.mencao && !n.read);

  function dismissNotif(id) {
    // Na Pré-visualização (admin a ver a app de um jovem) NUNCA se escreve:
    // senão a Teresa marcava como lidas as notificações reais do jovem.
    if (previewMode) return;
    updateDoc(doc(db, "notifications", user.username, "items", id), { read: true });
  }

  // "Limpar todas": o mesmo que carregar no ✕ de cada notificação da lista.
  // Ficam lidas, não apagadas — continuam no histórico do Perfil.
  function limparNotifs() {
    notifs.forEach(n => dismissNotif(n.id));
  }

  return (
    <div style={{ padding: "18px 16px", paddingBottom: "100px" }}>

      {/* 0. AVISOS DA TERESA — destaque máximo, mesmo no topo */}
      <HomeAvisos user={user} setTab={setTab} setForumCanal={setForumCanal} previewMode={previewMode} onVisiveis={setNosAvisos} />
      <HomeCapsula user={user} data={data} setTab={setTab} setPiaAtividade={setPiaAtividade} />

      <Titulo>Para fazer</Titulo>
      <HomeTodo
        user={user} data={data} setTab={setTab}
        setDesafiosSubTab={setDesafiosSubTab} features={data.features}
        onDeleteNotif={dismissNotif} setForumCanal={setForumCanal} setPiaAtividade={setPiaAtividade}
        mencaoNotifs={mencaoNotifs} nosAvisos={nosAvisos}
      />

      <div ref={agendaRef}><Titulo extra={porResponder > 0 ? `${porResponder} por responder` : null}>Agenda e lista</Titulo></div>
      <HomeAgenda user={user} data={data} topo={<HomePropostas user={user} data={data} />}><HomeLista user={user} data={data} /></HomeAgenda>

      <Titulo>Novidades</Titulo>
      <HomeNovidades
        user={user} data={data} setTab={setTab} setDesafiosSubTab={setDesafiosSubTab}
        notifs={notifs} onDeleteNotif={dismissNotif} onLimparNotifs={limparNotifs}
        setForumCanal={setForumCanal} setPiaAtividade={setPiaAtividade} setRecursoAlvo={setRecursoAlvo}
        previewMode={previewMode}
        scrollToAgenda={() => agendaRef.current?.scrollIntoView({ behavior:"smooth" })}
      />

      <HomeMensagem user={user} data={data} />

    </div>
  );
}
