import React, { useState } from 'react';
import { doc, setDoc } from "firebase/firestore";
import { db, notifyAdmin } from "../../firebase.js";
import { INP } from "../../theme.jsx";
import { nowFull } from "../../data.js";
import { aviso } from "../../aviso.jsx";

// O que se vê ao abrir uma missão na lista «Para fazer»: dizer como correu
// (opcional) e marcar como feita.
export default function CorpoMissao({ user, data, missao }) {
  const [nota, setNota] = useState("");
  const uData = data.userData || {};
  const missoesConcluidas = data.completedMissions || [];

  function getDayStreakUpdate() {
    const today     = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (uData.lastActiveDay === today) return {};
    const newStreak = uData.lastActiveDay === yesterday ? (uData.dayStreak || 0) + 1 : 1;
    return { dayStreak: newStreak, lastActiveDay: today };
  }

  async function concluirMissao(missao, nota = "") {
    if (missoesConcluidas.includes(missao.id)) return;
    const ts = nowFull();
    const newHistory = [...(data.history || []), { date: ts, action: `Cumpriu a missão: ${missao.text}`, ts: Date.now(), xp: missao.xp || 10 }];
    await setDoc(doc(db, "userData", user.username), {
      completedMissions: [...missoesConcluidas, missao.id],
      missionNotes: { ...(uData.missionNotes || {}), [missao.id]: nota || "" },
      history: newHistory,
      weekXp: (uData.weekXp || 0) + (missao.xp || 10),
      ...getDayStreakUpdate()
    }, { merge: true });
    // Avisar a Teresa de que a missão foi cumprida (com nota, se houver).
    await notifyAdmin({
      tipo: "MISSAO", jovem: user.username,
      texto: (missao.text || "").substring(0, 80),
      nota: nota ? nota.substring(0, 200) : null,
      ts: Date.now(), lida: false,
    });
    aviso("Missão concluída! ✨");
  }

  return (
    <div>
      <textarea value={nota} onChange={e => setNota(e.target.value)}
        placeholder="Queres dizer como correu? (opcional)" rows={2}
        style={{ ...INP, resize:"none", marginBottom:8, fontSize:13 }} />
      <button onClick={() => concluirMissao(missao, nota.trim())} style={{
        width:"100%", padding:"12px", borderRadius:12, border:"none",
        background:"#2d3a6f", color:"#ffffff", fontWeight:900, fontSize:13, cursor:"pointer" }}>
        ✓ Marcar como feita
      </button>
    </div>
  );
}
