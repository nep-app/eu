import React, { useState, useEffect } from 'react';
import { doc, collection, onSnapshot, deleteDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL } from "../../theme.jsx";
import { CARTOES_CLARO } from "../../temaClaro.js";
import AdminPedidos from './AdminPedidos.jsx';
import AdminMural from './AdminMural.jsx';
import AdminMsgs from './AdminMsgs.jsx';
import AdminQuizzes from './AdminQuizzes.jsx';
import AdminVotacoes from './AdminVotacoes.jsx';
import AdminMissoes from './AdminMissoes.jsx';
import AdminAgenda from './AdminAgenda.jsx';
import AdminTarefas from './AdminTarefas.jsx';
import { PerguntaManager, AutoavAdmin } from './AdminPrograma.jsx';

// 🚀 Lançar: o sítio único para mandar coisas aos jovens. Primeiro escolhe-se o
// quê; cada formulário trata do resto (para quem, quando, com push ou sem).
const C = CARTOES_CLARO;
const O_QUE = [
  ["pedido",   "📋", "Pedido ou lembrete", "Autoavaliação, Satisfação, PIA, Roda, Raio-X", C.azul],
  ["forum",    "🌐", "Post ou pergunta",   "No fórum, com ou sem destaque no Início", C.rosa],
  ["mensagem", "💬", "Mensagem",           "A todos ou só a uma pessoa", C.verde],
  ["dilemas",  "🧠", "Dilema",             "Cria e vê as respostas", C.salva],
  ["votacoes", "🗳️", "Votação",            "Datas ou opções", C.amarelo],
  ["missoes",  "🎯", "Missão",             "Com XP e prazo", C.coral],
  ["agenda",   "📅", "Evento",             "Propor ou pôr na agenda", C.ceu],
  ["tarefas",  "✅", "Tarefa",             "Propor ou pôr na lista", C.caramelo],
  ["recurso",  "📚", "Recurso",            "Guia, site, jogo ou documento", C.lilas],
];
const VER = [
  ["autoav",   "📊", "Autoavaliações", "Ronda atual e anteriores"],
  ["pergunta", "💬", "Pergunta da Semana", "Respostas e arquivo"],
];
const TIPO_LABEL = {
  pergunta:"💬 Pergunta", pedido:"📋 Pedido", mensagem:"✉️ Mensagem",
  forum:"🌐 Fórum", dilema:"🧠 Dilema", votacao:"🗳️ Votação", missao:"🎯 Missão",
};
// Onde se edita cada tipo de agendamento.
const ONDE = { pergunta:"pergunta", pedido:"pedido", mensagem:"mensagem", forum:"forum", dilema:"dilemas", votacao:"votacoes", missao:"missoes" };

// Tudo o que ainda vai sair sozinho, de qualquer tipo.
function PorSair({ abrir }) {
  const [agendados, setAgendados] = useState([]);
  useEffect(() => onSnapshot(collection(db, "agendados"), snap =>
    setAgendados(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(a => !a.done)
      .sort((a, b) => (a.publishAt || 0) - (b.publishAt || 0)))), []);
  async function cancelar(id) {
    if (!window.confirm("Cancelar este agendamento? Não será publicado.")) return;
    await deleteDoc(doc(db, "agendados", id));
  }
  return (
    <div style={CARD}>
      <div style={SL}>⏰ Agendado, por sair ({agendados.length})</div>
      {agendados.length === 0 && <div style={{ fontSize:12, color:"#94a3b8" }}>Nada agendado.</div>}
      {agendados.map(a => {
        const quando = new Date(a.publishAt || 0).toLocaleDateString("pt-PT", { weekday:"short", day:"numeric", month:"short" }) + (a.slot ? ` às ${a.slot}` : "");
        const texto = (a.payload?.texto || a.payload?.text || a.payload?.title || "").replace(/\s+/g, " ");
        return (
          <div key={a.id} style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 12px", marginBottom:6, background:"rgba(0,0,0,0.2)", borderRadius:12 }}>
            <button onClick={() => ONDE[a.tipo] && abrir(ONDE[a.tipo])} style={{ flex:1, minWidth:0, background:"none", border:"none", padding:0, textAlign:"left", cursor:"pointer" }}>
              <div style={{ fontSize:12, color:"#e2e8f0", fontWeight:800, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {TIPO_LABEL[a.tipo] || a.tipo}{texto ? `: ${texto}` : ""}
              </div>
              <div style={{ fontSize:11, color:"#94a3b8", fontWeight:700 }}>{quando}{a.payload?.push ? " · 🔔 push" : ""}</div>
            </button>
            <button onClick={() => cancelar(a.id)} style={{ background:"none", border:"1px solid #f43f5e", color:"#f43f5e", borderRadius:8, padding:"4px 10px", fontSize:11, fontWeight:800, cursor:"pointer", flexShrink:0 }}>Cancelar</button>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminLancar({ allShared, events, missions, activeQ, alvo, setAlvo }) {
  const sub = alvo?.id || null;
  const abrir = id => { setAlvo(id ? { id } : null); window.scrollTo?.(0, 0); };

  if (sub) return (
    <div>
      <button onClick={() => abrir(null)} style={{
        background:"rgba(255,255,255,0.7)", border:"1px solid rgba(45,58,111,0.3)", color:"#2d3a6f",
        borderRadius:12, padding:"8px 14px", fontSize:12, fontWeight:800, cursor:"pointer", marginBottom:14,
      }}>← Lançar</button>
      {sub === "pedido"   && <AdminPedidos allShared={allShared} preset={alvo.preset} />}
      {sub === "forum"    && <AdminMural only="forum" />}
      {sub === "recurso"  && <AdminMural only="recursos" />}
      {sub === "mensagem" && <AdminMsgs />}
      {sub === "dilemas"  && <AdminQuizzes allShared={allShared} />}
      {sub === "votacoes" && <AdminVotacoes />}
      {sub === "missoes"  && <AdminMissoes missions={missions} allShared={allShared} />}
      {sub === "agenda"   && <AdminAgenda events={events} />}
      {sub === "tarefas"  && <AdminTarefas />}
      {sub === "autoav"   && <AutoavAdmin allShared={allShared} />}
      {sub === "pergunta" && <PerguntaManager allShared={allShared} activeQ={activeQ} />}
    </div>
  );

  return (
    <div>
      <div style={{ fontSize:16, fontWeight:900, color:"#12162b", marginBottom:12 }}>O que queres lançar?</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 }}>
        {O_QUE.map(([id, icone, nome, desc, cor]) => (
          <button key={id} onClick={() => abrir(id)} style={{
            textAlign:"left", cursor:"pointer", padding:"14px", borderRadius:18,
            background:cor.bg, border:`1px solid ${cor.border}`, borderLeft:`4px solid ${cor.dot}`,
          }}>
            <div style={{ fontSize:22, marginBottom:6 }}>{icone}</div>
            <div style={{ fontSize:14, fontWeight:900, color:cor.text }}>{nome}</div>
            <div style={{ fontSize:11, color:cor.sub, marginTop:3, lineHeight:1.4 }}>{desc}</div>
          </button>
        ))}
      </div>
      <PorSair abrir={abrir} />
      <div style={CARD}>
        <div style={SL}>🗂️ Ver o que já responderam</div>
        {VER.map(([id, icone, nome, desc]) => (
          <button key={id} onClick={() => abrir(id)} style={{
            width:"100%", display:"flex", alignItems:"center", gap:12, textAlign:"left", cursor:"pointer",
            padding:"11px 12px", borderRadius:12, marginBottom:6, background:"rgba(255,255,255,0.6)", border:"1px solid rgba(45,58,111,0.2)",
          }}>
            <span style={{ fontSize:20 }}>{icone}</span>
            <span style={{ flex:1 }}>
              <span style={{ display:"block", fontSize:13, fontWeight:800, color:"#12162b" }}>{nome}</span>
              <span style={{ display:"block", fontSize:11, color:"#2d3a6f" }}>{desc}</span>
            </span>
            <span style={{ color:"#2d3a6f", fontWeight:900 }}>›</span>
          </button>
        ))}
      </div>
    </div>
  );
}
