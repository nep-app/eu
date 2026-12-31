import React, { useState } from 'react';
import { doc, setDoc, addDoc, collection, updateDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, INP } from "../../theme.jsx";
import { nowLabel, nowFull, ALLOWED_USERNAMES, BLOCKED_USERNAMES, JEEP_LIST, grupoForum } from "../../data.js";
import QuemFalta from "./QuemFalta.jsx";
import { aviso } from "../../aviso.jsx";

export default function AdminGeral({ allShared, leaderboard, adminNotifs, setAdminTab, irLancar }) {
  // Para onde levar ao clicar numa notificação, por tipo.
  const DESTINO = {
    PIA:"pia", AJUDA_PIA:"pia", RODA:"jovens", MENSAGEM:"msgs", SATISFACAO_ANONIMA:"satisfacao",
    FORUM_POST:"forum", FORUM_REACAO:"forum", FORUM_COMENTARIO:"forum",
  };
  const DESTINO_LANCAR = {
    PERGUNTA:"pergunta", AUTOAVALIACAO:"autoav", MISSAO:"missoes", QUIZ:"dilemas", VOTO:"votacoes",
    TAREFA_PARTILHADA:"tarefas", TAREFA_ACEITE:"tarefas", TAREFA_RECUSADA:"tarefas",
    EVENTO_PARTILHADO:"agenda", EVENTO_ACEITE:"agenda", EVENTO_RECUSADO:"agenda",
  };
  function navegarPorNotif(n) {
    if (DESTINO_LANCAR[n.tipo]) irLancar?.(DESTINO_LANCAR[n.tipo]);
    else if (DESTINO[n.tipo]) setAdminTab?.(DESTINO[n.tipo]);
  }
  const [feedbackOpen, setFeedbackOpen] = useState({});
  const [feedbackTexts, setFeedbackTexts] = useState({});
  const [pushFeedback, setPushFeedback] = useState({});

  async function sendFeedback(notif, msg, push = false) {
    if (!msg?.trim() || !ALLOWED_USERNAMES.includes(notif.jovem)) return;
    const tipoMap = {
      PERGUNTA: "resposta à Pergunta da Semana", AUTOAVALIACAO: "Autoavaliação",
      PIA: "PIA", RODA: "Roda da Vida", QUIZ: "Dilema",
      FORUM_POST: "publicação no Fórum", MENSAGEM: "mensagem",
      TAREFA_ACEITE: "tarefa aceite", EVENTO_ACEITE: "participação no evento",
      TAREFA_PARTILHADA: "tarefa partilhada", TAREFA_RECUSADA: "tarefa recusada",
      EVENTO_PARTILHADO: "evento partilhado", EVENTO_RECUSADO: "evento recusado",
      VOTO: "voto numa sondagem",
    };
    const tipoLabel = tipoMap[notif.tipo] || "envio";
    const tipoNav = { RODA:"roda", PIA:"pia", AUTOAVALIACAO:"auto", PERGUNTA:"auto",
      TAREFA_ACEITE:"tarefa", TAREFA_PARTILHADA:"tarefa", TAREFA_RECUSADA:"tarefa",
      EVENTO_ACEITE:"evento", EVENTO_PARTILHADO:"evento", EVENTO_RECUSADO:"evento",
    }[notif.tipo];
    const contexto = notif.texto?.trim() ? ` — sobre: "${notif.texto.substring(0, 60)}${notif.texto.length > 60 ? "…" : ""}"` : "";
    const text = `Teresa reagiu ao teu ${tipoLabel}${contexto}: ${msg.trim()}`;
    await addDoc(collection(db, "notifications", notif.jovem, "items"), { from:"teresa", text, date:nowFull(), read:false, ts:Date.now(), push, ...(tipoNav ? { tipo: tipoNav } : {}) });
    await updateDoc(doc(db, "adminNotificacoes", notif.id), { feedback: msg.trim(), lida: true });
    setFeedbackTexts(p => ({...p, [notif.id]: ""}));
    setFeedbackOpen(p => ({...p, [notif.id]: false}));
    setPushFeedback(p => ({...p, [notif.id]: false}));
  }

  async function iniciarNovaSemana(fromMidnight) {
    const ts = fromMidnight
      ? new Date(new Date().toDateString()).getTime() // hoje às 00:00
      : Date.now();
    const label = fromMidnight ? "hoje à meia-noite" : "agora";
    if (!window.confirm(`Iniciar semana desde ${label}? Nenhum dado é apagado — o XP semanal passa a contar a partir desse momento.`)) return;
    await setDoc(doc(db, "config", "weekStart"), { ts, label: nowLabel() });
    aviso(`Semana iniciada desde ${label}! 🆕\nO ranking já está a calcular o XP a partir dessa hora.`);
  }

  async function markAdminNotifAsRead(notifId) {
    await updateDoc(doc(db, "adminNotificacoes", notifId), { lida: true });
  }

  // Filtramos as notificações não lidas
  const alertasNaoLidos = adminNotifs.filter(n => !n.lida);

  return (
    <div>
      {/* 1. NOTIFICAÇÕES */}
      {alertasNaoLidos.length === 0 && (
        <div style={{ ...CARD, fontSize:13, fontWeight:700 }}>✅ Sem alertas por ler.</div>
      )}
      {alertasNaoLidos.length > 0 && (
        <div style={{ ...CARD, background:"rgba(239,68,68,0.05)", border:"1px solid rgba(239,68,68,0.2)" }}>
          <div style={{ ...SL, color:"#ef4444" }}>🔔 Alertas Recentes</div>
          {alertasNaoLidos.slice(0, 15).map(n => {
            const nome = JEEP_LIST.find(j=>j.username===n.jovem)?.name || n.jovem;
            const canReply = ALLOWED_USERNAMES.includes(n.jovem);
            const isOpen = feedbackOpen[n.id];
            const texto = (() => {
              if (n.tipo === "AUTOAVALIACAO")   return `📊 ${nome} entregou a autoavaliação.`;
              if (n.tipo === "PIA")             return `📋 ${nome} ${n.atualizado ? "atualizou" : "enviou"} o PIA.`;
              if (n.tipo === "MENSAGEM")        return `💬 ${n.anon ? "Mensagem anónima" : nome + " enviou uma mensagem"}: "${n.texto}${n.texto?.length>=60?"…":""}"`;
              if (n.tipo === "PERGUNTA")        return `💬 ${nome} respondeu à pergunta semanal${n.texto ? `: "${n.texto}${n.texto.length>=60?"…":""}"` : "."}`;
              if (n.tipo === "QUIZ")            return `🧠 ${nome} respondeu ao dilema "${n.quizTitle||""}".`;
              if (n.tipo === "MISSAO")          return `🎯 ${nome} cumpriu a missão "${n.texto||""}"${n.nota ? ` — "${n.nota}"` : "."}`;
              if (n.tipo === "RODA")            return `🌸 ${nome} partilhou a Roda da Vida.`;
              if (n.tipo === "FORUM_POST")      return `🌐 ${nome} publicou no fórum (${grupoForum(n.canal)?.label || n.canal})${n.texto ? `: "${n.texto}${n.texto.length>=60?"…":""}"` : "."}`;
              if (n.tipo === "TAREFA_PARTILHADA") return `📋 ${nome} partilhou uma tarefa: "${n.texto}${(n.texto||"").length>=60?"…":""}"`;
              if (n.tipo === "TAREFA_ACEITE")   return `✅ ${nome} aceitou uma tarefa proposta.`;
              if (n.tipo === "TAREFA_RECUSADA") return `❌ ${nome} recusou uma tarefa proposta.`;
              if (n.tipo === "EVENTO_PARTILHADO") return `📅 ${nome} partilhou um evento: "${n.texto}${(n.texto||"").length>=60?"…":""}"`;
              if (n.tipo === "EVENTO_ACEITE")   return `✅ ${nome} aceitou um evento proposto.`;
              if (n.tipo === "EVENTO_RECUSADO") return `❌ ${nome} recusou um evento proposto.`;
              if (n.tipo === "SATISFACAO_ANONIMA") return `😊 Nova Satisfação Anónima submetida.`;
              if (n.tipo === "VOTO")            return `🗳️ ${n.texto || `${nome} votou numa votação.`}`;
              if (n.tipo === "FORUM_REACAO")    return `❤️ ${nome} reagiu a uma publicação no fórum${n.texto ? `: "${n.texto}"` : "."}`;
              if (n.tipo === "FORUM_COMENTARIO") return `💬 ${nome} comentou uma publicação no fórum${n.texto ? `: "${n.texto}"` : "."}`;
              if (n.tipo === "AJUDA_PIA")       return `🆘 ${nome} pediu ajuda no PIA${n.pergunta ? ` — na pergunta: "${n.pergunta}"` : "."}`;
              return `🔔 ${n.tipo || "Notificação"}: ${n.texto || nome}`;
            })();
            return (
              <div key={n.id} style={{ background:"rgba(0,0,0,0.2)", borderRadius:12, marginBottom:8, overflow:"hidden" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", padding:"10px 12px" }}>
                  <div onClick={() => { navegarPorNotif(n); markAdminNotifAsRead(n.id); }}
                    style={{ fontSize:13, color:"white", flex:1, lineHeight:1.5, cursor:"pointer" }}
                    title="Ir para o local desta notificação">
                    {texto}
                    <span style={{ display:"block", fontSize:10, color:CYN, fontWeight:700, marginTop:2 }}>toca para ver →</span>
                  </div>
                  <div style={{ display:"flex", gap:5, flexShrink:0, marginLeft:8 }}>
                    {canReply && (
                      <button onClick={() => setFeedbackOpen(p => ({...p, [n.id]: !isOpen}))}
                        style={{ background: isOpen ? `${CYN}20` : "rgba(255,255,255,0.07)", border: isOpen ? `1px solid ${CYN}40` : "1px solid rgba(255,255,255,0.1)", color: isOpen ? CYN : "#94a3b8", borderRadius:8, padding:"4px 9px", fontSize:11, cursor:"pointer", fontWeight:800 }}>
                        💬
                      </button>
                    )}
                    <button onClick={() => markAdminNotifAsRead(n.id)}
                      style={{ background:"none", border:"1px solid #ef4444", color:"#ef4444", borderRadius:8, padding:"4px 8px", fontSize:11, cursor:"pointer" }}>
                      ✓
                    </button>
                  </div>
                </div>
                {n.feedback && (
                  <div style={{ padding:"6px 12px 10px", fontSize:11, color:CYN, borderTop:"1px solid rgba(255,255,255,0.05)" }}>
                    Feedback enviado: {n.feedback}
                  </div>
                )}
                {isOpen && (
                  <div style={{ padding:"8px 12px 12px", borderTop:"1px solid rgba(255,255,255,0.07)" }}>
                    <div style={{ display:"flex", gap:6, marginBottom:8 }}>
                      {["👏","🔥","⭐","💪","❤️","🙌","👀"].map(emoji => (
                        <button key={emoji} onClick={() => sendFeedback(n, emoji, pushFeedback[n.id])}
                          style={{ background:"rgba(255,255,255,0.07)", border:"1px solid rgba(255,255,255,0.1)", borderRadius:8, padding:"5px 8px", fontSize:16, cursor:"pointer" }}>
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <div style={{ display:"flex", gap:6, marginBottom:8 }}>
                      <input value={feedbackTexts[n.id]||""} onChange={e => setFeedbackTexts(p => ({...p, [n.id]: e.target.value}))}
                        onKeyDown={e => e.key === "Enter" && sendFeedback(n, feedbackTexts[n.id], pushFeedback[n.id])}
                        placeholder="Escreve um feedback..." style={{ ...INP, flex:1, marginBottom:0, fontSize:12, padding:"8px 12px" }} />
                      <button onClick={() => sendFeedback(n, feedbackTexts[n.id], pushFeedback[n.id])}
                        style={{ background:CYN, color:"#0f172a", border:"none", borderRadius:10, padding:"0 16px", fontWeight:900, fontSize:12, cursor:"pointer" }}>
                        Enviar
                      </button>
                    </div>
                    <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:"#94a3b8", cursor:"pointer" }}>
                      <input type="checkbox" checked={!!pushFeedback[n.id]} onChange={() => setPushFeedback(p => ({...p, [n.id]: !p[n.id]}))}
                        style={{ accentColor:CYN, width:13, height:13 }} />
                      🔔 Enviar também como notificação push
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 2. QUEM ESTÁ EM FALTA */}
      <QuemFalta allShared={allShared} irLancar={irLancar} setAdminTab={setAdminTab} />

      {/* 3. RANKING */}
      <div style={CARD}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:15 }}>
          <div style={SL}>🏆 XP Semanal</div>
          <div style={{ display:"flex", gap:6 }}>
            <button onClick={() => iniciarNovaSemana(true)} style={{ background:"rgba(251,191,36,0.12)", color:"#fbbf24", border:"1px solid rgba(251,191,36,0.3)", padding:"6px 10px", borderRadius:10, fontSize:11, fontWeight:900, cursor:"pointer" }}>🌅 Desde hoje</button>
            <button onClick={() => iniciarNovaSemana(false)} style={{ background:"rgba(244,63,94,0.12)", color:"#f43f5e", border:"1px solid rgba(244,63,94,0.25)", padding:"6px 10px", borderRadius:10, fontSize:11, fontWeight:900, cursor:"pointer" }}>⏱ Agora</button>
          </div>
        </div>              
        <div style={{ display:"flex", justifyContent:"flex-end", gap:8, marginBottom:8, fontSize:10, fontWeight:900, color:"#475569", paddingRight:2 }}>
          <span style={{ width:70, textAlign:"right" }}>TOTAL</span>
          <span style={{ width:70, textAlign:"right" }}>SEMANA</span>
        </div>
        {Object.entries(leaderboard).filter(([u]) => !BLOCKED_USERNAMES.includes(u)).sort((a,b)=>b[1].xp-a[1].xp).map((e, i) => {
          const totalXp = (allShared[e[0]]?.history || []).reduce((s,h) => s + (h.xp||0), 0);
          return (
            <div key={e[0]} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 0", borderBottom:"1px solid rgba(255,255,255,0.05)" }}>
              <span style={{ fontSize:14, fontWeight:800, color:"#94a3b8", width:22 }}>#{i+1}</span>
              <div style={{ flex:1, fontSize:14, fontWeight:700 }}>{e[1].name}</div>
              <div style={{ width:70, textAlign:"right", fontSize:13, fontWeight:700, color:"#64748b" }}>{totalXp} XP</div>
              <div style={{ width:70, textAlign:"right", fontSize:14, fontWeight:800, color:CYN }}>{e[1].xp} XP</div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
