import React, { useState } from 'react';
import { BLOCKED_USERNAMES } from "../../data.js";

// Lista de jovens com quem já saiu do programa arrumado num grupo fechado,
// "Ex-jovens". Só muda a vista: os dados deles ficam todos onde estavam.
export default function ListaJovens({ lista, render, grelha = null }) {
  const [aberto, setAberto] = useState(false);
  const ativos = lista.filter(j => !BLOCKED_USERNAMES.includes(j.username));
  const ex     = lista.filter(j => BLOCKED_USERNAMES.includes(j.username));
  const envolver = filhos => grelha ? <div style={grelha}>{filhos}</div> : filhos;
  return (
    <>
      {envolver(ativos.map(render))}
      {ex.length > 0 && (
        <button onClick={() => setAberto(v => !v)} aria-expanded={aberto} style={{
          width:"100%", display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer",
          margin:"12px 0", padding:"11px 16px", borderRadius:14, textAlign:"left",
          background:"rgba(255,255,255,0.55)", border:"1px dashed rgba(45,58,111,0.35)",
          color:"#2d3a6f", fontSize:12, fontWeight:800,
        }}>
          <span>🗂️ Ex-jovens ({ex.length})</span><span>{aberto ? "▲" : "▼"}</span>
        </button>
      )}
      {aberto && envolver(ex.map(render))}
    </>
  );
}
