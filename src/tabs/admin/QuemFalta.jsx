import React, { useState, useEffect } from 'react';
import { doc, collection, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL } from "../../theme.jsx";
import { JEEP_ATIVOS, emFalta, EM_FALTA_TIPOS } from "../../data.js";
import { usePostsForum } from "../../usePostsForum.js";

const JOVENS = JEEP_ATIVOS.filter(j => !["teresa","ricardo","demo"].includes(j.username));

// Quem tem coisas por entregar, pelas mesmas regras das Ações Pendentes do
// Início deles. Só mostra QUEM falta (a Satisfação continua anónima).
export default function QuemFalta({ allShared, irLancar, setAdminTab }) {
  const [features, setFeatures] = useState({});
  const [dilemas, setDilemas] = useState([]);
  useEffect(() => onSnapshot(doc(db, "config", "features"), s => setFeatures(s.exists() ? s.data() : {})), []);
  useEffect(() => onSnapshot(collection(db, "quizzes"), s =>
    setDilemas(s.docs.map(d => ({ id:d.id, ...d.data() })).filter(q => q.active !== false))), []);
  const posts = [...usePostsForum("anuncios"), ...usePostsForum("trabalho"), ...usePostsForum("convivio")];
  const perguntas = posts.filter(p => p.pergunta && !p.fechada && (!p.target || p.target === "all"));

  const quem = teste => JOVENS.filter(j => teste(allShared[j.username] || {}, j.username));
  const linhas = [
    ...EM_FALTA_TIPOS.map(t => ({ ...t, falta: quem(ud => emFalta(ud, features).some(x => x.id === t.id)) })),
    { nome:"🧠 Dilemas",       lembrete:"lembreteQuiz",   falta: quem(ud => dilemas.some(q => !(ud.completedQuizzes || []).includes(q.id))) },
    ...perguntas.map(p => ({
      nome:`❓ «${(p.text || "").replace(/\s+/g, " ").slice(0, 45)}${(p.text || "").length > 45 ? "…" : ""}»`,
      forum:true, falta: quem((_, u) => !(p.respostas || {})[u]),
    })),
  ].filter(l => l.falta.length > 0);

  return (
    <div style={CARD}>
      <div style={SL}>⏳ Quem está em falta</div>
      {linhas.length === 0 && <div style={{ fontSize:13, fontWeight:700 }}>Está tudo entregue. 🎉</div>}
      {linhas.map((l, i) => (
        <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:12, marginBottom:8, background:"rgba(0,0,0,0.2)" }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:13, fontWeight:800, color:"#e2e8f0" }}>{l.nome}</div>
            <div style={{ fontSize:12, color:"#94a3b8", marginTop:2, lineHeight:1.4 }}>
              {l.falta.length === JOVENS.length ? `Todos (${JOVENS.length})` : l.falta.map(j => j.name).join(", ")}
            </div>
          </div>
          <button onClick={() => l.forum ? setAdminTab?.("forum") : irLancar?.("pedido", {
            tipo: l.lembrete,
            // Fica de fora quem já entregou: o lembrete só vai a quem falta.
            excluidos: JEEP_ATIVOS.map(j => j.username).filter(u => !l.falta.some(j => j.username === u)),
          })} style={{
            flexShrink:0, background:"rgba(255,255,255,0.7)", border:"1px solid rgba(45,58,111,0.3)", color:"#2d3a6f",
            borderRadius:10, padding:"8px 12px", fontSize:12, fontWeight:800, cursor:"pointer",
          }}>{l.forum ? "Ver" : "Lembrar"}</button>
        </div>
      ))}
    </div>
  );
}
