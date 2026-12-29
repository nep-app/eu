import React, { useState, useEffect, useRef } from "react";
import { collection, onSnapshot, doc, updateDoc, deleteDoc, addDoc, getDocs, setDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../../firebase.js";
import { CARD, SL, CYN, PNK, INP } from "../../theme.jsx";
import { nowLabel, nowFull, CHANNELS, JEEP_LIST, JEEP_ATIVOS, FORUM_REACTIONS, ALLOWED_USERNAMES, ALLOWED_ATIVOS, FORMATOS_PERGUNTA } from "../../data.js";
import { notificarMencoes, detetarMencao, inserirMencao, candidatosMencao } from "../../forumMencoes.js";
import MencaoLista from "../forum/MencaoLista.jsx";
import ForumPergunta from "../forum/ForumPergunta.jsx";
import Agendador from "./Agendador.jsx";
import { aviso } from "../../aviso.jsx";

export default function AdminMural({ only = null }) {
  // `only` = "forum" ou "recursos": mostra só essa parte e esconde o switcher
  // (usado para separar Fórum e Recursos em abas diferentes do admin).
  const [subtab, setSubtab] = useState(only || "forum");

  // ── FORUM ──
  const [channel, setChannel] = useState("anuncios");
  const [posts, setPosts] = useState([]);
  const [fPost, setFPost] = useState("");
  const [mediaFiles, setMediaFiles] = useState([]); // várias imagens + no máx. 1 vídeo
  const [isUploading, setIsUploading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [replyTxt, setReplyTxt] = useState("");
  const [whoOpen, setWhoOpen] = useState(null);
  const [notificarForum, setNotificarForum] = useState(true);
  const [pushForumPost,  setPushForumPost]  = useState(false);
  const [fTarget, setFTarget] = useState("all"); // "all" ou "teresa" (post de teste)
  const [fDestaque, setFDestaque] = useState(false); // aparecer em destaque no Início
  const [fPergunta, setFPergunta] = useState(false); // pergunta aberta: todos respondem e veem as respostas
  const [fOcultar,  setFOcultar]  = useState(false); // só veem as respostas dos outros depois de responder
  // Como é que eles podem responder a esta pergunta. Um só formato = ficam
  // obrigados a esse (ex.: só por voz). Vários = escolhem entre eles.
  const [fFormatos, setFFormatos] = useState(["texto"]);
  const [mencaoDropdown, setMencaoDropdown] = useState(false);
  const [mencaoFiltro,   setMencaoFiltro]   = useState("");
  const [mencaoStart,    setMencaoStart]    = useState(0);
  // Dropdown de @menções na caixa de RESPOSTA (o de cima é o da publicação)
  const [rMencaoAberta, setRMencaoAberta] = useState(false);
  const [rMencaoFiltro, setRMencaoFiltro] = useState("");
  const [rMencaoStart,  setRMencaoStart]  = useState(0);
  const replyRef = useRef(null);
  const fPostRef = useRef(null);

  // ── RECURSOS ──
  const [recursos, setRecursos] = useState([]);
  // Arcade EDUCA+: acesso por jogo (jogos[1..4]) + lista antiga `users` (4 jogos).
  const [arcadeCfg, setArcadeCfg] = useState({ users: [], jogos: {} });
  useEffect(() => {
    return onSnapshot(doc(db, "config", "arcade"), s => {
      const d = s.exists() ? s.data() : {};
      setArcadeCfg({ users: d.users || [], jogos: d.jogos || {} });
    });
  }, []);
  async function toggleArcadeJogo(n, username) {
    const atual = arcadeCfg.jogos?.[n] || [];
    const nova = atual.includes(username) ? atual.filter(u => u !== username) : [...atual, username];
    await setDoc(doc(db, "config", "arcade"), { jogos: { ...(arcadeCfg.jogos || {}), [n]: nova } }, { merge: true });
  }
  async function limparAcessoTotalArcade() {
    await setDoc(doc(db, "config", "arcade"), { users: [] }, { merge: true });
  }
  const [rTitulo, setRTitulo] = useState("");
  const [rIcone, setRIcone] = useState("📄");
  const [rUrl, setRUrl] = useState("");
  const [rDesc, setRDesc] = useState("");
  const [rFile, setRFile] = useState(null);      // ficheiro a carregar (PDF, etc.)
  const [rTarget, setRTarget] = useState("all"); // "all" ou username de um jovem
  const [rCategoria, setRCategoria] = useState("guia"); // secção onde aparece: jogo/guia/site/doc
  const [notificarRecurso, setNotificarRecurso] = useState(true);
  const [pushRecurso,      setPushRecurso]      = useState(false);
  const [enviandoR, setEnviandoR] = useState(false);
  const [editandoR, setEditandoR] = useState(null);
  const [editRDraft, setEditRDraft] = useState({});

  useEffect(() => {
    return onSnapshot(collection(db, "forum", channel, "posts"), snap =>
      setPosts(snap.docs.map(d => ({ id:d.id, ...d.data() })))
    );
  }, [channel]);

  useEffect(() => {
    return onSnapshot(collection(db, "recursos"), snap =>
      setRecursos(snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a,b) => (b.ts||0)-(a.ts||0)))
    );
  }, []);

  // soPush=true → serve só para disparar a push; NÃO aparece na lista de
  // notificações do Início (usado quando o aviso já está em destaque no topo).
  async function notificarTodos(texto, canal = null, push = false, soPush = false) {
    await Promise.all(
      ALLOWED_ATIVOS
        .filter(u => u !== "ricardo")
        .map(u => addDoc(collection(db, "notifications", u, "items"), {
          from:"teresa", text:texto, date:nowFull(), read:false, ts:Date.now(), push,
          ...(canal ? { canal } : {}),
          ...(soPush ? { soPush: true } : {}),
        }))
    );
  }

  const mencaoCandidatos = JEEP_ATIVOS
    .filter(j => j.username !== "demo" && j.username !== "ricardo")
    .filter(j => !mencaoFiltro || j.username.toLowerCase().includes(mencaoFiltro) || j.name.toLowerCase().includes(mencaoFiltro))
    .slice(0, 5);

  function handleFPostChange(e) {
    const val = e.target.value;
    setFPost(val);
    const cursor = e.target.selectionStart;
    const antes = val.substring(0, cursor);
    const match = antes.match(/@(\w*)$/);
    if (match) {
      setMencaoDropdown(true);
      setMencaoFiltro(match[1].toLowerCase());
      setMencaoStart(cursor - match[0].length);
    } else {
      setMencaoDropdown(false);
    }
  }

  function selecionarMencao(username) {
    const antes = fPost.substring(0, mencaoStart);
    const depois = fPost.substring(mencaoStart).replace(/^@\w*/, "");
    const novo = antes + "@" + username + " " + depois;
    setFPost(novo);
    setMencaoDropdown(false);
    setTimeout(() => {
      if (fPostRef.current) {
        const pos = mencaoStart + username.length + 2;
        fPostRef.current.focus();
        fPostRef.current.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  // Só 1 destaque por canal: tira-o aos outros posts deste canal. Um post de
  // teste só substitui outro de teste — nunca tira o destaque que todos veem.
  async function limparOutrosDestaques(exceptId, target = "all") {
    const outros = posts.filter(p => p.destaque && p.id !== exceptId && (p.target || "all") === target);
    await Promise.all(outros.map(p => updateDoc(doc(db, "forum", channel, "posts", p.id), { destaque: false })));
  }

  // Liga/desliga o destaque de um post; ao ligar, substitui o anterior do canal.
  async function alternarDestaque(p) {
    const novo = !p.destaque;
    await updateDoc(doc(db, "forum", channel, "posts", p.id), { destaque: novo });
    if (novo) await limparOutrosDestaques(p.id, p.target || "all");
  }

  // Limpa da lista de notificações de todos os jovens as entradas de ANÚNCIOS
  // ("Teresa publicou em Anúncios…"). Não mexe nos posts nem nas menções.
  async function limparNotificacoesAnuncios() {
    if (!window.confirm("Limpar as notificações de anúncios antigas da lista de todos os jovens?\n\nNão apaga os posts do fórum nem os avisos em destaque — só as entradas \"Teresa publicou em Anúncios…\" na lista de notificações.")) return;
    let total = 0;
    for (const u of ALLOWED_USERNAMES.filter(x => x !== "ricardo")) {
      const snap = await getDocs(collection(db, "notifications", u, "items"));
      const alvos = snap.docs.filter(d => {
        const n = d.data();
        return !n.mencao && (n.canal === "anuncios" || (n.text && n.text.includes("em Anúncios")));
      });
      await Promise.all(alvos.map(d => deleteDoc(doc(db, "notifications", u, "items", d.id))));
      total += alvos.length;
    }
    aviso(`${total} notificação(ões) de anúncios apagada(s) da lista dos jovens. ✓`);
  }

  // Move os posts antigos do canal "backstage" para "monitor" (Super Monitores).
  // Mantém autor, reações e comentários. Pode correr uma vez — depois o
  // backstage fica vazio. Os posts nunca se perdem (só mudam de canal).
  async function importarBackstage() {
    if (!window.confirm("Importar todos os posts antigos do Backstage para o Super Monitores?\n\nOs posts passam para este canal (mantêm autor, reações e comentários). É seguro — não se perde nada.")) return;
    const snap = await getDocs(collection(db, "forum", "backstage", "posts"));
    if (snap.empty) { aviso("Não há posts no Backstage para importar (ou já foram todos importados)."); return; }
    let n = 0;
    for (const d of snap.docs) {
      const dados = d.data();
      await addDoc(collection(db, "forum", "monitor", "posts"), dados);
      await deleteDoc(doc(db, "forum", "backstage", "posts", d.id));
      n++;
    }
    aviso(`${n} post(s) importado(s) do Backstage para o Super Monitores. ✓`);
  }

  function adicionarFicheirosAdmin(e) {
    const escolhidos = Array.from(e.target.files || []);
    e.target.value = "";
    setMediaFiles(prev => {
      const imagens = escolhidos.filter(f => f.type.startsWith("image/"));
      const videos  = escolhidos.filter(f => f.type.startsWith("video/"));
      const jaTemVideo = prev.some(f => f.type.startsWith("video/"));
      let novos = [...prev, ...imagens];
      if (videos.length > 0) {
        if (jaTemVideo) aviso("Só é permitido 1 vídeo por publicação.");
        else { novos.push(videos[0]); if (videos.length > 1) aviso("Só entra 1 vídeo — fica o primeiro."); }
      }
      return novos;
    });
  }
  function removerFicheiroAdmin(idx) {
    setMediaFiles(prev => prev.filter((_, i) => i !== idx));
  }

  // ── PUBLICAR POST ──
  async function postForum() {
    if (!fPost.trim() && mediaFiles.length === 0) return;
    if (fPergunta && !fPost.trim()) { aviso("Escreve a pergunta!"); return; }
    setIsUploading(true);
    let medias = [];
    try {
      for (let i = 0; i < mediaFiles.length; i++) {
        const f = mediaFiles[i];
        const fileRef = ref(storage, "forum/" + Date.now() + "_" + i + "_" + f.name);
        await uploadBytes(fileRef, f);
        const url = await getDownloadURL(fileRef);
        medias.push({ url, tipo: f.type.startsWith("video/") ? "video" : "image" });
      }
      const docRef = await addDoc(collection(db, "forum", channel, "posts"), {
        user:"Teresa (GO)", username:"admin", color:"#22d3ee",
        text:fPost, media: medias.find(m => m.tipo === "image")?.url || null, medias, time:nowFull(), ts:Date.now(),
        ...(fTarget !== "all" ? { target: fTarget } : {}),
        ...(fDestaque ? { destaque: true } : {}),
        ...(fPergunta ? { pergunta: true, respostas: {}, formatos: fFormatos.length ? fFormatos : ["texto"], ...(fOcultar ? { ocultarAteResponder: true } : {}) } : {}),
        reactions:{ heart:0, fire:0, clap:0, think:0 }, reactedBy:{}, replies:[]
      });
      if (fDestaque) await limparOutrosDestaques(docRef.id, fTarget);
      // Notificações (só para posts "para todos"; posts de teste não notificam).
      if (fPost.trim() && fTarget === "all") {
        const ch = CHANNELS.find(c => c.id === channel);
        const preview = fPost.trim().substring(0, 80);
        const label = ch?.label || channel;
        const texto = fPergunta
          ? `${ch?.icon || "🌐"} Teresa fez uma pergunta em ${label}: "${preview}${fPost.length > 80 ? "…" : ""}" — vai responder!`
          : `${ch?.icon || "🌐"} Teresa publicou em ${label}: "${preview}${fPost.length > 80 ? "…" : ""}"`;
        if (fDestaque) {
          // Já aparece em DESTAQUE no Início → não enche a lista de notificações.
          // Só dispara push, se selecionado (não vai para o feed: soPush=true).
          if (pushForumPost) await notificarTodos(
            ch?.adminOnly ? `📢 Novo aviso da Teresa no Início!` : `${ch?.icon || "🌐"} Teresa destacou um post de ${label} no Início!`,
            channel, true, true);
        } else if (notificarForum) {
          await notificarTodos(texto, channel, pushForumPost);
        }
      }
      // @menções → ação pendente (com push)
      const chInfo = CHANNELS.find(c => c.id === channel);
      await notificarMencoes({
        texto: fPost,
        autorUsername: "admin",
        autorNome: "Teresa",
        canal: channel,
        canalLabel: chInfo?.label || channel,
        postId: docRef.id,
        // "avisar todos" já é a checkbox aqui em cima — não duplicar com @todos.
        permitirTodos: false,
      });
      setFPost(""); setMediaFiles([]); setMencaoDropdown(false); setPushForumPost(false); setFTarget("all"); setFDestaque(false); setFPergunta(false); setFOcultar(false);
    } catch(e) { aviso("Erro: " + e.message); }
    setIsUploading(false);
  }

  async function reagirPost(pid, reactionId) {
    const p = posts.find(x => x.id === pid);
    if (!p) return;
    const rcts = { ...p.reactions };
    const rBy  = { ...p.reactedBy };
    const users = rBy[reactionId] || [];
    if (users.includes("admin")) {
      rcts[reactionId] = Math.max(0, (rcts[reactionId] || 1) - 1);
      rBy[reactionId]  = users.filter(u => u !== "admin");
    } else {
      rcts[reactionId] = (rcts[reactionId] || 0) + 1;
      rBy[reactionId]  = [...users, "admin"];
    }
    await updateDoc(doc(db, "forum", channel, "posts", pid), { reactions: rcts, reactedBy: rBy });
  }

  async function deleteForumPost(pid) {
    if (window.confirm("Apagar este post e todos os seus comentários?"))
      await deleteDoc(doc(db, "forum", channel, "posts", pid));
  }

  // Editar o texto de um post (usado para os posts do próprio admin).
  const [editandoPost, setEditandoPost] = useState(null);
  const [editPostText, setEditPostText] = useState("");
  async function guardarEdicaoPost(pid) {
    await updateDoc(doc(db, "forum", channel, "posts", pid), { text: editPostText.trim(), editado: true });
    setEditandoPost(null);
  }

  async function sendReply(pid) {
    if (!replyTxt.trim()) return;
    const cur = posts.find(p => p.id === pid);
    if (!cur) return;
    await updateDoc(doc(db, "forum", channel, "posts", pid), {
      replies:[...cur.replies, { id:"R_"+Date.now(), user:"Teresa (GO)", username:"admin", color:"#22d3ee", text:replyTxt, time:nowFull() }]
    });
    // Avisar o autor (se for jovem) que a Teresa respondeu — com push.
    if (cur.username && cur.username !== "admin" && cur.username !== "demo" && ALLOWED_USERNAMES.includes(cur.username)) {
      const ch = CHANNELS.find(c => c.id === channel);
      await addDoc(collection(db, "notifications", cur.username, "items"), {
        from: "admin",
        text: `🔔 Teresa respondeu à tua partilha em ${ch?.label || channel}`,
        date: nowFull(), read: false, ts: Date.now(), canal: channel, push: true,
      });
    }
    // @menções dentro da resposta da Teresa (o autor do post já foi avisado).
    await notificarMencoes({
      texto: replyTxt,
      autorUsername: "admin",
      autorNome: "Teresa",
      canal: channel,
      canalLabel: (CHANNELS.find(c => c.id === channel) || {}).label || channel,
      postId: pid,
      emComentario: true,
      excluir: [cur.username],
    });
    setReplyTxt(""); setReplyTo(null);
  }

  const rCandidatos = rMencaoAberta ? candidatosMencao(rMencaoFiltro, "admin") : [];

  function handleReplyTxt(e) {
    setReplyTxt(e.target.value);
    const m = detetarMencao(e.target.value, e.target.selectionStart);
    setRMencaoAberta(m.ativa); setRMencaoFiltro(m.filtro); setRMencaoStart(m.start);
  }

  function escolherMencaoReply(username) {
    const { texto, pos } = inserirMencao(replyTxt, rMencaoStart, username);
    setReplyTxt(texto);
    setRMencaoAberta(false);
    setTimeout(() => {
      replyRef.current?.focus();
      replyRef.current?.setSelectionRange(pos, pos);
    }, 0);
  }

  async function reagirReply(pid, replyId) {
    const cur = posts.find(p => p.id === pid);
    if (!cur) return;
    const updReplies = cur.replies.map(r => {
      if (r.id !== replyId) return r;
      const liked = (r.likedBy || []).includes("admin");
      return {
        ...r,
        likes: liked ? Math.max(0, (r.likes || 1) - 1) : (r.likes || 0) + 1,
        likedBy: liked ? (r.likedBy || []).filter(u => u !== "admin") : [...(r.likedBy || []), "admin"],
      };
    });
    await updateDoc(doc(db, "forum", channel, "posts", pid), { replies: updReplies });
  }

  function responderAReply(pid, replyUser) {
    setReplyTxt(`@${replyUser} `);
    setReplyTo(pid);
  }

  async function deleteReply(pid, rp) {
    if (!window.confirm("Apagar este comentário?")) return;
    const cur = posts.find(p => p.id === pid);
    if (!cur) return;
    await updateDoc(doc(db, "forum", channel, "posts", pid), {
      replies: cur.replies.filter(r => r.id ? r.id !== rp.id : r !== rp)
    });
  }

  // ── ADICIONAR RECURSO ──
  async function adicionarRecurso() {
    if (!rTitulo.trim()) return aviso("O título é obrigatório.");
    if (!rUrl.trim() && !rFile) return aviso("Indica um URL ou escolhe um ficheiro para carregar.");
    setEnviandoR(true);
    try {
      let url = rUrl.trim();
      if (rFile) {
        const fileRef = ref(storage, `recursos/${Date.now()}_${rFile.name}`);
        await uploadBytes(fileRef, rFile);
        url = await getDownloadURL(fileRef);
      }
      await addDoc(collection(db, "recursos"), {
        titulo:rTitulo.trim(), icone:rIcone.trim()||"📄",
        url, desc:rDesc.trim(), target:rTarget, categoria:rCategoria, ts:Date.now(), addedAt:nowFull()
      });
      if (notificarRecurso) {
        const texto = `📚 Novo recurso disponível: ${rTitulo.trim().substring(0,60)}`;
        if (rTarget === "all") {
          await notificarTodos(texto, null, pushRecurso);
        } else {
          await addDoc(collection(db, "notifications", rTarget, "items"), {
            from:"teresa", text:texto, date:nowFull(), read:false, ts:Date.now(), push:pushRecurso, tipo:"recurso",
          });
        }
      }
      setRTitulo(""); setRUrl(""); setRDesc(""); setRIcone("📄"); setPushRecurso(false); setRFile(null); setRTarget("all"); setRCategoria("guia");
    } catch(e) { aviso("Erro: " + e.message); }
    setEnviandoR(false);
  }

  async function eliminarRecurso(id) {
    if (window.confirm("Eliminar este recurso?"))
      await deleteDoc(doc(db, "recursos", id));
  }

  // Reordenar recursos: troca o 'ts' com o recurso vizinho (a lista ordena
  // por ts decrescente, por isso trocar o ts troca as posições).
  async function moverRecurso(r, dir) {
    const i = recursos.findIndex(x => x.id === r.id);
    const j = dir === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= recursos.length) return;
    const outro = recursos[j];
    const tsA = r.ts || 0, tsB = outro.ts || 0;
    // Se tiverem o mesmo ts, dá um pequeno desvio para garantir a troca.
    const novoA = tsB === tsA ? tsA + (dir === "up" ? 1 : -1) : tsB;
    await Promise.all([
      updateDoc(doc(db, "recursos", r.id), { ts: novoA }),
      updateDoc(doc(db, "recursos", outro.id), { ts: tsA }),
    ]);
  }

  async function guardarEdicaoRecurso(id) {
    if (!editRDraft.titulo?.trim() || !editRDraft.url?.trim()) return aviso("Título e URL são obrigatórios.");
    try {
      await updateDoc(doc(db, "recursos", id), {
        titulo: editRDraft.titulo.trim(),
        icone: editRDraft.icone?.trim() || "📄",
        url: editRDraft.url.trim(),
        desc: (editRDraft.desc || "").trim(),
      });
      setEditandoR(null);
    } catch(e) { aviso("Erro: " + e.message); }
  }

  const activeChannelInfo = CHANNELS.find(c => c.id === channel);

  return (
    <div>
      {/* SUB-TABS (escondidos quando a aba já é só uma parte) */}
      {!only && (
        <div style={{ display:"flex", gap:0, marginBottom:16, background:"rgba(0,0,0,0.3)", borderRadius:14, padding:4 }}>
          {[["forum","🌐 Fórum"],["recursos","📚 Recursos"]].map(([id,label]) => (
            <button key={id} onClick={() => setSubtab(id)} style={{
              flex:1, padding:"9px", borderRadius:10, border:"none", cursor:"pointer",
              background: subtab===id ? `${CYN}20` : "transparent",
              color: subtab===id ? CYN : "#94a3b8", fontWeight:800, fontSize:13,
              boxShadow: subtab===id ? `0 0 0 1px ${CYN}35` : "none",
            }}>{label}</button>
          ))}
        </div>
      )}

      {subtab === "forum" && (
        <>
          {/* CANAIS */}
          <div style={{ display:"flex", gap:6, marginBottom:12, overflowX:"auto", paddingBottom:6 }}>
            {CHANNELS.map(ch => {
              const isA = channel === ch.id;
              return (
                <button key={ch.id} onClick={() => setChannel(ch.id)} style={{
                  display:"flex", alignItems:"center", gap:5, padding:"8px 13px",
                  borderRadius:20, border:isA?`1px solid ${CYN}`:"1px solid rgba(255,255,255,0.1)",
                  background:isA?"rgba(34,211,238,0.15)":"rgba(255,255,255,0.05)",
                  fontSize:12, fontWeight:700, cursor:"pointer", color:isA?CYN:"#94a3b8", whiteSpace:"nowrap"
                }}>
                  {ch.icon} {ch.label}
                </button>
              );
            })}
          </div>

          {/* PUBLICAR */}
          <div style={CARD}>
            <div style={{ position:"relative" }}>
              <textarea ref={fPostRef} value={fPost} onChange={handleFPostChange}
                onBlur={() => setTimeout(() => setMencaoDropdown(false), 150)}
                placeholder={`Publicar no canal ${activeChannelInfo?.label}... (@ para mencionar)`} rows={2}
                style={{ ...INP, marginBottom:8, resize:"none" }} />
              {mencaoDropdown && mencaoCandidatos.length > 0 && (
                <div style={{
                  position:"absolute", top:"calc(100% - 8px)", left:0, right:0, zIndex:50,
                  background:"#1e293b", border:"1px solid rgba(255,255,255,0.12)",
                  borderRadius:12, overflow:"hidden", boxShadow:"0 8px 24px rgba(0,0,0,0.5)",
                }}>
                  {mencaoCandidatos.map(j => (
                    <div key={j.username} onMouseDown={() => selecionarMencao(j.username)} style={{
                      display:"flex", alignItems:"center", gap:10, padding:"10px 14px", cursor:"pointer",
                      borderBottom:"1px solid rgba(255,255,255,0.05)",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.06)"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                      <div style={{ width:26, height:26, borderRadius:8, background:`linear-gradient(135deg,${j.color},${j.color}66)`,
                        display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:900, color:"#0f172a" }}>
                        {j.name[0]}
                      </div>
                      <div>
                        <div style={{ fontSize:12, fontWeight:800, color:j.color }}>{j.name}</div>
                        <div style={{ fontSize:10, color:"#64748b" }}>@{j.username}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, padding:"8px 10px", background: fPergunta ? "rgba(50,199,255,0.10)" : "rgba(255,255,255,0.03)", border: fPergunta ? `1px solid ${CYN}66` : "1px solid rgba(255,255,255,0.08)", borderRadius:10, cursor:"pointer" }}>
              <input type="checkbox" checked={fPergunta} onChange={() => setFPergunta(v => !v)}
                style={{ accentColor:CYN, width:15, height:15 }} />
              <span style={{ fontSize:12, fontWeight:800, color: fPergunta ? CYN : "#94a3b8" }}>
                ❓ É uma pergunta <span style={{ fontWeight:600, color:"#64748b" }}>(cada jovem responde, todos veem as respostas e podem comentar)</span>
              </span>
            </label>
            {fPergunta && (
              <label style={{ display:"flex", alignItems:"center", gap:8, margin:"-2px 0 8px 18px", fontSize:12, color:"#94a3b8", cursor:"pointer" }}>
                <input type="checkbox" checked={fOcultar} onChange={() => setFOcultar(v => !v)}
                  style={{ accentColor:CYN, width:14, height:14 }} />
                🙈 Só veem as respostas dos outros depois de responderem (para não copiarem)
              </label>
            )}
            {fPergunta && (
              <div style={{ margin:"-2px 0 10px 18px" }}>
                <div style={{ fontSize:11, color:"#94a3b8", marginBottom:6 }}>
                  Como é que podem responder? <span style={{ color:"#64748b" }}>(só um = ficam obrigados a esse)</span>
                </div>
                <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                  {FORMATOS_PERGUNTA.map(([id, lbl]) => {
                    const on = fFormatos.includes(id);
                    return (
                      <button key={id} onClick={() => setFFormatos(prev => {
                        const novo = on ? prev.filter(x => x !== id) : [...prev, id];
                        return novo.length ? novo : ["texto"]; // nunca fica sem nenhum
                      })} style={{
                        fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"5px 10px",
                        border: on ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.1)",
                        background: on ? "rgba(50,199,255,0.16)" : "rgba(255,255,255,0.03)",
                        color: on ? CYN : "#94a3b8",
                      }}>{lbl}</button>
                    );
                  })}
                </div>
              </div>
            )}
            {(
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, padding:"8px 10px", background:"rgba(255,196,61,0.06)", border:"1px solid rgba(255,196,61,0.2)", borderRadius:10 }}>
                <span style={{ fontSize:11, fontWeight:800, color:"#94a3b8", flexShrink:0 }}>Quem vê:</span>
                {[["all","👥 Todos"],["teresa","🧪 Só teste (Teresa)"]].map(([val,lbl]) => (
                  <button key={val} onClick={() => setFTarget(val)} style={{
                    fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"4px 10px",
                    border: fTarget === val ? "1.5px solid #fbbf24" : "1px solid rgba(255,255,255,0.1)",
                    background: fTarget === val ? "rgba(251,191,36,0.16)" : "rgba(255,255,255,0.03)",
                    color: fTarget === val ? "#fbbf24" : "#94a3b8",
                  }}>{lbl}</button>
                ))}
              </div>
            )}
            <label style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, padding:"8px 10px", background: fDestaque ? "rgba(255,196,61,0.10)" : "rgba(255,255,255,0.03)", border: fDestaque ? "1px solid rgba(255,196,61,0.4)" : "1px solid rgba(255,255,255,0.08)", borderRadius:10, cursor:"pointer" }}>
              <input type="checkbox" checked={fDestaque} onChange={() => setFDestaque(v => !v)}
                style={{ accentColor:"#fbbf24", width:15, height:15 }} />
              <span style={{ fontSize:12, fontWeight:800, color: fDestaque ? "#fbbf24" : "#94a3b8" }}>
                📌 Destacar no Início <span style={{ fontWeight:600, color:"#64748b" }}>(aparece em grande na página inicial; substitui o destaque anterior deste canal)</span>
              </span>
            </label>
            <div style={{ display:"flex", flexDirection:"column", gap:6, marginBottom:8, opacity: fTarget === "all" ? 1 : 0.4 }}>
              <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, color:"#94a3b8", cursor: fTarget === "all" ? "pointer" : "not-allowed" }}>
                <input type="checkbox" checked={notificarForum && fTarget === "all"} disabled={fTarget !== "all"} onChange={() => setNotificarForum(v => !v)}
                  style={{ accentColor:CYN, width:14, height:14 }} />
                {fDestaque ? "Avisar os jovens" : "Notificar todos os jovens"} {fTarget !== "all" && "(desligado no modo teste)"}
              </label>
              {fDestaque && notificarForum && fTarget === "all" && (
                <div style={{ fontSize:10, color:"#64748b", marginLeft:21, marginTop:-2 }}>
                  Em destaque já aparece no Início — <b>não enche a lista de notificações</b>. Só a push (abaixo) é enviada.
                </div>
              )}
              {notificarForum && (
                <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:"#94a3b8", cursor:"pointer", marginLeft:21 }}>
                  <input type="checkbox" checked={pushForumPost} onChange={() => setPushForumPost(v => !v)}
                    style={{ accentColor:CYN, width:13, height:13 }} />
                  🔔 Enviar também como notificação push
                </label>
              )}
            </div>
            {mediaFiles.length > 0 && (
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:10 }}>
                {mediaFiles.map((f, i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:6, background:`${CYN}12`, border:`1px solid ${CYN}30`, borderRadius:10, padding:"5px 8px", fontSize:11, fontWeight:700, color:CYN, maxWidth:160 }}>
                    <span style={{ flexShrink:0 }}>{f.type.startsWith("video/") ? "🎬" : "🖼️"}</span>
                    <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span>
                    <span onClick={() => removerFicheiroAdmin(i)} style={{ cursor:"pointer", color:"#f43f5e", fontWeight:900, flexShrink:0 }}>✕</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
              <input type="file" accept="image/*,video/*" multiple onChange={adicionarFicheirosAdmin}
                style={{ fontSize:11, color:"#94a3b8" }}/>
            </div>
            <Agendador
              tipo="forum"
              rotuloJa={isUploading ? "A carregar..." : "Publicar"}
              publicarJa={postForum}
              construirPayload={() => {
                if (!fPost.trim()) { aviso("Escreve algo para publicar."); return null; }
                if (mediaFiles.length) { aviso("Agendar posts com foto/vídeo ainda não é suportado. Publica já, ou agenda sem anexos."); return null; }
                return { canal: channel, texto: fPost.trim(), push: pushForumPost,
                  ...(fDestaque ? { destaque: true } : {}),
                  ...(fTarget !== "all" ? { target: fTarget } : {}),
                  ...(fPergunta ? { pergunta: true, ocultarAteResponder: fOcultar, formatos: fFormatos.length ? fFormatos : ["texto"] } : {}) };
              }}
              rotuloItem={p => `${p.destaque ? "📌 " : ""}${p.pergunta ? "❓ " : ""}${p.target ? "🧪 " : ""}#${p.canal}: ${p.texto}`}
              validarConteudo={p => {
                if ((p.texto || "").trim()) return true;
                aviso("Escreve algo para publicar."); return false;
              }}
              editorConteudo={(d, up) => {
                const fmts = d.formatos?.length ? d.formatos : ["texto"];
                const linha = { display:"flex", alignItems:"center", gap:8, marginBottom:8, fontSize:12, color:"#94a3b8", cursor:"pointer" };
                const caixa = { accentColor:CYN, width:14, height:14 };
                return (
                  <>
                    <textarea value={d.texto || ""} onChange={e => up({ texto: e.target.value })} rows={5}
                      style={{ ...INP, width:"100%", resize:"vertical", marginBottom:8, fontSize:13 }} />
                    <label style={linha}>
                      <span style={{ fontWeight:800, flexShrink:0 }}>Canal:</span>
                      <select value={d.canal} onChange={e => up({ canal: e.target.value })}
                        style={{ flex:1, minWidth:0, padding:"8px 12px", borderRadius:12, background:"#0b1e38", color:"white", border:"1px solid rgba(255,255,255,0.1)", fontSize:12 }}>
                        {CHANNELS.map(ch => <option key={ch.id} value={ch.id}>{ch.icon} {ch.label}</option>)}
                      </select>
                    </label>
                    <label style={linha}>
                      <input type="checkbox" checked={!!d.pergunta} style={caixa}
                        onChange={() => up({ pergunta: !d.pergunta, formatos: fmts })} />
                      ❓ É uma pergunta
                    </label>
                    {d.pergunta && (
                      <div style={{ marginLeft:18 }}>
                        <label style={linha}>
                          <input type="checkbox" checked={!!d.ocultarAteResponder} style={caixa}
                            onChange={() => up({ ocultarAteResponder: !d.ocultarAteResponder })} />
                          🙈 Só veem as respostas dos outros depois de responderem
                        </label>
                        <div style={{ fontSize:11, color:"#94a3b8", marginBottom:6 }}>Como é que podem responder?</div>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                          {FORMATOS_PERGUNTA.map(([id, lbl]) => {
                            const on = fmts.includes(id);
                            return (
                              <button key={id} type="button" onClick={() => {
                                const novo = on ? fmts.filter(x => x !== id) : [...fmts, id];
                                up({ formatos: novo.length ? novo : ["texto"] }); // nunca fica sem nenhum
                              }} style={{
                                fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"5px 10px",
                                border: on ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.1)",
                                background: on ? "rgba(50,199,255,0.16)" : "rgba(255,255,255,0.03)",
                                color: on ? CYN : "#94a3b8",
                              }}>{lbl}</button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <label style={linha}>
                      <input type="checkbox" checked={!!d.destaque} onChange={() => up({ destaque: !d.destaque })} style={caixa} />
                      📌 Destacar no Início
                    </label>
                    {!d.target && (
                      <label style={linha}>
                        <input type="checkbox" checked={!!d.push} onChange={() => up({ push: !d.push })} style={caixa} />
                        🔔 Enviar também como notificação push
                      </label>
                    )}
                  </>
                );
              }}
              onAgendado={() => { setFPost(""); setMediaFiles([]); setPushForumPost(false); setFTarget("all"); setFDestaque(false); setFPergunta(false); setFOcultar(false); setFFormatos(["texto"]); }}
            />
            {channel === "anuncios" && (
              <button onClick={limparNotificacoesAnuncios} style={{
                marginTop:10, width:"100%", padding:"9px",
                background:"rgba(244,63,94,0.08)", border:"1px dashed rgba(244,63,94,0.4)",
                color:"#f43f5e", borderRadius:10, fontWeight:800, fontSize:11, cursor:"pointer" }}>
                🧹 Limpar notificações de anúncios antigas (da lista de todos os jovens)
              </button>
            )}
            {channel === "monitor" && (
              <button onClick={importarBackstage} style={{
                marginTop:10, width:"100%", padding:"9px",
                background:"rgba(50,199,255,0.08)", border:"1px dashed rgba(50,199,255,0.4)",
                color:CYN, borderRadius:10, fontWeight:800, fontSize:11, cursor:"pointer" }}>
                🔄 Importar posts antigos do Backstage para aqui
              </button>
            )}
          </div>

          {/* POSTS — ordenados por data (mais recentes primeiro) */}
          {[...posts].sort((a, b) => (b.ts || 0) - (a.ts || 0)).map(p => (
            <div key={p.id} style={CARD}>
              <div style={{ display:"flex", gap:10 }}>
                <div style={{ width:36, height:36, borderRadius:"50%", background:`linear-gradient(135deg,${p.color},#000)`,
                  display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:13, fontWeight:800, flexShrink:0 }}>
                  {(p.user||"?")[0]}
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex", justifyContent:"space-between" }}>
                    <span style={{ fontSize:13, fontWeight:700 }}>
                      {p.user}
                      {(p.user==="Teresa (GO)"||p.username==="admin") &&
                        <span style={{ fontSize:9, background:CYN, color:"#0f172a", padding:"2px 6px", borderRadius:6, marginLeft:6 }}>ADMIN</span>}
                    </span>
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
                      {p.pergunta && (
                        <button onClick={() => updateDoc(doc(db, "forum", channel, "posts", p.id), { fechada: !p.fechada })}
                          title={p.fechada ? "Não aparece nas pendências do Início — clica para voltar a aparecer" : "Tirar do Início: deixa de aparecer nas pendências deles. A pergunta fica no fórum e continuam a poder responder."}
                          style={{ fontSize:10, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"3px 8px",
                            border: p.fechada ? "1px solid #f43f5e" : "1px solid rgba(255,255,255,0.15)",
                            background: p.fechada ? "rgba(244,63,94,0.16)" : "rgba(255,255,255,0.04)",
                            color: p.fechada ? "#f43f5e" : "#94a3b8" }}>
                          {p.fechada ? "🔕 Fora do Início" : "🔔 No Início"}
                        </button>
                      )}
                      {(activeChannelInfo?.adminOnly || p.username === "admin") && (
                        <button onClick={() => alternarDestaque(p)}
                          title={p.destaque ? "Está em destaque no Início — clica para tirar" : "Destacar no Início"}
                          style={{ fontSize:10, fontWeight:800, cursor:"pointer", borderRadius:8, padding:"3px 8px",
                            border: p.destaque ? "1px solid #fbbf24" : "1px solid rgba(255,255,255,0.15)",
                            background: p.destaque ? "rgba(251,191,36,0.16)" : "rgba(255,255,255,0.04)",
                            color: p.destaque ? "#fbbf24" : "#94a3b8" }}>
                          {p.destaque ? "📌 No Início" : "📌 Destacar"}
                        </button>
                      )}
                      <span style={{ fontSize:11, color:"#94a3b8" }}>{p.time}</span>
                    </div>
                  </div>
                  {editandoPost === p.id ? (
                    <div style={{ marginTop:6 }}>
                      <textarea value={editPostText} onChange={e => setEditPostText(e.target.value)} rows={4}
                        style={{ ...INP, width:"100%", resize:"vertical", fontSize:13 }} />
                      <div style={{ display:"flex", gap:8, marginTop:6 }}>
                        <button onClick={() => guardarEdicaoPost(p.id)} style={{
                          padding:"7px 16px", background:`${CYN}20`, border:`1.5px solid ${CYN}40`,
                          color:CYN, borderRadius:10, fontWeight:900, fontSize:13, cursor:"pointer" }}>Guardar</button>
                        <button onClick={() => setEditandoPost(null)} style={{
                          padding:"7px 14px", background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
                          color:"#94a3b8", borderRadius:10, fontSize:13, cursor:"pointer" }}>Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    p.text && <div style={{ fontSize:13, color:"#cbd5e1", marginTop:4, lineHeight:1.55 }}>{p.text}
                      {p.editado && <span style={{ fontSize:10, color:"#64748b", marginLeft:6 }}>(editado)</span>}</div>
                  )}
                  {p.media && <img src={p.media} alt="" style={{ maxWidth:"100%", borderRadius:12, marginTop:8, border:"1px solid rgba(255,255,255,0.1)" }}/>}
                  {p.target && p.target !== "all" && (
                    <div style={{ fontSize:10, fontWeight:800, color:"#fbbf24", marginTop:6 }}>🧪 Teste — só a {JEEP_LIST.find(j => j.username === p.target)?.name || p.target} vê</div>
                  )}
                  {p.pergunta && (
                    <ForumPergunta post={p} canal={channel} forumCollection="forum"
                      user={{ username:"admin", realName:"Teresa (GO)", color:"#22d3ee" }} />
                  )}

                  <div style={{ marginTop:10, display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
                    {FORUM_REACTIONS.map(r => {
                      const count  = ((p.reactions||{})[r.id]||0);
                      const who    = ((p.reactedBy||{})[r.id]||[]);
                      const mine   = who.includes("admin");
                      const key    = `${p.id}_${r.id}`;
                      const isOpen = whoOpen === key;
                      return (
                        <div key={r.id} style={{ position:"relative" }}>
                          <div style={{ display:"flex", alignItems:"center", gap:1,
                            borderRadius:20, overflow:"hidden",
                            boxShadow: mine ? `0 0 0 1px ${CYN}30` : "none",
                            background: mine ? `${CYN}15` : "rgba(255,255,255,0.04)",
                          }}>
                            <button onClick={() => reagirPost(p.id, r.id)} style={{
                              display:"flex", alignItems:"center", gap:3, padding:"4px 8px 4px 10px",
                              border:"none", cursor:"pointer", background:"transparent",
                              color: mine ? CYN : "#94a3b8", fontSize:12,
                            }}>
                              <span>{r.icon}</span>
                            </button>
                            {count > 0 && (
                              <button onClick={() => setWhoOpen(isOpen ? null : key)} style={{
                                padding:"4px 10px 4px 2px", border:"none", cursor:"pointer",
                                background:"transparent", color: mine ? CYN : "#94a3b8",
                                fontSize:12, fontWeight:800,
                              }}>{count}</button>
                            )}
                          </div>
                          {isOpen && who.length > 0 && (
                            <div style={{
                              position:"absolute", top:"calc(100% + 6px)", left:0, zIndex:10,
                              background:"#1e293b", border:"1px solid rgba(255,255,255,0.12)",
                              borderRadius:10, padding:"8px 12px", whiteSpace:"nowrap",
                              fontSize:11, color:"#e2e8f0", boxShadow:"0 8px 24px rgba(0,0,0,0.4)",
                            }}>
                              {who.map(u => u === "admin" ? "Teresa (tu)" : u).join(", ")}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <span onClick={() => setReplyTo(replyTo===p.id?null:p.id)}
                      style={{ fontSize:12, color:"#94a3b8", cursor:"pointer", fontWeight:600 }}>💬 Responder</span>
                    {(p.replies||[]).length > 0 && (
                      <span onClick={() => setExpanded(expanded===p.id?null:p.id)}
                        style={{ fontSize:12, color:CYN, fontWeight:700, cursor:"pointer" }}>
                        {expanded===p.id ? "▲" : "▼"} {p.replies.length}
                      </span>
                    )}
                    <span onClick={async () => {
                      const ch = CHANNELS.find(c => c.id === channel);
                      const label = ch?.label || channel;
                      const preview = (p.text||"").trim().substring(0, 80);
                      const nome = p.username === "admin" ? "Teresa (GO)" : (p.user || p.username);
                      await notificarTodos(`${ch?.icon || "🌐"} ${nome} publicou em ${label}${preview ? `: "${preview}${p.text.length > 80 ? "…" : ""}"` : ""}`, channel, true);
                      aviso("Notificação enviada a todos (com push)! ✅");
                    }} style={{ fontSize:12, color:CYN, cursor:"pointer", fontWeight:700 }}>🔔 Notificar</span>
                    {(p.username === "admin" || p.user === "Teresa (GO)") && editandoPost !== p.id && (
                      <span onClick={() => { setEditandoPost(p.id); setEditPostText(p.text || ""); }}
                        style={{ fontSize:12, color:CYN, cursor:"pointer", fontWeight:600, marginLeft:"auto" }}>✏️ Editar</span>
                    )}
                    <span onClick={() => deleteForumPost(p.id)}
                      style={{ fontSize:12, color:PNK, cursor:"pointer", marginLeft:(p.username === "admin" || p.user === "Teresa (GO)") ? 0 : "auto" }}>🗑️ Apagar</span>
                  </div>
                </div>
              </div>

              {expanded===p.id && (p.replies||[]).length > 0 && (
                <div style={{ marginTop:10, marginLeft:46, borderLeft:"2px solid rgba(255,255,255,0.08)", paddingLeft:12 }}>
                  {p.replies.map((rp, ri) => (
                    <div key={rp.id||ri} style={{ display:"flex", gap:8, marginBottom:10, alignItems:"flex-start" }}>
                      <div style={{ width:26, height:26, borderRadius:"50%", background:`linear-gradient(135deg,${rp.color||CYN},#000)`,
                        display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontSize:10, fontWeight:800, flexShrink:0 }}>
                        {(rp.user||"?")[0]}
                      </div>
                      <div style={{ flex:1 }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                          <span style={{ fontSize:12, fontWeight:700 }}>{rp.user}
                            <span style={{ color:"#94a3b8", fontWeight:400 }}> · {rp.time}</span>
                          </span>
                          <button onClick={() => deleteReply(p.id, rp)}
                            style={{ background:"none", border:"none", color:PNK, cursor:"pointer", fontSize:12 }}>🗑️</button>
                        </div>
                        <div style={{ fontSize:12, color:"#cbd5e1", marginTop:2 }}>{rp.text}</div>
                        <div style={{ display:"flex", gap:10, marginTop:4 }}>
                          <button onClick={() => reagirReply(p.id, rp.id)} style={{
                            background:"none", border:"none", cursor:"pointer", padding:0,
                            fontSize:11, color:(rp.likedBy||[]).includes("admin") ? "#f43f5e" : "#64748b",
                          }}>❤️ {rp.likes > 0 ? rp.likes : ""}</button>
                          <button onClick={() => responderAReply(p.id, rp.user)} style={{
                            background:"none", border:"none", cursor:"pointer", padding:0,
                            fontSize:11, color:"#64748b", fontWeight:700,
                          }}>↩ Responder</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {replyTo===p.id && (
                <div style={{ marginTop:10, marginLeft:46, display:"flex", gap:8 }}>
                  <div style={{ position:"relative", flex:1 }}>
                    <input ref={replyRef} value={replyTxt} onChange={handleReplyTxt}
                      onBlur={() => setTimeout(() => setRMencaoAberta(false), 150)}
                      onKeyDown={e => {
                        if (e.key === "Escape") return setRMencaoAberta(false);
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        if (rMencaoAberta && rCandidatos.length) escolherMencaoReply(rCandidatos[0].username);
                        else sendReply(p.id);
                      }}
                      placeholder="Escreve uma resposta... (@ menciona)" autoFocus
                      style={{ ...INP, width:"100%", marginBottom:0, fontSize:12, padding:"8px 12px" }} />
                    {rMencaoAberta && (
                      <MencaoLista candidatos={rCandidatos} onEscolher={escolherMencaoReply} acima />
                    )}
                  </div>
                  <button onClick={() => sendReply(p.id)}
                    style={{ background:CYN, color:"#0f172a", border:"none", borderRadius:20, padding:"9px 16px", fontSize:12, cursor:"pointer", fontWeight:800 }}>↑</button>
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {subtab === "recursos" && (
        <>
          {/* ARCADE — quem pode ver, jogo a jogo (escondido por defeito) */}
          <div style={{ ...CARD, border:"1.5px solid rgba(139,92,246,0.35)" }}>
            <div style={SL}>🎮 Arcade EDUCA+ — quem vê cada jogo</div>
            <div style={{ fontSize:11, color:"#94a3b8", margin:"6px 0 14px", lineHeight:1.5 }}>
              Escondido por defeito. Cada jogo aparece nos Recursos como um recurso próprio — liga só a quem quiseres, jogo a jogo, para mostrares um de cada vez. (Na conta Teresa vês só os jogos que ligares aqui — se ligares só um, só esse aparece.)
            </div>
            {[
              { n:1, nome:"Aproxima ou Afasta?", emoji:"🎯" },
              { n:2, nome:"Tabu EDUCA", emoji:"🗣️" },
              { n:3, nome:"Construtor de Projeto", emoji:"🏗️" },
              { n:4, nome:"Como te vês", emoji:"🪞" },
            ].map(jogo => {
              const lista = arcadeCfg.jogos?.[jogo.n] || [];
              return (
                <div key={jogo.n} style={{ margin:"0 0 14px" }}>
                  <div style={{ fontSize:12.5, fontWeight:800, color:"#c084fc", margin:"0 0 8px" }}>
                    {jogo.emoji} Jogo {jogo.n} · {jogo.nome}
                    <span style={{ fontWeight:600, color:"#94a3b8", marginLeft:6 }}>
                      ({lista.length ? `${lista.length} a ver` : "escondido"})
                    </span>
                  </div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                    {JEEP_ATIVOS.filter(j => !["ricardo","demo"].includes(j.username)).map(j => {
                      const on = lista.includes(j.username);
                      return (
                        <button key={j.username} onClick={() => toggleArcadeJogo(jogo.n, j.username)} style={{
                          fontSize:12, fontWeight:800, cursor:"pointer", borderRadius:20, padding:"6px 12px",
                          border: on ? "1.5px solid #a855f7" : "1px solid rgba(255,255,255,0.12)",
                          background: on ? "rgba(168,85,247,0.16)" : "rgba(255,255,255,0.03)",
                          color: on ? "#c084fc" : "#94a3b8",
                        }}>{on ? "✓ " : ""}{j.name}</button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {arcadeCfg.users?.length > 0 && (
              <div style={{ fontSize:11, color:"#94a3b8", marginTop:4, lineHeight:1.5, borderTop:"1px dashed rgba(255,255,255,0.12)", paddingTop:12 }}>
                Acesso total antigo (veem os 4 jogos): <b style={{ color:"#c084fc" }}>{arcadeCfg.users.join(", ")}</b>.{" "}
                <button onClick={limparAcessoTotalArcade} style={{
                  fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:14, padding:"3px 10px", marginLeft:4,
                  border:"1px solid rgba(255,255,255,0.15)", background:"rgba(255,255,255,0.04)", color:"#94a3b8",
                }}>Limpar acesso total</button>
              </div>
            )}
          </div>

          {/* ADICIONAR RECURSO */}
          <div style={{ ...CARD, border:`1.5px solid ${CYN}25` }}>
            <div style={SL}>Adicionar Recurso</div>
            <div style={{ display:"flex", gap:8 }}>
              <input value={rIcone} onChange={e => setRIcone(e.target.value)} maxLength={4}
                placeholder="📄" style={{ ...INP, width:56, flex:"none", textAlign:"center", fontSize:18, padding:"10px 6px" }} />
              <input value={rTitulo} onChange={e => setRTitulo(e.target.value)}
                placeholder="Título" style={{ ...INP, flex:1 }} />
            </div>
            <input value={rUrl} onChange={e => setRUrl(e.target.value)}
              placeholder="URL (https://...) — ou carrega um ficheiro em baixo" style={{ ...INP }} />
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10, flexWrap:"wrap" }}>
              <span style={{ fontSize:11, color:"#94a3b8", fontWeight:700 }}>📎 Ficheiro (PDF, imagem):</span>
              <input type="file" accept="application/pdf,image/*"
                onChange={e => setRFile(e.target.files?.[0] || null)}
                style={{ fontSize:11, color:"#94a3b8", flex:1, minWidth:140 }} />
            </div>
            <input value={rDesc} onChange={e => setRDesc(e.target.value)}
              placeholder="Descrição curta (opcional)" style={{ ...INP }} />
            <div style={{ marginBottom:10 }}>
              <div style={{ fontSize:11, color:CYN, fontWeight:800, marginBottom:5 }}>SECÇÃO (onde aparece nos Recursos):</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {[{v:"jogo",l:"🎲 Atividades"},{v:"guia",l:"📘 Guias"},{v:"site",l:"🌐 Sites"},{v:"doc",l:"📄 Documentos"}].map(c => {
                  const on = rCategoria === c.v;
                  return (
                    <button key={c.v} onClick={() => setRCategoria(c.v)} style={{
                      fontSize:12, fontWeight:800, cursor:"pointer", borderRadius:16, padding:"6px 12px",
                      border: on ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.12)",
                      background: on ? `${CYN}20` : "rgba(255,255,255,0.03)", color: on ? CYN : "#94a3b8",
                    }}>{c.l}</button>
                  );
                })}
              </div>
            </div>
            <div style={{ marginBottom:10 }}>
              <div style={{ fontSize:11, color:CYN, fontWeight:800, marginBottom:5 }}>PARA QUEM:</div>
              <select value={rTarget} onChange={e => setRTarget(e.target.value)}
                style={{ width:"100%", padding:12, borderRadius:12, background:"rgba(0,0,0,0.3)", color:"white", border:"1px solid rgba(255,255,255,0.1)", fontSize:13 }}>
                <option value="all">👥 Todos os jovens</option>
                {JEEP_LIST.filter(j => ALLOWED_ATIVOS.includes(j.username) && j.username !== "demo").map(j =>
                  <option key={j.username} value={j.username}>Só {j.name}</option>
                )}
              </select>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:4, marginBottom:10 }}>
              <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, color:"#94a3b8", cursor:"pointer" }}>
                <input type="checkbox" checked={notificarRecurso} onChange={() => setNotificarRecurso(v => !v)}
                  style={{ accentColor:CYN, width:14, height:14 }} />
                {rTarget === "all" ? "Notificar todos os jovens" : "Notificar o destinatário"}
              </label>
              {notificarRecurso && (
                <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:"#94a3b8", cursor:"pointer", marginLeft:21 }}>
                  <input type="checkbox" checked={pushRecurso} onChange={() => setPushRecurso(v => !v)}
                    style={{ accentColor:CYN, width:13, height:13 }} />
                  🔔 Enviar também como notificação push
                </label>
              )}
            </div>
            <button onClick={adicionarRecurso} disabled={enviandoR} style={{
              width:"100%", background:`${CYN}20`, border:`1.5px solid ${CYN}40`, color:CYN,
              borderRadius:12, padding:"9px 20px", fontWeight:900, fontSize:13, cursor:"pointer"
            }}>
              {enviandoR ? "A adicionar..." : "Adicionar"}
            </button>
          </div>

          {/* LISTA DE RECURSOS */}
          {recursos.length === 0 ? (
            <div style={{ textAlign:"center", padding:"30px 20px", color:"#475569", fontSize:13 }}>
              Ainda não há recursos. Adiciona o primeiro acima.
            </div>
          ) : recursos.map(r => (
            <div key={r.id} style={CARD}>
              {editandoR === r.id ? (
                <div>
                  <div style={{ display:"flex", gap:8 }}>
                    <input value={editRDraft.icone} onChange={e => setEditRDraft(p => ({ ...p, icone: e.target.value }))}
                      maxLength={4} style={{ ...INP, width:56, flex:"none", textAlign:"center", fontSize:18, padding:"10px 6px" }} />
                    <input value={editRDraft.titulo} onChange={e => setEditRDraft(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Título" style={{ ...INP, flex:1 }} />
                  </div>
                  <input value={editRDraft.url} onChange={e => setEditRDraft(p => ({ ...p, url: e.target.value }))}
                    placeholder="URL" style={INP} />
                  <input value={editRDraft.desc} onChange={e => setEditRDraft(p => ({ ...p, desc: e.target.value }))}
                    placeholder="Descrição (opcional)" style={INP} />
                  <div style={{ display:"flex", gap:8, marginTop:4 }}>
                    <button onClick={() => guardarEdicaoRecurso(r.id)} style={{
                      flex:1, padding:"9px", background:`${CYN}20`, border:`1.5px solid ${CYN}40`,
                      color:CYN, borderRadius:10, fontWeight:900, fontSize:13, cursor:"pointer"
                    }}>Guardar</button>
                    <button onClick={() => setEditandoR(null)} style={{
                      padding:"9px 16px", background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)",
                      color:"#94a3b8", borderRadius:10, fontSize:13, cursor:"pointer"
                    }}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <div style={{ display:"flex", alignItems:"flex-start", gap:12 }}>
                  <span style={{ fontSize:22, flexShrink:0 }}>{r.icone||"📄"}</span>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:800, color:"#f1f5f9", marginBottom:2 }}>{r.titulo}</div>
                    {r.target && r.target !== "all" && (
                      <div style={{ display:"inline-block", fontSize:10, fontWeight:800, color:PNK, background:"rgba(236,72,153,0.12)", border:"1px solid rgba(236,72,153,0.3)", borderRadius:8, padding:"2px 7px", marginBottom:4 }}>
                        🔒 Só para {JEEP_LIST.find(j => j.username === r.target)?.name || r.target}
                      </div>
                    )}
                    {r.desc && <div style={{ fontSize:12, color:"#94a3b8", marginBottom:4 }}>{r.desc}</div>}
                    <div style={{ fontSize:11, color:`${CYN}90`, wordBreak:"break-all", marginBottom:6 }}>{r.url}</div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:4, alignItems:"center" }}>
                      <span style={{ fontSize:10, color:"#64748b", fontWeight:800, marginRight:2 }}>Secção:</span>
                      {[{v:"jogo",l:"🎲"},{v:"guia",l:"📘"},{v:"site",l:"🌐"},{v:"doc",l:"📄"}].map(c => {
                        const on = (r.categoria || "guia") === c.v;
                        return (
                          <button key={c.v} onClick={() => updateDoc(doc(db, "recursos", r.id), { categoria: c.v })} style={{
                            fontSize:11, fontWeight:800, cursor:"pointer", borderRadius:12, padding:"2px 8px",
                            border: on ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.12)",
                            background: on ? `${CYN}20` : "rgba(255,255,255,0.03)", color: on ? CYN : "#94a3b8",
                          }}>{c.l} {c.v === "jogo" ? "Atividades" : c.v === "guia" ? "Guias" : c.v === "site" ? "Sites" : "Docs"}</button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:4, flexShrink:0 }}>
                    <div style={{ display:"flex", gap:4 }}>
                      <button onClick={() => moverRecurso(r, "up")} title="Subir" style={{
                        background:"rgba(255,255,255,0.06)", border:"none", color:"#94a3b8",
                        borderRadius:8, padding:"4px 9px", cursor:"pointer", fontSize:12
                      }}>▲</button>
                      <button onClick={() => moverRecurso(r, "down")} title="Descer" style={{
                        background:"rgba(255,255,255,0.06)", border:"none", color:"#94a3b8",
                        borderRadius:8, padding:"4px 9px", cursor:"pointer", fontSize:12
                      }}>▼</button>
                    </div>
                    <div style={{ display:"flex", gap:4 }}>
                      <button onClick={() => { setEditRDraft({ titulo:r.titulo, icone:r.icone||"📄", url:r.url, desc:r.desc||"" }); setEditandoR(r.id); }} style={{
                        background:"rgba(255,255,255,0.06)", border:"none", color:"#94a3b8",
                        borderRadius:8, padding:"4px 9px", cursor:"pointer", fontSize:12
                      }}>✏️</button>
                      <button onClick={() => eliminarRecurso(r.id)} style={{
                        background:"rgba(244,63,94,0.10)", border:"none", color:PNK,
                        borderRadius:8, padding:"4px 9px", cursor:"pointer", fontSize:12
                      }}>🗑️</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
