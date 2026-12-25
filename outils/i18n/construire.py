#!/usr/bin/env python3
"""Fabrique les versions traduites du site (en/, es/, de/, nl/) à partir des pages françaises.

    python3 outils/i18n/construire.py            régénère tout
    python3 outils/i18n/construire.py --verifier échoue s'il manque une traduction ou si une page n'est pas à jour

Les pages françaises sont la seule source : ne jamais modifier à la main en/, es/, de/, nl/ ni
js/i18n/<langue>.js. Après une modification d'une page ou d'un texte affiché par un script :
  1. lancer ce programme ; il liste les textes sans traduction (ils restent en français) ;
  2. ajouter ces textes dans outils/i18n/<langue>.json, puis relancer.

Un texte est repéré par sa version française. Les balises à l'intérieur d'une phrase deviennent
<1>…</1>, et un prix qui change tout seul (data-tarif) devient {1} : la traduction doit les reprendre.
Les textes écrits par les scripts sont listés dans outils/i18n/textes-js.txt, {} pour une partie variable.
"""
import html, json, re, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
ICI = Path(__file__).resolve().parent
SITE = 'https://lacdepodensac.fr/'
LANGUES = {'fr': ('Français', 'fr_FR'), 'en': ('English', 'en_GB'), 'es': ('Español', 'es_ES'), 'de': ('Deutsch', 'de_DE'), 'nl': ('Nederlands', 'nl_NL')}
EXCLUES = {'admin.html', 'stats.html', '404.html'}
VERSION = '20261225'

EN_LIGNE = {'a', 'b', 'strong', 'em', 'i', 'span', 'small', 'sup', 'sub', 'code', 'u', 'mark', 'abbr', 'time', 'output', 'kbd'}
VIDES = {'br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr', 'path', 'circle', 'rect'}
ATTRIBUTS = {'alt', 'title', 'aria-label', 'placeholder'}
META = {'description', 'og:title', 'og:description', 'twitter:title', 'twitter:description', 'og:image:alt'}
JETON = re.compile(r'<!--.*?-->|<!DOCTYPE[^>]*>|<(script|style|svg)\b.*?</\1>|<(?:[^>"\']|"[^"]*"|\'[^\']*\')*>|[^<]+', re.S | re.I)
ATTR = re.compile(r'([\w:-]+)(\s*=\s*)("([^"]*)"|\'([^\']*)\')')


def net(t):
    return re.sub(r'\s+', ' ', html.unescape(t)).strip()


def utile(t):
    return re.search(r'[A-Za-zÀ-ÿ]{2}', re.sub(r'</?\d+>|\{\d+\}|<br>', '', t)) is not None


def nom_balise(j):
    m = re.match(r'</?\s*([\w-]+)', j)
    return m.group(1).lower() if m else ''


class Traducteur:
    def __init__(self, langue, dico):
        self.langue, self.dico = langue, dico
        self.vus, self.manque, self.casses = {}, {}, set()
        self.page = ''

    def __call__(self, cle):
        """Traduction d'un texte, ou None."""
        self.vus.setdefault(cle, self.page)
        t = self.dico.get(cle)
        if t is None:
            self.manque.setdefault(cle, self.page)
            return None
        reperes = lambda s: sorted(re.findall(r'</?\d+>|\{\d*\}', s))
        if reperes(t) != reperes(cle):
            self.casses.add(cle)
            return None
        return t

    # ── Attributs ────────────────────────────────────────────────
    def balise(self, j):
        nom = nom_balise(j)
        if j.startswith('</') or not nom:
            return j
        att = {m[1].lower(): m[4] if m[4] is not None else m[5] for m in ATTR.finditer(j)}

        def remplacer(m):
            k, v = m[1].lower(), m[4] if m[4] is not None else m[5]
            if k in ATTRIBUTS or (nom == 'meta' and k == 'content' and (att.get('name') or att.get('property')) in META):
                cle = net(v)
                if utile(cle):
                    t = self(cle)
                    if t is not None:
                        v = html.escape(t)
            elif k in ('src', 'poster') or (k == 'href' and (nom == 'link' or not re.search(r'\.html|^[#?]|^(?:[a-z]+:|/)', v))):
                if not re.match(r'[a-z]+:|/|#|\?', v) and v:
                    v = '/' + v
            elif k == 'srcset':
                v = ', '.join('/' + p.strip() if not re.match(r'[a-z]+:|/', p.strip()) else p.strip() for p in v.split(','))
            elif k == 'href' and nom == 'a':
                if v == '/':
                    v = f'/{self.langue}/'
                elif re.match(r'(admin|stats)\.html', v):
                    v = '/' + v
            else:
                return m[0]
            return f'{m[1]}{m[2]}"{v}"'
        return ATTR.sub(remplacer, j)

    # ── Texte ────────────────────────────────────────────────────
    def suite(self, js):
        """Traduit une suite de textes et de balises en ligne, sans bloc à l'intérieur."""
        if not js:
            return ''
        # Éléments de premier niveau
        elems, pile, debut = [], 0, 0
        for i, j in enumerate(js):
            if j.startswith('<') and not j.startswith('<!--') and nom_balise(j) not in VIDES and nom_balise(j) not in ('svg', 'script', 'style'):
                if j.startswith('</'):
                    pile -= 1
                    if pile < 0:                     # balise fermante orpheline : on coupe ici
                        return self.suite(js[:i]) + j + self.suite(js[i + 1:])
                    if pile == 0:
                        elems.append(js[debut:i + 1])
                else:
                    if pile == 0:
                        debut = i
                    pile += 1
            elif pile == 0:
                elems.append([j])
        if pile > 0:                                 # balise ouvrante orpheline
            i = debut
            return self.suite(js[:i]) + self.balise(js[i]) + self.suite(js[i + 1:])
        texte = [e for e in elems if not e[0].startswith('<') and utile(net(e[0]))]
        if not texte:                                # pas de phrase à ce niveau : chaque élément séparément
            out = ''
            for e in elems:
                if len(e) == 1:
                    out += self.balise(e[0]) if e[0].startswith('<') else e[0]
                else:
                    out += self.balise(e[0]) + (''.join(e[1:-1]) if 'data-tarif' in e[0] or 'data-remise' in e[0] else self.suite(e[1:-1])) + e[-1]
            return out
        # Balises collées au bord et sans texte (icônes) : laissées hors de la phrase
        def decor(e):
            return e[0].startswith('<') and 'data-' not in e[0] and not utile(net(re.sub(r'<[^>]*>', '', ''.join(e)))) and not re.search(r'\d', re.sub(r'<[^>]*>', '', ''.join(e)))
        a, b = 0, len(elems)
        while a < b and (decor(elems[a]) or not elems[a][0].strip()):
            a += 1
        while b > a and (decor(elems[b - 1]) or not elems[b - 1][0].strip()):
            b -= 1
        if a or b < len(elems):
            plat = lambda es: [j for e in es for j in e]
            brut = lambda es: ''.join(self.suite(e) if len(e) > 1 else (self.balise(e[0]) if e[0].startswith('<') else e[0]) for e in es)
            return brut(elems[:a]) + self.suite(plat(elems[a:b])) + brut(elems[b:])
        # Phrase : balises numérotées
        cle, table, ouverts, n, i, tous = '', {}, [], 0, 0, js
        while i < len(tous):
            j = tous[i]
            if not j.startswith('<'):
                cle += html.unescape(j)
            elif j.startswith('<!--'):
                pass
            elif nom_balise(j) == 'br':
                cle += '<br>'
            elif nom_balise(j) in VIDES or nom_balise(j) in ('svg', 'script', 'style'):
                n += 1; table['{%d}' % n] = self.balise(j); cle += '{%d}' % n
            elif j.startswith('</'):
                k = ouverts.pop(); table['</%d>' % k] = j; cle += '</%d>' % k
            elif 'data-tarif' in j or 'data-remise' in j:
                n += 1; k = i
                while not tous[k].startswith('</'):
                    k += 1
                table['{%d}' % n] = ''.join(tous[i:k + 1]); cle += '{%d}' % n; i = k
            else:
                n += 1; ouverts.append(n); table['<%d>' % n] = self.balise(j); cle += '<%d>' % n
            i += 1
        norm = re.sub(r'\s+', ' ', cle)
        cle = norm.strip()
        t = self(cle)
        if t is None:
            t = cle
        table['<br>'] = '<br>'
        sortie = ''.join(table[p] if p in table else html.escape(p, quote=False) for p in re.split(r'(</?\d+>|\{\d+\}|<br>)', t))
        return (' ' if norm[0] == ' ' else '') + sortie + (' ' if norm[-1] == ' ' else '')

    def jsonld(self, j):
        m = re.match(r'(<script[^>]*>)(.*)(</script>)$', j, re.S)
        try:
            o = json.loads(m[2])
        except ValueError:
            return j

        def aller(x, k=''):
            if isinstance(x, dict):
                return {a: aller(b, a) for a, b in x.items()}
            if isinstance(x, list):
                return [aller(b, k) for b in x]
            if isinstance(x, str):
                if k in ('name', 'description', 'text', 'headline', 'caption', 'serviceType', 'alternateName') and utile(x):
                    t = self(net(x))
                    return x if t is None else t
                if k == 'item' and x.startswith(SITE):
                    return SITE + self.langue + '/' + x[len(SITE):]
            return x
        o = aller(o)
        if isinstance(o, dict) and o.get('@type') in ('FAQPage', 'WebSite', 'WebPage'):
            o['inLanguage'] = self.langue
        return m[1] + '\n  ' + json.dumps(o, ensure_ascii=False) + '\n  ' + m[3]

    def corps(self, source):
        out, suite, option = [], [], None
        for m in JETON.finditer(source):
            j = m[0]
            nom = nom_balise(j) if j.startswith('<') else ''
            if not j.startswith('<') or nom in EN_LIGNE or nom == 'br' or nom in ('svg',) or j.startswith('<!--'):
                suite.append(j)
                continue
            out.append(self.suite(suite)); 
            if nom == 'option' and j.startswith('</') and option is not None and 'value=' not in out[option]:
                # sans value, le formulaire enverrait le texte traduit à l'admin
                out[option] = out[option][:-1] + f' value="{html.escape(net("".join(suite)))}">'
            suite = []
            if nom == 'script' and 'ld+json' in j[:80]:
                out.append(self.jsonld(j))
            elif nom == 'script':
                out.append(re.sub(r'<script\b[^>]*>', lambda x: self.balise(x[0]), j, count=1))
            elif nom == 'style' or j.startswith('<!'):
                out.append(j)
            else:
                if nom == 'option' and not j.startswith('</'):
                    option = len(out)
                out.append(self.balise(j))
        out.append(self.suite(suite))
        return ''.join(out)


def adresse(langue, page):
    return SITE + ('' if langue == 'fr' else langue + '/') + ('' if page == 'index.html' else page)


def alternatives(page):
    L = [f'  <link rel="alternate" hreflang="{l}" href="{adresse(l, page)}">' for l in LANGUES]
    return '\n'.join(['  <!-- langues -->'] + L + [f'  <link rel="alternate" hreflang="x-default" href="{adresse("fr", page)}">', '  <!-- /langues -->'])


def entete(source, page):
    """Balises hreflang et script du choix de langue, communs à toutes les versions (idempotent)."""
    s = re.sub(r'\n?[ \t]*<!-- langues -->.*?<!-- /langues -->', '', source, flags=re.S)
    s = re.sub(r'\n?[ \t]*<script src="[^"]*js/langue\.js[^"]*"></script>', '', s)
    bloc = '\n' + alternatives(page) + f'\n  <script src="/js/langue.js?v={VERSION}"></script>'
    if re.search(r'<link rel="canonical"[^>]*>', s):
        return re.sub(r'(<link rel="canonical"[^>]*>)', lambda m: m[1] + bloc, s, count=1)
    return s.replace('</title>', '</title>' + bloc, 1)


def traduire(source, page, tr):
    tr.page = page
    s = tr.corps(source)
    l = tr.langue
    s = re.sub(r'''url\((&quot;|["']?)(?=(?:images|css|js)/)''', lambda m: f'url({m[1]}/', s)
    s = s.replace('tel:0672514714', 'tel:+33672514714').replace('>06 72 51 47 14<', '>+33 6 72 51 47 14<')
    s = re.sub(r'<html lang="fr"', f'<html lang="{l}"', s, count=1)
    s = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m[1] + adresse(l, page), s)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m[1] + adresse(l, page), s)
    s = re.sub(r'(<meta property="og:locale" content=")[^"]*', lambda m: m[1] + LANGUES[l][1], s)
    s = re.sub(r'(<script src="/js/langue\.js[^>]*></script>)', lambda m: f'<script src="/js/i18n/{l}.js?v={VERSION}"></script>\n  ' + m[1], s, count=1)
    return s.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Page fabriquée par outils/i18n/construire.py à partir de ' + page + ' : ne pas modifier ici. -->', 1)


def plan_du_site(pages):
    f = RACINE / 'sitemap.xml'
    s = f.read_text()
    blocs = {}
    for b in re.findall(r'<url>.*?</url>', s, re.S):
        loc = re.search(r'<loc>(.*?)</loc>', b)[1]
        if not re.match(re.escape(SITE) + r'(en|es|de|nl)/', loc):
            blocs[loc] = re.sub(r'\s*<xhtml:link[^>]*/>', '', b)
    out = []
    for loc, b in blocs.items():
        page = loc[len(SITE):] or 'index.html'
        if page not in pages:
            out.append(b); continue
        alt = ''.join(f'\n    <xhtml:link rel="alternate" hreflang="{l}" href="{adresse(l, page)}"/>' for l in LANGUES)
        for l in LANGUES:
            out.append(b.replace(f'<loc>{loc}</loc>', f'<loc>{adresse(l, page)}</loc>{alt}'))
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n  '
            + '\n  '.join(out) + '\n</urlset>\n')


def main():
    verifier = '--verifier' in sys.argv
    pages = sorted(p.name for p in RACINE.glob('*.html') if p.name not in EXCLUES)
    sorties, probleme = {}, False
    sources = {p: entete((RACINE / p).read_text(), p) for p in pages}
    for p, s in sources.items():
        sorties[RACINE / p] = s
    textes = [l for l in (ICI / 'textes-js.txt').read_text().split('\n') if l.strip() and not l.startswith('# ')]
    for l in LANGUES:
        if l == 'fr':
            continue
        f = ICI / f'{l}.json'
        dico = json.loads(f.read_text()) if f.exists() else {}
        tr = Traducteur(l, dico)
        for p in pages:
            sorties[RACINE / l / p] = traduire(sources[p], p, tr)
        tr.page = 'scripts'
        js = {t: tr(t) for t in textes}
        js = {k: v for k, v in js.items() if v is not None and (v != k or '{}' in k)}
        sorties[RACINE / 'js' / 'i18n' / f'{l}.js'] = '// Fabriqué par outils/i18n/construire.py : ne pas modifier ici.\nwindow.LAC_TEXTES = ' + json.dumps(js, ensure_ascii=False, indent=0) + ';\n'
        inutiles = [k for k in dico if k not in tr.vus]
        print(f'{l} : {len(tr.vus)} textes, {len(tr.manque)} sans traduction, {len(tr.casses)} mal balisés, {len(inutiles)} inutilisés')
        for k in tr.casses:
            print('  balises à revoir :', k)
        if tr.manque:
            probleme = True
            (ICI / f'manque-{l}.json').write_text(json.dumps(tr.manque, ensure_ascii=False, indent=1))
            print(f'  liste : outils/i18n/manque-{l}.json')
        elif (ICI / f'manque-{l}.json').exists():
            (ICI / f'manque-{l}.json').unlink()
        if '--nettoyer' in sys.argv and inutiles:
            f.write_text(json.dumps({k: v for k, v in dico.items() if k in tr.vus}, ensure_ascii=False, indent=0) + '\n')
        probleme |= bool(tr.casses)
    sorties[RACINE / 'sitemap.xml'] = plan_du_site(pages)
    for f, s in sorties.items():
        if f.exists() and f.read_text() == s:
            continue
        if verifier:
            print('pas à jour :', f.relative_to(RACINE)); probleme = True
        else:
            f.parent.mkdir(parents=True, exist_ok=True); f.write_text(s)
    sys.exit(1 if verifier and probleme else 0)


if __name__ == '__main__':
    main()
