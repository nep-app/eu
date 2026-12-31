import React, { useState } from 'react';
import { notifyAdmin, sendAdminMessage } from "../../firebase.js";
import { CARD, SL, CYN, INP, TXT_MUT, Linkify } from "../../theme.jsx";
import { nowFull, CHANNELS, SPECIAL_USERS } from "../../data.js";
import { aviso } from "../../aviso.jsx";

const A_VISTA = 3; // notificações que se veem sem carregar em "Ver mais"

// 🔔 Novidades: notificações por ler e os destaques da semana.
export default function HomeNovidades({ user, data, setTab, setDesafiosSubTab, notifs = [], onDeleteNotif, onLimparNotifs, setForumCanal, setPiaAtividade, setRecursoAlvo, previewMode, scrollToAgenda }) {
  const [verTodas, setVerTodas] = useState(false);
  // Responder a uma mensagem da Teresa, a partir da própria notificação
  const [responderNotif,  setResponderNotif]  = useState(null);   // id da notificação
  const [respostaTexto,   setRespostaTexto]   = useState("");
  const [respostaEnviada, setRespostaEnviada] = useState(null);   // id já respondido
  const [aEnviarResposta, setAEnviarResposta] = useState(false);
  const abrirPia = seccao => { setPiaAtividade && setPiaAtividade(seccao); setTab("pia"); };
  const rankingDados = data.leaderboard || {};
  const destaquesXp = Object.entries(rankingDados)
    .map(([username, d]) => ({ username, ...d }))
    .filter(d => !SPECIAL_USERS.includes(d.username) && (d.xp || 0) > 0)
    .sort((a, b) => (b.xp || 0) - (a.xp || 0))
    .slice(0, 3)
    .sort(() => Math.random() - 0.5);

  // Envia a resposta como mensagem para a Teresa, com a mensagem dela em citação
  // (fica ligada no painel 💬 Msgs, em vez de chegar solta e sem contexto).
  async function enviarResposta(n) {
    const txt = respostaTexto.trim();
    if (!txt || previewMode) return;
    setAEnviarResposta(true);
    const ts = Date.now();
    const sobre = (n.text || "").replace(/^💬 Teresa: /, "").substring(0, 200);
    try {
      await sendAdminMessage({
        text: txt, anon: false, from: user.username, hiddenUser: user.username,
        date: nowFull(), ts, adminReply: "", sobre,
      });
      await notifyAdmin({
        tipo: "MENSAGEM", anon: false, jovem: user.username,
        texto: txt.substring(0, 60), ts, lida: false,
      });
      onDeleteNotif && onDeleteNotif(n.id);   // marca a notificação como lida
      setRespostaEnviada(n.id);
      setResponderNotif(null); setRespostaTexto("");
    } catch (e) {
      aviso("Não foi possível enviar: " + e.message);
    }
    setAEnviarResposta(false);
  }

  const visiveis = verTodas ? notifs : notifs.slice(0, A_VISTA);

  return (
    <div style={CARD}>
      {notifs.length > 0 ? (
        <>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div style={{ ...SL, marginBottom:0 }}>🔔 Notificações ({notifs.length})</div>
            <button onClick={onLimparNotifs} disabled={previewMode} style={{
              background:"rgba(255,255,255,0.6)", border:"1px solid rgba(45,58,111,0.25)", color:"#2d3a6f",
              borderRadius:20, padding:"5px 12px", fontSize:11, fontWeight:800,
              cursor: previewMode ? "not-allowed" : "pointer" }}>🧹 Limpar todas</button>
          </div>
          {visiveis.map(n => {
            const isForumNotif = !!n.canal || CHANNELS.some(ch => n.text?.startsWith(ch.icon)) || n.text?.startsWith("🌐") || n.text?.startsWith("📢") || n.text?.includes("reagiu à tua partilha") || n.text?.includes("comentou a tua partilha") || n.text?.includes("publicação no Fórum");
            const isMedalNotif = n.text?.includes("medalha") || n.text?.includes("🏅") || n.text?.includes("⭐");
            const isDoodleNotif = n.tipo === "doodle_resultado" || (n.text?.startsWith("🗳️") && n.text?.includes("→"));
            const isRecursoNotif = n.tipo === "recurso" || n.text?.startsWith("📚");
            const isRodaNotif = n.tipo === "roda" || (!n.tipo && n.text?.includes("Roda da Vida") && !n.text?.match(/tarefa|evento/i));
            const isPiaNotif = n.tipo === "pia" || (!n.tipo && !isForumNotif && n.text?.includes("PIA"));
            const isAutoNotif = n.tipo === "auto" || (!n.tipo && (n.text?.includes("Autoavaliação") || n.text?.includes("Satisfação") || n.text?.includes("Pergunta da Semana") || n.text?.includes("Dilema")));
            function handleClick() {
              if (isRecursoNotif) {
                // "📚 Novo recurso disponível: Título" → abre os Recursos já na secção certa
                setRecursoAlvo && setRecursoAlvo((n.text?.split("disponível: ")[1] || "").trim() || null);
                setTab("recursos");
              } else if (isForumNotif) {
                let canal = n.canal;
                if (!canal) {
                  for (const ch of CHANNELS) {
                    if (n.text?.includes(`em ${ch.label}`) || n.text?.includes(`em ${ch.id}`)) { canal = ch.id; break; }
                  }
                  if (!canal && (n.text?.toLowerCase().includes("anúncio") || n.text?.toLowerCase().includes("anuncio"))) canal = "anuncios";
                  if (!canal) canal = "anuncios";
                }
                if (setForumCanal) setForumCanal(canal);
                setTab("forum");
              } else if (isDoodleNotif) {
                setTab("home");
                setTimeout(() => scrollToAgenda?.(), 100);
              } else if (isMedalNotif) {
                setTab("perfil");
              } else if (isRodaNotif) {
                abrirPia("roda");
              } else if (isPiaNotif) {
                abrirPia(null);
              } else if (isAutoNotif) {
                const t = n.text || "";
                setDesafiosSubTab?.(t.includes("Satisfação") ? "satisf" : t.includes("Dilema") ? "quiz" : /pergunta da semana/i.test(t) ? "pergunta" : "auto");
                setTab("desafios");
              }
              onDeleteNotif && onDeleteNotif(n.id);
            }
            return (
              <div key={n.id} onClick={handleClick}
                style={{ display:"flex", gap:12, padding:"13px 14px",
                  background:"rgba(0,0,0,0.2)",
                  borderRadius:14, marginBottom:8,
                  border:"1px solid rgba(255,255,255,0.05)",
                  cursor: "pointer",
                  transition:"all 0.15s",
                  ...(previewMode ? { pointerEvents:"auto" } : {}),
                }}>
                <div style={{ flex:1 }}>
                  {(() => {
                    // "X — sobre: "Y": Z"  → action | context (italic) | reply
                    const m = n.text?.match(/^(.+?) — sobre: "(.+?)": (.+)$/s);
                    if (m) return (
                      <>
                        <div style={{ fontSize:11, color:"#94a3b8", marginBottom:4 }}>{m[1]}</div>
                        <div style={{ fontSize:11, color:"#94a3b8", fontStyle:"italic", paddingLeft:8, borderLeft:"2px solid rgba(255,255,255,0.15)", marginBottom:6, lineHeight:1.4 }}>"{m[2]}"</div>
                        <div style={{ fontSize:13, color:"#f1f5f9", fontWeight:600, lineHeight:1.5 }}>{m[3]}</div>
                      </>
                    );
                    // n.sobre field (forum reactions/comments)
                    if (n.sobre) return (
                      <>
                        <div style={{ fontSize:13, color:"#f1f5f9", lineHeight:1.5 }}><Linkify>{n.text}</Linkify></div>
                        <div style={{ fontSize:11, color:"#94a3b8", fontStyle:"italic", paddingLeft:8, borderLeft:"2px solid rgba(255,255,255,0.1)", marginTop:5, lineHeight:1.4 }}>"{n.sobre}"</div>
                      </>
                    );
                    // Teresa message with action: reply format
                    if (n.from === "teresa" && n.text?.includes(": ")) {
                      const ci = n.text.indexOf(": ");
                      if (ci < 90) return (
                        <>
                          <div style={{ fontSize:11, color:"#94a3b8", marginBottom:4 }}>{n.text.substring(0, ci)}</div>
                          <div style={{ fontSize:13, color:"#f1f5f9", fontWeight:600, lineHeight:1.5 }}><Linkify>{n.text.substring(ci + 2)}</Linkify></div>
                        </>
                      );
                    }
                    return <div style={{ fontSize:13, lineHeight:1.5, color:"#f1f5f9" }}><Linkify>{n.text}</Linkify></div>;
                  })()}
                  <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:3 }}>
                    {(n.date || n.ts) && (
                      <span style={{ fontSize:10, color:"#7a8fab", fontWeight:600 }}>
                        {n.ts ? new Date(n.ts).toLocaleString("pt-PT", { day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" }) : n.date}
                      </span>
                    )}
                    {isRecursoNotif && <span style={{ fontSize:10, fontWeight:800, color:"#818cf8" }}>→ ver recursos</span>}
                    {!isRecursoNotif && isForumNotif && <span style={{ fontSize:10, fontWeight:800, color:"#7c5cbf" }}>→ ver no fórum</span>}
                    {isDoodleNotif && <span style={{ fontSize:10, fontWeight:800, color:"#22d3ee" }}>→ ver na agenda</span>}
                    {isMedalNotif && <span style={{ fontSize:10, fontWeight:800, color:"#f59e0b" }}>→ ver no perfil</span>}
                    {isRodaNotif && <span style={{ fontSize:10, fontWeight:800, color:"#a78bfa" }}>→ ver Roda da Vida</span>}
                    {isPiaNotif && <span style={{ fontSize:10, fontWeight:800, color:"#f59e0b" }}>→ ver PIA</span>}
                    {isAutoNotif && <span style={{ fontSize:10, fontWeight:800, color:"#34d399" }}>→ abrir</span>}
                  </div>

                  {/* Responder a uma mensagem da Teresa sem sair daqui */}
                  {/* Só nas mensagens/avisos diretos da Teresa. Nas do fórum
                      responde-se lá, e nos recursos não faz sentido. */}
                  {(n.from === "teresa" || n.from === "admin") && !previewMode
                    && !isForumNotif && !isRecursoNotif && !n.mencao && (
                    respostaEnviada === n.id ? (
                      <div style={{ marginTop:8, fontSize:11, fontWeight:800, color:"#4ade80" }}>
                        ✓ Resposta enviada à Teresa
                      </div>
                    ) : responderNotif === n.id ? (
                      <div onClick={e => e.stopPropagation()} style={{ marginTop:10 }}>
                        <textarea value={respostaTexto} onChange={e => setRespostaTexto(e.target.value)}
                          placeholder="Escreve a tua resposta à Teresa..." autoFocus
                          style={{ ...INP, width:"100%", minHeight:64, resize:"none", marginBottom:8, fontSize:13 }} />
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={() => enviarResposta(n)} disabled={!respostaTexto.trim() || aEnviarResposta}
                            style={{ flex:1, padding:"10px", borderRadius:12, border:"none", fontSize:13, fontWeight:900,
                              cursor: respostaTexto.trim() ? "pointer" : "not-allowed",
                              background: respostaTexto.trim() ? CYN : "rgba(255,255,255,0.06)",
                              color: respostaTexto.trim() ? "#071529" : "#64748b" }}>
                            {aEnviarResposta ? "A enviar..." : "Enviar ↑"}
                          </button>
                          <button onClick={() => { setResponderNotif(null); setRespostaTexto(""); }}
                            style={{ padding:"10px 14px", borderRadius:12, border:"1px solid rgba(255,255,255,0.15)",
                              background:"transparent", color:TXT_MUT, fontSize:12, fontWeight:800, cursor:"pointer" }}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={e => { e.stopPropagation(); setResponderNotif(n.id); setRespostaTexto(""); }}
                        style={{ marginTop:8, background:`${CYN}12`, border:`1px solid ${CYN}40`, color:CYN,
                          borderRadius:10, padding:"6px 12px", fontSize:11, fontWeight:800, cursor:"pointer" }}>
                        ↩️ Responder à Teresa
                      </button>
                    )
                  )}
                </div>
                {/* Na Pré-visualização o ✕ fica inerte (não se mexe nas notificações reais do jovem). */}
                <button onClick={e => { e.stopPropagation(); if (!previewMode) onDeleteNotif && onDeleteNotif(n.id); }}
                  disabled={previewMode}
                  title={previewMode ? "Pré-visualização — não mexe nas notificações do jovem" : "Dispensar"}
                  style={{ background:"rgba(244,63,94,0.12)", border:"1px solid rgba(244,63,94,0.3)", color:"#f87171", fontSize:14, fontWeight:900, cursor: previewMode ? "not-allowed" : "pointer", flexShrink:0, lineHeight:1,
                    width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center",
                    ...(previewMode ? { pointerEvents:"auto", opacity:0.4 } : {}) }}>✕</button>
              </div>
            );
          })}
          {notifs.length > A_VISTA && (
            <button onClick={() => setVerTodas(v => !v)} style={{ background:"none", border:"none", color:"#2d3a6f", fontSize:12, fontWeight:800, cursor:"pointer", padding:"4px 0" }}>
              {verTodas ? "Ver menos ▴" : `Ver mais ${notifs.length - A_VISTA} ▾`}
            </button>
          )}
        </>
      ) : (
        <div style={{ fontSize:13, color:"#94a3b8" }}>Sem notificações novas.</div>
      )}
      <div style={{ borderTop:"1px solid rgba(45,58,111,0.18)", marginTop:14, paddingTop:14 }}>
        <div style={SL}>⭐ Destaques da semana</div>
        {destaquesXp.length > 0 ? (
          <div style={{ fontSize:16, fontWeight:800, lineHeight:1.8, color:"#94a3b8" }}>
            {destaquesXp.map((jovem, i) => (
              <span key={jovem.username}>
                <span style={{ color:jovem.color, fontWeight:900 }}>{jovem.name}</span>
                {i < destaquesXp.length - 2 && ", "}
                {i === destaquesXp.length - 2 && " e "}
              </span>
            ))}
            <span style={{ fontSize:18, marginLeft:6 }}>✨</span>
          </div>
        ) : (
          <div style={{ fontSize:13, color:"#94a3b8", fontStyle:"italic" }}>
            Esta semana ainda não temos destaques — vai lá ganhar XP! 🚀
          </div>
        )}
      </div>
    </div>
  );
}
