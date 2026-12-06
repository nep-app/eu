import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Avisos from './aviso.jsx';

// ── ATUALIZAÇÃO AUTOMÁTICA ───────────────────────────────────────────────────
// Os jovens não sabem (nem têm de saber) que saiu versão nova, e ninguém faz
// "refresh forçado". Por isso a app trata disso sozinha:
//  · pergunta se há versão nova sempre que é aberta ou volta ao ecrã;
//  · volta a perguntar de hora a hora, para quem a deixa aberta dias seguidos;
//  · quando a versão nova assume, recarrega-se a si própria uma única vez.
if ('serviceWorker' in navigator) {
  // Já havia uma versão a controlar a página? Se não havia, esta é a primeira
  // instalação e NÃO se recarrega (senão a app pisca logo na primeira abertura).
  const jaTinhaVersao = !!navigator.serviceWorker.controller;
  let aRecarregar = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!jaTinhaVersao || aRecarregar) return;
    aRecarregar = true;
    window.location.reload();
  });

  const verificarVersao = () => {
    navigator.serviceWorker.getRegistration()
      .then(reg => reg && reg.update())
      .catch(() => {});   // sem internet: fica como está, tenta na próxima
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificarVersao();
  });
  window.addEventListener('focus', verificarVersao);
  setInterval(verificarVersao, 60 * 60 * 1000);
  verificarVersao();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <Avisos />
  </StrictMode>
);
