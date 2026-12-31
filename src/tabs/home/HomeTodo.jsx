import React, { useState, useEffect } from 'react';
import { collection, getDocs, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, Linkify } from "../../theme.jsx";
import { isOverdue, CHANNELS, grupoForum, rodaFeita, raioXFeito } from "../../data.js";
import { useVotacoes } from "./HomeVotacoes.jsx";
import CorpoMissao from "./HomeMissoes.jsx";
import { ICONES_CLARO } from "../../temaClaro.js";

function fmtDatePt(str) {
  if (!str || typeof str !== "string") return "";
  const [y, m, d] = str.split("-");
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  return `${parseInt(d)} ${MESES[parseInt(m)-1]} ${y}`;
}

// «Para fazer»: missões e votações em cartões que abrem no sítio, e as Ações
// Pendentes, que levam ao ecrã de cada uma. As propostas estão na Agenda.
export default function HomeTodo({ user, data, setTab, setDesafiosSubTab, features = {}, onDeleteNotif, setForumCanal, setPiaAtividade, mencaoNotifs = [] }) {
  const [temQuizPendente, setTemQuizPendente]       = useState(false);
  const [quizPendenteTs,  setQuizPendenteTs]        = useState(0);
  const [aberta, setAberta] = useState(null);   // missão ou votação aberta no sítio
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

  // Missões e votações têm cartões próprios, fechados: vê-se o que é e
  // "Ver mais" abre ali mesmo.
  const alternar = id => setAberta(x => x === id ? null : id);
  const feitas = data.completedMissions || [];
  const missoes = (data.missions || []).filter(m => !m.encerrada)
    .map(m => {
      const feita = feitas.includes(m.id), nota = (uData.missionNotes || {})[m.id];
      return { id:"missao:" + m.id, texto:m.text, feito:feita, prazo:m.prazo, nota: feita ? (nota ? `Feita ✓ «${nota}»` : "Feita ✓") : null,
        corpo: feita ? null : () => <CorpoMissao user={user} data={data} missao={m} /> };
    }).sort((a, b) => a.feito - b.feito);
  const polls = votacoes.lista.map(p => ({
    id:"voto:" + p.id, texto:p.title, feito: !votacoes.porFazer(p), nota: votacoes.porFazer(p) ? null : "Já votaste ✓",
    corpo: () => votacoes.cartao(p, () => setAberta(null)),
  })).sort((a, b) => a.feito - b.feito);

  // Primeiro o que tem prazo (o mais próximo à frente), depois o mais recente.
  acoesPendentes.sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999") || (b.ts || 0) - (a.ts || 0));

  const nadaPorFazer = acoesPendentes.length === 0 && ![...missoes, ...polls].some(x => !x.feito);
  return (
    <div style={{ marginBottom:24 }}>
      <CartaoVerMais icone="🎯" nome="Missão especial" itens={missoes} aberta={aberta} alternar={alternar} abrir="Ver mais" />
      <CartaoVerMais icone="🗳️" nome={polls.length > 1 ? "Votações" : "Votação"} itens={polls} aberta={aberta} alternar={alternar} abrir="Votar" />
      {nadaPorFazer && (
        <div style={{ ...CARD, marginBottom:10, fontSize:14, fontWeight:700 }}>Tens tudo em dia. 🎉</div>
      )}
      {acoesPendentes.map((item, idx) => {
        const ls = ICONES_CLARO[item.icon] || ICONES_CLARO["💬"];
        return (
          <div key={idx} onClick={item.go} style={{
            display:"flex", alignItems:"center", gap:14, padding:"14px 16px", cursor:"pointer",
            borderRadius:18, marginBottom:10, background: ls.bg, border:`1px solid ${ls.border}`, borderLeft:`4px solid ${ls.dot}`,
          }}>
            <div style={{ fontSize:22, lineHeight:1, flexShrink:0 }}>{item.icon}</div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:14, fontWeight:800, color: ls.text }}>{item.title}</div>
              <div style={{ fontSize:12, color: ls.sub, marginTop:2, lineHeight:1.4 }}>{item.sub}</div>
              <Prazo data={item.prazo} />
            </div>
            <div style={{ color: ls.dot, fontWeight:900, fontSize:18 }}>›</div>
          </div>
        );
      })}
    </div>
  );
}

function Prazo({ data }) {
  if (!data) return null;
  const passou = isOverdue(data);
  return (
    <div style={{ fontSize:11, fontWeight:900, marginTop:4, color: passou ? "#8a0f2e" : "#12162b" }}>
      ⏰ {passou ? "Prazo expirado" : `Até ${fmtDatePt(data)}`}
    </div>
  );
}

const CLARINHO = { "🎯":"#fbe6cd", "🗳️":"#eff2d2" };

// Cartão de missões ou de votações: uma linha por cada uma, com o botão que a
// abre no sítio. É diferente de propósito das Ações Pendentes, que mudam de ecrã.
function CartaoVerMais({ icone, nome, itens, aberta, alternar, abrir }) {
  if (itens.length === 0) return null;
  const cor = ICONES_CLARO[icone];
  return (
    <div style={{ borderRadius:20, marginBottom:12, overflow:"hidden", background:CLARINHO[icone], border:`1.5px solid ${cor.dot}` }}>
      <div style={{ padding:"8px 16px", background:cor.bg, fontSize:11, fontWeight:900, letterSpacing:1.5, textTransform:"uppercase", color:cor.text }}>
        {icone} {nome}
      </div>
      {itens.map((x, i) => {
        const aberto = aberta === x.id;
        return (
          <div key={x.id} style={{ padding:"12px 16px", borderTop: i ? `1px solid ${cor.border}` : "none" }}>
            <div onClick={x.corpo ? () => alternar(x.id) : undefined} aria-expanded={x.corpo ? aberto : undefined}
              style={{ display:"flex", alignItems:"center", gap:12, cursor: x.corpo ? "pointer" : "default" }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:14, fontWeight: x.feito ? 600 : 800, color:"#12162b", lineHeight:1.4,
                  ...(aberto ? {} : { display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }) }}>
                  <Linkify>{x.texto}</Linkify>
                </div>
                {x.nota ? <div style={{ fontSize:11, fontWeight:700, color:"#2d3a6f", marginTop:3 }}>{x.nota}</div> : <Prazo data={x.prazo} />}
              </div>
              {x.corpo && (
                <button type="button" style={{ flexShrink:0, background: x.feito || aberto ? "rgba(255,255,255,0.7)" : cor.dot, color: x.feito || aberto ? "#12162b" : "#ffffff",
                  border:`1px solid ${cor.dot}`, borderRadius:20, padding:"6px 13px", fontSize:12, fontWeight:800, cursor:"pointer" }}>
                  {aberto ? "Fechar ▴" : x.feito ? "Ver ▾" : `${abrir} ▾`}
                </button>
              )}
            </div>
            {aberto && x.corpo && <div style={{ marginTop:12, color:"#12162b" }}>{x.corpo()}</div>}
          </div>
        );
      })}
    </div>
  );
}
