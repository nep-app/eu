import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../firebase.js";
import { YLW, CYN, Linkify } from "../../theme.jsx";
import { CHANNELS, GRUPOS_FORUM, grupoForum } from "../../data.js";
import { temaClaro } from "../../temaClaro.js";

// Posts da Teresa marcados como DESTAQUE em qualquer canal do fórum, mostrados
// no topo do Início — impossíveis de não ver. Há no máximo 1 por canal, com os
// Anúncios sempre primeiro. Cada jovem pode dispensar um destaque (fica guardado
// no aparelho), mas destaques NOVOS aparecem sempre.
// Os avisos compridos ou com imagem/vídeo aparecem encolhidos (miniatura + 2
// linhas + "Ler mais"), para caberem vários no ecrã sem se empurrarem.
const MAX_CURTO = 140; // até aqui (e sem média) mostra-se logo o texto todo
const ehComprido = a =>
  !!a.media || (a.medias || []).length > 0 || (a.text || "").length > MAX_CURTO || (a.text || "").split("\n").length > 3;

export default function HomeAvisos({ user, setTab, setForumCanal, previewMode, onVisiveis }) {
  const [porCanal, setPorCanal] = useState({}); // { canalId: [posts em destaque] }
  const chave = "avisosDispensados_" + (user?.username || "x");
  const [dispensados, setDispensados] = useState(() => {
    try { return JSON.parse(localStorage.getItem(chave) || "[]"); } catch { return []; }
  });

  const [abertos, setAbertos] = useState({}); // { postId: true } — os que estão em "Ler mais"
  const alternar = id => setAbertos(prev => ({ ...prev, [id]: !prev[id] }));

  useEffect(() => {
    // Na conta demo, os destaques vêm do fórum de demonstração (a fingir).
    const col = user?.isDemo ? "forum_demo" : "forum";
    const unsubs = CHANNELS.map(ch =>
      onSnapshot(query(collection(db, col, ch.id, "posts"), where("destaque", "==", true)), snap => {
        const posts = snap.docs.map(d => ({ id: d.id, canal: ch.id, ...d.data() }))
          .sort((a, b) => (b.ts || 0) - (a.ts || 0));
        setPorCanal(prev => ({ ...prev, [ch.id]: posts }));
      })
    );
    return () => unsubs.forEach(u => u());
  }, [user?.isDemo]);

  function dispensar(id) {
    const novo = [...dispensados, id];
    setDispensados(novo);
    try { localStorage.setItem(chave, JSON.stringify(novo)); } catch {}
  }

  function irAoForum(canal) {
    if (previewMode) return;
    setForumCanal && setForumCanal(canal);
    setTab && setTab("forum");
  }

  // Posts de teste (com target) aparecem só ao próprio; sem target = todos.
  const meu = user?.username;
  const visiveis = GRUPOS_FORUM.map(g => g.canais.flatMap(c => porCanal[c] || [])
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    // Fora dos Anúncios os jovens também publicam: só contam os posts da Teresa.
    .filter(a => g.adminOnly || a.username === "admin")
    .filter(a => !a.target || a.target === "all" || a.target === meu)
    .filter(a => !dispensados.includes(a.id))[0] // só o mais recente de cada canal
  ).filter(Boolean);
  // O «Para fazer» não repete uma pergunta que já esteja aqui. Ao dispensá-la no ✕,
  // volta a aparecer lá, para não se perder por responder.
  const ids = visiveis.map(a => a.id).join("|");
  useEffect(() => { onVisiveis && onVisiveis(ids ? ids.split("|") : []); }, [ids]);
  if (visiveis.length === 0) return null;

  // Tema claro precisa de texto escuro.
  const light = temaClaro(user);
  const c = light
    ? { bg: "#ead9a6", border: "1px solid rgba(122,80,32,0.35)",
        barBg: "rgba(122,80,32,0.12)", barBorder: "1px solid rgba(122,80,32,0.18)",
        label: "#6b4210", text: "#12162b", date: "#5a4a2a", x: "rgba(0,0,0,0.5)",
        btnBg: "rgba(45,58,111,0.12)", btnBorder: "1px solid rgba(45,58,111,0.35)", btnText: "#2d3a6f" }
    : { bg: "linear-gradient(150deg, rgba(255,196,61,0.14), rgba(255,79,163,0.10))", border: "1.5px solid rgba(255,196,61,0.55)",
        barBg: "rgba(255,196,61,0.16)", barBorder: "1px solid rgba(255,196,61,0.28)",
        label: YLW, text: "#f8fafc", date: "#94a3b8", x: "rgba(255,255,255,0.45)",
        btnBg: "rgba(50,199,255,0.14)", btnBorder: `1px solid ${CYN}45`, btnText: CYN };

  return (
    <div style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      {visiveis.map((a, i) => {
        const canal = grupoForum(a.canal);
        const video = !a.media && (a.medias || []).find(m => m.tipo === "video");
        const comprido  = ehComprido(a);
        const encolhido = comprido && !abertos[a.id];
        return (
        <div key={a.id} style={{
          position: "relative", borderRadius: 18, overflow: "hidden",
          background: c.bg, border: c.border,
          boxShadow: "0 6px 26px rgba(245,158,11,0.18), inset 0 1px 0 rgba(255,255,255,0.10)",
          animation: i === 0 ? "pulse-glow 2.6s ease-in-out infinite" : "none",
        }}>
          {/* barra de topo */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "9px 14px", background: c.barBg, borderBottom: c.barBorder }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18 }}>{canal.icon}</span>
              <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1.5, color: c.label, textTransform: "uppercase" }}>
                {canal.adminOnly ? "Aviso da Teresa" : `Teresa · ${canal.label}`}
              </span>
            </div>
            <button onClick={() => dispensar(a.id)} title="Dispensar" style={{
              background: "none", border: "none", color: c.x,
              fontSize: 16, cursor: "pointer", lineHeight: 1, padding: 2 }}>✕</button>
          </div>

          {/* corpo */}
          <div style={{ padding: "13px 15px 15px" }}>
            {encolhido ? (
              <div onClick={() => alternar(a.id)} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                {a.media && (
                  <img src={a.media} alt="" style={{ width: 58, height: 58, objectFit: "cover", objectPosition: "top", borderRadius: 12, flexShrink: 0 }} />
                )}
                {video && (
                  <div style={{ width: 58, height: 58, borderRadius: 12, flexShrink: 0, background: c.barBg,
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>🎬</div>
                )}
                <div style={{ flex: 1, minWidth: 0, fontSize: 14, color: c.text, lineHeight: 1.45, fontWeight: 600,
                  display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {(a.text || "").trim() || (video ? "Vídeo da Teresa" : "Imagem da Teresa")}
                </div>
              </div>
            ) : (
              <>
              {a.text && (
                <div style={{ fontSize: 14, color: c.text, lineHeight: 1.55, fontWeight: 600, whiteSpace: "pre-wrap" }}>
                  <Linkify>{a.text}</Linkify>
                </div>
              )}
              {a.media && (
                <img src={a.media} alt="" style={{ width: "100%", borderRadius: 12, marginTop: 10 }} />
              )}
              {video && (
                <video src={video.url} controls playsInline style={{ width: "100%", borderRadius: 12, marginTop: 10 }} />
              )}
              </>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: encolhido ? 8 : 12 }}>
              {comprido ? (
                <button onClick={() => alternar(a.id)} aria-expanded={!encolhido} style={{
                  background: "none", border: "none", color: c.label, padding: "5px 0",
                  fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                  {encolhido ? "Ler mais ▾" : "Ler menos ▴"}
                </button>
              ) : (
                <span style={{ fontSize: 10, color: c.date, fontWeight: 600 }}>{a.time || ""}</span>
              )}
              <button onClick={() => irAoForum(a.canal)} style={{
                background: c.btnBg, border: c.btnBorder, color: c.btnText,
                borderRadius: 20, padding: "5px 14px", fontSize: 11, fontWeight: 900, cursor: "pointer" }}>
                {a.pergunta && !a.fechada && !(a.respostas || {})[meu] ? "Responder →" : "Ver no fórum →"}
              </button>
            </div>
          </div>
        </div>
        );
      })}
    </div>
  );
}
