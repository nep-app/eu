import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, Linkify } from "../../theme.jsx";
import { DIMS, fmtDate } from "../../data.js";

// "As minhas respostas": o que o jovem já entregou, só para ler. Os dados são os
// que sempre ficaram na ficha dele; antes não havia onde os rever.
// A Satisfação não aparece porque é anónima (a resposta não fica ligada a ninguém).

const quando = (ts, texto) => ts
  ? new Date(ts).toLocaleDateString("pt-PT", { day:"numeric", month:"long", year:"numeric" })
  : (texto || "");

function Linha({ titulo, sub, children }) {
  const [aberta, setAberta] = useState(false);
  return (
    <div style={{ borderRadius:14, background:"rgba(0,0,0,0.2)", marginBottom:8, overflow:"hidden" }}>
      <button onClick={() => setAberta(v => !v)} aria-expanded={aberta} style={{
        width:"100%", display:"flex", alignItems:"center", gap:10, textAlign:"left", cursor:"pointer",
        background:"none", border:"none", padding:"12px 14px", color:"#f1f5f9",
      }}>
        <span style={{ flex:1 }}>
          <span style={{ display:"block", fontSize:13, fontWeight:800 }}>{titulo}</span>
          {sub && <span style={{ display:"block", fontSize:11, color:"#94a3b8", marginTop:2 }}>{sub}</span>}
        </span>
        <span style={{ fontSize:12, color:"#94a3b8" }}>{aberta ? "▲" : "▼"}</span>
      </button>
      {aberta && <div style={{ padding:"0 14px 14px" }}>{children}</div>}
    </div>
  );
}

const Vazio = ({ children }) => <div style={{ fontSize:12, color:"#94a3b8", lineHeight:1.5 }}>{children}</div>;

export default function MinhasRespostas({ data }) {
  const uData = data.userData || {};
  const [dilemas, setDilemas] = useState(null);
  const [perguntaAtual, setPerguntaAtual] = useState("");

  useEffect(() => {
    getDocs(collection(db, "quizzes"))
      .then(s => setDilemas(s.docs.map(d => ({ id:d.id, ...d.data() }))))
      .catch(() => setDilemas([]));
    getDoc(doc(db, "config", "activeQuestion"))
      .then(s => setPerguntaAtual(s.exists() ? s.data().text || "" : ""))
      .catch(() => {});
  }, []);

  // Autoavaliações entregues, da mais recente para a mais antiga. A mesma entrega
  // pode estar guardada duas vezes seguidas (entrega + arquivo): mostra-se uma.
  let anterior = null;
  const autos = [...(uData.autoAvaliacaoHistorico || [])]
    .filter(a => a.saved !== false)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0))
    .filter(a => {
      const sig = JSON.stringify([a.scores || {}, a.notas || {}]);
      const igual = sig === anterior; anterior = sig; return !igual;
    })
    .reverse();

  const feitos = uData.completedQuizzes || [];
  const respondidos = (dilemas || []).filter(q => feitos.includes(q.id)).sort((a, b) => (b.ts || 0) - (a.ts || 0));

  const perguntas = [
    ...(uData.answered && (uData.answerText || uData.answerMedia)
      ? [{ pergunta: uData.answerPergunta || perguntaAtual, answer: uData.answerText, media: uData.answerMedia, type: uData.answerType, date: uData.answerDate }]
      : []),
    ...[...(uData.perguntasHistorico || [])].reverse(),
  ];

  return (
    <>
      <div style={CARD}>
        <div style={SL}>📊 Autoavaliações</div>
        {autos.length === 0 ? <Vazio>Ainda não entregaste nenhuma.</Vazio> : autos.map((a, i) => (
          <Linha key={a.ts || i} titulo={quando(a.ts, a.date)} sub={DIMS.map(d => a.scores?.[d.id] || "–").join(" · ")}>
            {DIMS.map(d => (
              <div key={d.id} style={{ padding:"8px 0", borderTop:"1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ display:"flex", gap:10, fontSize:12, fontWeight:700, color:"#e2e8f0" }}>
                  <span style={{ flex:1 }}>{d.label}</span>
                  <span style={{ fontWeight:900, color:CYN }}>{a.scores?.[d.id] || "–"}</span>
                </div>
                {a.notas?.[d.id] && <div style={{ fontSize:12, color:"#94a3b8", fontStyle:"italic", marginTop:3, whiteSpace:"pre-wrap" }}>{a.notas[d.id]}</div>}
              </div>
            ))}
          </Linha>
        ))}
      </div>

      <div style={CARD}>
        <div style={SL}>🧠 Dilemas</div>
        {dilemas === null ? <Vazio>A carregar…</Vazio>
          : respondidos.length === 0 ? <Vazio>Ainda não respondeste a nenhum.</Vazio>
          : respondidos.map(q => {
            const escolhida = uData.quizResponses?.[q.id];
            const nota = uData.quizNotes?.[q.id];
            const op = (q.opts || []).find(o => o.id === escolhida);
            return (
              <Linha key={q.id} titulo={q.title} sub={op ? `Escolheste: ${op.text}` : "Respondido"}>
                <div style={{ fontSize:13, color:"#cbd5e1", lineHeight:1.6, marginBottom:10 }}>{q.scenario}</div>
                {(q.opts || []).map(o => {
                  const minha = o.id === escolhida;
                  return (
                    <div key={o.id} style={{ padding:"10px 12px", borderRadius:12, marginBottom:6,
                      background: minha ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.25)",
                      border: minha ? "2px solid #2d3a6f" : "1px solid rgba(45,58,111,0.15)" }}>
                      <div style={{ fontSize:13, fontWeight: minha ? 900 : 600, color:"#12162b" }}>{minha ? "✓ " : ""}{o.text}</div>
                      {o.reveal && <div style={{ fontSize:12, color:"#2d3a6f", marginTop:4, lineHeight:1.5 }}>💡 {o.reveal}</div>}
                    </div>
                  );
                })}
                {nota && <div style={{ fontSize:12, color:"#94a3b8", fontStyle:"italic", marginTop:8 }}>A tua nota: {nota}</div>}
              </Linha>
            );
          })}
      </div>

      {perguntas.length > 0 && (
        <div style={CARD}>
          <div style={SL}>💬 Perguntas da Semana</div>
          {perguntas.map((p, i) => (
            <Linha key={p.ts || i}
              titulo={p.pergunta || (p.answer || "Foto, vídeo ou áudio").slice(0, 60)}
              sub={quando(p.ts, p.date || fmtDate(p.week))}>
              {p.answer && <div style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.6, whiteSpace:"pre-wrap" }}><Linkify>{p.answer}</Linkify></div>}
              {p.media && (p.type === "audio"
                ? <audio src={p.media} controls style={{ width:"100%", marginTop:8 }} />
                : <img src={p.media} alt="A tua resposta" style={{ width:"100%", borderRadius:12, marginTop:8 }} />)}
              {!p.pergunta && <div style={{ fontSize:11, color:"#94a3b8", marginTop:8 }}>O texto desta pergunta não ficou guardado, só a tua resposta.</div>}
            </Linha>
          ))}
        </div>
      )}

      <div style={{ fontSize:11, color:"#4a4f66", lineHeight:1.5, padding:"0 6px" }}>
        A Satisfação não aparece aqui porque é anónima. As respostas às perguntas do fórum estão no fórum.
      </div>
    </>
  );
}
