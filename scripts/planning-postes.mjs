import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const POSTES = [1, 2, 3, 4, 5, 6];

const iso = d => d.toISOString().slice(0, 10);

function datesDuSejour(r) {
  if (Array.isArray(r.dates) && r.dates.length) return r.dates;
  const debut = r.dateDebut || r.date;
  if (!debut) return [];
  const fin = r.dateFin && r.dateFin > debut ? r.dateFin : debut;
  const liste = [];
  for (let d = new Date(debut + 'T00:00:00Z'); iso(d) <= fin && liste.length < 60; d.setUTCDate(d.getUTCDate() + 1)) liste.push(iso(d));
  return liste;
}

export function construire(reservations, maintenant = new Date()) {
  const postes = Object.fromEntries(POSTES.map(p => [String(p), []]));
  for (const r of reservations) {
    if (r.type !== 'peche' || r.status === 'cancelled') continue;
    const poste = Number(r.posteId);
    if (!POSTES.includes(poste)) continue;
    const periode = String(r.formule || '').startsWith('nuit') ? 'nuit' : 'jour';
    for (const date of datesDuSejour(r)) {
      postes[String(poste)].push({ date, periode });
    }
  }
  for (const liste of Object.values(postes)) {
    liste.sort((a, b) => a.date.localeCompare(b.date) || a.periode.localeCompare(b.periode));
  }
  return { genereLe: maintenant.toISOString(), postes };
}

async function main() {
  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const cle = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!cle) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT manquant');
  initializeApp({ credential: cert(JSON.parse(cle)) });
  const snap = await getFirestore().collection('reservations').get();
  const reservations = snap.docs.map(d => d.data());
  const sortie = construire(reservations);
  const chemin = process.argv[2] || 'planning-postes.json';
  const precedent = existsSync(chemin) ? JSON.parse(readFileSync(chemin, 'utf8')) : null;
  if (precedent && JSON.stringify(precedent.postes) === JSON.stringify(sortie.postes)) {
    console.log('Planning inchangé');
    return;
  }
  writeFileSync(chemin, JSON.stringify(sortie, null, 2) + '\n');
  console.log(`Écrit ${chemin} (${reservations.length} réservations lues)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(err); process.exit(1); });
}
