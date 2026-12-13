// ================================================================
// Données des postes de pêche — Lac de Podensac
// Coordonnées réelles extraites de la carte Google Maps du lac
// ================================================================

// Tarifs pêche par pêcheur (source : flyer officiel)
const TARIFS_NUITS = { 1: 35, 2: 70, 3: 90, 4: 110, 5: 130, 6: 150, 7: 170 };
const TARIF_JOUR  = 20;  // Journée 12h
const TARIF_DEMI  = 15;  // Demi-journée

// Cartes (multi-sessions)
const CARTES_NUITS = [
  { label: "Carte 5 nuitées",  prix: 160 },
  { label: "Carte 10 nuitées", prix: 300 },
  { label: "Carte 20 nuitées", prix: 550 },
];
const CARTES_JOURS = [
  { label: "Carte 5 journées",  prix: 95  },
  { label: "Carte 10 journées", prix: 180 },
  { label: "Carte 20 journées", prix: 350 },
];

// Tarifs groupe (5 pêcheurs et plus)
const TARIFS_GROUPE = { demi: 10, jour: 15, nuit: 25 };

// Accompagnants (hors pêcheur, conjoint, enfant) — par personne
const TARIF_ACCOMPAGNANT = { demi: 5, jour: 10, nuit: 10 }; // ×nbNuits pour les séjours nuit
// 4ème canne (3 incluses par défaut) — formule max(20, duree×10) pour les nuits
const TARIF_4EME_CANNE = { jour: 10, nuit: 20 };

// Privatisation du plan d'eau
const TARIF_PRIVAT = 400;

// Location de matériel (tarifs par session)
const LOCATION_MATERIEL = [
  { id: 'sondeur-live',    label: 'Sondeur live',               emoji: '📡', prix_jour: 30, note: '1 unité disponible' },
  { id: 'canne-carnassier',label: 'Canne carnassier + leurres', emoji: '🎣', prix_jour: 20, note: 'Boîte de leurres incluse' },
  { id: 'canne-carpe-bat', label: 'Canne carpe batterie',       emoji: '🎣', prix_jour: 20, note: '' },
  { id: 'canne-coup',      label: 'Canne au coup + 1 ligne',    emoji: '🎣', prix_jour: 20, note: '' },
  { id: 'batterie-lithium',label: 'Batterie lithium',            emoji: '🔋', prix_jour: 10, note: '3 disponibles' },
  { id: 'moteur-electrique',label:'Moteur électrique',           emoji: '⚡', prix_jour: 10, note: '3 disponibles' },
  { id: 'epuisette',       label: 'Épuisette',                   emoji: '🪣', prix_jour: 10, note: '1 disponible' },
  { id: 'tapis',           label: 'Tapis de réception',          emoji: '🟫', prix_jour: 10, note: '1 disponible' },
  { id: 'toilettes-seches',label: 'Kit toilettes sèches',        emoji: '🚽', prix_jour: 10, note: '' },
  { id: 'canne-coup-mat',  label: 'Canne au coup + ligne & matériel', emoji: '🎣', prix_jour: 20, note: 'Matériel complet inclus' },
];
window.LOCATION_MATERIEL = LOCATION_MATERIEL;

const POSTES = [
  {
    id: 1,
    nom: "Poste 1",
    lat: 44.6513675, lng: -0.3413005,
    icon: "🌿",
    images: ["images/web/poste 1.jpg", "images/web/illustration poste 1.jpg"],
    description: "Premier poste de la rive nord du lac, idéal pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Avec son fond graveleux, ses encombres et sa berge d'en face à seulement 70 m, c'est un poste très favorable à la carpe : les poissons aiment s'y tenir, au plus près des arbres immergés. Attention : sur ce poste, un bas de ligne renforcé est indispensable.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Facile",
    profondeur: "2–7m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.6, avis: 38,
    captures: [],
    equipements: [],
    zone_ha: 1.20, note: "Zone de pêche à la nuitée — 1,20 ha",
  },
  {
    id: 2,
    nom: "Poste 2",
    lat: 44.6518999, lng: -0.342419,
    icon: "🪴",
    images: ["images/web/poste 2.jpg"],
    description: "Deuxième poste de la rive nord du lac, idéal pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Avec son fond graveleux, ses encombres et sa berge d'en face à seulement 100 m, c'est un poste très favorable à la carpe : les poissons aiment s'y tenir, au plus près des arbres immergés. Attention : sur ce poste, un bas de ligne renforcé est indispensable.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Facile",
    profondeur: "2–8m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.4, avis: 52,
    captures: [],
    equipements: [],
    zone_ha: 1.27, note: "Zone de pêche à la nuitée — 1,27 ha",
  },
  {
    id: 3,
    nom: "Poste 3",
    lat: 44.6525002, lng: -0.3434805,
    icon: "🦆",
    images: ["images/web/Poste 3.jpg", "images/web/poste 3 (2).jpg", "images/web/poste 3 (3).jpg", "images/web/poste 3 (4).jpg"],
    description: "Un poste idéal pour 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Sur son fond graveleux, il offre de beaux hauts-fonds, très intéressants à pêcher, qui tiennent le poisson.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Intermédiaire",
    profondeur: "2–8m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.5, avis: 27,
    captures: [],
    equipements: [],
    zone_ha: 1.22, note: "Zone de pêche à la nuitée — 1,22 ha",
  },
  {
    id: 4,
    nom: "Poste 4",
    lat: 44.6530008, lng: -0.3446801,
    icon: "⚓",
    images: ["images/web/poste 4.jpg", "images/web/illustation poste 4.jpg", "images/web/illustation poste 4 (2).jpg"],
    description: "Un poste idéal pour 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Un poste intéressant et assez productif, grâce à ses hauts-fonds qui sont de véritables zones d'alimentation pour les carpes.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Facile",
    profondeur: "2–8m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.3, avis: 44,
    captures: [],
    equipements: [],
    zone_ha: 1.33, note: "Zone de pêche à la nuitée — 1,33 ha",
  },
  {
    id: 5,
    nom: "Poste 5",
    lat: 44.6534109, lng: -0.3455524,
    icon: "🎣",
    images: ["images/web/poste 5.jpg", "images/web/illustation poste 5.jpg"],
    description: "Un poste pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Installé sur un haut-fond qui attire les poissons, c'est un poste productif. Seul bémol : il est en pente et offre peu de surface sur la berge, ce qui le rend moins agréable à vivre. Des travaux sont prévus courant 2027 pour améliorer ce point.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Intermédiaire",
    profondeur: "2–7m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.0, avis: 5,
    captures: [],
    equipements: [],
    zone_ha: 1.82, note: "Zone de pêche à la nuitée — 1,82 ha",
  },
  {
    id: 6,
    nom: "Poste 6",
    lat: 44.6539859, lng: -0.3473511,
    icon: "🌊",
    images: ["images/web/poste 6.jpg", "images/web/poste 6 (2).jpg", "images/web/poste 6 (3).jpg"],
    description: "Le plus grand poste du lac, pour 2 à 3 pêcheurs, et l'un des plus agréables à vivre : de larges espaces pour installer le campement et une pente douce vers l'eau, que les pêcheurs ont surnommée « la plage ». À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque, mise à disposition gracieusement par le propriétaire. Côté pêche, il offre beaucoup de pleine eau, mais aussi des bordures : celle d'en face est lointaine, mais elle est productive.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Intermédiaire",
    profondeur: "2–10m",
    fond: "Graveleux / Vaseux",
    capacite: 3,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.7, avis: 61,
    captures: [],
    equipements: [],
    zone_ha: 2.53, note: "Zone de pêche à la nuitée — 2,53 ha — 2 à 3 pêcheurs",
  },
  {
    id: 7,
    nom: "Poste 7 — Ponton Bois",
    lat: 44.6526519, lng: -0.3495224,
    icon: "🪵",
    images: ["images/web/poste 7 ponton.jpg"],
    description: "Poste avec ponton en bois de 22m². Plateforme stable et confortable surplombant l'eau. Accès direct depuis le parking central. Vue imprenable sur le lac.",
    poissons: ["Carpe", "Tanche", "Brème", "Perche"],
    difficulte: "Facile",
    profondeur: "1.5–3m",
    fond: "Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.8, avis: 73, acces_pmr: true,
    captures: [
      { espece: "Carpe",  poids: "12.1kg", date: "22 mai 2025", emoji: "🐟" },
      { espece: "Tanche", poids: "2.4kg",  date: "18 mai 2025", emoji: "🐟" },
      { espece: "Brème",  poids: "1.9kg",  date: "14 mai 2025", emoji: "🐟" },
      { espece: "Perche", poids: "0.8kg",  date: "10 mai 2025", emoji: "🐟" },
    ],
    equipements: ["Ponton bois 22m²", "Accès PMR", "Anneau d'amarrage", "Éclairage nocturne", "Table de préparation"],
    note: "Ponton bois 22m² — Accès voiture possible",
  },
  {
    id: 8,
    nom: "Poste 8 — Des Barques",
    lat: 44.6533971, lng: -0.3515996,
    icon: "⛵",
    description: "Poste situé près de l'aire des barques. En cours de finalisation. Accès aux embarcations (barques, canoës) à proximité immédiate.",
    poissons: ["Carpe", "Sandre", "Anguille"],
    difficulte: "Intermédiaire",
    profondeur: "2–4m",
    fond: "Vaseux / Limoneux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.2, avis: 12, acces_pmr: false,
    captures: [
      { espece: "Carpe",   poids: "9.3kg", date: "20 mai 2025", emoji: "🐟" },
      { espece: "Sandre",  poids: "3.6kg", date: "16 mai 2025", emoji: "🐟" },
      { espece: "Anguille",poids: "1.7kg", date: "11 mai 2025", emoji: "🐍" },
      { espece: "Carpe",   poids: "7.8kg", date: "5 mai 2025",  emoji: "🐟" },
    ],
    equipements: ["En cours de finalisation", "Proximité barques & canoës", "Rampe de mise à l'eau à 50m"],
    note: "Proche de l'aire barques",
  },
  {
    id: 9,
    nom: "Poste 9 — De la Cale",
    lat: 44.653821, lng: -0.3522097,
    icon: "🏗️",
    images: ["images/web/poste de la cale.jpg", "images/web/poste de la cale (2).jpg", "images/web/poste de la cale (3).jpg", "images/web/illustration poste cale.jpg"],
    description: "Poste accessible en voiture toute l'année grâce à sa rampe bétonnée. Idéal pour les pêcheurs qui amènent beaucoup de matériel. Proche des sanitaires.",
    poissons: ["Carpe", "Tanche", "Brème", "Sandre"],
    difficulte: "Facile",
    profondeur: "1.5–3.5m",
    fond: "Sableux / Béton",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.5, avis: 29, acces_pmr: true,
    captures: [
      { espece: "Carpe",  poids: "11.5kg", date: "23 mai 2025", emoji: "🐟" },
      { espece: "Tanche", poids: "2.0kg",  date: "19 mai 2025", emoji: "🐟" },
      { espece: "Sandre", poids: "4.1kg",  date: "15 mai 2025", emoji: "🐟" },
      { espece: "Brème",  poids: "1.6kg",  date: "9 mai 2025",  emoji: "🐟" },
    ],
    equipements: ["Accès voiture année", "Rampe de mise à l'eau", "WC à proximité", "Table pique-nique / BBQ", "Parking dédié"],
    note: "Accès possible toute l'année en voiture",
  },
  {
    id: 10,
    nom: "Poste 10 — Des Iris",
    lat: 44.6541539, lng: -0.3527693,
    icon: "🌸",
    images: ["images/web/poste des iris.jpg"],
    description: "Poste nommé pour ses magnifiques iris en fleurs au printemps. Zone 'toutes pêches' à proximité — carnassiers et pêche de rive. L'un des plus esthétiques du lac.",
    poissons: ["Carpe", "Sandre", "Brochet", "Tanche", "Anguille"],
    difficulte: "Intermédiaire",
    profondeur: "2–5m",
    fond: "Herbeux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    score: 4.9, avis: 41, acces_pmr: false,
    captures: [
      { espece: "Sandre",  poids: "6.8kg",  date: "22 mai 2025", emoji: "🐟" },
      { espece: "Brochet", poids: "7.4kg",  date: "17 mai 2025", emoji: "🐟" },
      { espece: "Carpe",   poids: "16.2kg", date: "12 mai 2025", emoji: "🏆" },
      { espece: "Anguille",poids: "2.1kg",  date: "6 mai 2025",  emoji: "🐍" },
    ],
    equipements: ["Accès voiture à 30m", "Zone toutes pêches adjacente", "Panneau faune & flore", "Ambiance iris au printemps"],
    note: "Accès à 30m en voiture — Zone toutes pêches à proximité",
    premium: true,
  },
];

// Équipements & points d'intérêt du lac
const AMENITIES = [
  { id: 'parking', nom: 'Parking',                   lat: 44.6529252, lng: -0.352212,  icon: '🅿️', desc: 'Parking principal — Merci de garer vos véhicules ici' },
  { id: 'wc',      nom: 'Toilettes',                  lat: 44.6533223, lng: -0.3519412, icon: '🚻', desc: 'Sanitaires disponibles' },
  { id: 'picnic1', nom: 'Table pique-nique & BBQ',    lat: 44.6532783, lng: -0.3513988, icon: '🍖', desc: 'Table de pique-nique avec barbecue' },
  { id: 'picnic2', nom: 'Table de pique-nique',       lat: 44.6537412, lng: -0.3522097, icon: '🌳', desc: 'Table de pique-nique' },
  { id: 'barques', nom: 'Barques & Canoës',           lat: 44.6535353, lng: -0.3515685, icon: '🛶', desc: 'Location de barques et canoës' },
  { id: 'rampe',   nom: "Rampe de mise à l'eau",      lat: 44.6537339, lng: -0.3519588, icon: '⛵', desc: "Rampe bétonnée — accès toute l'année" },
];

const LAC_CENTER = [44.6545, -0.3420];
const LAC_ZOOM   = 16;

window.POSTES       = POSTES;
window.AMENITIES    = AMENITIES;
window.LAC_CENTER   = LAC_CENTER;
window.LAC_ZOOM     = LAC_ZOOM;
window.TARIFS_NUITS = TARIFS_NUITS;
window.TARIF_JOUR   = TARIF_JOUR;
window.TARIF_DEMI   = TARIF_DEMI;
