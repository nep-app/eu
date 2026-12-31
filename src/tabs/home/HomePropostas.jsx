import React from 'react';
import { doc, setDoc, deleteDoc, updateDoc } from "firebase/firestore";
import { db, notifyAdmin } from "../../firebase.js";
import { SL, Linkify } from "../../theme.jsx";
import { nowLabel } from "../../data.js";

function fmtDatePt(str) {
  if (!str || typeof str !== "string") return "";
  const [y, m, d] = str.split("-");
  const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
  return `${parseInt(d)} ${MESES[parseInt(m)-1]} ${y}`;
}

const NOMES_FIXAS = ["Pergunta da semana","Autoavaliação mensal","Satisfação","Plano Individual (PIA)","Autoavaliação"];

// Eventos propostos e sugestões de tarefas da Teresa ainda sem resposta.
export function propostasDe(user, data) {
  const eventos = (data.events || []).filter(e =>
    e.accepted === false && (e.userId === user.username || e.userId === "all"));
  const tarefas = (data.todos || []).filter(t => t.addedBy === "teresa" && t.accepted === false && !NOMES_FIXAS.includes(t.text));
  return { eventos, tarefas, total: eventos.length + tarefas.length };
}

// Vive no topo do cartão da Agenda: ao aceitar, o evento passa para a agenda e
// a tarefa para «A minha lista», logo ali em baixo.
export default function HomePropostas({ user, data }) {
  const uData = data.userData || {};
  const { eventos, tarefas, total } = propostasDe(user, data);
  if (total === 0) return null;

  async function aceitarTarefa(id) {
    await updateDoc(doc(db, "todos", user.username, "items", id), { accepted:true, shared:true });
    await notifyAdmin({ tipo:"TAREFA_ACEITE", jovem:user.username, ts:Date.now(), lida:false });
    const newHistory = [...(data.history || []), { date:nowLabel(), action:"Aceitou uma tarefa sugerida", ts:Date.now(), xp:5 }];
    await setDoc(doc(db, "userData", user.username), { history:newHistory, weekXp:(uData.weekXp||0)+5 }, { merge:true });
  }

  async function recusarTarefa(id) {
    if (!window.confirm("Recusar esta sugestão?")) return;
    await deleteDoc(doc(db, "todos", user.username, "items", id));
    await notifyAdmin({ tipo:"TAREFA_RECUSADA", jovem:user.username, ts:Date.now(), lida:false });
  }

  async function aceitarEvento(id) {
    await updateDoc(doc(db, "events", id), { accepted: true });
    await notifyAdmin({ tipo:"EVENTO_ACEITE", jovem:user.username, ts:Date.now(), lida:false });
  }

  async function recusarEvento(id) {
    if (!window.confirm("Recusar este evento?")) return;
    await deleteDoc(doc(db, "events", id));
    await notifyAdmin({ tipo:"EVENTO_RECUSADO", jovem:user.username, ts:Date.now(), lida:false });
  }

  const linhas = [
    ...eventos.map(ev => ({ id:ev.id, icone:"📅", tipo:"Evento", texto:ev.title,
      quando:`${fmtDatePt(ev.date)}${ev.time ? ` às ${ev.time}` : ""}`, sim:() => aceitarEvento(ev.id), nao:() => recusarEvento(ev.id) })),
    ...tarefas.map(t => ({ id:t.id, icone:"✅", tipo:"Tarefa", texto:t.text,
      quando: t.due ? `Até ${fmtDatePt(t.due)}` : "", sim:() => aceitarTarefa(t.id), nao:() => recusarTarefa(t.id) })),
  ];
  const b = { flex:1, padding:"9px", borderRadius:10, fontWeight:800, cursor:"pointer", fontSize:12 };
  return (
    <div style={{ borderBottom:"1px solid rgba(45,58,111,0.18)", paddingBottom:8, marginBottom:14 }}>
      <div style={SL}>📩 A Teresa propõe</div>
      {linhas.map(l => (
        <div key={l.id} style={{ padding:"12px 14px", borderRadius:14, marginBottom:8, background:"#d9efef", border:"1px solid #0d505655" }}>
          <div style={{ display:"flex", gap:12, alignItems:"flex-start" }}>
            <span style={{ fontSize:16 }}>{l.icone}</span>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:13, fontWeight:800, color:"#12162b" }}><Linkify>{l.texto}</Linkify></div>
              <div style={{ fontSize:11, fontWeight:700, color:"#0d5056", marginTop:2 }}>{l.tipo}{l.quando ? ` · ${l.quando}` : ""}</div>
            </div>
          </div>
          <div style={{ display:"flex", gap:8, marginTop:10 }}>
            <button onClick={l.sim} style={{ ...b, background:"#2d3a6f", color:"#ffffff", border:"none" }}>Aceitar</button>
            <button onClick={l.nao} style={{ ...b, background:"rgba(255,255,255,0.7)", color:"#8a0f2e", border:"1px solid rgba(138,15,46,0.35)" }}>Recusar</button>
          </div>
        </div>
      ))}
    </div>
  );
}
