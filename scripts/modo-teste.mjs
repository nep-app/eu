// MODO DE TESTE — `npm run teste`
// Arranca uma base de dados a fingir (emuladores do Firebase), cria contas
// inventadas e abre a app ligada a ela. Nada toca nos dados verdadeiros.
// Contas criadas (password de todas: teste123): demo, admin, teresa, carina.
// Precisa de Java 21+ na máquina (as sessões na cloud têm).
import { spawn } from 'node:child_process';

const PROJETO = 'demo-jeep';
const PASSWORD = 'teste123';
const CONTAS = ['demo', 'admin', 'teresa', 'carina'];
const AUTH = 'http://127.0.0.1:9099';

const filhos = [];
const arrancar = (cmd, args, env = {}) => {
  const f = spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  filhos.push(f);
  return f;
};
const fechar = () => { for (const f of filhos) { try { f.kill('SIGINT'); } catch {} } };
process.on('SIGINT', () => { fechar(); process.exit(0); });
process.on('SIGTERM', () => { fechar(); process.exit(0); });

// firebase-tools 14: a versão seguinte exige Java 25, que estas máquinas não têm.
const emu = arrancar('npx', ['-y', 'firebase-tools@14', 'emulators:start',
  '--only', 'auth,firestore,storage', '--project', PROJETO]);
emu.on('exit', (c) => { if (c) { console.error('A base de dados a fingir não arrancou.'); fechar(); process.exit(1); } });

async function esperar() {
  for (let i = 0; i < 90; i++) {
    try { const r = await fetch(AUTH); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('A base de dados a fingir demorou demasiado a arrancar.');
}

async function criarContas() {
  for (const u of CONTAS) {
    const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=teste`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `${u}@jeep.app`, password: PASSWORD, returnSecureToken: true }),
    });
    const j = await r.json();
    if (!r.ok && j?.error?.message !== 'EMAIL_EXISTS') throw new Error(`Conta ${u}: ${j?.error?.message}`);
  }
}

try {
  await esperar();
  await criarContas();
  console.log(`\n✅ Modo de teste pronto. Contas: ${CONTAS.join(', ')} · password: ${PASSWORD}\n`);
  arrancar('npx', ['vite', ...process.argv.slice(2)], { VITE_USE_EMULATORS: '1' });
} catch (e) {
  console.error(e.message); fechar(); process.exit(1);
}
