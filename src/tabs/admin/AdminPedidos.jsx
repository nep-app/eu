import React, { useState, useEffect, useRef } from 'react';
import { doc, getDoc, setDoc, addDoc, collection, updateDoc, onSnapshot, arrayUnion } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, INP } from "../../theme.jsx";
import { nowLabel, nowFull, fmtDate, buildAutoavEntry, ALLOWED_ATIVOS, JEEP_LIST, JEEP_ATIVOS, rodaFeita, raioXFeito } from "../../data.js";
import Agendador from "./Agendador.jsx";
import { aviso } from "../../aviso.jsx";

// Pedidos (Autoavaliação, Satisfação, PIA, Roda, Raio-X) e lembretes.
// `preset` vem do Geral, do botão "Lembrar" de quem está em falta.
export default function AdminPedidos({ allShared, preset = null }) {
  const [features, setFeatures] = useState({});

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "config", "features"), s => {
      setFeatures(s.exists() ? s.data() : {});
    });
    return unsub;
  }, []);

  // Começa vazio de propósito: antes vinha em "Autoavaliação" e um envio
  // distraído abria uma ronda nova para todos (limpando as respostas atuais).
  const [launchType, setLaunchType] = useState(preset?.tipo || "");
  const aLancar = useRef(false); // trava duplo toque no botão de enviar
  const [launchTarget, setLaunchTarget] = useState("all");
  // Quem fica de fora quando se lança "a todos". Serve para abrir uma ronda
  // nova sem apagar a de quem ainda a tem por entregar.
  const [excluidos, setExcluidos] = useState(preset?.excluidos || []);
  const [launchPrazo, setLaunchPrazo] = useState("");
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
      lembreteAuto:   { campo:"autoSaved", tipo:"auto",   nome:"a Autoavaliação",          onde:"nas Ações Pendentes", icon:"📊" },
      lembreteSatisf: { campo:"sSaved",    tipo:"satisf", nome:"a Avaliação de Satisfação", onde:"nas Ações Pendentes", icon:"😊" },
      lembretePia:    { campo:"piaSaved",  tipo:"pia",    nome:"o PIA",                     onde:"no separador PIA", icon:"📋" },
      lembreteRoda:   { campo:"rodaSaved", tipo:"roda",   nome:"a Roda da Vida",            onde:"no separador PIA", icon:"🌸" },
      lembreteSwot:   { campo:"swotSaved", tipo:"pia",    nome:"o Raio-X do Projeto",       onde:"no separador PIA", icon:"🔍" },
    };
    const lembrete = SO_A_QUEM_FALTA[launchType];
    if (lembrete) {
      const porFazer = targets.filter(u => lembrete.campo === "rodaSaved" ? !rodaFeita(allShared[u]) : lembrete.campo === "swotSaved" ? !raioXFeito(allShared[u]) : !allShared[u]?.[lembrete.campo]);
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
    if (launchType === "lembreteQuiz") { msg = "🧠 Lembrete: Tens um novo Dilema (Quiz) à tua espera nas Ações Pendentes!"; }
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
        await setDoc(doc(db, "userData", u), { [field]: false, [field + "AskedAt"]: Date.now(), ...prazoData,
          // Pedir o Raio-X abre-o no PIA: sem isto o jovem encontrava-o fechado.
          ...(launchType === "swot" ? { piaUnlocked: { s3b: true } } : {}) }, { merge: true });
      }
      await addDoc(collection(db, "notifications", u, "items"), notifData);
    }));
    setLaunchPrazo(""); setPushLaunch(false);
    aviso("Pedidos/Lembretes lançados com sucesso!");
  }

  return (
    <div>
      {/* 2. LANÇAR PEDIDOS & LEMBRETES */}
      <div style={CARD}>
        <div style={SL}>📋 Pedido ou lembrete</div>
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
              <option value="lembreteSwot">🔍 Lembrete: Raio-X (só avisa quem falta)</option>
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
            const LBL = { auto:"📊 Autoavaliação (ronda nova)", lembreteAuto:"📊 Lembrete Autoavaliação", satisf:"😊 Satisfação", pia:"📋 Atualizar PIA", roda:"🌸 Roda da Vida", swot:"🔍 Raio-X (SWOT)", pergunta:"💬 Lembrete Pergunta", lembreteSwot:"🔍 Lembrete Raio-X", lembreteQuiz:"🧠 Lembrete Quiz", lembreteGeral:"📢 Aviso Geral", lembreteSatisf:"😊 Lembrete Satisfação", lembretePia:"📋 Lembrete PIA", lembreteRoda:"🌸 Lembrete Roda" };
            const alvo = p.launchTarget === "all" ? "todos" : (JEEP_LIST.find(j => j.username === p.launchTarget)?.name || p.launchTarget);
            return `${LBL[p.launchType] || p.launchType} → ${alvo}`;
          }}
          onAgendado={() => { setLaunchPrazo(""); setPushLaunch(false); }}
        />
      </div>
    </div>
  );
}
