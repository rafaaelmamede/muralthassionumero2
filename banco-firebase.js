/* Banco de verdade, usado só pelo painel. Quem pode gravar é decidido pelas regras do Firestore, não por este arquivo. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, writeBatch } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp(FIREBASE), auth = getAuth(app), db = getFirestore(app);
auth.languageCode = 'pt-BR';

export const lista = async () => (await getDocs(collection(db, 'obras'))).docs.map(d => ({ ...d.data(), id: d.id }));
export async function foto(id) { const d = await getDoc(doc(db, 'fotos', id)); if (!d.exists()) throw new Error('sem foto'); return d.data().dados; }
export function salva({ id, ...obra }, novas = [], apagadas = []) {
  const b = writeBatch(db); // tudo ou nada: a obra nunca fica sem as fotos
  b.set(doc(db, 'obras', id), obra); b.set(doc(db, 'site', 'estado'), { iniciado: true });
  novas.forEach(f => b.set(doc(db, 'fotos', f.id), { obra: id, dados: f.dados })); apagadas.forEach(f => b.delete(doc(db, 'fotos', f)));
  return b.commit();
}
export function apaga(obra) {
  const b = writeBatch(db); [...obra.telas, ...obra.detalhes].forEach(f => b.delete(doc(db, 'fotos', f))); b.delete(doc(db, 'obras', obra.id));
  return b.commit();
}
export function muda(varias) { const b = writeBatch(db); varias.forEach(([id, campos]) => b.update(doc(db, 'obras', id), campos)); return b.commit(); }

/* Só o dono consegue ler este documento; é assim que o painel descobre se a conta é a certa */
async function ehDono() { try { await getDoc(doc(db, 'conta', 'dono')); return true; } catch (e) { if (e.code === 'permission-denied') return false; throw e; } }
export function aoTrocarConta(f) { onAuthStateChanged(auth, async u => { try { f(u && { nome: u.email, dono: await ehDono() }); } catch (e) { f(null, e); } }); }
export function entra() { const g = new GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, g); }
export const sai = () => signOut(auth);
