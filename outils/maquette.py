"""Fabrique les données de la maquette 3D (js/maquette/) à partir des relevés publics de l'IGN.

Source : data.geopf.fr (licence ouverte Etalab 2.0) : relief et hauteurs LiDAR HD, photo aérienne,
bâtiments de la BD TOPO. Le fond du lac vient de js/carte-3d/fonds.bin (outils/bathymetrie.py).
Repère : x = mètres vers l'est, z = mètres vers le sud, y = altitude ; origine 44.6528, -0.3470.

  pip install numpy scipy opencv-python-headless pillow
  python3 outils/maquette.py [dossier-de-téléchargement]
"""
import base64, json, subprocess, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.spatial import cKDTree

R = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/ign'); CACHE.mkdir(exist_ok=True)
SORTIE = R / 'js/maquette'; SORTIE.mkdir(exist_ok=True)
LAT0, LNG0, KX, KY = 44.6528, -0.3470, 79190.68, 111132      # même origine que fonds.json
DEMI = 1000                                                  # demi-côté du terrain, en mètres
LAC = (-570, -290, 560, 330)                                 # x0, z0, x1, z1 : partie détaillée autour du lac
NIVEAU_LAC, NIVEAU_GARONNE = .65, -.2                        # altitudes de l'eau le jour du relevé laser

bbox = lambda x0, z0, x1, z1: f'{LAT0 - z1 / KY:.8f},{LNG0 + x0 / KX:.8f},{LAT0 - z0 / KY:.8f},{LNG0 + x1 / KX:.8f}'


def prendre(nom, url):
    f = CACHE / nom
    if not f.exists():
        subprocess.run(['curl', '-sSf', '--retry', '3', '-m', '200', '-o', str(f), url], check=True)
    return f


def image(nom, couche, boite, l, h, fmt):
    return prendre(nom, f'https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:4326&STYLES=&BBOX={bbox(*boite)}&LAYERS={couche}&WIDTH={l}&HEIGHT={h}&FORMAT={fmt}')


TOUT, N = (-DEMI, -DEMI, DEMI, DEMI), 2 * DEMI
grille = lambda t: np.fromfile(image(f'{t}.bil', f'IGNF_LIDAR-HD_{t}_ELEVATION.ELEVATIONGRIDCOVERAGE.WGS84G', TOUT, N, N, 'image/x-bil;bits=32'), '<f4').reshape(N, N)
mnt, mnh = grille('MNT'), grille('MNH')
ortho = Image.open(image('ortho.jpg', 'HR.ORTHOIMAGERY.ORTHOPHOTOS', TOUT, 5000, 5000, 'image/jpeg')).convert('RGB')
pres = Image.open(image('ortho-lac.jpg', 'HR.ORTHOIMAGERY.ORTHOPHOTOS', LAC, (LAC[2] - LAC[0]) * 4, (LAC[3] - LAC[1]) * 4, 'image/jpeg')).convert('RGB')
bati = json.loads(prendre('batiment.json', 'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326'
                          f'&BBOX={bbox(*TOUT)},urn:ogc:def:crs:EPSG::4326&TYPENAMES=BDTOPO_V3:batiment').read_text())
lire = lambda a, x, z, ordre=1: ni.map_coordinates(a, [np.asarray(z) + DEMI - .5, np.asarray(x) + DEMI - .5], order=ordre, mode='nearest')

# ── Eaux ─────────────────────────────────────────────────────────
def plan_deau(masque, x, z):
    lab, _ = ni.label(ni.binary_opening(masque, iterations=2))
    return ni.binary_fill_holes(ni.binary_dilation(lab == lab[z + DEMI, x + DEMI], iterations=2))


meta = json.loads((R / 'js/carte-3d/fonds.json').read_text())
fonds = np.fromfile(R / 'js/carte-3d/fonds.bin', '<i2').reshape(meta['nv'], meta['nu']) / 100
def profondeur(x, z):      # repère de relief.js
    ax, ay = meta['axe']
    u, v = (x * ax + z * ay - meta['u0']) / meta['pas'], (-x * ay + z * ax - meta['v0']) / meta['pas']
    return -ni.map_coordinates(fonds, [v, u], order=1, cval=0)


yy, xx = np.mgrid[0:N, 0:N] + .5 - DEMI
lac = plan_deau(mnt < 1.15, 0, 0) | ni.binary_erosion(profondeur(xx, yy) > .3, iterations=11)     # le laser devine mal le milieu de l'eau : le relevé des fonds complète
lac = ni.binary_fill_holes(cv2.morphologyEx(lac.astype('u1'), cv2.MORPH_CLOSE, np.ones((9, 9))) > 0) & ~(mnt > 2.6)
garonne = plan_deau(mnt < .12, 100, -300)
lac = plan_deau(lac, 0, 0) & ~((mnt > 1.15) & (ni.distance_transform_edt(lac) < 9))      # le bord exact du relevé : l'arrondi des masques ne doit pas ronger la berge
print('lac : %.1f ha' % (lac.sum() / 1e4), 'garonne : %.1f ha' % (garonne.sum() / 1e4))

# ── Terrain : mailles de 2,5 m près du lac, 10 m au loin ───────────
def axe(a, b): return np.unique(np.r_[np.arange(-DEMI, a, 10), np.arange(a, b, 2.5), np.arange(b, DEMI + 1, 10)])
ax, az = axe(LAC[0], LAC[2]), axe(LAC[1], LAC[3])
gx, gz = np.meshgrid(ax, az)
doux = ni.gaussian_filter(mnt, .8)
H = lire(doux, gx, gz)
dg = lire(garonne.astype('f4'), gx, gz)
# de part et d'autre du bord, une pente douce régulière : la ligne d'eau reste nette malgré la maille
rive = lire(ni.gaussian_filter(ni.distance_transform_edt(lac) - ni.distance_transform_edt(~lac), 1).astype('f4'), gx, gz)      # mètres depuis le bord, positif dans l'eau
part = np.clip(-rive / 2, 0, 1)
H = np.where(rive > 0, NIVEAU_LAC - np.maximum(profondeur(gx, gz) * np.clip(rive / 9, 0, 1), np.minimum(.12 * rive, .6)),
             NIVEAU_LAC - .12 * rive * (1 - part) + np.maximum(H - NIVEAU_LAC, .15) * part)
H = np.where(dg > .5, np.minimum(H, NIVEAU_GARONNE - 1), H)
eau = lire(ni.binary_dilation(lac, iterations=5).astype('f4'), gx, gz) > .3      # mailles qui portent la surface du lac
h = np.round(H * 20).astype(int)                                               # pas de 5 cm, écarts d'une maille à l'autre
delta = np.diff(h, axis=1, prepend=0)
(SORTIE / 'terrain.json').write_text(json.dumps(dict(x=ax.tolist(), z=az.tolist(), lac=NIVEAU_LAC, garonne=NIVEAU_GARONNE, demi=DEMI, pres=LAC,
    h=delta.ravel().tolist(), eau=[int(v) for v in np.flatnonzero(np.diff(np.r_[0, eau.ravel().astype(int)]))]), separators=(',', ':')))
print('terrain', H.shape, H.min(), H.max())

# ── Bâtiments ────────────────────────────────────────────────────
masque_bati, B = np.zeros((N, N), 'u1'), []
for f in bati['features']:
    polys = f['geometry']['coordinates'] if f['geometry']['type'] == 'MultiPolygon' else [f['geometry']['coordinates']]
    for p in polys:
        c = np.array([[(q[0] - LNG0) * KX, -(q[1] - LAT0) * KY] for q in p[0][:-1]])
        cv2.fillPoly(masque_bati, [np.round(c + DEMI).astype(int)], 1)
        m = c.mean(0)
        if np.hypot(*m) > 960: continue
        aire = cv2.contourArea(c.astype('f4'))
        if aire < 12: continue
        ht = f['properties'].get('hauteur') or 4
        (cx, cz), (l, w), a = cv2.minAreaRect(c.astype('f4'))
        base = float(lire(doux, c[:, 0], c[:, 1]).min())
        if aire > .8 * l * w:      # presque un rectangle : murs et toit à deux pentes
            if w > l: l, w, a = w, l, a + 90
            B.append([1, round(cx, 1), round(cz, 1), round(l, 1), round(w, 1), round(a % 180), round(base, 1), round(ht, 1)])
        else:
            s = cv2.approxPolyDP(c.astype('f4'), .6, True)[:, 0]
            B.append([0, round(base, 1), round(ht, 1), *[round(float(v), 1) for v in s.ravel()]])
(SORTIE / 'batiments.json').write_text(json.dumps(B, separators=(',', ':')))
print('bâtiments', len(B))

# ── Arbres : chaque sommet du relevé laser est un arbre ──────────
loin_du_bord = ni.distance_transform_edt(lac)                 # sur l'eau, le laser ne vaut que près des berges
dist_lac = ni.distance_transform_edt(~lac)
hv = mnh.copy(); hv[(loin_du_bord > 7) | garonne | (cv2.dilate(masque_bati, np.ones((5, 5))) > 0)] = 0
basse = (hv > .3) & (hv < 3.6)                                 # cultures hautes : grandes nappes basses, pas des arbres
hv[ni.binary_dilation(cv2.morphologyEx(basse.astype('u1'), cv2.MORPH_OPEN, np.ones((13, 13))) > 0, iterations=3) & (hv < 4.5)] = 0
hv = ni.gaussian_filter(np.minimum(hv, 42), .8)
sommet = np.zeros_like(hv, bool)
for bas, haut, rayon in [(1.6, 5, 2), (5, 60, 3)]:
    yy, xx = np.mgrid[-rayon:rayon + 1, -rayon:rayon + 1]
    sommet |= (hv == ni.maximum_filter(hv, footprint=xx ** 2 + yy ** 2 <= rayon ** 2 + 1)) & (hv >= bas) & (hv < haut)
jj, ii = np.nonzero(sommet); ht = hv[jj, ii]; d = dist_lac[jj, ii]
rr = np.hypot(ii - DEMI, jj - DEMI)
garder = (rr < 960) & ((d < 70) | ((ht > 4) & (d < 350)) | (ht > 6))
jj, ii, ht = jj[garder], ii[garder], ht[garder]
cj, ci = np.nonzero(hv > 1.4)
_, a_qui = cKDTree(np.c_[jj, ii]).query(np.c_[cj, ci], distance_upper_bound=9)
ok = a_qui < len(jj); aire = np.bincount(a_qui[ok], minlength=len(jj))
rayon = np.clip(np.sqrt(np.maximum(aire, 3) / np.pi) * 1.15, .8, 7.5)
photo = np.asarray(ortho.resize((N, N), Image.LANCZOS)).astype('f4')
teinte = np.stack([np.bincount(a_qui[ok], photo[cj[ok], ci[ok], k], len(jj)) / np.maximum(aire, 1) for k in range(3)], 1)
# un arbre qui penche sur l'eau a son pied sur la berge la plus proche
_, (tj, ti) = ni.distance_transform_edt(ni.binary_dilation(lac, iterations=1), return_indices=True)
jj, ii = tj[jj, ii], ti[jj, ii]
x, z = ii + .5 - DEMI, jj + .5 - DEMI
pied = lire(doux, x, z) - .15
(SORTIE / 'arbres.json').write_text(json.dumps(dict(x=np.round(x).astype(int).tolist(), z=np.round(z).astype(int).tolist(), y=np.round(pied, 1).tolist(), h=np.round(ht, 1).tolist(),
    r=np.round(rayon, 1).tolist(), c=[f'{int(a):02x}{int(b):02x}{int(c):02x}' for a, b, c in np.clip(teinte, 0, 255)]), separators=(',', ':')))
print('arbres', len(jj), 'dont à moins de 70 m du lac', int((dist_lac[jj, ii] < 70).sum()))

# ── Photos du sol ────────────────────────────────────────────────
ortho.resize((2048, 2048), Image.LANCZOS).save(SORTIE / 'sol.webp', quality=72, method=6)
pres.resize((3072, round(3072 * (LAC[3] - LAC[1]) / (LAC[2] - LAC[0]))), Image.LANCZOS).save(SORTIE / 'sol-lac.webp', quality=70, method=6)
for f in sorted(SORTIE.iterdir()): print(f.name, f.stat().st_size // 1024, 'Ko')
