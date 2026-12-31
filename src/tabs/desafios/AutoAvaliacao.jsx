import React, { useState } from 'react';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, increment, arrayUnion } from "firebase/firestore";
import { db, notifyAdmin } from "../../firebase.js";
import { CARD, CYN, INP, Btn } from "../../theme.jsx";
import { scoreLabel, getDimDesc, DIMS, nowLabel, getWeekKey } from "../../data.js";
import { aviso } from "../../aviso.jsx";

export default function AutoAvaliacao({ user, data }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localSaved, setLocalSaved] = useState(false);
  const uData = data.userData || {};
  const isDemo = user?.username === "demo";

  // autoSaved=true means user submitted. autoNewRound=true means admin launched a new round.
  // If both are true simultaneously it's stale data from old launch code — treat as done.
  const alreadyDone = uData.autoSaved || localSaved;

  async function submit() {
    if (alreadyDone || isSubmitting) return;
    setIsSubmitting(true);
    setLocalSaved(true);

    try {
      const date = nowLabel();
      const newHistory = [...(data.history || []), {
        date, action: `Concluiu a Autoavaliação com a Teresa`, ts: Date.now(), xp: 30
      }];

      // O ciclo em que ESTA ronda abriu para este jovem. Quem entrega tarde
      // fica arquivado no ciclo certo, e não no que entretanto começou.
      let ciclo = (uData.autoCicloId != null)
        ? { id: uData.autoCicloId, label: uData.autoCicloLabel }
        : null;
      if (!ciclo) {
        const cicloSnap = await getDoc(doc(db, "config", "autoCiclo"));
        ciclo = cicloSnap.exists() ? cicloSnap.data() : null;
      }
      // Um só setDoc com merge (cria o doc se não existir — evita "no document to update").
      await setDoc(doc(db, "userData", user.username), {
        autoSaved: true, autoDate: date, autoNewRound: false, history: newHistory, weekXp: increment(30),
        autoAvaliacaoHistorico: arrayUnion({
          week: getWeekKey(), scores: uData.dScores || {},
          notas: uData.dNotas || {}, date, ts: Date.now(),
          ...(ciclo && ciclo.id != null ? { ciclo: ciclo.id, cicloLabel: ciclo.label } : {}),
        }),
      }, { merge: true });

      // A conta demo não notifica a Teresa a sério (é uma demonstração).
      if (!isDemo) {
        await notifyAdmin({
          tipo: "AUTOAVALIACAO", jovem: user.username, data: date, ts: Date.now(), lida: false
        });
      }

      aviso("Excelente reflexão! Ganhaste um belo boost de XP. 🏆");
    } catch (e) {
      // Na demo fingimos sucesso; nas contas reais mostramos o erro.
      if (isDemo) { aviso("Excelente reflexão! Ganhaste um belo boost de XP. 🏆"); }
      else { aviso("Erro: " + e.message); setLocalSaved(false); }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function limparTeste() {
    if (window.confirm("Teresa, queres limpar a tua entrega para testar de novo?")) {
      await setDoc(doc(db, "userData", user.username), { autoSaved: false }, { merge: true });
      window.location.reload();
    }
  }

  // Um passo por ecrã: 0 = aviso inicial, 1 a 6 = dimensões, 7 = resumo e envio.
  // Se já tinha começado, volta à primeira que falta.
  const nota = id => { const v = uData.dScores?.[id]; return v > 0 ? v : 0; };
  const FIM = DIMS.length + 1;
  const [passo, setPasso] = useState(() => {
    if (!DIMS.some(d => nota(d.id))) return 0;
    const falta = DIMS.findIndex(d => !nota(d.id));
    return falta === -1 ? FIM : falta + 1;
  });
  const irPara = p => { setPasso(p); window.scrollTo?.(0, 0); };
  const dim = DIMS[passo - 1];

  async function darNota(id, v) {
    await setDoc(doc(db, "userData", user.username), { dScores: { ...(uData.dScores || {}), [id]: v } }, { merge: true });
  }
  async function escreverNota(id, txt) {
    await setDoc(doc(db, "userData", user.username), { dNotas: { ...(uData.dNotas || {}), [id]: txt } }, { merge: true });
  }

  if (alreadyDone) return (
    <div style={{ ...CARD, textAlign: "center", padding: "40px 20px" }}>
      <div style={{ fontSize: 40, marginBottom: 10 }}>✅</div>
      <div style={{ fontWeight: 900, color: CYN, fontSize: 18 }}>AVALIAÇÃO ENTREGUE!</div>
      <p style={{ color: "#94a3b8", fontSize: 14 }}>A Teresa já recebeu a tua reflexão. Podes relê-la em Perfil › Respostas.</p>
      {user.username === "teresa" && (
        <button onClick={limparTeste} style={{ marginTop: "25px", background: "rgba(244, 63, 94, 0.15)", border: "1.5px dashed #f43f5e", color: "#f43f5e", padding: "10px 20px", borderRadius: "14px", fontWeight: "900", cursor: "pointer", fontSize: "12px" }}>
          🔧 MODO DEV: LIMPAR E REFAZER
        </button>
      )}
    </div>
  );

  return (
    <div style={{ paddingBottom: "40px" }}>
      {/* Barra de progresso */}
      {passo > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", marginBottom: 6 }}>
            {dim ? `Pergunta ${passo} de ${DIMS.length}` : "Resumo"}
          </div>
          <div style={{ display: "flex", gap: 5 }}>
            {DIMS.map((d, i) => (
              <button key={d.id} onClick={() => irPara(i + 1)} aria-label={`Pergunta ${i + 1}`} style={{
                flex: 1, height: 10, borderRadius: 6, padding: 0, cursor: "pointer",
                border: i + 1 === passo ? "2px solid #2d3a6f" : "1px solid rgba(45,58,111,0.25)",
                background: nota(d.id) ? "#4f6fb5" : "rgba(255,255,255,0.6)",
              }} />
            ))}
          </div>
        </div>
      )}

      {passo === 0 && (
        <div style={CARD}>
          <div style={{ fontSize: 15, fontWeight: 900, color: "#f1f5f9", marginBottom: 10 }}>🔒 NINGUÉM VAI VER ISTO.</div>
          <div style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.6, marginBottom: 10 }}>
            Só tu e eu (Teresa) temos acesso. Não serve para te avaliar, serve para percebermos <strong>juntos</strong> se estás a evoluir.
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#f1f5f9", lineHeight: 1.6, marginBottom: 10 }}>
            Sê honesto/a. Ninguém é perfeito em tudo e não é suposto ser. Se deres tudo 10 não há margem para crescer. 🌱
          </div>
          <div style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.6, marginBottom: 16 }}>
            São {DIMS.length} perguntas, uma por ecrã. O que fores pondo fica guardado, podes sair e continuar depois.
          </div>
          <Btn onClick={() => irPara(1)}>Começar →</Btn>
        </div>
      )}

      {dim && (() => {
        const val = nota(dim.id);
        const status = scoreLabel(val || 1);
        return (
          <div key={dim.id} className="fade-up">
            <div style={CARD}>
              <div style={{ fontWeight: 900, fontSize: 16, color: "#fff", marginBottom: 6 }}>{dim.label}</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 16, lineHeight: 1.5 }}>{dim.desc}</div>

              <div style={{ fontSize: 12, fontWeight: 800, color: "#94a3b8", marginBottom: 8 }}>De 1 a 10, onde estás agora?</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8, marginBottom: 14 }}>
                {[1,2,3,4,5,6,7,8,9,10].map(v => (
                  <button key={v} onClick={() => darNota(dim.id, v)} aria-pressed={v === val} style={{
                    padding: "12px 0", borderRadius: 12, fontSize: 16, fontWeight: 900, cursor: "pointer",
                    border: v === val ? "2px solid #2d3a6f" : "1px solid rgba(45,58,111,0.25)",
                    background: v === val ? "#2d3a6f" : "rgba(255,255,255,0.6)",
                    color: v === val ? "#ffffff" : "#2d3a6f",
                  }}>{v}</button>
                ))}
              </div>

              {val > 0 && (
                <div style={{ background: "rgba(15,23,42,0.4)", padding: "14px 16px", borderRadius: 16, fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, borderLeft: `4px solid ${status[1]}`, marginBottom: 14 }}>
                  <div style={{ fontWeight: 900, marginBottom: 4 }}>{val} em 10 · {status[0]}</div>
                  {getDimDesc(dim, val)}
                </div>
              )}

              <textarea
                value={uData.dNotas?.[dim.id] || ""}
                onChange={e => escreverNota(dim.id, e.target.value)}
                style={{ ...INP, fontSize: 13, marginBottom: 0 }}
                placeholder="Queres dar um exemplo ou explicar esta nota à Teresa?"
                rows={3}
              />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn variant="dark" onClick={() => irPara(passo - 1)}>← Anterior</Btn>
              <Btn onClick={() => irPara(passo + 1)}>{val ? "Seguinte →" : "Saltar →"}</Btn>
            </div>
          </div>
        );
      })()}

      {passo === FIM && (
        <>
          <div style={CARD}>
            <div style={{ fontWeight: 900, fontSize: 15, color: "#fff", marginBottom: 10 }}>Está tudo certo?</div>
            {DIMS.map((d, i) => (
              <button key={d.id} onClick={() => irPara(i + 1)} style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer",
                padding: "11px 12px", borderRadius: 12, marginBottom: 6,
                background: "rgba(255,255,255,0.6)", border: "1px solid rgba(45,58,111,0.2)",
              }}>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: "#12162b" }}>{d.label}</span>
                <span style={{ fontSize: nota(d.id) ? 17 : 12, fontWeight: 900, color: nota(d.id) ? "#2d3a6f" : "#a3154a" }}>{nota(d.id) || "falta"}</span>
              </button>
            ))}
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>Toca numa linha para mudar a resposta. Depois de enviar já não dá.</div>
          </div>
          <Btn onClick={submit} disabled={isSubmitting || localSaved} variant="success">
            {isSubmitting ? "A ENVIAR..." : "FINALIZAR E ENVIAR À TERESA"}
          </Btn>
        </>
      )}
    </div>
  );
}
