import { CAIXAS_ADMIN } from "../../temaClaro.js";
import ListaJovens from "./ListaJovens.jsx";
import React, { useState, useEffect } from 'react';
import { doc, setDoc, getDoc, addDoc, collection, onSnapshot, updateDoc, deleteField, arrayUnion } from "firebase/firestore";
import { db, reporPasswordJovem } from "../../firebase.js";
import { CARD, SL, CYN, PRP, GRN, RadarChart, INP } from "../../theme.jsx";
import { JEEP_LIST, ALL_MEDALS, upd, nowLabel, nowFull, PIA_FIELDS, PIA_SECTIONS, getWeekKey, fmtDate, emFalta } from "../../data.js";
import { aviso } from "../../aviso.jsx";

const estadoCap = (c = {}) => c.locked ? "Entregue" : c.unlocked ? "Aberta para escrita" : "Fechada";

// Secção do dossier: fechada mostra só o título e um resumo; aberta mostra o
// cartão completo de sempre.
function Fecho({ titulo, resumo, cor = 0, children }) {
  const [aberto, setAberto] = useState(false);
  if (aberto) return (
    <div className={`caixa-cor-${cor}`}>
      <button onClick={() => setAberto(false)} style={{ display:"block", marginLeft:"auto", background:"none", border:"none", color:"#2d3a6f", fontSize:12, fontWeight:800, cursor:"pointer", padding:"4px 6px 6px" }}>▲ Fechar secção</button>
      {children}
    </div>
  );
  return (
    <button onClick={() => setAberto(true)} style={{
      width:"100%", display:"flex", alignItems:"center", gap:10, textAlign:"left", cursor:"pointer",
      padding:"13px 16px", borderRadius:16, background:CAIXAS_ADMIN[cor][0],
      border:"1px solid rgba(45,58,111,0.2)", borderLeft:`5px solid ${CAIXAS_ADMIN[cor][1].dot}`,
    }}>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:"block", fontSize:14, fontWeight:800, color:"#12162b" }}>{titulo}</span>
        <span style={{ display:"block", fontSize:11, fontWeight:600, color:"#2d3a6f", marginTop:2 }}>{resumo}</span>
      </span>
      <span style={{ color:"#2d3a6f", fontWeight:900 }}>▼</span>
    </button>
  );
}

// Janela do dossier do jovem. Vive FORA do AdminUsers de propósito: quando
// estava lá dentro, era reconstruída de cada vez que os dados em tempo real
// mudavam e o texto que a Teresa estava a escrever (feedback, XP) perdia-se.
function DossierModal({ username, onClose, allShared, amMedals, weekStartTs, missoesPorId, usersMeta, piaPrazoExt, setPiaPrazoExt, setMedalModal, setMedalMsg, deleteHistoryEntry, formatarDataHora, removeMedal, resetAutoavaliacao, resetMissoes, resetPergunta, resetSatisfacao, resetTotal }) {
    const uData         = allShared[username] || {};
    const medalDoc      = amMedals[username] || {};
    const weekKey       = getWeekKey();
    const weekMedals    = (medalDoc.weekKey === weekKey ? medalDoc.week : []) || [];
    const allTimeMedals = [...new Set([...(medalDoc.allTime || []), ...(uData.streakMedals || [])])];
    const publicHistory = (uData.history || []).filter(h => !h.private);
    // Última vez que esta pessoa ENTREGOU uma autoavaliação (seja de que ronda
    // for). Vem do histórico de ações, que é escrito na própria entrega.
    const ultimaAutoav = (() => {
      const e = (uData.history || [])
        .filter(h => (h.action || "").toLowerCase().includes("autoavalia"))
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))[0];
      if (!e) return null;
      return e.ts ? new Date(e.ts).toLocaleDateString("pt-PT") : (e.date || null);
    })();
    // O XP soma o histórico TODO, incluindo as entradas privadas (a Satisfação
    // vale 30 XP e é privada) — senão este número não batia certo com o
    // ranking do Geral nem com o que o jovem vê no perfil dele.
    const todoHistorico = uData.history || [];
    const totalXp       = todoHistorico.reduce((s, h) => s + (h.xp || 0), 0);
    const semanaXp      = weekStartTs > 0
      ? todoHistorico.filter(h => (h.ts || 0) >= weekStartTs && (h.xp || 0) > 0).reduce((s, h) => s + (h.xp || 0), 0)
      : (uData.weekXp || 0);
    const jeep          = JEEP_LIST.find(j => j.username === username);
    const [xpEdit, setXpEdit] = useState(String(uData.weekXp || 0));
    // Histórico de todas as entradas na app (guardado em users/{username}.logins).
    const entradas = [...((usersMeta[username] || {}).logins || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const [features, setFeatures] = useState({});
    useEffect(() => onSnapshot(doc(db, "config", "features"), sn => setFeatures(sn.exists() ? sn.data() : {})), []);
    const faltas = emFalta(uData, features);
    const [feedbackAuto, setFeedbackAuto] = useState("");
    const [feedbackPia, setFeedbackPia]   = useState("");
    const [feedbackPush, setFeedbackPush] = useState(false);
    const [novaPass, setNovaPass]   = useState("");
    const [aRepor, setAReporPass]   = useState(false);

    // Repor a password: a nova é temporária — a app obriga o jovem a escolher
    // outra assim que entrar (a Cloud Function marca isso).
    // Limpa os aparelhos onde este jovem tem o push ligado. Serve para quando
    // um telemóvel de outra pessoa ficou a receber os avisos dele (acontecia
    // quando se entrava com a conta dele num aparelho emprestado).
    const [aLimparPush, setALimparPush] = useState(false);
    // Quantos aparelhos estão registados para receber os pushes desta pessoa.
    // Serve para perceber de onde vêm avisos que chegam a quem não devia.
    const [aparelhos, setAparelhos] = useState(null);
    useEffect(() => {
      let vivo = true;
      getDoc(doc(db, "fcmTokens", username))
        .then(sn => { if (!vivo) return;
          const t = sn.exists() ? (sn.data().tokens || {}) : {};
          setAparelhos(Object.entries(t).map(([id, v]) => ({ id, quando: v?.updatedAt || 0 })));
        })
        .catch(() => { if (vivo) setAparelhos([]); });
      return () => { vivo = false; };
    }, [username, aLimparPush]);
    async function limparAparelhosPush() {
      if (!window.confirm(`Limpar os aparelhos de push de ${username}?\n\nOs avisos deixam de chegar ao telemóvel dele até ele voltar a ativar em Perfil → Notificações. As notificações dentro da app continuam a aparecer.`)) return;
      setALimparPush(true);
      try {
        await setDoc(doc(db, "fcmTokens", username), { tokens: {} }, { merge: false });
        aviso("Aparelhos limpos. Pede-lhe para voltar a ativar as notificações no Perfil.");
      } catch (e) {
        aviso("Erro: " + (e?.message || e));
      } finally { setALimparPush(false); }
    }

    async function reporPassword() {
      const pw = novaPass.trim();
      if (pw.length < 6) return aviso("A password temporária tem de ter pelo menos 6 caracteres.");
      if (!window.confirm(`Repor a password de ${jeep?.name || username}?\n\nA password dele(a) passa a ser:\n${pw}\n\nAo entrar, a app pede-lhe logo para escolher outra.`)) return;
      setAReporPass(true);
      const res = await reporPasswordJovem(username, pw);
      setAReporPass(false);
      if (res.ok) {
        aviso(`Password reposta! Diz ao/à ${jeep?.name || username}: ${pw}`);
        setNovaPass("");
      } else {
        aviso("Erro: " + res.erro);
      }
    }
    const piaPrazo = piaPrazoExt;
    const setPiaPrazo = setPiaPrazoExt;

    async function enviarFeedback(tipo, texto, setTexto) {
      if (!texto.trim()) return;
      const tipoLabel = { pia:"PIA", auto:"Autoavaliação", roda:"Roda da Vida", geral:"mensagem" }[tipo] || "dossier";
      await addDoc(collection(db, "notifications", username, "items"), {
        from: "teresa", text: `💬 Teresa (sobre o teu ${tipoLabel}): ${texto.trim()}`, date: nowFull(), read: false, ts: Date.now(), push: feedbackPush
      });
      setTexto(""); setFeedbackPush(false);
      aviso("Feedback enviado! ✓");
    }

    const BTN_RESET = {
      background:"rgba(244,63,94,0.10)", border:"1.5px dashed rgba(244,63,94,0.4)",
      color:"#f43f5e", borderRadius:10, padding:"8px 14px",
      fontWeight:900, fontSize:11, cursor:"pointer",
    };

    return (
      <div style={{ position:"fixed", inset:0, background:"rgba(7,11,20,0.98)", zIndex:999, padding:20, overflowY:"auto" }}>
        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:20, height:20, borderRadius:"50%", background:jeep.color }} />
            <div>
              <h2 style={{ margin:0, fontSize:20 }}>{jeep.name}</h2>
              <div style={{ fontSize:11, color:CYN, fontWeight:800 }}>
                {totalXp} XP total · {allTimeMedals.length} medalhas histórico · {semanaXp} XP esta semana
              </div>
            </div>
          </div>
          <button onClick={onClose} style={{ background:"rgba(255,255,255,0.1)", border:"none", color:"#fff", padding:"10px 20px", borderRadius:12, fontWeight:900, cursor:"pointer" }}>FECHAR ✕</button>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr", gap:10, maxWidth:600, margin:"0 auto" }}>

          {/* RESUMO */}
          <div style={{ ...CARD, marginBottom:0 }}>
            {[
              ["🕐 Última entrada", entradas[0] ? new Date(entradas[0].ts || entradas[0].iso).toLocaleString("pt-PT", { weekday:"short", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }) : "Sem registo"],
              ["⏳ Por entregar", faltas.length ? faltas.map(f => f.nome).join(", ") : "Nada 🎉"],
              ["⚡ XP", `${semanaXp} esta semana · ${totalXp} no total`],
              ["🏅 Medalhas", `${weekMedals.length} esta semana · ${allTimeMedals.length} no total`],
              ["💌 Cápsulas", `Meio-Caminho: ${estadoCap(uData.cap)} · Final: ${estadoCap(uData.cap2)}`],
              ["🔔 Push", aparelhos === null ? "A ver…" : aparelhos.length ? `Ligado em ${aparelhos.length} aparelho${aparelhos.length !== 1 ? "s" : ""}` : "Desligado"],
            ].map(([k, v], i) => (
              <div key={k} style={{ display:"flex", gap:12, padding:"8px 0", borderTop: i ? "1px solid rgba(255,255,255,0.07)" : "none", fontSize:13, lineHeight:1.45 }}>
                <span style={{ width:120, flexShrink:0, fontWeight:800, color:"#94a3b8" }}>{k}</span>
                <span style={{ flex:1, fontWeight:700, color:"#e2e8f0" }}>{v}</span>
              </div>
            ))}
          </div>

          {/* MEDALHAS */}
          <Fecho cor={1} titulo="🏅 Medalhas" resumo={`${weekMedals.length} esta semana · ${allTimeMedals.length} no total`}>
          <div style={CARD}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <div style={SL}>🏅 Medalhas desta Semana</div>
              {allTimeMedals.length > 0 && <div style={{ fontSize:10, color:CYN, fontWeight:800 }}>{allTimeMedals.length} no total</div>}
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"center", marginBottom: allTimeMedals.length > 0 ? 16 : 0 }}>
              {ALL_MEDALS.map(m => {
                const hasWeek = weekMedals.includes(m.id);
                const hasEver = allTimeMedals.includes(m.id);
                return (
                  <div key={m.id} style={{
                    flex:"1 0 28%", minWidth:90, padding:"10px 6px 8px", borderRadius:16, textAlign:"center",
                    background: hasWeek ? `${CYN}18` : hasEver ? "rgba(50,199,255,0.06)" : "rgba(255,255,255,0.04)",
                    border: hasWeek ? `2px solid ${CYN}60` : hasEver ? "1.5px solid rgba(50,199,255,0.2)" : "1.5px solid rgba(255,255,255,0.07)",
                    position:"relative",
                  }}>
                    {(hasWeek || hasEver) && (
                      <button onClick={() => removeMedal(username, m.id)} style={{
                        position:"absolute", top:4, right:4, background:"rgba(244,63,94,0.18)",
                        border:"none", color:"#f43f5e", fontSize:10, borderRadius:6,
                        cursor:"pointer", padding:"1px 5px", fontWeight:900, lineHeight:1.4,
                      }}>✕</button>
                    )}
                    <div style={{ fontSize:24, marginBottom:4 }}>{m.icon}</div>
                    <div style={{ fontSize:9, fontWeight:900, color: hasWeek ? CYN : hasEver ? "#5a7a9a" : "#475569", marginBottom:4 }}>
                      {m.label.toUpperCase()}
                    </div>
                    {hasWeek ? (
                      <div style={{ fontSize:8, color:"#5a7a9a", fontWeight:700 }}>✓ Esta semana</div>
                    ) : (
                      <>
                        {hasEver && <div style={{ fontSize:8, color:"#475569", fontWeight:700, marginBottom:3 }}>📅 Histórico</div>}
                        <button onClick={() => { setMedalModal({ username, medal:m }); setMedalMsg(""); }} style={{
                          background:"rgba(50,199,255,0.12)", border:`1px solid ${CYN}30`,
                          color:CYN, fontSize:9, fontWeight:900, borderRadius:8,
                          padding:"3px 8px", cursor:"pointer", width:"100%",
                        }}>+ Atribuir</button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            {allTimeMedals.length > 0 && (
              <div style={{ borderTop:"1px solid rgba(255,255,255,0.06)", paddingTop:10 }}>
                <div style={{ fontSize:10, color:"#5a7a9a", fontWeight:800, marginBottom:6 }}>HISTÓRICO — TODAS AS SEMANAS</div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {allTimeMedals.map(mid => {
                    const m = ALL_MEDALS.find(x => x.id === mid);
                    return m ? <span key={mid} style={{ fontSize:20 }} title={m.label}>{m.icon}</span> : null;
                  })}
                </div>
              </div>
            )}
          </div>
          </Fecho>

          {/* RODA DA VIDA */}
          <Fecho cor={2} titulo="🌸 Roda da Vida" resumo={uData.roda ? (uData.rodaSavedAt ? `Gravada: ${uData.rodaSavedAt}` : "Com dados") : "Sem dados"}>
          <div style={CARD}>
            <div style={SL}>🌸 Bem-estar (Roda da Vida)</div>
            {uData.roda
              ? <RadarChart scores={uData.roda} color={CYN} />
              : <div style={{ textAlign:"center", color:"#475569", padding:20, fontSize:13 }}>Sem dados.</div>}
          </div>
          </Fecho>

          {/* SECÇÃO: PIA — conteúdo completo */}
          <Fecho cor={3} titulo="🚀 PIA" resumo={uData.piaSaved ? `Enviado ${uData.piaSavedAt || ""}` : "Ainda não enviado"}>
          <div style={CARD}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
              <div style={SL}>🚀 PIA — Plano Individual de Ação</div>
              {uData.piaSaved
                ? <span style={{ fontSize:10, color:GRN, fontWeight:800 }}>✓ Enviado {uData.piaSavedAt||""}</span>
                : <span style={{ fontSize:10, color:"#475569", fontWeight:700 }}>Ainda não enviado</span>}
            </div>
            {(() => {
              const piaUnlocked = uData.piaUnlocked || {};
              const piaData     = uData.piaData     || {};
              async function togglePiaSection(sectionId) {
                const cur = piaUnlocked[sectionId] || false;
                const opening = !cur;
                await setDoc(doc(db, "userData", username), {
                  piaUnlocked: { ...piaUnlocked, [sectionId]: opening },
                  ...(opening && piaPrazo ? { piaSavedPrazo: piaPrazo } : {}),
                }, { merge: true });
              }
              return (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {/* Prazo para esta secção */}
                  <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 10px", background:"rgba(0,0,0,0.2)", borderRadius:10 }}>
                    <div style={{ fontSize:10, fontWeight:800, color:"#94a3b8", flexShrink:0 }}>⏰ Prazo (aplicado ao abrir):</div>
                    <input type="date" value={piaPrazo} onChange={e => setPiaPrazo(e.target.value)}
                      style={{ ...INP, marginBottom:0, flex:1, fontSize:11, padding:"4px 8px" }} />
                    {piaPrazo && <button onClick={() => setPiaPrazo("")} style={{ background:"none", border:"none", color:"#64748b", cursor:"pointer", fontSize:14 }}>✕</button>}
                  </div>
                  {PIA_SECTIONS.map(sec => {
                    const sd = piaData[sec.id] || {};
                    const isOpen = piaUnlocked[sec.id] || false;
                    const hasContent = sec.id === "s3b"
                      ? ["swotF","swotFraq","swotOp","swotR"].some(k => sd[k]?.trim())
                      : sec.fields.some(f => {
                          if (f.type === "activities") return (sd[f.key]||[]).some(a => a.oQue);
                          if (f.type === "revisoes")   return (sd[f.key]||[]).some(r => r.texto);
                          return sd[f.key]?.trim?.();
                        });
                    return (
                      <div key={sec.id} style={{ borderRadius:12, background:"rgba(0,0,0,0.2)", overflow:"hidden" }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px" }}>
                          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                            <span style={{ fontSize:16 }}>{sec.icon}</span>
                            <span style={{ fontSize:12, fontWeight:800, color: hasContent ? "#f1f5f9" : "#475569" }}>{sec.title}</span>
                            {hasContent && <span style={{ fontSize:10, color:GRN }}>✓</span>}
                          </div>
                          <button onClick={() => togglePiaSection(sec.id)} style={{
                            background: isOpen ? "rgba(244,63,94,0.12)" : "rgba(50,199,255,0.10)",
                            border: isOpen ? "1px solid rgba(244,63,94,0.3)" : `1px solid ${CYN}25`,
                            color: isOpen ? "#f43f5e" : CYN,
                            borderRadius:8, padding:"3px 10px", fontWeight:900, fontSize:10, cursor:"pointer",
                          }}>{isOpen ? "🔒 Bloquear" : "🔓 Abrir"}</button>
                        </div>
                        {hasContent && (
                          <div style={{ padding:"0 14px 12px", borderTop:"1px solid rgba(255,255,255,0.04)" }}>
                            {sec.id === "s3b" ? (
                              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6, marginTop:8 }}>
                                {[["swotF","Forças 💪"],["swotFraq","Fraquezas 🔍"],["swotOp","Oportunidades 🌱"],["swotR","Riscos ⚠️"]].map(([k,l]) => sd[k] && (
                                  <div key={k} style={{ background:"rgba(0,0,0,0.25)", borderRadius:8, padding:"8px 10px" }}>
                                    <div style={{ fontSize:9, fontWeight:900, color:"#5a7a9a", marginBottom:3 }}>{l}</div>
                                    <div style={{ fontSize:11, color:"#e2e8f0", lineHeight:1.5, whiteSpace:"pre-wrap" }}>{sd[k]}</div>
                                  </div>
                                ))}
                              </div>
                            ) : sec.fields.map(f => {
                              if (f.type === "activities") {
                                const acts = (sd[f.key]||[]).filter(a => a.oQue);
                                if (!acts.length) return null;
                                return (
                                  <div key={f.key} style={{ marginTop:8 }}>
                                    <div style={{ fontSize:9, color:"#5a7a9a", fontWeight:800, marginBottom:4 }}>{f.label.toUpperCase()}</div>
                                    {acts.map((a,i) => (
                                      <div key={i} style={{ fontSize:11, color:"#e2e8f0", marginBottom:4, paddingLeft:8, borderLeft:`2px solid ${CYN}40` }}>
                                        <strong>{a.oQue}</strong>{a.quando && ` · ${a.quando}`}{a.obj && ` — ${a.obj}`}
                                      </div>
                                    ))}
                                  </div>
                                );
                              }
                              if (f.type === "revisoes") {
                                const revs = (sd[f.key]||[]).filter(r => r.texto);
                                if (!revs.length) return null;
                                return (
                                  <div key={f.key} style={{ marginTop:8 }}>
                                    <div style={{ fontSize:9, color:"#5a7a9a", fontWeight:800, marginBottom:4 }}>{f.label.toUpperCase()}</div>
                                    {revs.map((r,i) => (
                                      <div key={i} style={{ fontSize:11, color:"#e2e8f0", marginBottom:4, paddingLeft:8, borderLeft:"2px solid rgba(167,139,250,0.4)" }}>
                                        {r.data && <span style={{ color:"#5a7a9a" }}>{r.data}: </span>}{r.texto}
                                      </div>
                                    ))}
                                  </div>
                                );
                              }
                              const val = sd[f.key];
                              if (!val?.trim?.()) return null;
                              return (
                                <div key={f.key} style={{ marginTop:8 }}>
                                  <div style={{ fontSize:9, color:"#5a7a9a", fontWeight:800, marginBottom:3 }}>{f.label.toUpperCase()}</div>
                                  <div style={{ fontSize:12, color:"#e2e8f0", lineHeight:1.6, whiteSpace:"pre-wrap" }}>{val}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {uData.piaSaved && (
                    <div style={{ marginTop:4 }}>
                      <div style={{ display:"flex", gap:8, marginBottom:6 }}>
                        <input value={feedbackPia} onChange={e => setFeedbackPia(e.target.value)}
                          placeholder="Dar feedback ao PIA…"
                          style={{ ...INP, flex:1, marginBottom:0, fontSize:12, padding:"8px 12px" }} />
                        <button onClick={() => enviarFeedback("pia", feedbackPia, setFeedbackPia)}
                          style={{ background:`${CYN}20`, border:`1px solid ${CYN}40`, color:CYN, borderRadius:10, padding:"0 14px", fontWeight:900, fontSize:12, cursor:"pointer" }}>
                          Enviar
                        </button>
                      </div>
                      <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:"#94a3b8", cursor:"pointer" }}>
                        <input type="checkbox" checked={feedbackPush} onChange={() => setFeedbackPush(v => !v)}
                          style={{ accentColor:CYN, width:13, height:13 }} />
                        🔔 Enviar também como notificação push
                      </label>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
          </Fecho>

          {/* SECÇÃO: FUNCIONALIDADES INDIVIDUAIS */}
          <Fecho cor={4} titulo="🎛️ Funcionalidades só desta pessoa" resumo={Object.keys(uData.featureOverrides || {}).length ? "Tem exceções" : "Segue o geral"}>
          <div style={CARD}>
            <div style={SL}>🔧 Funcionalidades (este jovem)</div>
            <div style={{ fontSize:11, color:"#475569", marginBottom:12 }}>
              Override ao toggle global. "Global" segue o que está no painel Geral.
            </div>
            {(() => {
              const overrides = uData.featureOverrides || {};
              const FEATS = [
                { key:"perguntaSemanal", label:"💬 Pergunta da Semana" },
                { key:"autoAvaliacao",   label:"📊 Autoavaliação" },
                { key:"satisfacao",      label:"😊 Satisfação" },
                { key:"rodaVida",        label:"🌸 Roda da Vida" },
              ];
              async function setOverride(key, val) {
                if (val === null) {
                  await updateDoc(doc(db, "userData", username), { [`featureOverrides.${key}`]: deleteField() });
                } else {
                  await updateDoc(doc(db, "userData", username), { [`featureOverrides.${key}`]: val });
                }
              }
              return (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {FEATS.map(f => {
                    const v = overrides[f.key];
                    return (
                      <div key={f.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)" }}>
                        <div style={{ fontSize:12, fontWeight:800, color: v === true ? "#f1f5f9" : v === false ? "#475569" : "#94a3b8" }}>{f.label}</div>
                        <div style={{ display:"flex", gap:5 }}>
                          {[
                            { val:null,  label:"🌐",    title:"Seguir global" },
                            { val:true,  label:"✓ ON",  title:"Forçar ON"     },
                            { val:false, label:"✗ OFF", title:"Bloquear"      },
                          ].map(opt => {
                            const active = v === opt.val || (opt.val === null && v === undefined);
                            return (
                              <button key={String(opt.val)} onClick={() => setOverride(f.key, opt.val)} title={opt.title} style={{
                                padding:"4px 9px", borderRadius:8, fontSize:11, fontWeight:800, cursor:"pointer",
                                border: active ? `1.5px solid ${opt.val === true ? GRN : opt.val === false ? "#f43f5e" : CYN}` : "1.5px solid rgba(255,255,255,0.08)",
                                background: active ? `${opt.val === true ? GRN : opt.val === false ? "#f43f5e" : CYN}18` : "rgba(255,255,255,0.03)",
                                color: active ? (opt.val === true ? GRN : opt.val === false ? "#f43f5e" : CYN) : "#475569",
                              }}>{opt.label}</button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
          </Fecho>

          {/* SECÇÃO: CÁPSULA DE MEIO-CAMINHO */}
          <Fecho cor={5} titulo="💌 Cápsula de Meio-Caminho" resumo={estadoCap(uData.cap)}>
          <div style={CARD}>
            <div style={SL}>💌 Cápsula de Meio-Caminho</div>
            {(() => {
              const cap1 = uData.cap || {};
              return (
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)" }}>
                  <div>
                    <div style={{ fontSize:12, fontWeight:800 }}>
                      {cap1.locked ? "✅ Entregue pelo jovem" : cap1.unlocked ? "📝 Aberta para escrita" : "🔐 Fechada"}
                    </div>
                    {cap1.locked && cap1.sealedAt && <div style={{ fontSize:10, color:"#64748b", marginTop:2 }}>Selada: {cap1.sealedAt}{cap1.lockedDate ? ` · abre sozinha a ${cap1.lockedDate}` : ""}</div>}
                  </div>
                  <div style={{ display:"flex", gap:6 }}>
                    {cap1.locked && (
                      <button onClick={() => { if(window.confirm("Desfazer o selo? O jovem poderá editar de novo.")) setDoc(doc(db,"userData",username),{cap:{...cap1,locked:false,sealedAt:""}},{merge:true}); }} style={{
                        background:"rgba(251,191,36,0.15)", border:"1px solid rgba(251,191,36,0.35)",
                        color:"#fbbf24", borderRadius:10, padding:"6px 14px", fontWeight:900, fontSize:11, cursor:"pointer",
                      }}>✏️ Desfazer selo</button>
                    )}
                    <button onClick={() => setDoc(doc(db,"userData",username),{cap:{...cap1,unlocked:!cap1.unlocked}},{merge:true})} style={{
                      background: cap1.unlocked ? "rgba(244,63,94,0.15)" : "rgba(50,199,255,0.15)",
                      border: cap1.unlocked ? "1px solid rgba(244,63,94,0.3)" : "1px solid rgba(50,199,255,0.3)",
                      color: cap1.unlocked ? "#f43f5e" : CYN,
                      borderRadius:10, padding:"6px 14px", fontWeight:900, fontSize:11, cursor:"pointer",
                    }}>{cap1.unlocked ? "🔒 Fechar" : "🔓 Abrir"}</button>
                  </div>
                </div>
              );
            })()}
          </div>
          </Fecho>

          {/* CÁPSULA FINAL */}
          <Fecho cor={0} titulo="💌 Cápsula Final" resumo={estadoCap(uData.cap2)}>
          <div style={CARD}>
            <div style={SL}>💌 Cápsula Final</div>
            {(() => {
              const cap2 = uData.cap2 || {};
              return (
                <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)" }}>
                    <div>
                      <div style={{ fontSize:12, fontWeight:800 }}>
                        {cap2.locked ? "✅ Entregue" : cap2.unlocked ? "📝 Aberta para escrita" : "🔐 Fechada"}
                      </div>
                      {cap2.locked && cap2.sealedAt && <div style={{ fontSize:10, color:"#64748b", marginTop:2 }}>Selada: {cap2.sealedAt}</div>}
                    </div>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap", justifyContent:"flex-end" }}>
                      {cap2.locked && (
                        <button onClick={() => { if(window.confirm("Desfazer o selo? O jovem poderá editar de novo.")) setDoc(doc(db,"userData",username),{cap2:{...cap2,locked:false,sealedAt:""}},{merge:true}); }} style={{
                          background:"rgba(251,191,36,0.15)", border:"1px solid rgba(251,191,36,0.35)",
                          color:"#fbbf24", borderRadius:10, padding:"6px 14px", fontWeight:900, fontSize:11, cursor:"pointer",
                        }}>✏️ Desfazer selo</button>
                      )}
                      <button onClick={() => setDoc(doc(db,"userData",username),{cap2:{...cap2,unlocked:!cap2.unlocked}},{merge:true})} style={{
                        background: cap2.unlocked ? "rgba(244,63,94,0.15)" : "rgba(50,199,255,0.15)",
                        border: cap2.unlocked ? "1px solid rgba(244,63,94,0.3)" : "1px solid rgba(50,199,255,0.3)",
                        color: cap2.unlocked ? "#f43f5e" : CYN,
                        borderRadius:10, padding:"6px 14px", fontWeight:900, fontSize:11, cursor:"pointer",
                      }}>{cap2.unlocked ? "🔒 Fechar" : "🔓 Abrir"}</button>
                      {cap2.locked && (
                        <button onClick={() => setDoc(doc(db,"userData",username),{cap2:{...cap2,revealed:!cap2.revealed}},{merge:true})} style={{
                          background: cap2.revealed ? "rgba(251,191,36,0.1)" : "rgba(74,222,128,0.12)",
                          border: cap2.revealed ? "1px solid rgba(251,191,36,0.3)" : "1px solid rgba(74,222,128,0.3)",
                          color: cap2.revealed ? "#fbbf24" : "#4ade80",
                          borderRadius:10, padding:"6px 14px", fontWeight:900, fontSize:11, cursor:"pointer",
                        }}>{cap2.revealed ? "👁 Esconder" : "👁 Revelar"}</button>
                      )}
                    </div>
                  </div>
                  {cap2.revealed && cap2.text && (
                    <div style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.6, padding:"12px 14px", background:"rgba(0,0,0,0.2)", borderRadius:12, whiteSpace:"pre-wrap" }}>
                      {cap2.text}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
          </Fecho>

          {/* ENTRADAS NA APP — todas as vezes que abriu */}
          <Fecho cor={1} titulo="🚪 Entradas na app" resumo={`${entradas.length} registada${entradas.length !== 1 ? "s" : ""}`}>
          <div style={CARD}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <div style={SL}>🚪 Entradas na App</div>
              <div style={{ fontSize:10, color:CYN, fontWeight:800 }}>
                {entradas.length} entrada{entradas.length !== 1 ? "s" : ""}
              </div>
            </div>
            {entradas.length === 0 ? (
              <div style={{ textAlign:"center", color:"#475569", padding:16, fontSize:12 }}>
                Ainda sem entradas registadas (só ficam registadas a partir de agora).
              </div>
            ) : (
              <div style={{ maxHeight:260, overflowY:"auto", paddingRight:4, display:"flex", flexDirection:"column", gap:5 }}>
                {entradas.map((e, i) => {
                  const d = new Date(e.ts || e.iso);
                  const label = d.toLocaleDateString("pt-PT", { weekday:"short", day:"2-digit", month:"2-digit", year:"2-digit" });
                  const hora  = d.toLocaleTimeString("pt-PT", { hour:"2-digit", minute:"2-digit" });
                  return (
                    <div key={e.ts ?? i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                      padding:"7px 10px", borderRadius:8, background:"rgba(0,0,0,0.2)", fontSize:12 }}>
                      <span style={{ color:"#e2e8f0", fontWeight:600, textTransform:"capitalize" }}>{label}</span>
                      <span style={{ color:"#5a7a9a", fontWeight:700 }}>{hora}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </Fecho>

          {/* HISTÓRICO — com botão de apagar por entrada */}
          <Fecho cor={2} titulo="📜 Linha do tempo" resumo={`${publicHistory.length} registo${publicHistory.length !== 1 ? "s" : ""}`}>
          <div style={CARD}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <div style={SL}>📜 Linha do Tempo</div>
              <div style={{ fontSize:10, color:"#5a7a9a", fontWeight:700 }}>✕ apaga entrada + devolve XP</div>
            </div>
            <div style={{ maxHeight:400, overflowY:"auto", paddingRight:4 }}>
              {uData.history?.length > 0 ? (
                [...(uData.history)].reverse().filter(h => !h.private).map((h, i) => (
                  <div key={h.ts ?? i} style={{ padding:"10px 0", borderBottom:"1px solid rgba(255,255,255,0.05)", display:"flex", alignItems:"center", gap:10 }}>
                    <button onClick={() => deleteHistoryEntry(username, h)} style={{
                      background:"rgba(244,63,94,0.12)", border:"none", color:"#f43f5e",
                      borderRadius:6, width:22, height:22, cursor:"pointer", fontWeight:900,
                      fontSize:12, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center",
                    }}>✕</button>
                    <div style={{ flex:1, fontSize:12, fontWeight:600, color:"#e2e8f0", lineHeight:1.4 }}>{h.action}</div>
                    <div style={{ fontSize:10, color:CYN, fontWeight:800, textAlign:"right", flexShrink:0 }}>
                      {h.xp ? `+${h.xp} XP` : ""}<br/>
                      <span style={{ color:"#5a7a9a", fontSize:9 }}>{formatarDataHora(h.ts, h.date)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign:"center", color:"#475569", padding:20, fontSize:13 }}>Sem atividade registada.</div>
              )}
            </div>
          </div>
          </Fecho>

          {/* HISTÓRICO DE RESPOSTAS ARQUIVADAS */}
          <Fecho cor={3} titulo="🗄️ Respostas anteriores" resumo={"Perguntas, autoavaliações, PIA e Satisfação"}>
          {(() => {
            const hP = [...(uData.perguntasHistorico || [])].reverse();
            const hS = [...(uData.satisfacaoHistorico || [])].reverse();
            // Cada lançamento/arquivo/reposição guarda uma cópia das respostas:
            // cópias iguais seguidas mostram-se uma só vez (os dados não mudam).
            const hA = (() => {
              const ord = [...(uData.autoAvaliacaoHistorico || [])].sort((a, b) => (a.ts || 0) - (b.ts || 0));
              let ultima = null;
              return ord.filter(e => {
                const sig = JSON.stringify([e.scores || {}, e.notas || {}]);
                if (sig === ultima) return false;
                ultima = sig; return true;
              }).reverse();
            })();
            const hPIA = [...(uData.piaHistorico || [])].reverse();
            if (hP.length === 0 && hS.length === 0 && hA.length === 0 && hPIA.length === 0) return <div style={CARD}>Ainda não há respostas arquivadas.</div>;
            return (
              <div style={CARD}>
                <div style={SL}>🗄️ Arquivo de Respostas Anteriores</div>

                {hP.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize:10, fontWeight:900, color:"#5a7a9a", letterSpacing:1.5, textTransform:"uppercase", marginBottom:8 }}>💬 Perguntas Semanais</div>
                    {hP.map((e, i) => (
                      <div key={i} style={{ padding:"10px 12px", borderRadius:10, background:"rgba(0,0,0,0.2)", marginBottom:6 }}>
                        <div style={{ fontSize:10, color:"#475569", marginBottom:3 }}>{e.week} · {e.type || "texto"} · {formatarDataHora(e.ts, "")}</div>
                        {(e.answer || !e.media) && <div style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.5 }}>{e.answer || "—"}</div>}
                        {e.media && e.type === "audio" && <audio src={e.media} controls style={{ width:"100%", marginTop:4 }} />}
                        {e.media && e.type !== "audio" && <img src={e.media} alt="resposta" style={{ maxWidth:"100%", borderRadius:8, marginTop:4, display:"block" }} />}
                      </div>
                    ))}
                  </div>
                )}

                {hS.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize:10, fontWeight:900, color:"#5a7a9a", letterSpacing:1.5, textTransform:"uppercase", marginBottom:8 }}>😊 Satisfação</div>
                    {hS.map((e, i) => (
                      <div key={i} style={{ padding:"10px 12px", borderRadius:10, background:"rgba(0,0,0,0.2)", marginBottom:6 }}>
                        <div style={{ fontSize:10, color:"#475569", marginBottom:4 }}>{e.week} · {formatarDataHora(e.ts, "")}</div>
                        {Object.keys(e.ratings || {}).length > 0 && (
                          <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:4 }}>
                            {Object.entries(e.ratings).map(([k, v]) => (
                              <span key={k} style={{ fontSize:11, background:"rgba(50,199,255,0.1)", border:"1px solid rgba(50,199,255,0.2)", borderRadius:6, padding:"2px 8px", color:CYN }}>
                                {k}: <strong>{v}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                        {e.chips?.length > 0 && <div style={{ fontSize:11, color:"#94a3b8", marginBottom:2 }}>Pontos: {e.chips.join(", ")}</div>}
                        {e.mudaria && <div style={{ fontSize:12, color:"#e2e8f0", fontStyle:"italic" }}>"{e.mudaria}"</div>}
                      </div>
                    ))}
                  </div>
                )}

                {hA.length > 0 && (
                  <div style={{ marginBottom: hPIA.length > 0 ? 14 : 0 }}>
                    <div style={{ fontSize:10, fontWeight:900, color:"#5a7a9a", letterSpacing:1.5, textTransform:"uppercase", marginBottom:8 }}>📊 Auto-Avaliações</div>
                    {hA.map((e, i) => (
                      <div key={i} style={{ padding:"10px 12px", borderRadius:10, background:"rgba(0,0,0,0.2)", marginBottom:6 }}>
                        <div style={{ fontSize:10, color:"#475569", marginBottom:4 }}>
                          {formatarDataHora(e.ts, e.date || "")}{e.saved === false ? " · rascunho (não entregue)" : ""}
                        </div>
                        {Object.keys(e.scores || {}).length > 0 && (
                          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                            {Object.entries(e.scores).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => (
                              <span key={k} style={{ fontSize:11, background:"rgba(167,139,250,0.1)", border:"1px solid rgba(167,139,250,0.2)", borderRadius:6, padding:"2px 8px", color:"#a78bfa" }}>
                                {k}: <strong>{v}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                        {Object.keys(e.notas || {}).length > 0 && (
                          <div style={{ marginTop:6, display:"flex", flexDirection:"column", gap:3 }}>
                            {Object.entries(e.notas).filter(([,v]) => v).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => (
                              <div key={k} style={{ fontSize:11, color:"#94a3b8", fontStyle:"italic" }}>
                                <span style={{ color:"#a78bfa", fontStyle:"normal", fontWeight:800 }}>{k}:</span> "{v}"
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {hPIA.length > 0 && (
                  <div>
                    <div style={{ fontSize:10, fontWeight:900, color:"#5a7a9a", letterSpacing:1.5, textTransform:"uppercase", marginBottom:8 }}>🚀 Versões do PIA</div>
                    {hPIA.map((e, i) => (
                      <div key={i} style={{ padding:"10px 12px", borderRadius:10, background:"rgba(0,0,0,0.2)", marginBottom:6 }}>
                        <div style={{ fontSize:10, color:"#475569", marginBottom:6 }}>
                          Versão {hPIA.length - i} · {e.week} · {formatarDataHora(e.ts, e.sentAt || "")}
                        </div>
                        {PIA_SECTIONS.map(sec => {
                          const sd = (e.piaData || {})[sec.id] || {};
                          const hasAny = sec.id === "s3b"
                            ? ["swotF","swotFraq","swotOp","swotR"].some(k => sd[k]?.trim())
                            : sec.fields.some(f => sd[f.key]?.trim?.() || (Array.isArray(sd[f.key]) && sd[f.key].length));
                          if (!hasAny) return null;
                          return (
                            <div key={sec.id} style={{ marginBottom:4 }}>
                              <span style={{ fontSize:10, fontWeight:800, color:CYN }}>{sec.icon} {sec.title}</span>
                              {sec.id === "s3b" ? (
                                <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginTop:3 }}>
                                  {[["swotF","Forças"],["swotFraq","Fraquezas"],["swotOp","Oportunidades"],["swotR","Riscos"]].map(([k,l]) => sd[k] && (
                                    <span key={k} style={{ fontSize:10, color:"#94a3b8" }}><strong style={{ color:"#e2e8f0" }}>{l}:</strong> {sd[k].substring(0,60)}{sd[k].length > 60 ? "…" : ""}</span>
                                  ))}
                                </div>
                              ) : sec.fields.map(f => {
                                const v = sd[f.key];
                                if (!v || (Array.isArray(v) && !v.length)) return null;
                                const preview = Array.isArray(v) ? `${v.length} entrada(s)` : String(v).substring(0,80) + (String(v).length > 80 ? "…" : "");
                                return <div key={f.key} style={{ fontSize:10, color:"#94a3b8", marginTop:2 }}><strong style={{ color:"#e2e8f0" }}>{f.label}:</strong> {preview}</div>;
                              })}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
          </Fecho>

          {/* REPOSIÇÕES DE EMERGÊNCIA */}
          <Fecho cor={4} titulo="🔧 Reposições, password e aparelhos" resumo={"Para emergências. Inclui dar feedback à autoavaliação"}>
          <div style={{ ...CARD, border:"1.5px dashed rgba(244,63,94,0.25)", background:"rgba(244,63,94,0.04)" }}>
            <div style={{ fontSize:10, fontWeight:900, color:"#f43f5e", letterSpacing:1.5, textTransform:"uppercase", marginBottom:14 }}>
              🔧 Reposições de Emergência
            </div>
            {/* RESET TOTAL */}
            <button onClick={() => resetTotal(username)} style={{
              width:"100%", marginBottom:14, padding:"13px",
              background:"rgba(244,63,94,0.15)", border:"2px solid rgba(244,63,94,0.5)",
              color:"#f43f5e", borderRadius:12, fontWeight:900, fontSize:13, cursor:"pointer",
              letterSpacing:0.5,
            }}>
              🗑 RESET TOTAL — apagar tudo deste jovem
            </button>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {/* REPOR PASSWORD */}
              <div style={{ padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div style={{ fontSize:12, fontWeight:800, marginBottom:2 }}>🔑 Repor password</div>
                <div style={{ fontSize:10, color:"#64748b", marginBottom:8, lineHeight:1.45 }}>
                  Para quando se esquecem. Escolhe uma password temporária, diz-lha, e ao entrar
                  a app pede-lhe logo para criar a dela. Não se perde nada.
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  <input
                    value={novaPass} onChange={e => setNovaPass(e.target.value)}
                    placeholder="Password temporária (mín. 6)"
                    style={{ flex:1, background:"rgba(0,0,0,0.4)", border:"1px solid rgba(50,199,255,0.3)",
                      color:"#fff", borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:700 }}
                  />
                  <button onClick={() => setNovaPass("jeep" + Math.floor(1000 + Math.random() * 9000))}
                    title="Sugerir uma password"
                    style={{ ...BTN_RESET, padding:"6px 10px" }}>🎲</button>
                  <button onClick={reporPassword} disabled={aRepor}
                    style={{ ...BTN_RESET, padding:"6px 12px" }}>{aRepor ? "A repor..." : "Repor"}</button>
                </div>
              </div>

              {/* APARELHOS DE PUSH */}
              <div style={{ padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div style={{ fontSize:12, fontWeight:800, marginBottom:2 }}>🔔 Aparelhos de notificações</div>
                <div style={{ fontSize:10, color:"#64748b", marginBottom:8, lineHeight:1.45 }}>
                  {aparelhos === null ? "A ver os aparelhos…"
                    : aparelhos.length === 0
                      ? "Nenhum aparelho ligado — os pushes DESTE jovem não chegam a telemóvel nenhum. Ele tem de ativar em Perfil → Notificações."
                      : `${aparelhos.length} aparelho${aparelhos.length > 1 ? "s" : ""} a receber os avisos dele${aparelhos.length > 1 ? " — se ele só tem um telemóvel, há aqui um que não é dele" : ""}.`}
                </div>
                {aparelhos && aparelhos.length > 0 && (
                  <div style={{ fontSize:10, color:"#475569", marginBottom:8 }}>
                    {aparelhos.map(a => (
                      <div key={a.id}>• {a.id}{a.quando ? ` — ligado em ${fmtDate(new Date(a.quando).toISOString().slice(0,10))}` : ""}</div>
                    ))}
                  </div>
                )}
                <button onClick={limparAparelhosPush} disabled={aLimparPush}
                  style={{ ...BTN_RESET, padding:"6px 12px" }}>
                  {aLimparPush ? "A limpar..." : "Limpar aparelhos"}
                </button>
              </div>

              {/* XP DIRETO */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div>
                  <div style={{ fontSize:12, fontWeight:800 }}>XP desta semana</div>
                  <div style={{ fontSize:10, color:"#64748b" }}>valor atual: {uData.weekXp || 0} XP</div>
                </div>
                <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                  <input
                    type="number" min="0" value={xpEdit}
                    onChange={e => setXpEdit(e.target.value)}
                    style={{ width:64, background:"rgba(0,0,0,0.4)", border:"1px solid rgba(50,199,255,0.3)",
                      color:"#fff", borderRadius:8, padding:"6px 8px", fontSize:13, fontWeight:900, textAlign:"center" }}
                  />
                  <button onClick={async () => {
                    const v = Math.max(0, parseInt(xpEdit) || 0);
                    await setDoc(doc(db, "userData", username), { weekXp: v }, { merge: true });
                  }} style={{ ...BTN_RESET, padding:"6px 12px" }}>Guardar</button>
                  <button onClick={async () => {
                    const snap2 = await getDoc(doc(db, "userData", username));
                    const ud2 = snap2.exists() ? snap2.data() : {};
                    await setDoc(doc(db, "userData", username), {
                      weekXp: (ud2.weekXp || 0) + 5,
                      history: [...(ud2.history || []), { date: nowLabel(), action: "Votou numa votação", ts: Date.now(), xp: 5 }],
                    }, { merge: true });
                    setXpEdit(String((ud2.weekXp || 0) + 5));
                  }} style={{ ...BTN_RESET, padding:"6px 10px", fontSize:10 }}>+5 XP 🗳️</button>
                </div>
              </div>
              <div style={{ padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:(uData.completedMissions||[]).length ? 8 : 0 }}>
                  <div>
                    <div style={{ fontSize:12, fontWeight:800 }}>Missões Concluídas</div>
                    <div style={{ fontSize:10, color:"#64748b" }}>{(uData.completedMissions||[]).length} missão(ões) concluída(s)</div>
                  </div>
                  <button onClick={() => resetMissoes(username)} style={BTN_RESET}>Limpar</button>
                </div>
                {(uData.completedMissions || []).map(mid => {
                  const m = missoesPorId[mid];
                  const nota = (uData.missionNotes || {})[mid];
                  return (
                    <div key={mid} style={{ borderTop:"1px solid rgba(255,255,255,0.06)", paddingTop:7, marginTop:7 }}>
                      <div style={{ fontSize:12, color:"#e2e8f0", fontWeight:700 }}>
                        ✅ {m ? m.text : "Missão (removida)"}
                        {m && <span style={{ color:GRN, fontWeight:800 }}> · +{m.xp} XP</span>}
                      </div>
                      {m?.prazo && <div style={{ fontSize:10, color:"#fbbf24", fontWeight:700, marginTop:1 }}>⏰ Prazo era {fmtDate(m.prazo)}</div>}
                      {nota && <div style={{ fontSize:11, color:"#94a3b8", fontStyle:"italic", marginTop:2 }}>"{nota}"</div>}
                    </div>
                  );
                })}
              </div>
              <div style={{ padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: uData.autoSaved ? 10 : 0 }}>
                  <div>
                    <div style={{ fontSize:12, fontWeight:800 }}>Autoavaliação</div>
                    <div style={{ fontSize:10, color:"#64748b" }}>
                      {uData.autoSaved
                        ? `Entregue em ${uData.autoDate||"?"}`
                        : Object.keys(uData.dScores||{}).length > 0
                          ? "Iniciada (não submetida)"
                          : "Por entregar nesta ronda"}
                      {/* A ronda atual não é a história toda: dizer quando foi a última
                          entrega evita parecer que a pessoa nunca fez nada. */}
                      {!uData.autoSaved && ultimaAutoav && (
                        <span style={{ color:"#94a3b8" }}> · última entrega: {ultimaAutoav}</span>
                      )}
                    </div>
                  </div>
                  {(uData.autoSaved || Object.keys(uData.dScores||{}).length > 0) && <button onClick={() => resetAutoavaliacao(username)} style={BTN_RESET}>Repor</button>}
                </div>
                {uData.autoSaved && (
                  <div>
                    <div style={{ display:"flex", gap:8, marginBottom:6 }}>
                      <input value={feedbackAuto} onChange={e => setFeedbackAuto(e.target.value)}
                        placeholder="Dar feedback à autoavaliação…"
                        style={{ ...INP, flex:1, marginBottom:0, fontSize:12, padding:"8px 12px" }} />
                      <button onClick={() => enviarFeedback("auto", feedbackAuto, setFeedbackAuto)}
                        style={{ background:`${CYN}20`, border:`1px solid ${CYN}40`, color:CYN, borderRadius:10, padding:"0 14px", fontWeight:900, fontSize:12, cursor:"pointer" }}>
                        Enviar
                      </button>
                    </div>
                    <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:"#94a3b8", cursor:"pointer" }}>
                      <input type="checkbox" checked={feedbackPush} onChange={() => setFeedbackPush(v => !v)}
                        style={{ accentColor:CYN, width:13, height:13 }} />
                      🔔 Enviar também como notificação push
                    </label>
                  </div>
                )}
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div>
                  <div style={{ fontSize:12, fontWeight:800 }}>Pergunta Semanal</div>
                  <div style={{ fontSize:10, color:"#64748b" }}>{uData.answered ? "Respondida" : "Ainda não respondida"}</div>
                </div>
                {uData.answered && <button onClick={() => resetPergunta(username)} style={BTN_RESET}>Repor</button>}
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 12px", background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
                <div>
                  <div style={{ fontSize:12, fontWeight:800 }}>Satisfação</div>
                  <div style={{ fontSize:10, color:"#64748b" }}>{uData.sSaved ? "Submetida" : "Ainda não submetida"}</div>
                </div>
                {uData.sSaved && <button onClick={() => resetSatisfacao(username)} style={BTN_RESET}>Repor</button>}
              </div>
            </div>
          </div>
          </Fecho>

        </div>
      </div>
    );
  }

export default function AdminUsers({ amMedals, setAmMedals, allShared, weekStartTs = 0 }) {
  // Todas as missões (por id) para poder mostrar o texto/prazo das que cada jovem cumpriu.
  const [missoesPorId, setMissoesPorId] = useState({});
  useEffect(() => {
    return onSnapshot(collection(db, "missions"), snap => {
      const map = {};
      snap.docs.forEach(d => { map[d.id] = { id: d.id, ...d.data() }; });
      setMissoesPorId(map);
    });
  }, []);
  // Última entrada de cada jovem (guardada em users/{username}.lastLogin).
  const [usersMeta, setUsersMeta] = useState({});
  useEffect(() => {
    return onSnapshot(collection(db, "users"), snap => {
      const map = {};
      snap.docs.forEach(d => { map[d.id] = d.data(); });
      setUsersMeta(map);
    });
  }, []);
  const [userSelecionado, setUserSelecionado] = useState(null);
  const [medalModal, setMedalModal]           = useState(null);
  const [medalMsg,   setMedalMsg]             = useState("");
  const [medalPush,  setMedalPush]            = useState(true);
  const [piaPrazoExt, setPiaPrazoExt]         = useState("");

  function ultimaEntrada(iso) {
    if (!iso) return "nunca entrou";
    const d = new Date(iso);
    const dias = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (dias <= 0) return "hoje";
    if (dias === 1) return "ontem";
    if (dias < 7) return `há ${dias} dias`;
    return d.toLocaleDateString("pt-PT", { day:"2-digit", month:"2-digit", year:"2-digit" });
  }

  function formatarDataHora(ts, dataAntiga) {
    if (!ts) return dataAntiga;
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} às ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  }

  // ── ATRIBUIR MEDALHA ──────────────────────────────────────────────────────
  async function assignMedal(username, mid, msg, push = true) {
    const medalDoc  = amMedals[username] || {};
    const weekKey   = getWeekKey();
    const curWeek   = (medalDoc.weekKey === weekKey ? medalDoc.week : []) || [];
    const allTime   = medalDoc.allTime || [];
    if (curWeek.includes(mid)) return;

    const newMedalDoc = { week:[...curWeek, mid], weekKey, allTime: allTime.includes(mid) ? allTime : [...allTime, mid] };
    setAmMedals(p => upd(p, username, newMedalDoc));
    await setDoc(doc(db, "medals", username), newMedalDoc);

    const medal   = ALL_MEDALS.find(m => m.id === mid);
    const userRef = doc(db, "userData", username);
    const snap    = await getDoc(userRef);
    const uData   = snap.exists() ? snap.data() : {};
    const newHistory = [...(uData.history || []),
      { date: nowLabel(), action: `Recebeste a medalha ${medal?.icon} ${medal?.label}! 🏅`, ts: Date.now(), xp: 50 }];
    await setDoc(userRef, { history: newHistory, weekXp: (uData.weekXp || 0) + 50 }, { merge: true });

    const notifText = `🏅 A Teresa atribuiu-te a medalha ${medal?.icon} ${medal?.label}!${msg ? ` "${msg}"` : ""}`;
    await addDoc(collection(db, "notifications", username, "items"), { from:"teresa", text:notifText, date:nowFull(), read:false, ts:Date.now(), push });
  }

  // ── REMOVER MEDALHA (semana + allTime + histórico + XP) ──────────────────
  async function removeMedal(username, mid) {
    if (!window.confirm("Remover esta medalha completamente?\n(semana + histórico + XP devolvido)")) return;
    const isStreak  = mid.startsWith("streak");
    const medalDoc  = amMedals[username] || {};
    const weekKey   = getWeekKey();
    const curWeek   = (medalDoc.weekKey === weekKey ? medalDoc.week : []) || [];
    // Medalhas de streak vivem em userData.streakMedals; as restantes em medals/{username}.
    if (!isStreak) {
      const newMedalDoc = {
        ...medalDoc,
        week:    curWeek.filter(m => m !== mid),
        allTime: (medalDoc.allTime || []).filter(m => m !== mid),
        weekKey,
      };
      setAmMedals(p => upd(p, username, newMedalDoc));
      await setDoc(doc(db, "medals", username), newMedalDoc);
    }

    // Remove história + devolve XP (usa o XP real da entrada)
    const medal   = ALL_MEDALS.find(m => m.id === mid);
    const userRef = doc(db, "userData", username);
    const snap    = await getDoc(userRef);
    if (snap.exists()) {
      const uData   = snap.data();
      const history = uData.history || [];
      // Remove a entrada mais recente que mencione esta medalha
      let removedXp = null;
      const newHistory = [...history].reverse().filter(h => {
        if (removedXp === null && h.action?.includes(medal?.label)) { removedXp = h.xp || 0; return false; }
        return true;
      }).reverse();
      const xpRemoved = removedXp === null ? (isStreak ? 0 : 50) : removedXp;
      await setDoc(userRef, {
        history: newHistory,
        weekXp: Math.max(0, (uData.weekXp || 0) - xpRemoved),
        ...(isStreak ? { streakMedals: (uData.streakMedals || []).filter(m => m !== mid) } : {}),
      }, { merge: true });
    }
  }

  // ── APAGAR ENTRADA DO HISTÓRICO (por ts) ─────────────────────────────────
  async function deleteHistoryEntry(username, entry) {
    if (!window.confirm(`Apagar esta entrada?\n"${entry.action}"`)) return;
    const userRef = doc(db, "userData", username);
    const snap    = await getDoc(userRef);
    if (!snap.exists()) return;
    const uData      = snap.data();
    const newHistory = (uData.history || []).filter(h =>
      entry.ts ? h.ts !== entry.ts : h.action !== entry.action
    );
    // Recalcula weekXp a partir do histórico restante (evita erros acumulados)
    const newWeekXp = newHistory.reduce((s, h) => s + (h.xp || 0), 0);
    await setDoc(userRef, { history: newHistory, weekXp: newWeekXp }, { merge: true });
  }

  // ── RESET TOTAL (XP + histórico + missões + medalhas + entregas) ──────────
  async function resetTotal(username) {
    if (!window.confirm(`RESET TOTAL do ${username}?\n\nApaga: todo o XP, histórico, missões concluídas, medalhas (semana + histórico), autoavaliação e pergunta semanal.\n\nEsta ação não tem volta!`)) return;
    const userRef = doc(db, "userData", username);
    await setDoc(userRef, {
      weekXp: 0, history: [], completedMissions: [],
      autoSaved: false, autoDate: null,
      answered: false, qAnswer: null,
    }, { merge: true });
    const newMedalDoc = { week: [], weekKey: getWeekKey(), allTime: [] };
    setAmMedals(p => upd(p, username, newMedalDoc));
    await setDoc(doc(db, "medals", username), newMedalDoc);
  }

  // ── RESET MISSÕES CONCLUÍDAS ──────────────────────────────────────────────
  async function resetMissoes(username) {
    if (!window.confirm("Limpar todas as missões concluídas deste jovem?")) return;
    await setDoc(doc(db, "userData", username), { completedMissions: [] }, { merge: true });
  }

  // ── RESET AUTOAVALIAÇÃO ───────────────────────────────────────────────────
  async function resetAutoavaliacao(username) {
    if (!window.confirm("Repor a autoavaliação? O jovem poderá submeter de novo. A versão atual fica guardada no histórico.")) return;
    const uData = allShared[username] || {};
    if (!uData.autoSaved && Object.keys(uData.dScores || {}).length > 0) {
      await updateDoc(doc(db, "userData", username), {
        autoAvaliacaoHistorico: arrayUnion({
          week: getWeekKey(), scores: uData.dScores || {},
          notas: uData.dNotas || {}, date: uData.autoDate || null,
          saved: !!uData.autoSaved, ts: Date.now()
        })
      });
    }
    await setDoc(doc(db, "userData", username), { autoSaved: false, autoDate: null, dScores: {}, dNotas: {} }, { merge: true });
  }

  // ── RESET PERGUNTA SEMANAL ────────────────────────────────────────────────
  async function resetPergunta(username) {
    if (!window.confirm("Repor a pergunta semanal? O jovem poderá responder de novo. A resposta atual fica guardada no histórico.")) return;
    const uData = allShared[username] || {};
    if (uData.answerText || uData.answerMedia) {
      await updateDoc(doc(db, "userData", username), {
        perguntasHistorico: arrayUnion({
          week: getWeekKey(), answer: uData.answerText || "",
          type: uData.answerType || "texto", media: uData.answerMedia || null, ts: Date.now()
        })
      });
    }
    await setDoc(doc(db, "userData", username), { answered: false, qAnswer: null }, { merge: true });
  }

  // ── RESET SATISFAÇÃO ──────────────────────────────────────────────────────
  async function resetSatisfacao(username) {
    if (!window.confirm("Repor a satisfação? O jovem poderá submeter de novo. A versão atual fica guardada no histórico.")) return;
    const uData = allShared[username] || {};
    if (uData.sSaved) {
      await updateDoc(doc(db, "userData", username), {
        satisfacaoHistorico: arrayUnion({
          week: getWeekKey(), ratings: uData.sRatings || {},
          chips: uData.sChips || [], mudaria: uData.sMudaria || "",
          ts: Date.now()
        })
      });
    }
    await setDoc(doc(db, "userData", username), { sSaved: false, sRatings: {}, sChips: [], sMudaria: "" }, { merge: true });
  }

  // ── DOSSIER MODAL ─────────────────────────────────────────────────────────

  return (
    <>
    <div>
      <ListaJovens lista={JEEP_LIST} grelha={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:15 }} render={j => {
        const medalDoc    = amMedals[j.username] || {};
        const weekKey     = getWeekKey();
        const wMedals     = (medalDoc.weekKey === weekKey ? medalDoc.week : []) || [];
        const uData       = allShared[j.username] || {};
        const atMedals    = [...new Set([...(medalDoc.allTime || []), ...(uData.streakMedals || [])])];
        const histCompleto = uData.history || [];   // XP conta tudo (ver DossierModal)
        const totalXpCard  = histCompleto.reduce((s, h) => s + (h.xp || 0), 0);
        const semanaXpCard = weekStartTs > 0
          ? histCompleto.filter(h => (h.ts || 0) >= weekStartTs && (h.xp || 0) > 0).reduce((s, h) => s + (h.xp || 0), 0)
          : (uData.weekXp || 0);

        return (
          <div key={j.username} style={{ ...CARD, textAlign:"center", padding:"20px 15px" }}>
            <div style={{ width:12, height:12, borderRadius:"50%", background:j.color, margin:"0 auto 8px" }} />
            <div style={{ fontWeight:800, fontSize:15, marginBottom:2 }}>{j.name}</div>
            <div style={{ fontSize:10, color:CYN, fontWeight:900 }}>{semanaXpCard} XP semana</div>
            <div style={{ fontSize:9, color:"#5a7a9a", fontWeight:700 }}>{totalXpCard} XP total</div>
            <div style={{ fontSize:9, color: usersMeta[j.username]?.lastLogin ? "#94a3b8" : "#64748b", fontWeight:700, marginBottom:10 }}>
              🕐 {ultimaEntrada(usersMeta[j.username]?.lastLogin)}
            </div>
            {wMedals.length > 0 && (
              <div style={{ display:"flex", gap:3, justifyContent:"center", marginBottom:6, flexWrap:"wrap" }}>
                {wMedals.map(mid => { const m = ALL_MEDALS.find(x=>x.id===mid); return m ? <span key={mid} style={{fontSize:16}}>{m.icon}</span> : null; })}
              </div>
            )}
            {atMedals.length > 0 && (
              <div style={{ fontSize:9, color:"#5a7a9a", marginBottom:12 }}>🏅 {atMedals.length} medalha{atMedals.length!==1?"s":""} no histórico</div>
            )}
            <button onClick={() => { setUserSelecionado(j.username); setPiaPrazoExt((allShared[j.username]||{}).piaSavedPrazo || ""); }} style={{
              width:"100%", background:"rgba(255,255,255,0.05)", border:`1px solid ${CYN}40`,
              color:CYN, borderRadius:12, padding:10, fontSize:11, fontWeight:900, cursor:"pointer",
            }}>VER DOSSIER</button>
          </div>
        );
      }} />

      {userSelecionado && (
        <DossierModal username={userSelecionado} onClose={() => setUserSelecionado(null)}
                    allShared={allShared} amMedals={amMedals} weekStartTs={weekStartTs} missoesPorId={missoesPorId} usersMeta={usersMeta} piaPrazoExt={piaPrazoExt} setPiaPrazoExt={setPiaPrazoExt} setMedalModal={setMedalModal} setMedalMsg={setMedalMsg} deleteHistoryEntry={deleteHistoryEntry} formatarDataHora={formatarDataHora} removeMedal={removeMedal} resetAutoavaliacao={resetAutoavaliacao} resetMissoes={resetMissoes} resetPergunta={resetPergunta} resetSatisfacao={resetSatisfacao} resetTotal={resetTotal} />
      )}

      {/* MODAL DE ATRIBUIÇÃO DE MEDALHA */}
      {medalModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(45,58,111,0.60)", zIndex:1100,
          display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
          <div style={{ ...CARD, maxWidth:360, width:"100%", padding:28 }}>
            <div style={{ fontSize:48, textAlign:"center", marginBottom:8 }}>{medalModal.medal.icon}</div>
            <div style={{ fontWeight:900, fontSize:17, textAlign:"center", color:CYN, marginBottom:4 }}>{medalModal.medal.label}</div>
            <div style={{ fontSize:12, color:"#94a3b8", lineHeight:1.65, marginBottom:18, textAlign:"center" }}>{medalModal.medal.desc}</div>
            <div style={{ fontSize:10, color:"#5a7a9a", fontWeight:800, marginBottom:6, textTransform:"uppercase", letterSpacing:0.8 }}>Mensagem opcional para o jovem</div>
            <textarea value={medalMsg} onChange={e => setMedalMsg(e.target.value)}
              style={{ ...INP, resize:"none", marginBottom:12, fontSize:13 }} rows={3}
              placeholder="Ex: Foste incrível hoje na sessão! 🌟" />
            <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, color:"#94a3b8", cursor:"pointer", marginBottom:18 }}>
              <input type="checkbox" checked={medalPush} onChange={() => setMedalPush(v => !v)}
                style={{ accentColor:CYN, width:14, height:14 }} />
              🔔 Enviar também como notificação push
            </label>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={() => setMedalModal(null)} style={{
                flex:1, background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.12)",
                color:"#94a3b8", borderRadius:12, padding:12, fontWeight:900, fontSize:13, cursor:"pointer",
              }}>Cancelar</button>
              <button onClick={async () => {
                await assignMedal(medalModal.username, medalModal.medal.id, medalMsg, medalPush);
                setMedalModal(null); setMedalMsg(""); setMedalPush(true);
              }} style={{
                flex:2, background:CYN, border:"none", color:"#071529",
                borderRadius:12, padding:12, fontWeight:900, fontSize:13, cursor:"pointer",
              }}>✓ Atribuir Medalha</button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
