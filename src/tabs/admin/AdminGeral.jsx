import React, { useState, useEffect, useRef } from 'react';
import { doc, getDoc, setDoc, addDoc, collection, updateDoc, onSnapshot, arrayUnion } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, GRN, Btn, INP, PNK } from "../../theme.jsx";
import { nowLabel, nowFull, fmtDate, getWeekKey, buildAutoavEntry, ALLOWED_USERNAMES, ALLOWED_ATIVOS, JEEP_LIST, JEEP_ATIVOS } from "../../data.js";
import Agendador from "./Agendador.jsx";
import AdminCapsulas from "./AdminCapsulas.jsx";
import { aviso } from "../../aviso.jsx";

export default function AdminGeral({ allShared, leaderboard, adminNotifs, setAdminTab }) {
  // Para onde levar ao clicar numa notificação, por tipo.
  function navegarPorNotif(n) {
    if (!setAdminTab) return;
    const t = n.tipo;
    const destino =
      (t === "PERGUNTA" || t === "AUTOAVALIACAO" || t === "MISSAO" || t === "QUIZ" || t === "VOTO"
        || t === "TAREFA_PARTILHADA" || t === "TAREFA_ACEITE" || t === "TAREFA_RECUSADA"
        || t === "EVENTO_PARTILHADO" || t === "EVENTO_ACEITE" || t === "EVENTO_RECUSADO") ? "programa"
      : (t === "PIA" || t === "AJUDA_PIA") ? "pia"
      : (t === "RODA") ? "jovens"
      : (t === "MENSAGEM") ? "msgs"
      : (t === "FORUM_POST" || t === "FORUM_REACAO" || t === "FORUM_COMENTARIO") ? "forum"
      : (t === "SATISFACAO_ANONIMA") ? "satisfacao"
      : null;
    if (destino) setAdminTab(destino);
  }
  const [features, setFeatures] = useState({});

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "config", "features"), s => {
      setFeatures(s.exists() ? s.data() : {});
    });
    return unsub;
  }, []);

  async function toggleFeature(key) {
    const newVal = !features[key];
    await setDoc(doc(db, "config", "features"), { [key]: newVal }, { merge: true });
  }

  const FEATURES = [
    { key:"perguntaSemanal", label:"💬 Pergunta da Semana",      desc:"O botão 💬 Pergunta dentro de ⚡ Desafios, na app deles" },
    { key:"autoAvaliacao",   label:"📊 Autoavaliação",           desc:"O botão 📊 Auto dentro de ⚡ Desafios, na app deles" },
    { key:"satisfacao",      label:"😊 Satisfação",              desc:"O botão 😊 Satis. dentro de ⚡ Desafios, na app deles" },
    { key:"rodaVida",        label:"🌸 Roda da Vida",            desc:"A Roda da Vida dentro de 👤 Perfil, na app deles" },
  ];
  const emManutencao = !!features.emManutencao;
  // Começa vazio de propósito: antes vinha em "Autoavaliação" e um envio
  // distraído abria uma ronda nova para todos (limpando as respostas atuais).
  const [launchType, setLaunchType] = useState("");
  const aLancar = useRef(false); // trava duplo toque no botão de enviar
  const [launchTarget, setLaunchTarget] = useState("all");
  // Quem fica de fora quando se lança "a todos". Serve para abrir uma ronda
  // nova sem apagar a de quem ainda a tem por entregar.
  const [excluidos, setExcluidos] = useState([]);
  const [launchPrazo, setLaunchPrazo] = useState("");
  const [feedbackOpen, setFeedbackOpen] = useState({});
  const [feedbackTexts, setFeedbackTexts] = useState({});
  const [pushFeedback, setPushFeedback] = useState({});
  const [pushLaunch, setPushLaunch] = useState(false);

  async function launchRequest() {
    if (!launchType) { aviso("Escolhe primeiro o que queres lançar."); return; }
    if (aLancar.current) return; // já está a enviar (duplo toque)
    aLancar.current = true;
    try { await lancarPedidoAgora(); } finally { aLancar.current = false; }
  }

  async function lancarPedidoAgora() {
    const targets = launchTarget === "all"
      ? ALLOWED_ATIVOS.filter(u => !excluidos.includes(u))
      : [launchTarget];
    if (targets.length === 0) { aviso("Não sobrou ninguém — tiraste toda a gente."); return; }
    const nomeDe = u => JEEP_LIST.find(j => j.username === u)?.name || u;

    // Abrir uma ronda nova limpa as respostas atuais — pedir confirmação,
    // dizendo quem já entregou e vai ter de responder outra vez.
    if (launchType === "auto") {
      const jaEntregaram = targets.filter(u => allShared[u]?.autoSaved).map(nomeDe);
      const aviso = "Isto ABRE UMA RONDA NOVA de autoavaliação"
        + (launchTarget === "all" ? " para todos" : ` para ${nomeDe(launchTarget)}`) + ".\n\n"
        + (launchTarget === "all" && excluidos.length
            ? `FICAM DE FORA (a ronda deles não é tocada): ${excluidos.map(nomeDe).join(", ")}.\n\n`
            : "")
        + (jaEntregaram.length
            ? `Já entregaram a ronda atual: ${jaEntregaram.join(", ")}.\nVão ter de responder outra vez (as respostas atuais ficam guardadas no arquivo).\n\n`
            : "")
        + "Se só queres lembrar quem ainda não fez, usa \"Lembrete: Autoavaliação\".\n\nContinuar?";
      if (!window.confirm(aviso)) return;
    }

    // Lembretes "só a quem falta": a app sabe QUEM entregou (uma marca na ficha
    // de cada um), mesmo quando a resposta em si é anónima, como na Satisfação.
    // Nada é limpo e ninguém fica a saber o que o outro respondeu.
    const SO_A_QUEM_FALTA = {
      lembreteAuto:   { campo:"autoSaved", tipo:"auto",   nome:"a Autoavaliação",          onde:"nos Desafios", icon:"📊" },
      lembreteSatisf: { campo:"sSaved",    tipo:"satisf", nome:"a Avaliação de Satisfação", onde:"nos Desafios", icon:"😊" },
      lembretePia:    { campo:"piaSaved",  tipo:"pia",    nome:"o PIA",                     onde:"no separador PIA", icon:"📋" },
      lembreteRoda:   { campo:"rodaSaved", tipo:"roda",   nome:"a Roda da Vida",            onde:"no Perfil", icon:"🌸" },
    };
    const lembrete = SO_A_QUEM_FALTA[launchType];
    if (lembrete) {
      const porFazer = targets.filter(u => !allShared[u]?.[lembrete.campo]);
      if (porFazer.length === 0) { aviso(`Já todos entregaram ${lembrete.nome}. 🎉`); return; }
      let txt = `${lembrete.icon} Lembrete: ainda tens ${lembrete.nome} por fazer! Está ${lembrete.onde}.`;
      if (launchPrazo) txt += ` ⏰ Prazo: ${fmtDate(launchPrazo)}`;
      await Promise.all(porFazer.map(u => addDoc(collection(db, "notifications", u, "items"), {
        from:"teresa", text:txt, date:nowFull(), read:false, ts:Date.now(), push:pushLaunch, tipo:lembrete.tipo,
        ...(launchPrazo ? { prazo:launchPrazo } : {}),
      })));
      setLaunchPrazo(""); setPushLaunch(false);
      aviso(`Lembrete enviado a: ${porFazer.map(nomeDe).join(", ")}`);
      return;
    }

    let msg = ""; let field = null;
    if (launchType === "auto")         { msg = "📊 Nova Autoavaliação pedida!"; }
    if (launchType === "satisf")       { msg = "😊 Nova Avaliação de Satisfação pedida!"; field = "sSaved"; }
    if (launchType === "pia")          { msg = "📋 Atualização do PIA pedida!"; field = "piaSaved"; }
    if (launchType === "roda")         { msg = "🌸 Nova Roda da Vida pedida!"; field = "rodaSaved"; }
    if (launchType === "swot")         { msg = "🔍 Raio-X do Projeto pedido!"; field = "swotSaved"; }
    if (launchType === "pergunta")     { msg = "💬 Lembrete: Responde à Pergunta da Semana!"; /* NÃO repõe answered — é só um lembrete, não uma nova pergunta */ }
    if (launchType === "lembreteQuiz") { msg = "🧠 Lembrete: Tens um novo Dilema (Quiz) à tua espera nos Desafios!"; }
    if (launchType === "lembreteGeral"){ msg = "📢 A Teresa tem um aviso para ti. Vai ver as novidades!"; }
    if (launchPrazo) msg += ` ⏰ Prazo: ${fmtDate(launchPrazo)}`;

    const isReminder = launchType === "lembreteGeral";
    const notifData = { from:"teresa", text:msg, date:nowFull(), read:false, ts:Date.now(), push:pushLaunch, ...(!isReminder ? { tipo:"proposta" } : {}), ...(launchPrazo ? { prazo:launchPrazo } : {}) };

    // Autoavaliação: abre um NOVO ciclo (do lançamento ao próximo fecho).
    // O que ficar por arquivar do ciclo anterior é guardado com o ciclo antigo.
    let cicloAntigo = null, cicloNovo = null;
    if (launchType === "auto") {
      const snap = await getDoc(doc(db, "config", "autoCiclo"));
      cicloAntigo = snap.exists() ? snap.data() : null;
      cicloNovo = { id: Date.now(), label: nowLabel() };
      await setDoc(doc(db, "config", "autoCiclo"), cicloNovo);
      // Registo de lançamentos (para se saber sempre quando e como abriu cada ronda).
      await setDoc(doc(db, "config", "autoLancamentos"), {
        lista: arrayUnion({ ts: Date.now(), origem: "à mão", alvo: launchTarget, foraDaRonda: excluidos }),
      }, { merge: true });
    }

    await Promise.all(targets.map(async u => {
      if (launchType === "auto") {
        const uData = allShared[u] || {};
        const writes = [];
        // Só se arquiva aqui o que ficou POR ENTREGAR. O que foi entregue já
        // foi arquivado na própria entrega; arquivar outra vez criava uma
        // segunda linha igual, com a data do lançamento, no histórico.
        if (!uData.autoSaved && Object.keys(uData.dScores || {}).length > 0) {
          writes.push(updateDoc(doc(db, "userData", u), { autoAvaliacaoHistorico: arrayUnion(buildAutoavEntry(uData, cicloAntigo)) }));
        }
        writes.push(setDoc(doc(db, "userData", u), {
          autoSaved: false, autoNewRound: false, dScores: {}, dNotas: {}, autoAskedAt: Date.now(),
          // Cada jovem fica com o ciclo em que a SUA ronda abriu. Assim, quem
          // entrega tarde não vai parar ao ciclo seguinte no arquivo.
          ...(cicloNovo ? { autoCicloId: cicloNovo.id, autoCicloLabel: cicloNovo.label } : {}),
          ...(launchPrazo ? { autoNewRoundPrazo: launchPrazo } : {})
        }, { merge: true }));
        await Promise.all(writes);
      } else if (field) {
        const prazoData = launchPrazo ? { [field + "Prazo"]: launchPrazo } : {};
        await setDoc(doc(db, "userData", u), { [field]: false, [field + "AskedAt"]: Date.now(), ...prazoData }, { merge: true });
      }
      await addDoc(collection(db, "notifications", u, "items"), notifData);
    }));
    setLaunchPrazo(""); setPushLaunch(false);
    aviso("Pedidos/Lembretes lançados com sucesso!");
  }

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
      {/* MODO MANUTENÇÃO */}
      <div onClick={() => toggleFeature("emManutencao")} style={{
        ...CARD, cursor:"pointer", marginBottom:12,
        background: emManutencao ? "rgba(244,63,94,0.10)" : "rgba(0,0,0,0.2)",
        border: emManutencao ? "2px solid rgba(244,63,94,0.5)" : "1px solid rgba(255,255,255,0.07)",
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ fontSize:14, fontWeight:900, color: emManutencao ? "#f43f5e" : "#64748b" }}>🔧 Modo Manutenção</div>
            <div style={{ fontSize:11, color:"#475569", marginTop:2 }}>Bloqueia o acesso a todos os users exceto admin e teresa</div>
          </div>
          <div style={{
            background: emManutencao ? "rgba(244,63,94,0.2)" : "rgba(255,255,255,0.06)",
            border: emManutencao ? "1.5px solid rgba(244,63,94,0.6)" : "1.5px solid rgba(255,255,255,0.1)",
            color: emManutencao ? "#f43f5e" : "#64748b",
            borderRadius:20, padding:"6px 18px", fontWeight:900, fontSize:12,
          }}>
            {emManutencao ? "ATIVO 🔒" : "OFF"}
          </div>
        </div>
      </div>

      {/* 0. CONTROLO DE FUNCIONALIDADES */}
      <div style={CARD}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={SL}>🔧 Funcionalidades Ativas</div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {FEATURES.map(f => {
            const on = !!features[f.key];
            return (
              <div key={f.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)", border: on ? `1px solid ${GRN}30` : "1px solid rgba(255,255,255,0.05)" }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:800, color: on ? "#f1f5f9" : "#64748b" }}>{f.label}</div>
                  <div style={{ fontSize:10, color:"#475569" }}>{f.desc}</div>
                </div>
                <button onClick={() => toggleFeature(f.key)} style={{
                  background: on ? `${GRN}20` : "rgba(255,255,255,0.06)",
                  border: on ? `1.5px solid ${GRN}60` : "1.5px solid rgba(255,255,255,0.1)",
                  color: on ? GRN : "#64748b",
                  borderRadius:20, padding:"6px 18px", fontWeight:900, fontSize:12, cursor:"pointer",
                  minWidth:70, textAlign:"center",
                }}>
                  {on ? "ON ✓" : "OFF"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 0a. CÁPSULAS DO TEMPO */}
      <AdminCapsulas allShared={allShared} />

      {/* 0b. UTILIZADOR DEMO */}
      <div style={CARD}>
        <div style={SL}>🎭 Utilizador Demo</div>
        <div style={{ fontSize:11, color:"#475569", marginBottom:12, lineHeight:1.6 }}>
          Partilha o username <span style={{ color:CYN, fontWeight:800 }}>demo</span> com quem queiras (Gulbenkian, colegas, etc.). O fórum é isolado e nenhuma ação afeta os dados reais. Usa o botão abaixo para pré-popular dados realistas.
        </div>
        <button onClick={async () => {
          const { setDoc: sd, addDoc: ad, collection: col, doc: d } = await import("firebase/firestore");
          const now = Date.now();
          await sd(d(db, "userData", "demo"), {
            weekXp: 95, dayStreak: 3, answered: false, autoSaved: false, sSaved: false, piaSaved: false,
            piaUnlocked: { s1:true, s2:true }, featureOverrides: {},
            dScores: { empreendedorismo:7, comunicacao:6, trabalhoEquipa:8, autonomia:5, criatividade:7, lideranca:6, adaptabilidade:8, responsabilidade:7 },
            roda: { saude:6, familia:7, amigos:8, amor:5, financas:4, carreira:7, diversao:8, desenvolvimentoPessoal:6 },
            history: [
              { date:nowLabel(), action:"Respondeu à Pergunta da Semana", ts:now-3600000, xp:15 },
              { date:nowLabel(), action:"Completou missão: Partilha no Fórum", ts:now-7200000, xp:20 },
              { date:nowLabel(), action:"Concluiu a tarefa: Pesquisar estágios", ts:now-86400000, xp:5 },
              { date:nowLabel(), action:"Autoavaliação submetida", ts:now-172800000, xp:25 },
              { date:nowLabel(), action:"Publicou no Fórum", ts:now-259200000, xp:5 },
            ],
            completedMissions: [],
          }, { merge:false });
          await sd(d(db, "medals", "demo"), {
            week: ["estrela", "comunicador"], weekKey: (await import("../../data.js")).getWeekKey(),
            allTime: ["estrela", "comunicador", "pontual"]
          });
          await sd(d(db, "todos", "demo"), {});
          await ad(col(db, "todos", "demo", "items"), { text:"Pesquisar oportunidades de estágio", due:"", done:true, shared:false, ts:now-86400000 });
          await ad(col(db, "todos", "demo", "items"), { text:"Preparar apresentação do projeto", due:"2026-06-01", done:false, shared:true, ts:now-3600000 });
          aviso("Dados demo inicializados! ✅");
        }} style={{ width:"100%", padding:"12px", background:`${CYN}18`, border:`1px solid ${CYN}30`, color:CYN, borderRadius:12, fontWeight:900, fontSize:13, cursor:"pointer" }}>
          🔄 Inicializar / Resetar Dados Demo
        </button>
      </div>

      {/* 1. NOTIFICAÇÕES */}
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
              if (n.tipo === "FORUM_POST")      return `🌐 ${nome} publicou no fórum (${n.canal})${n.texto ? `: "${n.texto}${n.texto.length>=60?"…":""}"` : "."}`;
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

      {/* 2. LANÇAR PEDIDOS & LEMBRETES */}
      <div style={CARD}>
        <div style={SL}>Lançar Pedidos aos Jovens</div>
        <div style={{ display:"flex", gap:8, marginBottom:8 }}>
          <select value={launchType} onChange={e=>setLaunchType(e.target.value)} style={{ flex:1, padding:12, borderRadius:12, background:"rgba(0,0,0,0.3)", color:"white", border:"1px solid rgba(255,255,255,0.1)" }}>
            <option value="" disabled>Escolhe o que lançar…</option>
            <optgroup label="Ações Obrigatórias">
              <option value="auto">📊 Autoavaliação (abre ronda nova)</option>
              <option value="satisf">😊 Satisfação</option>
              <option value="pia">📋 Atualizar PIA</option>
              <option value="roda">🌸 Roda da Vida</option>
              <option value="swot">🔍 Raio-X do Projeto (SWOT)</option>
              {features.perguntaSemanal && <option value="pergunta">💬 Pergunta da Semana</option>}
            </optgroup>
            <optgroup label="Lembretes">
              <option value="lembreteAuto">📊 Lembrete: Autoavaliação (só avisa quem falta)</option>
              <option value="lembreteSatisf">😊 Lembrete: Satisfação (só avisa quem falta)</option>
              <option value="lembretePia">📋 Lembrete: PIA (só avisa quem falta)</option>
              <option value="lembreteRoda">🌸 Lembrete: Roda da Vida (só avisa quem falta)</option>
              <option value="lembreteQuiz">🧠 Lembrete: Novo Dilema (Quiz)</option>
              <option value="lembreteGeral">📢 Lembrete: Aviso Geral</option>
            </optgroup>
          </select>
          <select value={launchTarget} onChange={e=>setLaunchTarget(e.target.value)} style={{ flex:1, padding:12, borderRadius:12, background:"rgba(0,0,0,0.3)", color:"white", border:"1px solid rgba(255,255,255,0.1)" }}>
            <option value="all">Todos</option>
            {JEEP_ATIVOS.map(j=><option key={j.username} value={j.username}>{j.name}</option>)}
          </select>
        </div>
        {launchTarget === "all" && (
          <div style={{ marginBottom:10 }}>
            <div style={{ fontSize:11, fontWeight:800, color:"#64748b", marginBottom:6 }}>
              Deixar de fora <span style={{ fontWeight:600 }}>(a ronda destes fica intacta)</span>:
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
              {JEEP_ATIVOS.map(j => {
                const fora = excluidos.includes(j.username);
                return (
                  <button key={j.username} onClick={() => setExcluidos(prev =>
                    fora ? prev.filter(x => x !== j.username) : [...prev, j.username]
                  )} style={{
                    fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"5px 10px",
                    border: fora ? "1.5px solid #f43f5e" : "1px solid rgba(255,255,255,0.1)",
                    background: fora ? "rgba(244,63,94,0.16)" : "rgba(255,255,255,0.03)",
                    color: fora ? "#f43f5e" : "#94a3b8",
                  }}>{fora ? "🚫 " : ""}{j.name}</button>
                );
              })}
            </div>
          </div>
        )}
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
          <div style={{ fontSize:11, fontWeight:800, color:"#64748b", flexShrink:0 }}>⏰ Prazo (opcional):</div>
          <input type="date" value={launchPrazo} onChange={e => setLaunchPrazo(e.target.value)}
            style={{ ...INP, flex:1, marginBottom:0, fontSize:12, padding:"8px 12px" }} />
          {launchPrazo && <button onClick={() => setLaunchPrazo("")} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:16 }}>✕</button>}
        </div>
        <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, color:"#94a3b8", cursor:"pointer", marginBottom:10 }}>
          <input type="checkbox" checked={pushLaunch} onChange={() => setPushLaunch(v => !v)}
            style={{ accentColor:CYN, width:14, height:14 }} />
          🔔 Enviar também como notificação push
        </label>
        <Agendador
          tipo="pedido"
          rotuloJa="Enviar Pedido / Lembrete 🚀"
          publicarJa={launchRequest}
          construirPayload={() => {
            if (!launchType) { aviso("Escolhe primeiro o que queres lançar."); return null; }
            if (launchType === "auto" && !window.confirm("Na hora marcada isto ABRE UMA RONDA NOVA de autoavaliação: quem já entregou terá de responder outra vez (as respostas atuais ficam no arquivo).\n\nAgendar mesmo assim?")) return null;
            return { launchType, launchTarget, excluidos, prazo: launchPrazo || null, push: pushLaunch };
          }}
          rotuloItem={p => {
            const LBL = { auto:"📊 Autoavaliação (ronda nova)", lembreteAuto:"📊 Lembrete Autoavaliação", satisf:"😊 Satisfação", pia:"📋 Atualizar PIA", roda:"🌸 Roda da Vida", swot:"🔍 Raio-X (SWOT)", pergunta:"💬 Lembrete Pergunta", lembreteQuiz:"🧠 Lembrete Quiz", lembreteGeral:"📢 Aviso Geral", lembreteSatisf:"😊 Lembrete Satisfação", lembretePia:"📋 Lembrete PIA", lembreteRoda:"🌸 Lembrete Roda" };
            const alvo = p.launchTarget === "all" ? "todos" : (JEEP_LIST.find(j => j.username === p.launchTarget)?.name || p.launchTarget);
            return `${LBL[p.launchType] || p.launchType} → ${alvo}`;
          }}
          onAgendado={() => { setLaunchPrazo(""); setPushLaunch(false); }}
        />
      </div>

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
        {Object.entries(leaderboard).sort((a,b)=>b[1].xp-a[1].xp).map((e, i) => {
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
