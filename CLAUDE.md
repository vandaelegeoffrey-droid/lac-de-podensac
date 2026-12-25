# Site du lac de Podensac

Site statique (GitHub Pages, https://lacdepodensac.fr). Tout est écrit à la main, sans étape de construction, sauf les traductions.

## Langues

Les pages françaises à la racine sont la seule source. `en/`, `es/`, `de/`, `nl/`, `js/i18n/`, `sitemap.xml` (liens entre langues)
et le bloc `<!-- langues -->` des pages sont fabriqués : ne jamais les modifier à la main.

Après toute modification d'une page publique, ou d'un texte affiché par un script public :

1. `python3 outils/i18n/construire.py`
2. s'il annonce des textes « sans traduction » (listés dans `outils/i18n/manque-<langue>.json`), les ajouter dans
   `outils/i18n/<langue>.json` pour les quatre langues, puis relancer ; un texte changé en français compte comme un nouveau texte ;
3. un nouveau texte écrit par un script s'ajoute d'abord dans `outils/i18n/textes-js.txt` (`{}` = partie variable) ;
4. `python3 outils/i18n/construire.py --verifier` doit réussir avant de publier.

Une modification simultanée sur `main` se règle en fusionnant les pages françaises puis en relançant le programme.

Pièges :
- dans un script public, écrire les images en absolu (`/images/…`) : les pages traduites sont dans un sous-dossier ;
- les données envoyées à l'admin (réservations, messages) restent en français, avec le champ `langue` si le client n'est pas francophone.
