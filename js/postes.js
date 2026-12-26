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
const TARIF_ACCOMPAGNANT = { demi: 5, jour: 5, nuit: 10 }; // ×nbNuits pour les séjours nuit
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
    images: ["/images/web/poste 1.jpg", "/images/web/illustration poste 1.jpg", "/images/web/postes/poste-1-rive.jpg", "/images/web/postes/poste-1-eau-claire.jpg"],
    description: "Premier poste de la rive nord du lac, idéal pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Avec son fond graveleux, ses encombres et sa berge d'en face à seulement 70 m, c'est un poste très favorable à la carpe : les poissons aiment s'y tenir, au plus près des arbres immergés. Attention : sur ce poste, un bas de ligne renforcé est indispensable.",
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
    images: ["/images/web/poste 2.jpg", "/images/web/postes/poste-2-table.jpg", "/images/web/postes/poste-2-saule.jpg", "/images/web/postes/poste-2-acces.jpg"],
    description: "Deuxième poste de la rive nord du lac, idéal pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Avec son fond graveleux, ses encombres et sa berge d'en face à seulement 100 m, c'est un poste très favorable à la carpe : les poissons aiment s'y tenir, au plus près des arbres immergés. C'est d'ailleurs sur ce poste que l'enduro 2026 a été remporté ! Attention : sur ce poste, un bas de ligne renforcé est indispensable.",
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
    images: ["/images/web/Poste 3.jpg", "/images/web/poste 3 (2).jpg", "/images/web/poste 3 (3).jpg", "/images/web/poste 3 (4).jpg", "/images/web/postes/poste-3-vue-lac.jpg", "/images/web/postes/poste-3-chemin.jpg"],
    description: "Un poste idéal pour 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Sur son fond graveleux, il offre de beaux hauts-fonds, très intéressants à pêcher, qui tiennent le poisson.",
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
    images: ["/images/web/poste 4.jpg?v=2", "/images/web/illustation poste 4.jpg", "/images/web/illustation poste 4 (2).jpg", "/images/web/postes/poste-4-vue-lac.jpg", "/images/web/postes/poste-4-emplacement.jpg"],
    description: "Un poste idéal pour 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Un poste intéressant et assez productif, grâce à ses hauts-fonds qui sont de véritables zones d'alimentation pour les carpes.",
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
    images: ["/images/web/postes/poste-5-vue-lac.jpg", "/images/web/postes/poste-5-chemin.jpg", "/images/web/poste 5.jpg", "/images/web/illustation poste 5.jpg"],
    description: "Un poste pour 1 à 2 pêcheurs. À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Installé sur un haut-fond qui attire les poissons, c'est un poste productif. Seul bémol : il est en pente et offre peu de surface sur la berge, ce qui le rend moins agréable à vivre. Des travaux sont prévus courant 2027 pour améliorer ce point.",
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
    images: ["/images/web/poste 6.jpg", "/images/web/poste 6 (2).jpg", "/images/web/poste 6 (3).jpg", "/images/web/postes/poste-6-vue-lac.jpg"],
    description: "Le plus grand poste du lac, pour 2 à 3 pêcheurs, et l'un des plus agréables à vivre : de larges espaces pour installer le campement et une pente douce vers l'eau, que les pêcheurs ont surnommée « la plage ». À la belle saison, on y accède en véhicule directement depuis le parking principal ; en hiver, il ne se rejoint qu'en barque : nous vous prêtons gratuitement une grande barque avec moteur et batterie, que vous gardez pour pêcher pendant tout le séjour. Côté pêche, il offre beaucoup de pleine eau, mais aussi des bordures : celle d'en face est lointaine, mais elle est productive.",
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
    images: ["/images/web/poste 7 ponton.jpg", "/images/web/postes/poste-7-ponton-barque.jpg"],
    description: "Un poste avec son ponton en bois de 22 m² : une plateforme stable et confortable qui surplombe l'eau, avec une vue imprenable sur le lac. Il laisse en revanche peu de place pour le campement. Accès direct depuis le parking central, toute l'année. Attention : ce poste se trouve dans la zone carnassier, il n'est donc généralement louable que pendant l'hiver.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Facile",
    profondeur: "1,5–9m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    sur_demande: true, // réservation uniquement sur demande (surtout l'hiver)
    score: 4.8, avis: 73,
    captures: [],
    equipements: ["Ponton bois 22 m²"],
    note: "Ponton bois 22m² — Accès voiture possible",
  },
  {
    id: 8,
    nom: "Poste 8 — Des Barques",
    lat: 44.6533971, lng: -0.3515996,
    icon: "⛵",
    images: ["/images/web/postes/poste-8-ponton.jpg"],
    description: "Un poste installé sur un ponton flottant, tout près de l'aire des barques. Il n'est accessible que pour la pêche à la ligne, ou exceptionnellement en hiver, selon les conditions climatiques.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Intermédiaire",
    profondeur: "2–6m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    sur_demande: true, // réservation uniquement sur demande (surtout l'hiver)
    score: 4.2, avis: 12,
    captures: [],
    equipements: ["Ponton flottant"],
    note: "Proche de l'aire barques",
  },
  {
    id: 9,
    nom: "Poste 9 — De la Cale",
    lat: 44.653821, lng: -0.3522097,
    icon: "🏗️",
    images: ["/images/web/poste de la cale.jpg", "/images/web/poste de la cale (2).jpg", "/images/web/poste de la cale (3).jpg", "/images/web/illustration poste cale.jpg", "/images/web/postes/poste-9-emplacement.jpg", "/images/web/postes/poste-9-table.jpg"],
    description: "Un poste accessible en véhicule toute l'année. Situé dans la zone carnassier du lac, il n'est généralement louable pour la carpe qu'en hiver. C'est un poste très intéressant, avec des hauts-fonds et une berge productive : c'est d'ailleurs ici que l'enduro 2025 a été remporté !",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Facile",
    profondeur: "2–6m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    sur_demande: true, // réservation uniquement sur demande (surtout l'hiver)
    score: 4.5, avis: 29,
    captures: [],
    equipements: ["Table de pique-nique"],
    note: "Accès voiture possible toute l'année",
  },
  {
    id: 10,
    nom: "Poste 10 — Des Iris",
    lat: 44.6541539, lng: -0.3527693,
    icon: "🌸",
    images: ["/images/web/poste des iris.jpg", "/images/web/postes/poste-10-ponton.jpg", "/images/web/postes/poste-10-bivouac.jpg", "/images/web/postes/poste-10-camping-car.jpg"],
    description: "Un poste qui doit son nom à ses magnifiques iris en fleurs au printemps. Accessible en voiture à proximité, c'est un poste pratique en hiver. À la belle saison, il n'est généralement pas réservable, car il se situe dans la zone carnassiers.",
    poissons: ["Carpe commune", "Carpe linéaire", "Carpe koï", "Carpe miroir", "Esturgeon baeri", "Esturgeon noir", "Brochet", "Sandre", "Silure", "Black-bass", "Perche"],
    difficulte: "Intermédiaire",
    profondeur: "2–7m",
    fond: "Graveleux / Vaseux",
    capacite: 2,
    prix_demi: 15, prix_jour: 20, prix_nuit: 35,
    disponible: true,
    sur_demande: true, // réservation uniquement sur demande (surtout l'hiver)
    score: 4.9, avis: 41,
    captures: [],
    equipements: [],
    zone_ha: 1.27, note: "Zone de pêche à la nuitée — 1,27 ha",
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

// Emplacements camping et départ des barques, relevés sur la carte My Maps du lac.
// Utilisés par la carte de l'admin et celle du site (js/carte-live.js).
const EMPLACEMENTS = {
  campingcar: {
    1:[44.6524227,-0.3490575], 2:[44.6525172,-0.3494337], 3:[44.6525698,-0.3497716],
    4:[44.6526929,-0.3501338], 5:[44.6529141,-0.3507157], 6:[44.6531932,-0.3515905],
    7:[44.6532648,-0.3520907], 8:[44.6535816,-0.3521162], 9:[44.6537329,-0.3523273],
    10:[44.6538031,-0.3524053],
  },
  tente: {
    1:[44.654266,-0.3528468], 2:[44.6538658,-0.3523151], 3:[44.6534882,-0.3519702], 4:[44.6533151,-0.3522486], 5:[44.6530298,-0.3510734],
  },
  barques: [44.6534036,-0.3512225],
};
window.EMPLACEMENTS = EMPLACEMENTS;
