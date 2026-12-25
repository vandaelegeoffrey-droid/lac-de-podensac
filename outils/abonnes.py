#!/usr/bin/env python3
"""Met à jour js/abonnes.json, les nombres d'abonnés affichés sur le site (lus par js/social.js).

  python3 outils/abonnes.py fb=8226 ig=1207 tt=1940

Un réseau absent de la commande garde son nombre actuel. Un nombre qui bouge de plus de 20 % est refusé
(erreur de relevé probable), sauf avec --forcer. Le fichier n'est pas touché si rien n'a changé.
"""
import json
import re
import sys
from pathlib import Path

FICHIER = Path(__file__).resolve().parent.parent / 'js' / 'abonnes.json'
RESEAUX = ('fb', 'ig', 'tt')

args = [a for a in sys.argv[1:] if a != '--forcer']
forcer = '--forcer' in sys.argv
if not args:
    sys.exit(__doc__)

avant = json.loads(FICHIER.read_text())
apres = dict(avant)
for a in args:
    m = re.fullmatch(r'(\w+)=(\d+)', a)
    if not m or m[1] not in RESEAUX or int(m[2]) == 0:
        sys.exit(f'Refusé : « {a} » (attendu fb=…, ig=… ou tt=… avec un nombre entier positif)')
    r, n = m[1], int(m[2])
    if not forcer and abs(n - avant[r]) > 0.2 * avant[r]:
        sys.exit(f'Refusé : {r} passerait de {avant[r]} à {n}, écart de plus de 20 %')
    apres[r] = n

if apres == avant:
    print('Inchangé')
else:
    FICHIER.write_text(json.dumps(apres) + '\n')
    print('Mis à jour :', ', '.join(f'{r} {avant[r]} -> {apres[r]}' for r in RESEAUX if apres[r] != avant[r]))
