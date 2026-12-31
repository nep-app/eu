import React, { useState, useRef } from 'react';
import { doc, updateDoc, addDoc, collection, arrayUnion, arrayRemove, deleteField, increment } from "firebase/firestore";
import { ref as sRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage, notifyAdmin } from "../../firebase.js";
import { CYN, INP, TXT_MUT, Linkify } from "../../theme.jsx";
import { nowFull, FORMATOS_PERGUNTA, grupoForum } from "../../data.js";
import { aviso } from "../../aviso.jsx";

// Pergunta aberta dentro de um post do fórum: cada um responde (uma resposta
// por pessoa, editável), todos veem as respostas uns dos outros e podem dar ❤️
// e comentar cada resposta. Guardado no próprio post: respostas.{username}.
//
// `user` = { username, realName, color }. O admin vê tudo e comenta, mas não
// responde (a pergunta é dele).
export default function ForumPergunta({ post, user, canal, forumCollection = "forum" }) {
  const [texto, setTexto] = useState("");
  const [editar, setEditar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  // Formatos permitidos nesta pergunta (o admin escolhe ao criá-la).
  // Perguntas antigas não têm o campo — ficam em texto, como sempre foram.
  const formatos = (post.formatos && post.formatos.length) ? post.formatos : ["texto"];
  const [aba, setAba] = useState(formatos[0]);
  const [palavras, setPalavras] = useState(["", "", ""]);
  const [estrelas, setEstrelas] = useState(0);
  const [ficheiro, setFicheiro] = useState(null);     // áudio gravado ou foto/vídeo escolhido
  const [previewURL, setPreviewURL] = useState(null);
  const [aGravar, setAGravar] = useState(false);
  const gravadorRef = useRef(null);
  const pedacosRef = useRef([]);
  const [comentarAberto, setComentarAberto] = useState(null); // username da resposta
  const [textoComentario, setTextoComentario] = useState("");

  const ref = doc(db, forumCollection, canal, "posts", post.id);
  const ehAdmin = user.username === "admin";
  const ehDemo = forumCollection === "forum_demo";
  const respostas = Object.values(post.respostas || {}).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const minha = (post.respostas || {})[user.username];
  // "Só vê depois de responder" — o admin vê sempre tudo.
  const escondidas = post.ocultarAteResponder && !minha && !ehAdmin;

  async function comecarGravacao() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const grav = new MediaRecorder(stream);
      gravadorRef.current = grav;
      pedacosRef.current = [];
      grav.ondataavailable = e => { if (e.data.size > 0) pedacosRef.current.push(e.data); };
      grav.onstop = () => {
        const blob = new Blob(pedacosRef.current, { type: "audio/webm" });
        setPreviewURL(URL.createObjectURL(blob));
        setFicheiro(new File([blob], `voz_${Date.now()}.webm`, { type: "audio/webm" }));
      };
      grav.start();
      setAGravar(true);
    } catch {
      aviso("Não consegui aceder ao microfone. Dá permissão ao browser e tenta outra vez.");
    }
  }

  function pararGravacao() {
    const grav = gravadorRef.current;
    if (!grav) return;
    grav.stop();
    setAGravar(false);
    grav.stream.getTracks().forEach(t => t.stop());
  }

  function limparCampos() {
    setTexto(""); setPalavras(["", "", ""]); setEstrelas(0);
    setFicheiro(null); setPreviewURL(null); setAba(formatos[0]);
  }

  // O que vai ser gravado, conforme o formato escolhido.
  function conteudoDaResposta() {
    if (aba === "3palavras") return { text: palavras.map(p => p.trim()).filter(Boolean).join(", "), palavras: palavras.map(p => p.trim()) };
    if (aba === "rating")    return { text: estrelas ? `${estrelas} ⭐` : "", estrelas };
    return { text: texto.trim() };
  }

  async function enviarResposta() {
    const corpo = conteudoDaResposta();
    const temMedia = !!ficheiro;
    // Voz e foto/vídeo valem por si (a legenda da foto é opcional); os outros
    // formatos precisam de conteúdo.
    if (!podeEnviar || aEnviar) return;
    setAEnviar(true);
    try {
      // Áudio e foto/vídeo vão para o Storage, na pasta do fórum.
      let media = null, mediaTipo = null;
      if (temMedia) {
        const destino = sRef(storage, `forum/respostas/${user.username}/${Date.now()}_${ficheiro.name}`);
        await uploadBytes(destino, ficheiro);
        media = await getDownloadURL(destino);
        mediaTipo = ficheiro.type.startsWith("video/") ? "video" : ficheiro.type.startsWith("audio/") ? "audio" : "image";
      }
      const dados = {
        text: corpo.text, tipo: temMedia ? mediaTipo : mantemMedia ? minha.tipo : aba,
        ...(corpo.palavras ? { palavras: corpo.palavras } : {}),
        ...(corpo.estrelas ? { estrelas: corpo.estrelas } : {}),
        ...(media ? { media } : {}),
      };
      if (minha) {
        // Editar: substitui o conteúdo — mantém os ❤️ e os comentários.
        await updateDoc(ref, {
          [`respostas.${user.username}.text`]:  dados.text,
          [`respostas.${user.username}.tipo`]:  dados.tipo,
          [`respostas.${user.username}.palavras`]: dados.palavras || deleteField(),
          [`respostas.${user.username}.estrelas`]: dados.estrelas || deleteField(),
          ...(media ? { [`respostas.${user.username}.media`]: media } : {}),
          [`respostas.${user.username}.time`]: nowFull() + " (editado)",
        });
      } else {
        await updateDoc(ref, { [`respostas.${user.username}`]: {
          username: user.username, user: user.realName, color: user.color,
          ...dados, ts: Date.now(), time: nowFull(), likedBy: [], comentarios: [],
        } });
        if (!ehDemo) {
          await updateDoc(doc(db, "userData", user.username), {
            weekXp: increment(5),
            history: arrayUnion({ date: nowFull(), action: "Respondeu no Fórum", ts: Date.now(), xp: 5 }),
          }).catch(() => {});
          // Posts de teste (só para a Teresa) não avisam a admin.
          if (!post.target) {
            await notifyAdmin({
              tipo: "FORUM_COMENTARIO", jovem: user.username,
              texto: `${user.realName} respondeu à tua pergunta no fórum (${grupoForum(canal)?.label || canal})`,
              ts: Date.now(), lida: false,
            });
          }
        }
      }
      limparCampos(); setEditar(false);
    } catch (e) {
      aviso("Não foi possível enviar: " + (e?.message || e));
    } finally {
      setAEnviar(false);
    }
  }

  async function apagarMinha() {
    if (!window.confirm("Apagar a tua resposta? (os comentários a ela também desaparecem)")) return;
    await updateDoc(ref, { [`respostas.${user.username}`]: deleteField() });
  }

  async function gostar(r) {
    const jaGostei = (r.likedBy || []).includes(user.username);
    await updateDoc(ref, { [`respostas.${r.username}.likedBy`]: jaGostei ? arrayRemove(user.username) : arrayUnion(user.username) });
  }

  async function comentar(r) {
    const t = textoComentario.trim();
    if (!t) return;
    await updateDoc(ref, { [`respostas.${r.username}.comentarios`]: arrayUnion({
      id: "C_" + Date.now(), username: user.username, user: user.realName, color: user.color,
      text: t, ts: Date.now(), time: nowFull(),
    }) });
    setTextoComentario("");
    // Avisa quem respondeu (não se avisa a si próprio; a demo não avisa ninguém).
    if (!ehDemo && r.username !== user.username) {
      await addDoc(collection(db, "notifications", r.username, "items"), {
        from: user.username, text: `💬 ${user.realName} comentou a tua resposta no fórum`,
        date: nowFull(), read: false, canal, ts: Date.now(), push: true,
        sobre: (r.text || "").substring(0, 80),
      }).catch(() => {});
    }
  }

  async function apagarComentario(r, c) {
    if (!window.confirm("Apagar este comentário?")) return;
    await updateDoc(ref, { [`respostas.${r.username}.comentarios`]: arrayRemove(c) });
  }

  // Ao editar uma resposta com foto/vídeo, a que já lá está fica se não se
  // escolher outra — dá para mudar só a legenda.
  const mantemMedia = !!(editar && aba === "media" && !ficheiro && minha?.media && ["image", "video"].includes(minha.tipo));
  // No separador da foto, a legenda sozinha não chega: tem de haver foto/vídeo.
  const podeEnviar = aba === "media" ? !!(ficheiro || mantemMedia) : !!(conteudoDaResposta().text || ficheiro);

  return (
    <div style={{ marginTop:12, padding:"12px 12px 4px", borderRadius:14, background:"rgba(50,199,255,0.06)", border:`1px solid ${CYN}30` }}>
      <div style={{ fontSize:10, fontWeight:900, letterSpacing:1.5, color:CYN, marginBottom:8 }}>
        ❓ PERGUNTA ABERTA · {respostas.length} {respostas.length === 1 ? "RESPOSTA" : "RESPOSTAS"}
      </div>

      {/* A minha resposta (o admin não responde à própria pergunta) */}
      {!ehAdmin && (!minha || editar) && (
        <div style={{ marginBottom:12 }}>
          {/* Só há escolha quando o admin permitiu mais do que um formato. */}
          {formatos.length > 1 && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginBottom:8 }}>
              {formatos.map(f => {
                const lbl = (FORMATOS_PERGUNTA.find(x => x[0] === f) || [f, f])[1];
                const on = aba === f;
                return (
                  <button key={f} onClick={() => { setAba(f); setFicheiro(null); setPreviewURL(null); }} style={{
                    fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"5px 10px",
                    border: on ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.1)",
                    background: on ? "rgba(50,199,255,0.16)" : "rgba(255,255,255,0.03)",
                    color: on ? CYN : TXT_MUT,
                  }}>{lbl}</button>
                );
              })}
            </div>
          )}

          {aba === "texto" && (
            <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={3}
              placeholder={minha ? "Edita a tua resposta…" : "Escreve a tua resposta… todos vão poder ler e comentar."}
              style={{ ...INP, width:"100%", resize:"vertical", marginBottom:6, fontSize:13 }} />
          )}

          {aba === "3palavras" && (
            <div style={{ display:"flex", gap:6, marginBottom:6 }}>
              {palavras.map((pal, i) => (
                <input key={i} value={pal} maxLength={20}
                  onChange={e => { const n = [...palavras]; n[i] = e.target.value; setPalavras(n); }}
                  placeholder={`${i + 1}ª`}
                  style={{ ...INP, flex:1, minWidth:0, marginBottom:0, textAlign:"center", fontSize:13 }} />
              ))}
            </div>
          )}

          {aba === "rating" && (
            <div style={{ display:"flex", gap:6, marginBottom:8 }}>
              {[1,2,3,4,5].map(n => (
                <button key={n} onClick={() => setEstrelas(n)} style={{
                  flex:1, padding:"10px 0", borderRadius:10, border:"none", cursor:"pointer",
                  fontWeight:900, fontSize:14,
                  background: estrelas >= n ? CYN : "rgba(255,255,255,0.05)",
                  color: estrelas >= n ? "#0f172a" : "rgba(255,255,255,0.3)",
                }}>{n}</button>
              ))}
            </div>
          )}

          {aba === "audio" && (
            <div style={{ marginBottom:8 }}>
              <button onClick={aGravar ? pararGravacao : comecarGravacao} style={{
                width:"100%", padding:"12px", borderRadius:12, border:"none", cursor:"pointer",
                fontWeight:900, fontSize:13,
                background: aGravar ? "#f43f5e" : "rgba(50,199,255,0.16)",
                color: aGravar ? "#fff" : CYN,
              }}>
                {aGravar ? "⏹️ Parar de gravar" : previewURL ? "🎤 Gravar outra vez" : "🎤 Gravar a tua resposta"}
              </button>
              {previewURL && <audio src={previewURL} controls style={{ width:"100%", marginTop:8 }} />}
            </div>
          )}

          {aba === "media" && (
            <div style={{ marginBottom:8 }}>
              <input type="file" accept="image/*,video/*"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setFicheiro(f); setPreviewURL(URL.createObjectURL(f));
                }}
                style={{ fontSize:12, color:TXT_MUT }} />
              {previewURL && ficheiro && !ficheiro.type.startsWith("video/") && (
                <img src={previewURL} alt="" style={{ width:"100%", borderRadius:12, marginTop:8 }} />
              )}
              {previewURL && ficheiro && ficheiro.type.startsWith("video/") && (
                <video src={previewURL} controls style={{ width:"100%", borderRadius:12, marginTop:8 }} />
              )}
              {mantemMedia && (
                <div style={{ fontSize:11, color:TXT_MUT, marginTop:6 }}>Se não escolheres outra, fica a que já enviaste.</div>
              )}
              <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={2}
                placeholder="Escreve uma legenda (opcional)…"
                style={{ ...INP, width:"100%", resize:"vertical", marginTop:8, marginBottom:0, fontSize:13 }} />
            </div>
          )}

          <div style={{ display:"flex", gap:8 }}>
            <button onClick={enviarResposta} disabled={!podeEnviar || aEnviar} style={{
              background: podeEnviar ? CYN : "rgba(255,255,255,0.08)", border:"none", borderRadius:10, padding:"8px 16px",
              fontWeight:900, fontSize:12, cursor: podeEnviar ? "pointer" : "default", color: podeEnviar ? "#0f172a" : TXT_MUT }}>
              {aEnviar ? "A enviar…" : minha ? "Guardar" : "Responder"}
            </button>
            {editar && <button onClick={() => { setEditar(false); limparCampos(); }} style={{ background:"none", border:"1px solid rgba(255,255,255,0.15)", borderRadius:10, padding:"8px 14px", fontSize:12, color:TXT_MUT, cursor:"pointer" }}>Cancelar</button>}
          </div>
        </div>
      )}

      {escondidas ? (
        <div style={{ fontSize:12, color:TXT_MUT, padding:"6px 2px 10px", lineHeight:1.5 }}>
          🙈 Responde primeiro para veres o que os outros disseram{respostas.length ? ` (já ${respostas.length === 1 ? "respondeu 1 pessoa" : `responderam ${respostas.length}`})` : ""}.
        </div>
      ) : respostas.length === 0 ? (
        <div style={{ fontSize:12, color:TXT_MUT, padding:"2px 2px 10px" }}>Ainda ninguém respondeu.</div>
      ) : respostas.map(r => {
        const gosteiEu = (r.likedBy || []).includes(user.username);
        const coms = r.comentarios || [];
        const aberto = comentarAberto === r.username;
        const minhaEsta = r.username === user.username;
        return (
          <div key={r.username} style={{ marginBottom:10, padding:"10px 12px", borderRadius:12, background:"rgba(0,0,0,0.18)", border: minhaEsta ? `1px solid ${CYN}40` : "1px solid rgba(255,255,255,0.05)" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4, gap:8 }}>
              <span style={{ fontSize:12, fontWeight:800, color:r.color }}>{r.user}{minhaEsta ? " (tu)" : ""}</span>
              <span style={{ fontSize:10, color:TXT_MUT, flexShrink:0 }}>{r.time}</span>
            </div>
            {r.tipo === "3palavras" && r.palavras ? (
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, margin:"2px 0" }}>
                {r.palavras.filter(Boolean).map((pal, i) => (
                  <span key={i} style={{ fontSize:12, fontWeight:800, color:CYN, background:"rgba(50,199,255,0.12)", border:`1px solid ${CYN}35`, borderRadius:8, padding:"3px 9px" }}>{pal}</span>
                ))}
              </div>
            ) : r.tipo === "rating" && r.estrelas ? (
              <div style={{ display:"flex", alignItems:"center", gap:8, margin:"2px 0" }}>
                <span style={{ fontSize:22, fontWeight:900, color:CYN }}>{r.estrelas}</span>
                <span style={{ fontSize:11, color:TXT_MUT }}>em 5</span>
              </div>
            ) : r.text ? (
              <div style={{ fontSize:13, color:"#e2e8f0", lineHeight:1.55, whiteSpace:"pre-wrap" }}><Linkify>{r.text}</Linkify></div>
            ) : null}
            {r.media && r.tipo === "audio"  && <audio src={r.media} controls style={{ width:"100%", marginTop:6 }} />}
            {r.media && r.tipo === "video"  && <video src={r.media} controls style={{ width:"100%", borderRadius:10, marginTop:6 }} />}
            {r.media && r.tipo === "image"  && <img src={r.media} alt="" style={{ width:"100%", borderRadius:10, marginTop:6 }} />}
            <div style={{ display:"flex", alignItems:"center", gap:12, marginTop:6, flexWrap:"wrap" }}>
              <button onClick={() => gostar(r)} style={{ background:"none", border:"none", padding:0, cursor:"pointer", fontSize:12, color: gosteiEu ? "#f43f5e" : TXT_MUT }}>
                ❤️ {(r.likedBy || []).length || ""}
              </button>
              <button onClick={() => { setComentarAberto(aberto ? null : r.username); setTextoComentario(""); }} style={{ background:"none", border:"none", padding:0, cursor:"pointer", fontSize:11, fontWeight:700, color: aberto ? CYN : TXT_MUT }}>
                💬 {coms.length ? `${coms.length} ` : ""}Comentar
              </button>
              {minhaEsta && !editar && (
                <>
                  <button onClick={() => {
                    setEditar(true);
                    // Foto e vídeo gravam-se como "image"/"video", mas o separador é "media".
                    const ehFoto = r.tipo === "image" || r.tipo === "video";
                    const separador = ehFoto ? "media" : r.tipo;
                    setAba(formatos.includes(separador) ? separador : formatos[0]);
                    setTexto(r.tipo === "texto" || !r.tipo || ehFoto ? (r.text || "") : "");
                    setPalavras(r.palavras && r.palavras.length === 3 ? r.palavras : ["", "", ""]);
                    setEstrelas(r.estrelas || 0);
                    setFicheiro(null); setPreviewURL(null);
                  }} style={{ background:"none", border:"none", padding:0, cursor:"pointer", fontSize:11, color:TXT_MUT }}>✏️ Editar</button>
                  <button onClick={apagarMinha} style={{ background:"none", border:"none", padding:0, cursor:"pointer", fontSize:11, color:"#f43f5e" }}>🗑️</button>
                </>
              )}
            </div>

            {(coms.length > 0 || aberto) && (
              <div style={{ marginTop:8, paddingLeft:10, borderLeft:"2px solid rgba(255,255,255,0.07)" }}>
                {coms.map(c => (
                  <div key={c.id} style={{ marginBottom:6 }}>
                    <span style={{ fontSize:11, fontWeight:800, color:c.color }}>{c.user}</span>
                    <span style={{ fontSize:10, color:TXT_MUT }}> · {c.time}</span>
                    {(c.username === user.username || ehAdmin) && (
                      <button onClick={() => apagarComentario(r, c)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:10, color:"#f43f5e", marginLeft:4 }}>🗑️</button>
                    )}
                    <div style={{ fontSize:12, color:"#cbd5e1", lineHeight:1.45 }}><Linkify>{c.text}</Linkify></div>
                  </div>
                ))}
                {aberto && (
                  <div style={{ display:"flex", gap:6, marginTop:4 }}>
                    <input value={textoComentario} onChange={e => setTextoComentario(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); comentar(r); } }}
                      placeholder={`Comenta a resposta de ${r.user}…`}
                      style={{ ...INP, flex:1, marginBottom:0, padding:"8px 12px", fontSize:12 }} />
                    <button onClick={() => comentar(r)} style={{ background:CYN, border:"none", borderRadius:10, padding:"0 12px", fontWeight:900, cursor:"pointer", color:"#0f172a" }}>↑</button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
