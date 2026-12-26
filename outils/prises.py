#!/usr/bin/env python3
"""Fabrique les poissons 3D des vraies prises du lac à partir de leurs photos.

  python3 outils/prises.py DOSSIER_PHOTOS        toutes les prises
  python3 outils/prises.py --une N PHOTO         une seule, sans toucher aux autres

Pour chaque photo : redresse le poisson (tête à droite), déroule sa robe (dos en haut, ventre
en bas), remplace les doigts par la peau voisine, découpe les nageoires, puis écrit
  js/carte-3d/prises/<n>.jpg   robe + nageoires (texture)
  images/web/prises/<n>.jpg    photo recadrée sur le poisson (fiche)
  js/carte-3d/prises-formes.json  silhouettes
Les photos d'origine (non publiées) : prises d'abord, souvenirs ensuite, par ordre alphabétique.
"""
import glob, json, os, sys
import cv2, numpy as np
from PIL import Image, ImageOps

# Museau et bout de queue sur la vignette (grand côté = 320 px)
REPERES = {26: ((66.7,168.3),(201.3,166.0)),25: ((35.9,160.8),(173.1,160.8)),24: ((84.5,97.5),(241,105)),2: ((313,45),(28,150)),3: ((1,103),(316,125)),4: ((270,57),(27,115)),5: ((307,158),(24,163)),10: ((3,47),(317,72)),13: ((285,147),(50,225)),16: ((205,210),(9,208)),17: ((55,155),(293,145)),19: ((258,145),(8,195)),20: ((318,88),(4,92)),1: ((308,102),(5,150)),22: ((20,112),(222,235)),23: ((62,20),(316,165)),6: ((320,90),(3,115)),15: ((266,108),(43,95)),7: ((222,105),(100,120)), 'brochet': ((4,31),(314,98))}
# Relevés à la main sur la photo redressée (1000 x 600). o : décalage vertical ; mains : rectangles à effacer
TRACES = {
26:dict(f='carpe',o=0,dos='195,263 220,257 245,248 270,240 300,226 340,208 370,188 400,175 430,168 470,163 500,160 550,153 600,143 650,141 700,145 740,152 770,165 800,185 830,203 860,222 885,235 905,255 920,268 932,285 940,304',ven='200,360 230,360 250,350 270,344 300,338 330,350 360,366 400,374 440,376 500,379 560,383 600,376 640,368 680,357 720,345 760,338 790,330 820,323 870,324 905,320 925,319 938,309',
 queue='195,263 150,267 110,273 75,285 57,298 82,328 110,340 138,352 130,385 122,425 126,455 132,464 165,443 200,400 225,368 245,353 200,350',anale='350,360 318,360 290,385 300,388 268,404 290,398 350,378 375,372',ventrale='605,373 575,385 540,392 525,410 515,440 508,451 522,446 540,447 580,415',pect='770,312 745,325 735,340 695,372 698,395 710,418 726,430 740,420 752,390 768,350 772,330',mains='300,322,334,360 360,355,434,384 664,350,692,376 692,316,738,352 736,326,778,352 772,322,814,350'),
25:dict(f='miroir',o=0,dos='205,252 230,246 260,238 290,227 320,213 350,202 380,190 420,176 450,167 500,158 550,148 600,141 650,145 700,153 750,166 790,184 820,205 850,224 880,238 900,255 920,270 930,280 937,292',ven='215,345 245,349 270,341 300,340 330,342 350,350 380,362 420,375 460,388 500,389 540,391 580,389 610,393 650,385 680,376 705,366 740,370 770,370 800,352 830,344 870,338 905,330 928,325 937,308',
 queue='205,252 160,260 110,272 82,285 57,318 80,328 125,333 150,345 148,358 130,380 120,410 105,440 150,425 200,395 245,362 270,344 240,349 215,345',ventrale='605,385 570,385 525,402 512,440 511,447 540,448 535,455 518,464 535,464 580,430',mains='340,334,380,392 372,318,456,402 446,362,486,402 630,380,665,405 672,346,724,402 720,334,760,402 788,342,824,388'),
24:dict(f='miroir',o=0,dos='195,271 250,273 270,267 300,262 350,240 400,223 450,204 500,189 550,178 600,167 650,162 700,163 740,170 760,180 800,198 850,228 880,243 900,262 925,272 940,285 950,297',ven='195,378 230,374 250,371 290,371 330,378 360,388 400,403 430,413 480,415 520,415 560,413 600,409 650,399 700,386 740,375 770,372 800,370 850,361 900,350 920,343 940,325 950,305',
 queue='195,270 150,270 110,274 80,285 57,299 75,315 78,328 110,340 85,352 80,365 82,375 110,378 160,384 195,380',ventrale='578,409 540,409 500,415 480,421 520,423 560,416',pect='748,350 738,375 750,400 775,427 800,440 832,456 815,425 790,385 768,355',mains='588,352,628,420 620,314,660,420 650,304,698,420 690,378,755,412 772,358,803,382 355,328,442,420 268,372,335,420 322,358,365,420'),
2:dict(f='brochet',o=60,courbe=4,dos='240,148 300,137 335,132 400,122 500,104 575,98 650,118 700,150 760,191 800,214 850,219 900,229 935,240',ven='240,240 300,228 350,218 400,218 450,232 500,262 560,285 640,292 700,300 760,308 800,306 850,300 900,285 935,258',
 queue='240,150 180,135 62,172 90,205 120,232 90,300 170,292 250,240',dorsale='335,132 333,100 400,62 480,70 575,98',anale='395,220 335,305 350,328 430,300 490,255',ventrale='650,268 615,300 605,352 625,340 652,290',pect='780,306 772,385 800,388 812,310',mains='485,240,640,300'),
3:dict(f='carpe',o=60,dos='195,187 250,183 300,162 350,140 400,118 500,100 600,92 660,92 700,97 750,115 800,145 850,165 900,195 925,220 940,240',ven='195,268 250,284 300,270 350,274 400,292 450,305 500,315 550,320 600,318 650,308 700,300 750,292 800,285 850,275 900,268 940,250',
 queue='195,187 62,180 75,205 135,260 140,300 112,365 135,375 200,320 235,285',dorsale='295,165 330,130 400,100 515,45 525,15 545,20 610,92',anale='370,275 305,272 280,300 285,310 330,300 385,295',ventrale='605,320 525,340 520,360 560,415 580,415 600,350',pect='765,255 700,270 680,300 720,312 760,290',mains='362,268,402,320 632,280,700,330 755,268,795,330 695,252,730,290'),
4:dict(f='miroir',o=60,dos='215,152 250,145 300,118 350,98 400,87 500,75 600,73 700,87 750,95 800,115 850,140 900,170 935,215 943,236',ven='215,236 260,230 300,222 350,222 400,235 450,245 500,262 550,275 600,285 650,285 700,275 750,262 800,265 850,262 900,254 943,244',
 queue='215,152 150,172 55,205 65,220 150,248 120,325 130,348 175,335 250,235',ventrale='600,285 525,290 512,320 515,365 545,350 600,300',mains='335,188,448,285 658,215,802,300'),
5:dict(f='miroir',o=0,dos='180,210 210,198 250,165 300,118 350,92 400,75 450,60 500,53 550,55 600,62 650,72 700,90 750,120 800,155 850,178 900,215 930,260 943,280',ven='180,314 215,302 250,325 280,345 320,352 400,362 450,378 500,388 550,392 600,385 650,375 700,352 740,335 780,325 820,315 860,310 900,318 943,294',
 queue='180,210 100,235 58,265 62,290 90,310 125,315 115,370 118,420 130,425 155,380 205,305',ventrale='550,392 450,395 425,440 418,468 470,445 555,400',pect='755,322 700,350 680,410 680,465 735,420 765,350',mains='228,298,272,340 312,340,435,385 750,325,832,378 615,380,645,400'),
7:dict(f='miroir',o=0,dos='150,205 200,185 220,165 260,130 300,105 350,80 400,65 450,55 500,50 550,50 600,55 650,60 700,70 750,92 790,120 830,165 870,215 910,250 930,270 942,285',ven='150,292 200,300 250,292 300,298 330,313 380,310 430,300 480,305 520,325 560,332 600,330 650,322 700,315 730,325 780,328 830,322 880,328 915,326 942,298',
 queue='150,206 50,245 0,285 10,295 50,312 100,318 95,360 105,440 120,445 160,395 210,300',anale='325,310 285,292 228,305 240,335 238,380 245,385 295,350',ventrale='555,330 480,325 455,345 448,380 455,425 490,405 540,360',mains='372,278,498,355 605,288,735,352'),
10:dict(f='sandre',o=60,dos='185,185 250,180 300,165 350,150 400,147 500,148 600,150 650,155 700,172 750,183 800,198 850,203 880,212 912,230',ven='185,243 250,238 300,255 350,270 400,285 450,297 500,305 550,315 600,315 650,315 700,320 750,310 800,302 850,300 890,300 912,270',
 queue='185,185 140,160 80,150 65,175 70,205 125,232 75,285 70,305 85,322 105,322 150,275 187,243',dorsale='430,148 440,115 490,90 560,88 620,100 632,150',dorsale2='250,180 260,135 300,105 370,83 400,110 415,147',anale='250,232 240,255 245,290 260,307 300,305 360,290 330,262',ventrale='625,312 515,320 510,350 530,400 560,440 580,440 610,390',pect='650,258 600,268 540,290 520,310 600,300 650,285',mains='330,275,425,310 420,288,512,330 728,298,795,350'),
13:dict(f='miroir',o=0,dos='205,130 250,115 300,100 350,78 400,60 450,50 500,45 560,45 600,50 650,70 700,92 750,118 790,145 820,180 850,215 890,250 920,280 942,308',ven='205,236 245,240 300,222 330,232 380,255 420,280 450,308 500,338 550,360 600,372 650,372 700,345 740,328 780,335 820,345 870,352 910,348 942,322',
 queue='205,131 40,180 45,205 80,235 140,240 110,300 98,355 150,315 240,240',anale='340,235 262,292 260,302 300,298 375,265 385,240',ventrale='525,340 525,400 540,455 550,462 575,425 592,372',mains='312,205,350,245 368,235,435,295 675,320,762,370'),
16:dict(f='miroir',o=60,dos='190,160 250,143 300,110 350,88 400,72 450,60 500,52 560,45 620,45 680,55 730,75 780,105 820,140 860,165 900,190 930,215 943,234',ven='190,247 250,230 300,224 350,242 400,268 450,295 500,308 560,310 620,300 680,292 740,285 800,270 850,262 900,258 943,244',
 queue='190,160 50,200 45,212 100,240 125,250 110,300 115,355 130,350 170,290 210,243',anale='315,235 250,295 250,302 300,292 360,262 350,245',ventrale='565,305 485,318 465,362 500,362 545,340 570,312',pect='740,250 690,285 665,345 680,340 720,295 745,265',mains='288,228,325,258 355,235,432,298 645,280,718,320 735,272,785,310'),
17:dict(f='miroir',o=60,dos='190,148 250,135 300,108 340,85 400,65 450,52 500,47 560,50 620,55 680,70 740,90 800,125 850,160 900,195 925,225 942,258',ven='190,248 250,230 300,232 340,255 400,290 450,312 500,330 550,338 600,325 650,315 700,303 750,293 800,285 850,282 900,275 942,266',
 queue='190,148 55,158 60,185 120,210 120,230 85,280 80,310 100,325 150,290 205,247',ventrale='560,338 480,340 455,400 465,405 520,375 560,345',mains='268,200,382,295 665,245,832,345 612,312,645,345'),
19:dict(f='carpe',o=0,dos='228,182 250,172 300,148 345,130 400,102 450,88 500,82 560,80 620,85 680,95 740,108 790,125 840,160 880,200 915,245 935,280 950,295',ven='228,262 290,262 330,255 400,270 450,285 480,290 500,303 550,312 600,318 650,318 700,325 750,322 790,322 840,325 890,330 920,328 950,308',
 queue='228,182 60,265 75,290 100,295 160,285 155,320 155,355 165,375 185,378 240,330 280,265',pect='755,300 752,360 780,420 793,435 802,400 800,350 785,320',mains='380,188,492,292 652,252,758,338'),
20:dict(f='esturgeon',o=60,dos='165,192 200,165 250,130 300,105 350,102 400,95 450,93 500,97 550,105 600,112 650,117 700,125 750,150 800,165 840,188 880,215 920,232 938,238',ven='165,216 200,207 250,204 300,198 350,197 400,202 450,215 500,225 550,235 600,243 650,243 700,243 750,240 800,243 850,245 900,248 938,245',
 queue='165,193 120,210 70,225 55,250 60,262 100,258 112,285 118,312 130,305 150,265 170,215',dorsale='195,170 215,145 245,75 258,68 280,85 320,100 250,132',anale='270,200 215,225 205,240 215,258 235,255 270,225',ventrale='415,172 350,175 325,190 340,202 390,203 418,190',pect='725,198 670,210 640,240 645,275 680,288 705,265 730,225',mains='405,158,478,252 725,228,795,262'),
1:dict(f='esturgeon',o=60,dos='205,257 250,245 275,240 320,230 370,232 430,230 500,222 560,212 620,203 680,200 720,203 760,212 800,225 840,240 880,243 920,233 943,230',ven='205,278 250,280 300,290 350,305 400,325 450,335 500,338 550,338 600,330 650,325 700,315 730,305 760,303 800,306 825,300 850,275 880,260 920,248 943,238',
 queue='205,260 120,235 60,230 90,250 140,285 145,310 138,330 155,328 200,300 205,277',dorsale='255,238 275,215 295,170 308,163 340,195 375,232',anale='250,278 242,300 245,322 265,320 310,285',ventrale='360,305 365,340 385,342 430,318 425,310',pect='670,300 650,330 690,350 740,362 757,340 750,310 700,300',mains='300,245,365,325 648,270,698,318'),
6:dict(f='esturgeon',o=0,dos='210,288 250,282 300,268 350,264 400,268 450,262 500,250 550,235 600,222 650,220 700,225 750,238 800,258 850,268 900,270 940,268',ven='210,302 250,312 300,325 350,335 400,342 450,350 500,350 550,350 600,342 640,335 700,335 750,332 780,335 800,330 820,318 860,308 900,290 940,278',
 queue='210,290 150,275 60,265 55,275 100,310 130,330 135,345 130,360 145,360 195,330 213,302',dorsale='258,280 290,262 305,218 320,212 350,235 380,266',anale='275,315 245,325 240,350 250,358 285,335',ventrale='365,338 385,375 388,392 410,375 440,350',pect='705,320 640,325 628,340 670,365 680,388 690,390 708,350',mains='282,295,364,352 598,295,652,352'),
15:dict(f='esturgeon',o=0,dos='175,336 200,345 250,365 300,372 350,362 400,340 450,312 500,285 550,265 600,255 650,250 700,255 750,258 800,268 850,285 900,295 945,295',ven='175,378 200,395 240,425 300,445 350,453 400,452 450,445 500,432 550,418 600,405 640,385 680,370 700,368 740,375 780,360 830,345 870,325 910,312 945,305',
 dorsale='200,342 235,328 258,302 270,315 290,350 310,370',ventrale='345,455 270,455 275,480 290,495 320,480 343,468',pect='650,350 635,395 620,430 625,445 660,455 690,430 702,395 700,345',mains='550,340,652,422 550,255,585,312'),
22:dict(f='perche',o=60,dos='160,205 200,180 250,148 300,118 350,95 400,62 450,45 500,32 550,25 600,20 650,22 700,32 750,60 800,95 850,130 900,160 930,180 950,205',ven='160,265 200,242 250,232 300,228 350,222 400,222 450,228 500,234 550,240 600,245 650,248 700,248 750,250 800,250 850,262 890,270 920,268 950,222',
 queue='160,206 60,208 50,225 80,250 118,262 100,310 110,322 160,295 200,243',dorsale2='245,150 210,155 215,125 250,80 310,68 380,65 390,70',anale='300,228 288,250 300,256 350,245 390,228',pect='700,200 620,215 575,255 570,265 620,262 680,245 705,215',mains='462,205,585,300 762,245,860,330 935,215,1000,300'),
23:dict(f='bass',o=0,dos='242,257 300,266 350,267 400,258 450,253 500,250 550,252 600,254 650,255 700,254 750,258 800,268 850,278 900,292 930,303 950,312',ven='242,350 300,355 350,375 400,425 450,455 500,470 550,480 600,483 650,481 700,478 750,474 800,462 840,435 880,428 920,440 950,445',
 queue='242,257 190,230 110,228 98,240 115,310 120,370 160,398 195,388 240,350',dorsale='535,254 580,238 625,240 660,256',dorsale2='350,267 370,225 400,205 450,215 490,235 515,251',anale='345,390 315,440 325,465 370,462 440,440 400,420',ventrale='695,478 610,483 612,520 630,548 655,540 690,495',mains='298,368,350,412 370,445,450,485 800,428,952,470'),
'brochet':dict(f='brochet',o=0,courbe=5,dos='150,253 200,244 250,224 300,205 340,197 400,203 450,215 500,233 550,254 600,267 650,273 700,274 750,274 800,277 830,280 850,281 880,280 900,279 915,282 923,287',ven='150,316 190,307 230,302 260,315 300,326 330,325 360,313 400,322 430,337 460,356 490,378 520,394 560,405 600,407 650,405 700,397 732,383 760,384 800,379 830,366 860,351 885,341 900,333 913,314 923,295',
 queue='150,252 120,262 85,285 58,300 75,325 105,336 108,350 102,390 104,398 150,350 185,307',dorsale='338,198 300,182 250,174 220,180 195,200 182,235 190,246 235,234 280,213',anale='232,303 215,335 205,365 208,385 225,392 260,378 290,345 308,326',ventrale='465,360 430,385 413,410 420,418 450,412 475,395 487,375',pect='708,385 695,420 688,455 692,465 715,440 730,405 732,385',mains='350,306,472,390 795,372,870,398 901,297,930,307 698,360,722,396'),
}
W, HC, HN, CASE = 1024, 288, 224, 200     # robe en haut (1024 x 288), 5 cases de nageoires dessous
NOIRS = (15, 20)
NAGEOIRES = ['queue', 'dorsale', 'dorsale2', 'anale', 'ventrale', 'pect']

def points(s, o):
    return np.array([[float(v) for v in q.split(',')] for q in s.split()]) + [0, o]

def redresser(f, n):
    im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
    w, h = im.size
    s = max(w, h) / 320
    im = np.array(im)
    a, b = (np.array(p, float) * s for p in REPERES[n])
    if a[0] < b[0]:
        im, a[0], b[0] = im[:, ::-1].copy(), w - a[0], w - b[0]
    d = a - b
    k, t = (790 if n == 23 else 880) / np.hypot(*d), np.arctan2(d[1], d[0])
    R = k * np.array([[np.cos(t), np.sin(t)], [-np.sin(t), np.cos(t)]])
    M = np.hstack([R, (np.array([60, 300]) - R @ b)[:, None]])
    return cv2.warpAffine(im, M, (1000, 600), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderValue=(18, 48, 42))

def effacer(robe, masque):
    """Remplace chaque zone masquée par le morceau de peau voisin qui s'y raccorde le mieux."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(masque)
    for i in range(1, n):
        x, y, w, h, _ = st[i]
        m = (lab == i).astype(np.uint8)
        bord = (cv2.dilate(m, np.ones((13, 13))) - m).astype(bool) & (masque == 0)
        yy, xx = np.nonzero(bord)
        best = None
        for dx in range(-260, 261, 4):
            if x + dx < 60 or x + w + dx > W * .80:      # ni la queue ni la tête
                continue
            z = np.roll(masque, -dx, 1)
            if (z & m).any():
                continue
            ecart = np.abs(robe[yy, np.clip(xx + dx, 0, W - 1)].astype(int) - robe[yy, xx]).mean() + abs(dx) * .02
            if best is None or ecart < best[0]:
                best = (ecart, dx)
        if best is None:
            robe[:] = cv2.inpaint(robe, m * 255, 9, cv2.INPAINT_TELEA)
            continue
        P = 24                                            # marge miroir : seamlessClone refuse le bord
        g = cv2.copyMakeBorder(robe, P, P, P, P, cv2.BORDER_REFLECT)
        src = cv2.copyMakeBorder(np.roll(robe, -best[1], 1), P, P, P, P, cv2.BORDER_REFLECT)
        mm = cv2.copyMakeBorder(cv2.dilate(m, np.ones((5, 5))) * 255, P, P, P, P, cv2.BORDER_CONSTANT)
        X, Y, L, H = cv2.boundingRect(mm)
        doux = cv2.GaussianBlur(mm, (0, 0), 5)[..., None] / 255.
        colle = cv2.seamlessClone(src, g, mm, (X + L // 2, Y + H // 2), cv2.NORMAL_CLONE) if Y + H < g.shape[0] - P - 2 and Y > P + 2 else src * doux + g * (1 - doux)
        robe[:] = np.uint8(colle)[P:-P, P:-P]
    return robe

def decouper(im, p):
    """Case 200 x 224 : la nageoire, son contour prolongé pour ne laisser aucun fond visible."""
    x0, y0 = p.min(0); x1, y1 = p.max(0)
    A = np.array([[CASE - 13, 0, 6], [0, HN - 13, 6]], float)
    A[0] = [(CASE - 13) / (x1 - x0), 0, 6 - x0 * (CASE - 13) / (x1 - x0)]
    A[1] = [0, (HN - 13) / (y1 - y0), 6 - y0 * (HN - 13) / (y1 - y0)]
    c = cv2.warpAffine(im, A, (CASE, HN), flags=cv2.INTER_AREA)
    q = p @ A[:, :2].T + A[:, 2]
    m = np.zeros((HN, CASE), np.uint8)
    cv2.fillPoly(m, [np.int32(q)], 255)
    m = cv2.erode(m, np.ones((7, 7)))
    _, lab = cv2.distanceTransformWithLabels(255 - m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    couleur = np.zeros((lab.max() + 1, 3), np.uint8)
    couleur[lab[m > 0]] = c[m > 0]
    return np.where(m[..., None] > 0, c, couleur[lab]), q

def poisson(f, n):
    t, im = TRACES[n], redresser(f, n)
    dos, ven = points(t['dos'], t['o']), points(t['ven'], t['o'])
    x0, x1 = dos[0, 0], dos[-1, 0]
    xs = np.linspace(x0, x1, W)
    haut, bas = np.interp(xs, dos[:, 0], dos[:, 1]), np.interp(xs, ven[:, 0], ven[:, 1])
    v = np.linspace(.035, .965, HC)[:, None]
    mx, my = np.repeat(xs[None], HC, 0).astype(np.float32), (haut + (bas - haut) * v).astype(np.float32)
    robe = cv2.remap(im, mx, my, cv2.INTER_LINEAR)
    m = np.zeros((600, 1000), np.uint8)
    for r in t['mains'].split():
        a, b, c, d = map(int, r.split(','))
        m[b + t['o']:d + t['o'], a:c] = 1
    masque = (cv2.remap(m, mx, my, cv2.INTER_NEAREST) > 0).astype(np.uint8)
    robe = effacer(robe.copy(), masque)
    if n in NOIRS:      # reflets du ciel sur une peau noire et mouillée
        ternir = lambda c: np.uint8((c.mean(-1, keepdims=True) * .6 + c * .4) * .62)
        im, robe = im.copy(), ternir(robe)
        photo, im = im, ternir(im)
    else:
        photo = im
    if t['f'] == 'brochet' and n == 'brochet':      # le ciel bleuit le flanc mouillé : on rend le vert olive, le ventre crème et les taches jaunes
        lum = robe.mean(-1, keepdims=True) / 255
        relief = np.clip(lum / np.maximum(cv2.GaussianBlur(lum.astype(np.float32), (0, 0), 38)[..., None], .05), .5, 1.6)
        ton = np.stack([np.interp(np.linspace(0, 1, HC), [0, .16, .42, .7, .86, 1], c) for c in ([66, 96, 138, 182, 226, 236], [68, 100, 138, 174, 218, 230], [34, 46, 60, 100, 172, 196])], -1)[:, None]
        tache = np.clip((relief - 1.06) * 2.6, 0, 1) * np.interp(np.linspace(0, 1, W), [.72, .76], [1, .25])[None, :, None]
        peint = ton * relief ** 1.25 * (1 - tache * .7) + np.array([226, 214, 128]) * tache * .7
        oeil = np.zeros((HC, W, 1), np.float32)
        cv2.ellipse(oeil, (int((809 - x0) / (x1 - x0) * W), int(HC * .15)), (22, 34), 0, 0, 360, 1, -1)
        part = .8 * (1 - cv2.GaussianBlur(oeil, (0, 0), 3)[..., None])
        robe = np.uint8(np.clip(peint * part + robe * (1 - part), 0, 255))

    # Le poisson est souvent tenu courbé : on ôte la courbure lente de son axe
    zone = slice(int(W * .05), int(W * (1 if 'courbe' in t else .95)))
    ax, ay = xs[zone], (haut + bas)[zone] / 2
    if 'courbe' in t:       # très courbé : l'axe se prolonge jusqu'au milieu de la queue
        q = points(t['queue'], t['o'])
        ax, ay = np.append(ax, [q[:, 0].min()] * 60), np.append(ay, [q[:, 1].mean()] * 60)
    pl = np.polyfit(ax, ay, t.get('courbe', 4 if n == 15 else 2))
    axe = lambda x: np.polyval(pl, np.clip(x, x0, x1)) + np.clip(np.polyval(np.polyder(pl), x0), -.3, .3) * np.minimum(0, x - x0)
    fin = points(t['queue'], t['o'])[:, 0].min() if 'queue' in t else 60
    L = x1 - fin
    lx, ly = lambda x: (x - fin) / L - .5, lambda x, y: -(y - axe(x)) / L
    st = np.concatenate([np.linspace(x0, x1 - 40, 24), x1 - 40 + 40 * np.sin(np.linspace(.3, np.pi / 2, 5))])
    h, b = np.interp(st, xs, haut), np.interp(st, xs, bas)
    coupe = [[round(float(q), 4) for q in r] for r in zip(lx(st), ly(st, h), ly(st, b), (st - x0) / (x1 - x0))]

    atlas = np.zeros((HC + HN, W, 3), np.uint8)
    atlas[:HC] = robe
    dorsal = robe[:40, 250:700].reshape(-1, 3).mean(0)
    voiles, case = [], 0
    ref = 'queue' if 'queue' in t else 'dorsale'
    for nom in sorted((k for k in NAGEOIRES if k in t), key=lambda k: k != ref):
        p = points(t[nom], t['o'])
        c, q = decouper(im, p)
        if case == 5:       # plus de case libre : la nageoire prend l'aspect de la première dorsale
            c, cible = None, 1
        else:
            atlas[HC:, case * CASE:(case + 1) * CASE], cible = c, case
            case += 1
        voiles.append(dict(nom=nom, p=[[round(float(lx(a)), 4), round(float(ly(a, y)), 4), round(float((u + cible * CASE) / W), 4), round(float((w + HC) / (HC + HN)), 4)] for (a, y), (u, w) in zip(p, q)]))
    repliee = -1
    if 'dorsale' not in t:      # nageoire dorsale repliée sur la photo : redessinée aux couleurs du dos
        repliee = case
        v, u = np.mgrid[0:HN, 0:CASE] / np.array([HN, CASE]).reshape(2, 1, 1)
        rayons = .5 + .5 * np.sin((u + (1 - v) * .12) * 2 * np.pi * 15)
        ton = (.62 + .3 * rayons ** 3) * (.82 + .3 * v)
        atlas[HC:, case * CASE:(case + 1) * CASE] = np.clip(np.minimum(dorsal, 135) * ton[..., None], 0, 255)
    gris = robe[:, int(W * .1):int(W * .75)].mean() / 255
    print(n, t['f'], 'clarté %.2f' % gris, [v['nom'] for v in voiles])
    contours = np.vstack([points(t[k], t['o']) for k in NAGEOIRES + ['dos', 'ven'] if k in t])
    (gx, gy), (dx, dy) = np.maximum(contours.min(0) - 12, 0).astype(int), np.minimum(contours.max(0) + 12, [1000, 600]).astype(int)
    return atlas, photo[gy:dy, gx:dx], dict(forme=t['f'], coupe=coupe, voiles=voiles, repliee=repliee, gain=round(float(np.clip(.42 / gris, .8, 1.5)) if gris > .27 else 1.05, 2))

if __name__ == '__main__':
    SORTIE = 'js/carte-3d/prises-formes.json'
    une = sys.argv[1] == '--une'
    if une:
        faire = {int(sys.argv[2]): sys.argv[3]}
    else:
        photos = sorted(glob.glob(sys.argv[1] + '/photos-prises/*')) + sorted(glob.glob(sys.argv[1] + '/souvenirs/*'))
        # le brochet sert de modèle à ceux du décor, ce n'est pas une prise à fiche ; la n° 24 et les suivantes se font avec --une
        faire = {n: 'images/web/especes/brochet-bateau.jpg' if n == 'brochet' else photos[n] for n in TRACES if n == 'brochet' or n < 24}
    for d in ('js/carte-3d/prises', 'images/web/prises'):
        os.makedirs(d, exist_ok=True)
    formes = json.load(open(SORTIE))        # garde les autres poissons, silure compris (outils/silure.py)
    for n, source in faire.items():
        atlas, photo, formes[str(n)] = poisson(source, n)
        Image.fromarray(atlas).save(f'js/carte-3d/prises/{n}.jpg', quality=80, progressive=True)
        if n == 'brochet':
            continue
        ph = Image.fromarray(photo)
        ph.thumbnail((640, 640))
        ph.save(f'images/web/prises/{n}.jpg', quality=78, progressive=True)
    json.dump(formes, open(SORTIE, 'w'), separators=(',', ':'))
