import React from 'react';
import { CARD, CYN } from "../theme.jsx";

import PerguntaSemanal from './desafios/PerguntaSemanal.jsx';
import AutoAvaliacao   from './desafios/AutoAvaliacao.jsx';
import Satisfacao      from './desafios/Satisfacao.jsx';
import QuizCenarios    from './desafios/QuizCenarios.jsx';

function LockedFeature({ label }) {
  return (
    <div style={{ ...CARD, textAlign:"center", padding:"48px 20px", marginTop:16 }}>
      <div style={{ fontSize:48, marginBottom:12 }}>🔐</div>
      <div style={{ fontWeight:900, fontSize:15, color:"#94a3b8", marginBottom:8 }}>{label}</div>
      <div style={{ fontSize:13, color:"#94a3b8", lineHeight:1.6 }}>
        A Teresa ainda não lançou esta secção.<br/>Fica atento!
      </div>
    </div>
  );
}

const ECRAS = {
  pergunta: { titulo:"💬 Pergunta da Semana",       feature:"perguntaSemanal", Ecra:PerguntaSemanal },
  auto:     { titulo:"📊 Autoavaliação",            feature:"autoAvaliacao",   Ecra:AutoAvaliacao },
  satisf:   { titulo:"😊 Avaliação de Satisfação",  feature:"satisfacao",      Ecra:Satisfacao },
  quiz:     { titulo:"🧠 Dilema",                   feature:null,              Ecra:QuizCenarios },
};

// Um ecrã de cada vez, aberto a partir das Ações Pendentes do Início. Já não
// tem separador na barra: o que já foi respondido revê-se no Perfil > Respostas.
export default function DesafiosTab({ user, data, subTab = "auto", onVoltar, features = {} }) {
  const { titulo, feature, Ecra } = ECRAS[subTab] || ECRAS.auto;
  return (
    <div style={{ padding: "18px 16px" }}>
      <button onClick={onVoltar} style={{
        background:`${CYN}12`, border:`1px solid ${CYN}40`, color:CYN,
        borderRadius:12, padding:"8px 14px", fontSize:12, fontWeight:800, cursor:"pointer", marginBottom:14,
      }}>← Início</button>
      <div style={{ fontSize:18, fontWeight:900, color:"var(--card-text, #fff)", marginBottom:14 }}>{titulo}</div>
      {feature && !features[feature]
        ? <LockedFeature label={titulo} />
        : <Ecra user={user} data={data} />}
    </div>
  );
}
