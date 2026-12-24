"""Construit js/carte-3d/fonds.bin (relief du lac) à partir du relevé bathymétrique.

Entrées : images/Lac partie nord.png et sud.png (deux captures du même relevé,
qui se recouvrent), js/carte.js (contour GPS du lac) pour caler le tout au sol.
Sortie  : grille Int16 (cm, négatif = sous l'eau) + js/carte-3d/fonds.json.

  pip install numpy scipy opencv-python-headless
  python3 outils/bathymetrie.py
"""
import json, os, re
import cv2
import numpy as np
from scipy import ndimage as ni, optimize as op

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LAT0, LNG0 = 44.6528, -0.3470          # origine du repère local (mètres)
KX, KY = 111320 * np.cos(np.radians(LAT0)), 111132
PAS = 1.5                               # maille de la grille, en mètres
MARGE = 34                              # bande de terre autour du lac
PENTE_BERGE = 0.7                       # le relevé s'arrête au bord : talus indicatif

# Une couleur = une tranche de 50 cm (deux teintes : plein, ou liseré de bord)
PALETTE = {
    1.5: [(233, 57, 22), (254, 67, 13)], 2.0: [(233, 104, 22), (254, 114, 13)],
    2.5: [(233, 150, 22), (254, 160, 13)], 3.0: [(233, 197, 22), (254, 207, 13)],
    3.5: [(233, 244, 22), (254, 254, 13)], 4.0: [(186, 244, 68), (207, 254, 59)],
    4.5: [(139, 244, 115), (160, 254, 106)], 5.0: [(93, 244, 161), (114, 254, 152)],
    5.5: [(46, 244, 208), (67, 254, 199)], 6.0: [(0, 244, 255), (21, 254, 246)],
    6.5: [(0, 197, 255), (21, 207, 246)], 7.0: [(0, 150, 255), (21, 160, 246)],
    7.5: [(0, 104, 255), (21, 114, 246)], 8.0: [(0, 57, 255), (21, 67, 246)],
    8.5: [(0, 11, 255)],
}


def tranches(nom):
    img = cv2.imread(os.path.join(R, 'images', nom))[:, :, ::-1].astype(np.int16)
    ecart = np.full(img.shape[:2], 999, np.int16)
    out = np.zeros(img.shape[:2], np.float32)
    for prof, couleurs in PALETTE.items():
        for c in couleurs:
            d = np.abs(img - np.array(c, np.int16)).max(2)
            m = d < ecart
            ecart[m] = d[m]
            out[m] = prof
    out[ecart > 13] = 0
    out[1495:, :240] = 0        # légende
    out[560:980, :32] = 0       # curseur de zoom
    return out


# 1. Assemblage des deux captures
nord, sud = tranches('Lac partie nord.png'), tranches('Lac partie sud.png')
ox, oy = 1244, 620              # décalage mesuré par corrélation
h, w = nord.shape
T = np.zeros((oy + h, ox + w), np.float32)
T[oy:, ox:] = sud
T[:h, :w] = np.where(nord > 0, nord, T[:h, :w])
masque = cv2.morphologyEx((T > 0).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25)))
lab, n = ni.label(masque)
masque = ni.binary_fill_holes(lab == 1 + np.argmax(ni.sum(masque, lab, range(1, n + 1))))
T[~masque] = 0
# lignes, chiffres et quadrillage : valeur du voisin le plus proche
idx = ni.distance_transform_edt(T == 0, return_distances=False, return_indices=True)
T = cv2.medianBlur((T[tuple(idx)] * 2).astype(np.uint8), 9).astype(np.float32) / 2

# 2. Calage sur le contour GPS
js = open(os.path.join(R, 'js/carte.js'), encoding='utf-8').read()
polys = [np.array([[(q[1] - LNG0) * KX, -(q[0] - LAT0) * KY] for q in json.loads(p)])
         for p in re.findall(r'(\[\[44\..*?\]\])', js)[:7]]


def dessine(tx, ty, s, g):
    out = np.zeros((T.shape[0] // g + 60, T.shape[1] // g + 60), np.uint8)
    for p in polys:
        cv2.fillPoly(out, [np.round(((p - [tx, ty]) / s / g + 30) * 16).astype(np.int32)], 1, shift=4)
    return out


ref = np.zeros((T.shape[0] // 8 + 60, T.shape[1] // 8 + 60), np.uint8)
ref[30:-30, 30:-30] = cv2.resize(masque.astype(np.uint8), (T.shape[1] // 8, T.shape[0] // 8),
                                 interpolation=cv2.INTER_NEAREST)


def cout(v):
    g = dessine(*v, 8)
    return -float((g & ref).sum()) / float((g | ref).sum())


tous = np.vstack(polys)
x0, y0 = tous.min(0)
fit = op.minimize(cout, [x0, y0, .25], method='Nelder-Mead', options=dict(
    initial_simplex=[[x0, y0, .25], [x0 + 30, y0, .25], [x0, y0 + 30, .25], [x0, y0, .258]]))
tx, ty, s = fit.x
print(f'calage : {s:.4f} m/pixel, recouvrement {-fit.fun:.1%}')

# 3. Grille tournée dans l'axe du lac
c = tous.mean(0)
axe = np.linalg.svd(tous - c, full_matrices=False)[2][0]
axe = axe if axe[0] > 0 else -axe
U, V = axe, np.array([-axe[1], axe[0]])     # u : vers l'est, v : vers le sud
uv = np.stack([(tous) @ U, (tous) @ V], 1)
umin, vmin = uv.min(0) - MARGE
umax, vmax = uv.max(0) + MARGE
nu, nv = int((umax - umin) / PAS) + 1, int((vmax - vmin) / PAS) + 1
gu, gv = np.meshgrid(umin + np.arange(nu) * PAS, vmin + np.arange(nv) * PAS)
X, Y = gu * U[0] + gv * V[0], gu * U[1] + gv * V[1]
px, py = ((X - tx) / s).astype(np.float32), ((Y - ty) / s).astype(np.float32)

bas = cv2.remap(T, px, py, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
releve = cv2.remap(masque.astype(np.uint8), px, py, cv2.INTER_NEAREST) > 0
gps = np.zeros_like(releve, np.uint8)
for p in polys:
    q = np.stack([(p @ U - umin) / PAS, (p @ V - vmin) / PAS], 1)
    cv2.fillPoly(gps, [np.round(q * 16).astype(np.int32)], 1, shift=4)
lac = releve | (gps > 0)
lac = cv2.GaussianBlur(ni.binary_closing(lac, iterations=3).astype(np.float32), (0, 0), 2.5) > .5

# 4. Des tranches de 50 cm à une surface lisse qui respecte chaque ligne de niveau
idx = ni.distance_transform_edt(~releve, return_distances=False, return_indices=True)
bas = bas[tuple(idx)]
# loin des lignes de niveau, on s'écarte un peu de la limite de tranche : sans cela,
# fosses et bosses finiraient en plateaux posés pile sur une ligne de niveau
b2 = np.round(bas * 2).astype(np.int16)
bordure = (ni.maximum_filter(b2, 3) != ni.minimum_filter(b2, 3))
ecart = np.minimum(.22, ni.distance_transform_edt(~bordure) * PAS * .014)
P = bas + .25
for sigma, tours in ((6, 25), (3, 40), (1.5, 40)):
    for _ in range(tours):
        P = np.clip(cv2.GaussianBlur(P, (0, 0), sigma), bas + ecart, bas + .5 - ecart)
P = cv2.GaussianBlur(P, (0, 0), .9)
dehors = np.abs(P - np.clip(P, bas, bas + .5))[releve]
print(f'écart au relevé : moyen {dehors.mean()*100:.1f} cm, 99e centile {np.percentile(dehors, 99)*100:.0f} cm')

# 5. Berges (indicatives) et terre
bord = ni.distance_transform_edt(lac) * PAS
loin = ni.distance_transform_edt(~lac) * PAS
P = np.minimum(P, bord * PENTE_BERGE)
Z = np.where(lac, -P, np.minimum(loin * .22, 1.1))
Z = cv2.GaussianBlur(Z.astype(np.float32), (0, 0), .7)

out = os.path.join(R, 'js/carte-3d')
os.makedirs(out, exist_ok=True)
np.round(Z * 100).astype('<i2').tofile(os.path.join(out, 'fonds.bin'))
json.dump({'nu': nu, 'nv': nv, 'pas': PAS, 'u0': round(float(umin), 3), 'v0': round(float(vmin), 3),
           'axe': [round(float(a), 6) for a in U], 'lat0': LAT0, 'lng0': LNG0,
           'kx': round(float(KX), 2), 'ky': KY,
           'surfaceHa': round(float(lac.sum()) * PAS ** 2 / 1e4, 1),
           'profMax': round(float(P[lac].max()), 1), 'profMoy': round(float(P[lac].mean()), 1)},
          open(os.path.join(out, 'fonds.json'), 'w'))
print(open(os.path.join(out, 'fonds.json')).read(), nu * nv)
