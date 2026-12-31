import React, { useState, useEffect } from 'react';
import { doc, setDoc, collection, deleteDoc, updateDoc, getDocs, onSnapshot } from "firebase/firestore";
import { db, notifyAdmin } from "../../firebase.js";
import { CARD, Linkify } from "../../theme.jsx";
import { nowLabel, isOverdue, CHANNELS, grupoForum, rodaFeita, raioXFeito } from "../../data.js";
import { useVotacoes } from "./HomeVotacoes.jsx";
import CorpoMissao from "./HomeMissoes.jsx";
import { ICONES_CLARO } from "../../temaClaro.js";

function fmtDatePt(str) {
  if (!str || typeof str !== "string") return "";
  const [y, m, d] = str.split("-");
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  return `${parseInt(d)} ${MESES[parseInt(m)-1]} ${y}`;
}

// «Para fazer»: tudo o que espera por ele, numa lista só. As linhas com ecrã
// próprio levam lá; as outras (missão, votação, propostas) abrem ali mesmo.
export default function HomeTodo({ user, data, setTab, setDesafiosSubTab, features = {}, onDeleteNotif, setForumCanal, setPiaAtividade, mencaoNotifs = [] }) {
  const [temQuizPendente, setTemQuizPendente]       = useState(false);
  const [quizPendenteTs,  setQuizPendenteTs]        = useState(0);
  const [aberta, setAberta] = useState(null);   // linha aberta no sítio (missão, votação, proposta)
  const [verFeito, setVerFeito] = useState(false);
  const votacoes = useVotacoes(user);
  // Perguntas abertas do fórum ainda por responder — aparecem nas Ações
  // Pendentes do Início, tal como aparecia a Pergunta da Semana.
  const [perguntasForum, setPerguntasForum] = useState([]);

  useEffect(() => {
    if (!user?.username) return;
    const col = user.isDemo ? "forum_demo" : "forum";
    const unsubs = CHANNELS.map(c =>
      onSnapshot(collection(db, col, c.id, "posts"), snap => {
        const porResponder = snap.docs
          .map(d => ({ id: d.id, canal: c.id, ...d.data() }))
          .filter(p => p.pergunta
            // `fechada` = a Teresa tirou-a das pendências do Início. A pergunta
            // continua no fórum e continuam a poder responder-lhe.
            && !p.fechada
            && p.username !== user.username
            && (!p.target || p.target === "all" || p.target === user.username)
            && !(p.respostas || {})[user.username]);
        setPerguntasForum(prev => [...prev.filter(x => x.canal !== c.id), ...porResponder]);
      }, () => {})
    );
    return () => unsubs.forEach(u => u());
  }, [user?.username, user?.isDemo]);

  const uData        = data.userData || {};
  const listaTarefas = data.todos    || [];
  const listaEventos = data.events   || [];

  useEffect(() => {
    async function checkQuizzes() {
      const snap = await getDocs(collection(db, "quizzes"));
      const ativos = snap.docs.map(d => ({id:d.id,...d.data()})).filter(q => q.active !== false);
      const feitos = uData.completedQuizzes || [];
      const pendentes = ativos.filter(q => !feitos.includes(q.id));
      setTemQuizPendente(pendentes.length > 0);
      setQuizPendenteTs(pendentes.reduce((mx, q) => Math.max(mx, q.ts || 0), 0));
    }
    checkQuizzes();
  }, [uData.completedQuizzes]);

  const NOMES_FIXAS = ["Pergunta da semana","Autoavaliação mensal","Satisfação","Plano Individual (PIA)","Autoavaliação"];
  const tarefasSugestao = listaTarefas.filter(t => t.addedBy === "teresa" && t.accepted === false && !NOMES_FIXAS.includes(t.text));

  // Eventos propostos (accepted === false) destinados ao utilizador ou a todos
  const eventosProposta = listaEventos.filter(e =>
    e.accepted === false && (e.userId === user.username || e.userId === "all")
  );

  let acoesPendentes = [];
  if (features.perguntaSemanal && !uData.answered)  acoesPendentes.push({ status:"urgent",  icon:"💬", title:"Pergunta da semana",    sub:"A Teresa aguarda a tua reflexão", prazo:uData.answeredPrazo,  ts:uData.answeredAskedAt||0, go:() => { setDesafiosSubTab("pergunta"); setTab("desafios"); } });
  if (features.autoAvaliacao   && !uData.autoSaved) acoesPendentes.push({ status:"pending", icon:"📊", title:"Autoavaliação mensal",  sub:"Avalia as tuas competências",     prazo:uData.autoSavedPrazo, ts:uData.autoAskedAt||0, go:() => { setDesafiosSubTab("auto");     setTab("desafios"); } });
  if (features.satisfacao      && !uData.sSaved)    acoesPendentes.push({ status:"new",     icon:"😊", title:"Satisfação",            sub:"Diz-nos como corre o programa",   prazo:uData.sSavedPrazo,    ts:uData.sSavedAskedAt||0, go:() => { setDesafiosSubTab("satisf");   setTab("desafios"); } });
  const piaUnlocked = uData.piaUnlocked || {};
  const temPiaAberto = Object.values(piaUnlocked).some(v => v === true);
  const abrirPia = seccao => { setPiaAtividade && setPiaAtividade(seccao); setTab("pia"); };
  // Pedidos da Teresa: só contam quando o campo foi posto a `false` por um pedido.
  if (features.rodaVida && uData.rodaSaved === false && !rodaFeita(uData))
    acoesPendentes.push({ status:"pending", icon:"🌸", title:"Roda da Vida", sub:"Como estão as várias áreas da tua vida?", prazo:uData.rodaSavedPrazo, ts:uData.rodaSavedAskedAt||0, go:() => abrirPia("roda") });
  const raioXPedido = uData.swotSaved === false && !raioXFeito(uData);
  if (raioXPedido)
    acoesPendentes.push({ status:"pending", icon:"🔍", title:"Raio-X do Projeto", sub:"Forças, fraquezas, oportunidades e riscos", prazo:uData.swotSavedPrazo, ts:uData.swotSavedAskedAt||0, go:() => abrirPia("raiox") });
  // Se do PIA só está aberto o Raio-X, a linha do Raio-X já chega.
  const soRaioX = raioXPedido && Object.keys(piaUnlocked).every(k => k === "s3b" || !piaUnlocked[k]);
  if (temPiaAberto && !uData.piaSaved && !soRaioX) acoesPendentes.push({ status:"pending", icon:"🚀", title:"Plano Individual (PIA)", sub:"Desenha o teu projeto", prazo:uData.piaSavedPrazo, ts:uData.piaSavedAskedAt||0, go:() => abrirPia(null) });
  if (temQuizPendente) acoesPendentes.push({ status:"pending", icon:"🧠", title:"Dilema Pendente", sub:"Tens um novo quiz para resolver", ts:quizPendenteTs, go:() => { setDesafiosSubTab("quiz"); setTab("desafios"); } });
  // Uma linha por pergunta do fórum ainda por responder. Carregar leva ao
  // canal certo do Fórum, onde a pergunta está.
  perguntasForum.forEach(p => {
    const ch = grupoForum(p.canal);
    acoesPendentes.push({
      status: "urgent", icon: "❓",
      title: "Pergunta no fórum",
      sub: (p.text || "").replace(/\s+/g, " ").slice(0, 70) + ((p.text || "").length > 70 ? "…" : ""),
      ts: p.ts || 0,
      go: () => { if (setForumCanal) setForumCanal(p.canal); setTab("forum"); },
      canalLabel: ch ? `${ch.icon} ${ch.label}` : p.canal,
    });
  });
  const cap  = uData.cap  || {};
  const cap2 = uData.cap2 || {};
  const irParaCapsulas = () => abrirPia("capsula"); // PIA → Cápsulas
  if (cap.unlocked  && !cap.locked)  acoesPendentes.push({ status:"new", icon:"🔒", title:"Cápsula de Dezembro",  sub:"Escreve a tua mensagem para o futuro", ts:0, go:irParaCapsulas });
  if (cap2.unlocked && !cap2.locked) acoesPendentes.push({ status:"new", icon:"🔐", title:"Cápsula Final",         sub:"A Teresa desbloqueou a tua cápsula final", ts:0, go:irParaCapsulas });
  mencaoNotifs.forEach(n => acoesPendentes.push({
    status:"new", icon:"🔔",
    title:"Foste mencionado no fórum",
    sub: n.text?.replace("🔔 ", "") || "Clica para ver",
    ts: n.ts || 0,
    go: () => {
      if (n.canal && setForumCanal) setForumCanal(n.canal);
      setTab("forum");
      onDeleteNotif && onDeleteNotif(n.id);
    }
  }));
  const alternar = id => setAberta(x => x === id ? null : id);
  const feito = [];   // já respondidas: ficam arrumadas em baixo, para rever ou alterar

  const missoes = (data.missions || []).filter(m => !m.encerrada);
  missoes.forEach(m => {
    const linha = { id:"missao:" + m.id, icon:"🎯", title:"Missão especial", sub:m.text, link:true, prazo:m.prazo, ts:m.ts || 0 };
    if (!(data.completedMissions || []).includes(m.id)) acoesPendentes.push({ ...linha, corpo: () => <CorpoMissao user={user} data={data} missao={m} /> });
    else { const nota = (uData.missionNotes || {})[m.id]; feito.push({ ...linha, corpo: nota ? () => <div style={{ fontSize:12, fontStyle:"italic" }}>"{nota}"</div> : null }); }
  });
  votacoes.lista.forEach(p => {
    const id = "voto:" + p.id;
    const linha = { id, icon:"🗳️", title:"Votação", sub:p.title, ts: p.demo ? Date.now() : (p.ts || 0), corpo: () => votacoes.cartao(p, () => setAberta(null)) };
    (votacoes.porFazer(p) ? acoesPendentes : feito).push(linha);
  });
  eventosProposta.forEach(ev => acoesPendentes.push({
    id:"evento:" + ev.id, icon:"📅", title:"Evento proposto", ts: ev.ts || 0,
    sub:`${ev.title} · ${fmtDatePt(ev.date)}${ev.time ? ` às ${ev.time}` : ""}`,
    corpo: () => <SimNao sim={() => aceitarEvento(ev.id)} nao={() => recusarEvento(ev.id)} />,
  }));
  tarefasSugestao.forEach(tf => acoesPendentes.push({
    id:"tarefa:" + tf.id, icon:"📩", title:"Sugestão da Teresa", sub:tf.text, link:true, prazo:tf.due, ts: tf.ts || 0,
    corpo: () => <SimNao sim={() => aceitarTarefa(tf.id)} nao={() => recusarTarefa(tf.id)} />,
  }));

  // Primeiro o que tem prazo (o mais próximo à frente), depois o mais recente.
  acoesPendentes.sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999") || (b.ts || 0) - (a.ts || 0));

  async function aceitarTarefa(id) {
    await updateDoc(doc(db, "todos", user.username, "items", id), { accepted:true, shared:true });
    await notifyAdmin({ tipo:"TAREFA_ACEITE", jovem:user.username, ts:Date.now(), lida:false });
    const newHistory = [...(data.history || []), { date:nowLabel(), action:"Aceitou uma tarefa sugerida", ts:Date.now(), xp:5 }];
    await setDoc(doc(db, "userData", user.username), { history:newHistory, weekXp:(uData.weekXp||0)+5 }, { merge:true });
  }

  async function recusarTarefa(id) {
    if (!window.confirm("Recusar esta sugestão?")) return;
    await deleteDoc(doc(db, "todos", user.username, "items", id));
    await notifyAdmin({ tipo:"TAREFA_RECUSADA", jovem:user.username, ts:Date.now(), lida:false });
  }

  async function aceitarEvento(id) {
    await updateDoc(doc(db, "events", id), { accepted: true });
    await notifyAdmin({ tipo:"EVENTO_ACEITE", jovem:user.username, ts:Date.now(), lida:false });
  }

  async function recusarEvento(id) {
    if (!window.confirm("Recusar este evento?")) return;
    await deleteDoc(doc(db, "events", id));
    await notifyAdmin({ tipo:"EVENTO_RECUSADO", jovem:user.username, ts:Date.now(), lida:false });
  }

  const desenhar = (item, idx) => {
    const ls = ICONES_CLARO[item.icon] || ICONES_CLARO["💬"];
    const aberto = item.id && aberta === item.id;
    return (
      <div key={item.id || idx} style={{
        borderRadius:18, marginBottom:10, background: ls.bg,
        border:`1px solid ${ls.border}`, borderLeft:`4px solid ${ls.dot}`,
      }}>
        <div onClick={item.corpo ? () => alternar(item.id) : item.go} aria-expanded={item.corpo ? !!aberto : undefined}
          style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 16px", cursor: item.corpo || item.go ? "pointer" : "default" }}>
          <div style={{ fontSize:22, lineHeight:1, flexShrink:0 }}>{item.icon}</div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:14, fontWeight:800, color: ls.text }}>{item.title}</div>
            <div style={{ fontSize:12, color: ls.sub, marginTop:2, lineHeight:1.4 }}>{item.link && aberto ? <Linkify>{item.sub}</Linkify> : item.sub}</div>
            {item.prazo && !feito.includes(item) && (
              <div style={{ fontSize:11, fontWeight:900, marginTop:4, color: isOverdue(item.prazo) ? "#8a0f2e" : ls.text }}>
                ⏰ {isOverdue(item.prazo) ? "Prazo expirado" : `Até ${fmtDatePt(item.prazo)}`}
              </div>
            )}
          </div>
          {(item.corpo || item.go) && <div style={{ color: ls.dot, fontWeight:900, fontSize:18 }}>{!item.corpo ? "›" : aberto ? "▴" : "▾"}</div>}
        </div>
        {aberto && (
          <div style={{ margin:"0 12px 12px", padding:14, borderRadius:14, background:"rgba(255,255,255,0.55)", color:"#12162b" }}>{item.corpo()}</div>
        )}
      </div>
    );
  };

  return (
    <div style={{ marginBottom:24 }}>
      {acoesPendentes.length === 0 && (
        <div style={{ ...CARD, marginBottom:10, fontSize:14, fontWeight:700 }}>Tens tudo em dia. 🎉</div>
      )}
      {acoesPendentes.map(desenhar)}
      {feito.length > 0 && (
        <>
          <button onClick={() => setVerFeito(v => !v)} style={{ background:"none", border:"none", color:"#2d3a6f", fontSize:12, fontWeight:800, cursor:"pointer", padding:"4px 2px 10px" }}>
            {verFeito ? "Esconder o que já fizeste ▴" : `✓ Já fizeste (${feito.length}) ▾`}
          </button>
          {verFeito && feito.map(desenhar)}
        </>
      )}
    </div>
  );
}

function SimNao({ sim, nao }) {
  const b = { flex:1, padding:"11px", borderRadius:12, fontWeight:800, cursor:"pointer", fontSize:13 };
  return (
    <div style={{ display:"flex", gap:8 }}>
      <button onClick={sim} style={{ ...b, background:"#2d3a6f", color:"#ffffff", border:"none" }}>Aceitar</button>
      <button onClick={nao} style={{ ...b, background:"rgba(255,255,255,0.7)", color:"#8a0f2e", border:"1px solid rgba(138,15,46,0.35)" }}>Recusar</button>
    </div>
  );
}
