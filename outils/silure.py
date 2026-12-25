#!/usr/bin/env python3
"""Peau et silhouette des silures du lac (visite sous l'eau), d'après une vraie prise.

  python3 outils/silure.py

La peau marbrée du flanc est déroulée depuis images/web/galerie/silure.jpg. Sur cette photo la
tête est vue de dessous : elle est donc repeinte avec cette même peau (dessus sombre, menton pâle,
bouche, œil). La silhouette suit FORMES.silure de js/carte-3d/poissons.js : COUPE doit rester identique.
Écrit js/carte-3d/prises/silure.jpg et l'entrée « silure » de js/carte-3d/prises-formes.json.
"""
import json
import cv2, numpy as np
from PIL import Image

W, H, HN = 1024, 288, 224
# [x, dos, ventre], du museau à la queue
COUPE = [[.5, -.006, -.0065], [.494, .017, -.03], [.475, .031, -.045], [.43, .044, -.057], [.37, .055, -.066], [.3, .064, -.078], [.2, .069, -.09], [.08, .064, -.087], [-.05, .054, -.067], [-.18, .045, -.05], [-.3, .035, -.037], [-.41, .024, -.026]]
XQ = -.41
# Bords du flanc sur la photo (1200 x 554), de la nageoire pectorale vers la queue
DOS = [(352, 299), (400, 309), (455, 316), (505, 330), (545, 358), (575, 395), (600, 440), (622, 490), (640, 545)]
VENTRE = [(318, 429), (345, 431), (380, 432), (430, 400), (485, 422), (512, 430), (545, 440), (572, 480), (598, 540)]

def lisse(p, n):
    t = np.linspace(0, 1, len(p)); return np.stack([np.interp(np.linspace(0, 1, n), t, np.array(p, float)[:, k]) for k in (0, 1)], 1)

photo = np.array(Image.open('images/web/galerie/silure.jpg').convert('RGB'))
B = 730                                                   # largeur du flanc déroulé ; le reste, vers la tête, est repeint
d, v = lisse(DOS, B)[::-1], lisse(VENTRE, B)[::-1]        # queue à gauche
t = np.linspace(.06, .93, H)[:, None, None]
g = (d[None] * (1 - t) + v[None] * t).astype(np.float32)
flanc = cv2.remap(photo, g[..., 0], g[..., 1], cv2.INTER_CUBIC).astype(np.float32)

# On garde les marbrures, pas l'éclairage du couchant
gris = flanc.mean(-1)
fond = cv2.GaussianBlur(gris, (0, 0), 55)
marbre = np.clip((gris - fond) / (cv2.GaussianBlur(np.abs(gris - fond), (0, 0), 55) * 1.25 + 6), -1.7, 1.9)
# vers la tête : le même dessin, en miroir
# (raccord par recouvrement progressif, pour ne pas voir l'axe de symétrie)
R = W - B; suite = marbre[:, 250:250 + R + 80][::-1, ::-1]
m = np.zeros((H, W), np.float32); m[:, :B] = marbre
f = np.linspace(0, 1, 80)[None]
m[:, B - 80:B] = marbre[:, -80:] * (1 - f) + suite[:, :80] * f; m[:, B:] = suite[:, 80:]

u = np.linspace(0, 1, W)[None]; w = np.linspace(0, 1, H)[:, None]; x = XQ + (.5 - XQ) * u
tete = np.clip((x - .25) / .1, 0, 1); tete = tete * tete * (3 - 2 * tete)
base = lambda s, c: np.stack([np.interp(s, [0, .22, .5, .74, .9, 1], q) for q in c], -1)
corps = base(w[:, 0], ([50, 70, 112, 160, 196, 206], [48, 66, 100, 144, 182, 194], [34, 44, 62, 98, 146, 164]))[:, None]
crane = base(w[:, 0], ([48, 60, 84, 178, 206, 212], [47, 57, 76, 162, 192, 200], [36, 42, 54, 124, 160, 172]))[:, None]
ton = corps * (1 - tete[..., None]) + crane * tete[..., None]
force = (.40 * (1 - .55 * tete) * np.interp(w, [0, .3, .8, 1], [.75, 1.1, .8, .3]))[..., None]
clair, sombre = np.array([1.75, 1.6, 1.15]), np.array([.32, .31, .30])
p = np.clip(m, 0, 2)[..., None] * force; q = np.clip(-m, 0, 2)[..., None] * force * 1.15
peau = ton * (1 + p * (clair - 1) * 1.1) * np.clip(1 - q * (1 - sombre), .22, 1)

def trait(img, pts, ep, coul, part, flou):
    k = np.zeros((H, W), np.float32); cv2.polylines(k, [np.int32(pts)], False, 1., ep, cv2.LINE_AA)
    k = cv2.GaussianBlur(k, (0, 0), flou)[..., None] * part; return img * (1 - np.clip(k, 0, 1)) + np.array(coul, float) * np.clip(k, 0, 1)
px = lambda X, V: (int((X - XQ) / (.5 - XQ) * W), int(V * H))
bouche = [px(X, V) for X, V in [(.425, .70), (.44, .655), (.46, .615), (.48, .59), (.5, .58)]]
peau = trait(peau, [(a, b + 9) for a, b in bouche], 14, (205, 178, 150), .75, 3)      # lèvre pâle
peau = trait(peau, bouche, 7, (24, 18, 15), 1.25, 1.2)
ouie = [px(X, V) for X, V in [(.285, .20), (.268, .38), (.262, .58), (.275, .78), (.31, .95)]]
peau = trait(peau, ouie, 8, (34, 28, 22), .75, 4)                                      # bord de l'ouïe
ox, oy = px(.438, .20); rx, ry = 6, 16                                                 # petit œil, haut et en avant
for k, c in ((1.45, (44, 40, 30)), (1, (138, 116, 66)), (.66, (8, 8, 8))): cv2.ellipse(peau, (ox, oy), (int(rx * k), int(ry * k)), 0, 0, 360, c, -1, cv2.LINE_AA)
cv2.ellipse(peau, (ox + 1, oy - 4), (1, 2), 0, 0, 360, (225, 230, 225), -1, cv2.LINE_AA)
atlas = np.zeros((H + HN, W, 3), np.uint8); atlas[:H] = np.clip(peau, 0, 255); atlas[H:] = atlas[H - 1:H]
Image.fromarray(atlas).save('js/carte-3d/prises/silure.jpg', quality=84, progressive=True)

C = np.array(COUPE[::-1]); xs = np.concatenate([np.linspace(XQ, .44, 26), .44 + .06 * np.sin(np.linspace(.12, np.pi / 2, 12))])
n = len(C) - 1
def courbe(X):                                            # Catmull-Rom, comme dans poissons.js
    i = min(n - 1, int(np.searchsorted(C[:, 0], X, 'right')) - 1); f = (X - C[i, 0]) / (C[i + 1, 0] - C[i, 0]); a, b, c, e = (C[min(n, max(0, i + k))] for k in (-1, 0, 1, 2))
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f ** 3)
coupe = [[round(float(X), 4), *(round(float(k), 4) for k in courbe(X)[1:]), round(float((X - XQ) / (.5 - XQ)), 4)] for X in xs]
F = 'js/carte-3d/prises-formes.json'; formes = json.load(open(F)); formes['silure'] = dict(forme='silure', coupe=coupe, voiles=[], gain=1.08)
json.dump(formes, open(F, 'w'), separators=(',', ':'))
