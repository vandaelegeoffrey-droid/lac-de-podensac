/**
 * Relais calendriers du Lac de Podensac (Google Apps Script)
 *
 * Lit un calendrier iCal (Rent a Lake, Pitchup, Campspace…) à la place du
 * navigateur, qui n'a pas le droit de le lire directement depuis l'admin.
 * Il ne renvoie QUE des calendriers (.ics) : toute autre page est refusée.
 *
 * Installation (une seule fois, 5 minutes) :
 *  1. Ouvrir https://script.google.com → « Nouveau projet ».
 *  2. Tout effacer, coller ce code, enregistrer (icône disquette).
 *  3. « Déployer » → « Nouveau déploiement » → type « Application Web ».
 *     Exécuter en tant que : Moi. Qui a accès : Tout le monde.
 *  4. Autoriser l'accès avec votre compte Google, puis copier l'URL
 *     « Application Web » (elle finit par /exec).
 *  5. Dans l'admin : 🔄 Sync ICS → champ « Relais calendriers » → coller l'URL.
 */
function doGet(e) {
  var url = String((e && e.parameter && e.parameter.url) || '').replace(/^webcals?:\/\//i, 'https://');
  if (!/^https:\/\/[^\s]+$/i.test(url)) return texte_('ERREUR: adresse invalide');
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    var corps = res.getContentText();
    if (res.getResponseCode() >= 400) return texte_('ERREUR: HTTP ' + res.getResponseCode());
    if (!/BEGIN:VCALENDAR/i.test(corps)) return texte_("ERREUR: ce lien ne renvoie pas un calendrier");
    return texte_(corps);
  } catch (err) {
    return texte_('ERREUR: ' + err.message);
  }
}

function texte_(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}
