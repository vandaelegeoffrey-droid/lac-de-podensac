// ================================================================
// Vraies prises du lac : poissons modélisés d'après leur photo
// (robe et silhouette fabriquées par outils/prises.py).
//
// N'écrire que ce qui est confirmé. Champs facultatifs, absents de la fiche s'ils manquent :
//   cm       longueur en centimètres (donne aussi la taille du poisson en 3D)
//   kg       poids
//   date     'AAAA-MM-JJ', ou 'AAAA-MM' si le jour n'est pas connu
//   poste    numéro du poste (js/postes.js) : le poisson nage alors devant ce poste
//   lieu     texte libre, si ce n'est pas un poste
//   pecheur  prénom ou nom à afficher
// Sans poste, le poisson est placé dans un coin qui convient à son espèce.
// ================================================================
export const PRISES = [
  { id: 16, nom: 'Carpe miroir linéaire', espece: 'lineaire' },
  { id: 20, nom: 'Esturgeon noir', espece: 'noir' },
  { id: 3, nom: 'Carpe commune', espece: 'commune', cm: 80, kg: 6, date: '2025-09', poste: 2, pecheur: 'Jérome Ribereau' },
  { id: 2, nom: 'Brochet', espece: 'brochet' },
  { id: 5, nom: 'Carpe miroir', espece: 'miroir', date: '2026-07-18' },
  { id: 10, nom: 'Sandre', espece: 'sandre' },
  { id: 23, nom: 'Black-bass', espece: 'bass' },
  { id: 4, nom: 'Carpe miroir', espece: 'miroir', date: '2026-06-20' },
  { id: 1, nom: 'Esturgeon', espece: 'baeri' },
  { id: 22, nom: 'Perche', espece: 'perche' },
  { id: 13, nom: 'Carpe miroir', espece: 'miroir' },
  { id: 15, nom: 'Esturgeon noir', espece: 'noir', cm: 150, kg: 15, date: '2026-05', poste: 1, pecheur: 'Laurent' },
  { id: 19, nom: 'Carpe commune', espece: 'commune' },
  { id: 7, nom: 'Carpe miroir', espece: 'miroir' },
  { id: 6, nom: 'Esturgeon', espece: 'baeri' },
  { id: 17, nom: 'Carpe miroir', espece: 'miroir' },
  { id: 24, nom: 'Carpe miroir linéaire', espece: 'lineaire', cm: 70, kg: 5, date: '2026-08-12', poste: 2, pecheur: 'Wilfried Dubourdieu' },
  { id: 25, nom: 'Carpe miroir', espece: 'miroir', cm: 75, kg: 6, poste: 1, pecheur: 'Eric' },
  { id: 26, nom: 'Carpe commune', espece: 'commune', cm: 79, kg: 6, poste: 7, pecheur: 'Manuel' },
  { id: 27, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 4, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 28, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 5, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 29, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 3, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 30, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 6, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 31, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 8, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 32, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 9, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 33, nom: 'Brochet', espece: 'brochet', cm: 70, kg: 2.5, date: '2026-01-26', poste: 10, pecheur: 'Julien Nobre', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 34, nom: 'Brochet', espece: 'brochet', cm: 68, kg: 2.4, date: '2025-12-15', poste: 8, pecheur: 'Charline Petrou', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 35, nom: 'Brochet', espece: 'brochet', cm: 68, kg: 2.4, date: '2025-12-22', poste: 8, pecheur: 'Charline Petrou', appat: 'Replicant wobble ou blade jig Sakura' },
  { id: 36, nom: 'Brochet', espece: 'brochet', cm: 65, kg: 2.2, date: '2025-02-10', poste: 1, pecheur: 'Florian Bousquet' },
  { id: 37, nom: 'Brochet', espece: 'brochet', cm: 40, estime: 40, date: '2024-12-07', poste: 7, pecheur: 'Florian Bousquet' },
  { id: 38, nom: 'Brochet', espece: 'brochet', cm: 40, estime: 40, date: '2024-12-07', poste: 6, pecheur: 'Florian Bousquet' },
  { id: 39, nom: 'Brochet', espece: 'brochet', cm: 40, estime: 40, date: '2024-12-07', poste: 2, pecheur: 'Florian Bousquet' },
];

/** Grossissement des poissons sous l'eau : une carpe de 80 cm mesure 1,5 unité, comme les autres habitants. */
export const GROSSIR = 1.85;

/** Lignes de la fiche : [intitulé, valeur], seulement ce qui est connu. `estime` : taille évaluée d'après la photo, oubliée dès qu'elle est corrigée dans l'admin. */
export function faits(p, nomPoste) {
  const jour = d => /^\d{4}-\d\d$/.test(d) ? new Date(d + '-01T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : (/^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : d);
  const nombre = v => v.toLocaleString('fr-FR');
  return [
    p.cm && ['Taille', (p.estime === p.cm ? 'environ ' : '') + (p.cm >= 100 ? (p.cm / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' m' : nombre(p.cm) + ' cm')],
    p.kg && ['Poids', nombre(p.kg) + ' kg'],
    p.appat && ['Pris avec', p.appat],
    p.date && ['Date', jour(p.date)],
    (nomPoste || p.lieu) && ['Lieu', nomPoste || p.lieu],
    p.pecheur && ['Pêcheur', p.pecheur],
  ].filter(Boolean);
}
