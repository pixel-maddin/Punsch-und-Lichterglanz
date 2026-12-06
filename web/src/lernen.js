/*
 * lernen.js - die Einführung Schritt für Schritt, und danach einzelne
 * Hinweise genau in dem Moment, in dem sie gebraucht werden.
 *
 * EINFÜHRUNG (st.lernen 0..4): Ein Gast, der geduldig wartet. Ein Zeiger
 * zeigt, wohin getippt wird: Gläser → Topf → Gast. Erst danach kommen
 * weitere Gäste, und die Geduld läuft.
 *
 * HINWEISE (st.tipps): je einer höchstens einmal, sobald die Lage da ist
 * (Topf leer, falsches Getränk, genug Geld für den Laden …).
 * Damit am Anfang nicht alles auf einmal kommt, liegt zwischen zwei
 * Hinweisen eine Ruhepause (HINWEIS_PAUSE, gleich nach der Einführung
 * länger). Nur Hinweise mit `sofort` (die Lage ist gleich wieder vorbei:
 * leerer Topf, falsches Glas, besonderer Gast …) warten kürzer.
 *
 * FÜHRUNG: Hinweise mit `laden: { tab, id }` zeigen erst auf LADEN; öffnet
 * man ihn, springt er auf den richtigen Reiter und hebt die Zeile hervor
 * (ui.js fragt `fuehrung()`). Nach dem Kauf erklärt ein Folgehinweis,
 * was es gebracht hat.
 *
 * Erklär-Blasen mit „Weiter ▸" HALTEN DAS SPIEL AN, bis man „Weiter" oder ✕ tippt (seit 28.10. nur noch die) -
 * in der Einführung die ersten und das „Geschafft!", bei den Hinweisen
 * seit 30.09. JEDE Blase. Die Handlungsschritte der Einführung („tippe auf
 * die Gläser") lassen das Spiel laufen; der Gast wartet dort ohnehin geduldig.
 */
import * as C from './config.js?v=202612061100';
import * as S from './spiel.js?v=202612061100';
import * as A from './auftraege.js?v=202612061100';
import * as E from './erfolge.js?v=202612061100';
import * as Z from './ziele.js?v=202612061100';
import * as ZE from './zeit.js?v=202612061100';
import * as KA from './karte.js?v=202612061100';
import { zellePos } from './tresen.js?v=202612061100';

const tipp = document.getElementById('tipp');
const zeiger = document.getElementById('zeiger');
let G = 166, H = 320;
let aktuell = null;      // { id, text, ziel, bis }
let hinweisT = 0;
let letzterText = '';
const HINWEIS_PAUSE = 25;       // s Ruhe zwischen zwei Hinweisen
const HINWEIS_PAUSE_SOFORT = 6; // s für Hinweise, deren Lage gleich vorbei ist
const NACH_EINFUEHRUNG = 40;    // s nach „Geschafft!", bevor der erste Hinweis kommt
let ruheT = 0;                  // s seit dem letzten Hinweis (zählt nur, wenn nichts offen ist)
// 26.10. (Testbericht: nach dem Servier-Wichtel 9 Blasen und ein Fenster in rund 2 Minuten):
// Nach den Startzielen höchstens HINWEISE_JE_BESUCH Vorstellungen je Besuch, mit längerer Pause.
// Ausgenommen sind `sofort`-Hinweise - die erklären, was gerade auf dem Schirm passiert.
const HINWEIS_PAUSE_SPAETER = 45;
const HINWEISE_JE_BESUCH = 3;
let besuchZahl = 0;
/** Ein neuer Besuch (main.js, nach mindestens 10 Minuten weg): wieder Platz für Vorstellungen. */
export function neuerBesuch() { besuchZahl = 0; }

/**
 * Wohin soll der Laden springen, wenn man ihn öffnet? Erst eine laufende
 * Führung (Hinweis mit `laden`), sonst das aktuelle Startziel (ziele.js).
 */
export function fuehrung() {
  if (aktuell && aktuell.h.laden && !aktuell.h.fertig()) return aktuell.h.laden;
  return Z.kaufziel();
}
const istZiel = (id) => { const z = Z.aktuell(); return !!z && z.id === id; };
/**
 * Führung zu einem Startziel: sobald es dran und bezahlbar ist - oder
 * nachträglich, wenn man über die Zielleiste schneller gekauft hat, als die
 * Erklärung kam (dann nur die Erklärung, der Zeiger entfällt).
 */
const zielDran = (ziel, id) => (istZiel(ziel) && kannKaufen(id)) || !!(S.st.zielFertig && S.st.zielFertig[ziel]);

export function layout(g, h) { G = g; H = h; }

// 28.10. (Nutzerwunsch): Ein Tipp IRGENDWO auf die Blase schloss sie bzw. löste „Weiter" aus - das passierte
// ständig aus Versehen (die Blasen stehen unten, wo man ohnehin tippt). Jetzt zählen nur noch der Knopf
// „Weiter ▸" und das ✕ oben rechts. Das ✕ einer Erklärung mit „Weiter" macht dasselbe wie „Weiter"
// (sonst bliebe die Einführung hängen); sonst schließt es: ein Hinweis ist damit erledigt, ein
// Einführungsschritt bleibt weg, bis der nächste Schritt dran ist.
let weggetippt = '';
let aktuelleBlase = null;
export function pausiert() { return !!(aktuelleBlase && aktuelleBlase.weiter); }
tipp.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  const weiterK = e.target.closest('.weiter'), zuK = e.target.closest('.tipp-zu');
  if (!weiterK && !zuK) return;   // Tipp auf den Text: nichts
  if (aktuelleBlase && aktuelleBlase.weiter) { aktuelleBlase.weiter(); aktuelleBlase = null; zeige(null); return; }
  if (!zuK) return;
  if (S.st.lernen < 99) weggetippt = S.st.lernen + '|' + letzterText;
  else if (aktuell) { S.st.tipps[aktuell.h.id] = true; aktuell = null; ruheT = 0; S.speichere(); }
  zeige(null);
});

// Zielpunkte in Spielpixeln
const nurDuGast = () => S.lauf.gaeste.find((g) => g.am && !g.bedient && !g.gehen && !g.gross && S.nurVonHand(g));
function gastZiel(platz = 0) { return { x: S.platzX(platz) - 4, y: G + 30 }; }
const glaeserZiel = () => ({ x: 17, y: G + C.T_GAST + 11 });
const ausgussZiel = () => ({ x: 165, y: G + C.T_GAST + 11 });
// 19.10.: Kacheln der Karte statt 2 × 5 Töpfe - Lage kommt aus tresen.js (null = nicht auf der Karte)
function zellZiel(i) { const q = zellePos(i); return q ? { x: q.x, y: G + C.T_GAST + C.T_BRETT + q.y } : null; }
const ladenZiel = () => ({ x: 18, y: H - 14 });
const auftragZiel = () => ({ x: 54, y: H - 14 });
/** Mitte eines DOM-Elements in Spielpixeln (25.10.: die Herzen saßen nach dem Umbau der Kopfzeile woanders als x 90). */
function domZiel(sel, ersatz) {
  const el = document.querySelector(sel), par = zeiger.parentElement;   // nicht offsetParent: der ist leer, solange der Zeiger versteckt ist
  const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 0;
  if (!el || !par || !px) return ersatz;
  const r = el.getBoundingClientRect(), p = par.getBoundingClientRect();
  if (!r.width) return ersatz;
  return { x: Math.round((r.left + r.width / 2 - p.left) / px), y: Math.round((r.top + r.height / 2 - p.top) / px) };
}
const herzZiel = () => domZiel('#stimmung .hud-ico', { x: 90, y: 10 });
const kalenderZiel = () => ({ x: 90, y: H - 14 });

function gastAmTresen() { return S.lauf.gaeste.find((g) => g.am && !g.gehen && !g.bedient); }
function hand(art, id) { return S.lauf.hand.some((h) => h.art === art && (!id || h.id === id)); }

// ---------------------------------------------------------------------------
// Einführung
// ---------------------------------------------------------------------------
function einfuehrung() {
  const st = S.st;
  const g = gastAmTresen();
  switch (st.lernen) {
    case 0: {
      // Zwei Erklärungen, jede wartet auf „Weiter" - erst dann kommt der Gast
      const info = st.lernInfo || 0;
      if (info === 0) return { text: 'Hier ist dein Haus - und davor dein Punschstand. Gleich kommt dein erster Gast!', ziel: { x: 150, y: G - 26 }, weiter: () => { st.lernInfo = 1; } };
      if (info === 1) return { text: 'Unten siehst du den Stand von INNEN - so, als stündest du selbst dahinter. Hier bedienst du die Gäste.', ziel: { x: 90, y: G + 30 }, weiter: () => { st.lernInfo = 2; } };
      if (g) { st.lernen = 1; return einfuehrung(); }
      return { text: 'Da kommt er schon - warte, bis er an deinem Tresen steht.', ziel: { x: 150, y: G - 20 } };
    }
    case 1: {
      if (!g) return { text: 'Warte kurz, bis der Gast am Tresen steht.', ziel: gastZiel(0) };
      if (hand('glas') || hand('voll')) { st.lernen = 2; return einfuehrung(); }
      return { text: 'Jetzt steht er vor dir am Tresen. Im Bläschen steht, was er möchte. Tippe zuerst auf die GLÄSER.', ziel: glaeserZiel() };
    }
    case 2: {
      if (!g) return null;
      const p = C.PRODUKT[g.wunsch];
      if (hand('voll', g.wunsch)) { st.lernen = 3; return einfuehrung(); }
      if (hand('voll')) return { text: 'Das ist das falsche Getränk. Tippe auf den AUSGUSS, um es wegzukippen.', ziel: ausgussZiel() };
      if (!hand('glas') && p.art === 'topf') return { text: 'Du brauchst ein Glas - tippe auf die GLÄSER.', ziel: glaeserZiel() };
      return { text: `Jetzt unten auf das Getränk mit demselben Bild tippen: ${p.name}.`, ziel: zellZiel(C.PRODUKTE.indexOf(p)) };
    }
    case 3:
      if (S.st.stats.bedient >= 1) { st.lernen = 4; hinweisT = 0; return einfuehrung(); }
      if (!g) return null;
      if (S.lauf.hand.some((h) => h.art === 'voll' && h.rest > 0)) return null;   // kurz einschenken lassen
      return { text: 'Fertig - der grüne Haken zeigt es! Jetzt auf den GAST tippen - servieren!', ziel: gastZiel(g.platz) };
    case 4:
      return { text: 'Geschafft! Je schneller du servierst, desto mehr Trinkgeld. Jetzt kommen mehr Gäste - viel Spaß!', ziel: null,
        weiter: () => { st.lernen = 99; S.lauf.lernen = false; ruheT = HINWEIS_PAUSE - NACH_EINFUEHRUNG; S.speichere(); } };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Einzelne Hinweise, je einer einmal
// ---------------------------------------------------------------------------
/** 21.11.: Seit dem letzten Wichtel-Kauf mindestens WICHTEL_GAESTE Gäste bedient (erst ausprobieren, dann der nächste). */
const WICHTEL_GAESTE = 3;   // 21.11.: vorher 8
const mitNeuemWichtel = () => S.st.wichtelKaufBedient == null || S.st.stats.bedient - S.st.wichtelKaufBedient >= WICHTEL_GAESTE;
/** Minispiele und Markt (Teil der Blase `baumarkt`, früher eigene Blase `karte_mehr`). Nennt nur, was offen ist. */
function karteMehrText() {
  const offen = KA.ORTE.filter((o) => o.spiel && S.miniOffen(o.spiel)).map((o) => o.name);
  const alle = offen.length === Object.keys(C.MINISPIELE).length;
  const liste = offen.length > 1 ? `${offen.slice(0, -1).join(', ')} und ${offen.at(-1)}` : offen[0];
  return `Dazu ${offen.length > 1 ? 'MINISPIELE' : 'ein MINISPIEL'} - ${liste}. ${offen.length > 1 ? 'Sie bringen' : 'Es bringt'} Sterne und besondere Deko fürs Haus.${alle ? '' : ' Alle paar Tage kommt ein neues dazu.'} Und alle paar Tage ist WEIHNACHTSMARKT auf dem Festplatz.`;
}
const HINWEISE = [
  { id: 'leer', ruhig: true, sofort: true, wann: () => !S.stufe('nachfuell') && leererTopf() >= 0,
    text: () => `Leer! Tippe das Getränk unten ${C.NACHFUELL_TIPPS}-mal an, dann ist es wieder voll.`,
    ziel: () => zellZiel(leererTopf()), fertig: () => leererTopf() < 0 },
  { id: 'falsch', ruhig: true, sofort: true, wann: () => S.lauf.fehlGast > 0,
    text: () => 'Falsches Getränk - der Gast möchte, was in seinem Bläschen steht. Dein Glas bleibt stehen: vielleicht will es der Nächste, sonst ab in den Ausguss.',
    ziel: () => gastZiel(0), dauer: 6 },
  { id: 'voll', ruhig: true, sofort: true, wann: () => S.lauf.hand.length >= S.handMax() && !S.lauf.hand.some((h) => h.art === 'glas') && !gastWillWasInHand() && gastAmTresen(),
    text: () => 'Deine Hände sind voll. Leere sie im AUSGUSS.',
    ziel: ausgussZiel, fertig: () => S.lauf.hand.length < S.handMax() },
  // Führungen: erstes neues Getränk, erste Deko - bis zur richtigen Zeile im Laden
  { id: 'laden', sofort: true, wann: () => zielDran('getraenk', 'kinderpunsch'),
    info: () => (S.hat('kinderpunsch') ? 'Neues Getränk: Kinderpunsch! Gut gemacht.' : 'Neues Getränk! Du hast genug Sterne für Kinderpunsch.') + ' Bis zu fünf Sorten passen in dein Angebot, und jede neue ist etwas teurer als die davor. Und mit neuen Getränken kommen auch neue Gäste an deinen Stand.',
    text: () => 'Tippe auf KARTE - im Supermarkt gibt es Kinderpunsch.',
    ziel: ladenZiel, fertig: () => S.hat('kinderpunsch'), laden: { tab: 'super', id: 'kinderpunsch' }, lang: true },
  // 21.11. (Nutzerwunsch): mit Pause und „Weiter" statt ruhig
  { id: 'laden_danach', sofort: true, wann: () => S.hat('kinderpunsch') && S.st.tipps.laden,
    text: () => 'Prima! Kinderpunsch steht jetzt unten in deinem Angebot. Schau aufs Bläschen: Wer ihn bestellt, bekommt ihn von dort. Weitere Getränke gibt es später im Supermarkt.',
    ziel: () => zellZiel(C.PRODUKTE.indexOf(C.PRODUKT.kinderpunsch)), dauer: 9 },
  // 19.10.: Angebot (höchstens fünf Sorten) und Knopf „Haus" oben links
  { id: 'angebot', wann: () => S.produkteBesessen().length > C.ANGEBOT_MAX,
    text: () => `Dein Angebot ist voll: Höchstens ${C.ANGEBOT_MAX} Sorten passen unten hin. Neues ersetzt von selbst das Günstigste. Mit „Angebot“ oben rechts stellst du es selbst zusammen - schnelle Sorten bringen weniger je Glas, langsame mehr.`,
    ziel: () => ({ x: 164, y: 30 }), dauer: 14 },
  // 26.10.: `hausknopf` ist weg - `deko_danach` und die Kauf-Einblendung nennen den Knopf schon
  { id: 'deko', sofort: true, wann: () => zielDran('deko', 'kranz') || (istZiel('deko') && S.hat('kranz')),
    // 30.10. (Testbericht: zwei Blasen hintereinander mit „♥ Stimmung“): Hängt der Kranz schon, steht der
    // Satz zum Haus-Knopf hier mit drin, und `deko_danach` gilt als gezeigt
    info: () => S.hat('kranz')
      ? ((S.st.tipps.deko_danach = true), 'Deine erste Deko hängt! Mach dein Haus schön für die Weihnachtszeit: Jedes Stück bringt ♥ Stimmung - dann kommen mehr Gäste, sie zahlen mehr, und mehr ♥ schaltet Neues frei. Mit dem Knopf „Haus“ oben links schmückst du dein Haus (Lichter, Farben, Varianten).')
      : 'Zeit zum Schmücken! Du kannst dir jetzt deine erste Deko kaufen. Mach dein Haus schön für die Weihnachtszeit: Jedes Stück bringt ♥ Stimmung - dann kommen mehr Gäste, und sie zahlen mehr. Bis Heiligabend soll es das schönste Haus im Dorf werden!',
    text: () => 'Tippe auf KARTE - im Weihnachtsladen im Dorf wartet dein erster Türkranz.',
    ziel: ladenZiel, fertig: () => S.hat('kranz'), laden: { tab: 'markt', id: 'kranz' }, lang: true },
  { id: 'deko_danach', sofort: true, wann: () => S.hat('kranz') && S.st.tipps.deko,
    // 26.10.: nimmt den Satz aus `herz_ziel` mit auf (♥ schaltet Neues frei) - eine Blase weniger
    text: () => 'Schön! Der Kranz hängt an deiner Tür. Deko bringt ♥ Stimmung - je mehr, desto mehr Gäste, und mehr ♥ schaltet Neues frei. Mit dem Knopf „Haus“ oben links schmückst du dein Haus (Lichter, Farben, Varianten).',
    ziel: herzZiel, dauer: 9 },
  { id: 'gegangen', ruhig: true, wann: () => S.st.stats.verpasst >= 1,
    text: () => 'Ein Gast ist weitergegangen - nicht schlimm, es kommen neue! Nur BESONDERE Gäste solltest du nicht warten lassen - sie zahlen viel mehr.',
    ziel: () => gastZiel(0), dauer: 8 },
  { id: 'schwung', ruhig: true, wann: () => S.lauf.schwung >= 2,
    text: () => 'Schwung! Wenn du zügig hintereinander servierst, gibt es mehr Sterne - bis zu 40 % mehr.',
    ziel: () => ({ x: 140, y: G + 2 }), dauer: 5 },
  // Die drei ersten Wichtel (Startziele 3-5): erst erklären, was sie tun, dann zum Laden
  { id: 'w_spuel', sofort: true, wann: () => zielDran('spuel', 'spuel'),
    info: () => (S.hat('spuel') ? 'Gut gemacht - der SPÜL-WICHTEL ist schon da! Wichtel nehmen dir am Stand Arbeit ab: Er stellt dir laufend saubere Gläser aufs Tablett - dann musst du nicht jedes Mal auf die Gläser tippen.' : 'Zeit für Hilfe! Wichtel nehmen dir am Stand Arbeit ab. Der erste ist der SPÜL-WICHTEL: Er stellt dir laufend saubere Gläser aufs Tablett - dann musst du nicht jedes Mal auf die Gläser tippen.'),
    text: () => 'Tippe auf KARTE - im Wichtelwald wartet er schon.',
    ziel: ladenZiel, fertig: () => S.hat('spuel'), laden: { tab: 'wichtel', id: 'spuel' }, lang: true },
  // 20.11. (Erstspieler-Test: fünf lange Blasen in 45 s rund um die Wichtel): Nachfüll- und Servier-Wichtel
  // sind ruhige Zeiger ohne Pause - was sie tun, steht im Satz und an der Ladenzeile. Wer sie schon hat,
  // bekommt keinen. „Alle drei Wichtel" kommt danach mit normaler Pause statt sofort.
  { id: 'w_nachfuell', ruhig: true, sofort: true, wann: () => zielDran('nachfuell', 'nachfuell') && !S.hat('nachfuell') && mitNeuemWichtel(),
    text: () => 'Der nächste Helfer: Der NACHFÜLL-WICHTEL füllt leere Getränke von selbst auf. Tippe auf KARTE - er wartet im Wichtelwald.',
    ziel: ladenZiel, fertig: () => S.hat('nachfuell'), laden: { tab: 'wichtel', id: 'nachfuell' }, dauer: 16 },
  { id: 'w_servier', ruhig: true, sofort: true, wann: () => zielDran('servier', 'servier') && !S.hat('servier') && mitNeuemWichtel(),
    text: () => 'Der wichtigste Helfer: Der SERVIER-WICHTEL bedient Gäste ganz allein. Tippe auf KARTE - im Wichtelwald wartet er.',
    ziel: ladenZiel, fertig: () => S.hat('servier'), laden: { tab: 'wichtel', id: 'servier' }, dauer: 16 },
  // Abschluss der Startziele: was die Wichtel ohne dich tun, und wie es weitergeht
  { id: 'wichtel_weg', wann: () => ['spuel', 'nachfuell', 'servier'].every((w) => S.hat(w)),
    // 26.10.: kürzer, und passend zur neuen Abrechnung (kurze Pausen direkt, ab einer Stunde die Kiste)
    text: () => `Alle drei Wichtel sind da! Sie arbeiten auch weiter, wenn die App zu ist: Kommst du bald zurück, gibt es ihre Sterne gleich - warst du länger weg, wartet eine Kiste auf dich, die sich nach und nach füllt. Und: Was DU selbst servierst, bringt doppelt so viele Sterne.`,
    ziel: null, dauer: 12 },
  // Wichtel-Bestellung: ab dem Servier-Wichtel schenkt ER ein, wenn man
  // einen Gast antippt (id neu, damit auch wer den alten Ein-Tipp kannte, es erfährt)
  { id: 'bestellen2', sofort: true, wann: () => S.hat('servier') && !!S.st.tipps.wichtel_weg && S.lauf.hand.some((h) => h.vonWichtel && !(h.rest > 0)),
    // 21.11. (Betatest): von 60 auf gut 30 Wörter - die Blase hält nicht an, man liest sie beim Bedienen
    text: () => 'Siehst du den Wichtel am Tablett? Er schenkt für deine Gäste ein. Mach den Handgriff (wie die Zuckerstange) und tippe den Gast an - das gibt den Bonus. Sonst serviert er nach ein paar Sekunden selbst.',
    ziel: () => handZiel(Math.max(0, S.lauf.hand.findIndex((h) => h.vonWichtel))), fertig: () => (S.lauf.wichtelSelbst || 0) > 0 || !S.lauf.hand.some((h) => h.vonWichtel) },
  // Was es außer dem Stand gibt (09.10.): erst, wenn die Wichtel den Stand
  // tragen - dann ist Zeit dafür, und es hat Sterne für die Markt-Ware
  // Der Baumarkt geht nach dem Servier-Wichtel auf (Orte nach und nach, 11.10.)
  // 24.10. (Erstspieler-Messung): erst NACH den Startzielen und mit normaler Pause. Vorher kamen
  // nach dem dritten Wichtel acht Blasen in einer Minute (Servier-Wichtel, Karte, Wichtel weg,
  // Baumarkt, Minispiele, Wichtel am Tablett) - mitten im Ziel „Heißer Apfel". Der Baumarkt ist
  // trotzdem schon offen (ortOffen), nur die Vorstellung wartet.
  // 26.10.: nach der Frage „Wie geht es weiter?" (die sagt jetzt, was die Blase `ziele_fertig` sagte)
  { id: 'baumarkt', wann: () => !!S.st.tipps.wichtel_weg && Z.fertig() && (S.st.zieleWeiter != null || !!S.st.tipps.ziele_fertig),
    // 20.11.: zusammen mit `karte_mehr` (Minispiele, Markt) - vorher zwei Blasen mit je einem Zeiger auf die Karte
    info: () => `Neu auf der Karte: der BAUMARKT mit größeren Töpfen, einem längeren Tresen und neuer Farbe fürs Haus. ${karteMehrText()}`,
    text: () => 'Tippe auf KARTE und schau dich um.',
    // 13.10.: ohne `lang` - wer nicht hingeht, hatte den Zeiger sonst für immer über dem Stand
    ziel: ladenZiel, fertig: () => !!S.lauf.karteOffen, laden: { tab: 'baumarkt' } },
  // Alte Stände, die den Baumarkt schon kannten: weiter einzeln (seit 20.11. steht der Text sonst in `baumarkt`)
  { id: 'karte_mehr', wann: () => !!S.st.tipps.wichtel_weg && !!S.st.tipps.baumarkt,
    info: () => `Auf der Karte gibt es noch mehr zu entdecken. ${karteMehrText()}`,
    text: () => 'Tippe auf KARTE und schau dich um.',
    ziel: ladenZiel, fertig: () => !!S.lauf.karteOffen },
  // 26.10.: `herz_ziel` (steht jetzt in `deko_danach`) und `ziele_fertig` (steht jetzt im Fenster
  // „Wie geht es weiter?") sind weg - zwei Blasen weniger im dichtesten Moment des Einstiegs
  // Besondere Gäste stellen sich hinten an und gehen, wenn es zu lange
  // dauert - das muss man einmal gesagt bekommen (gemeldet: Rentier war weg)
  { id: 'sonder_schlange', ruhig: true, sofort: true, wann: () => S.lauf.gaeste.some((g) => C.GAESTE[g.typ].spezial && g.platz == null && !g.gehen && !g.laeuft),
    text: () => 'Ein besonderer Gast steht in der Schlange! Bediene zügig, damit er an den Tresen kommt - sonst wird es ihm zu lang, und er geht wieder.',
    ziel: () => { const g = S.lauf.gaeste.find((x) => C.GAESTE[x.typ].spezial && x.platz == null && !x.gehen); return { x: g ? g.x : 100, y: G - 24 }; },
    fertig: () => !S.lauf.gaeste.some((g) => C.GAESTE[g.typ].spezial && g.platz == null && !g.gehen), dauer: 10 },
  { id: 'sonder_weg', ruhig: true, sofort: true, wann: () => S.lauf.gaeste.some((g) => C.GAESTE[g.typ].spezial && g.gehen && !g.froh),
    text: () => 'Schade - der besondere Gast hat zu lange gewartet und ist gegangen. Beim nächsten Mal schneller bedienen, damit er rechtzeitig drankommt!',
    ziel: null, dauer: 7 },
  // Der letzte Handgriff: Sahne, Zimt, Zuckerhut
  // Handgriffe (Zuckerstange, Umrühren, Zuckerguss, Sahne …): jede Art
  // einmal erklären, sobald sie zum ersten Mal auf dem Tablett fällig ist.
  // Sahne behält die alte id 'extra' - wer sie kennt, sieht sie nicht noch mal.
  ...Object.keys(C.HANDGRIFF).filter((k) => k !== 'wenden').map((k) => ({
    id: k === 'sahne' ? 'extra' : 'griff_' + k, sofort: true, wann: () => griffOffen(k) >= 0,
    text: () => griffText(k), ziel: () => handZiel(Math.max(0, griffOffen(k))), fertig: () => griffOffen(k) < 0,
  })),
  // Crêpe wenden passiert auf der Platte, nicht auf dem Tablett
  { id: 'griff_wenden', sofort: true, wann: () => wendenOffen(),
    // 28.10.: Die Platte ist seit dem Umbau auf Kacheln die Crêpe-Kachel unten (dort steht „Wenden!")
    text: () => `Crêpe wenden: Tippe unten auf den CRÊPE, sobald „Wenden!“ dasteht und der weiße Strich im GRÜNEN Bereich ist. Zu früh oder zu spät gibt es keinen Bonus - richtig gewendet zahlt der Gast ${Math.round((C.PRODUKT.crepe.bonus || C.EXTRA_BONUS) * 100)} % mehr.`,
    ziel: () => zellZiel(C.PRODUKTE.indexOf(C.PRODUKT.crepe)), fertig: () => !wendenOffen() },
  { id: 'gross', sofort: true, wann: () => S.lauf.gaeste.some((g) => g.gross && g.am && !g.bedient),
    text: () => { const g = S.lauf.gaeste.find((x) => x.gross); return g ? `Großbestellung! ${g.gross.name} will ${g.gross.n} × ${C.PRODUKT[g.gross.id].name}. Bring alle, bevor die Zeit abläuft - das gibt richtig viele Sterne. Die Wichtel trauen sich da nicht ran.` : ''; },
    ziel: () => { const g = S.lauf.gaeste.find((x) => x.gross && x.am); return gastZiel(g ? g.platz : 0); }, dauer: 9 },
  { id: 'chef', ruhig: true, wann: () => S.hat('servier') && S.chefAktiv() && S.st.stats.bedient >= 60,
    text: () => `Du bist der Chef! Solange du am Stand mit anpackst, arbeiten die Wichtel ${C.CHEF_TEMPO === 2 ? 'doppelt' : '×' + String(C.CHEF_TEMPO).replace('.', ',')} so schnell (grüne Tafel links neben dem Schild). Besondere Gäste bedienst nur du.`,
    ziel: () => ({ x: 40, y: G + 2 }), dauer: 8 },
  { id: 'schild', ruhig: true, wann: () => S.st.stats.bedient >= 40 && !S.st.standName,
    text: () => 'Tipp: Das rote Schild über dem Stand kannst du antippen und ihm einen eigenen Namen geben.',
    ziel: () => ({ x: 90, y: G + 1 }), fertig: () => !!S.st.standName, dauer: 7 },
  // 30.10.: Warum stehen die Wichtel? Gäste mit „DU!" bedienst nur du (Marke in tresen.js)
  { id: 'nur_du', ruhig: true, sofort: true, dauer: 9,
    wann: () => S.hat('servier') && !!nurDuGast(),
    text: () => 'Gäste mit „DU!“ über dem Bläschen bedienst nur du - beim Ansturm, eilige und besondere Gäste und was in einer Bitte gewünscht ist. Die Wichtel warten so lange.',
    ziel: () => { const g = nurDuGast(); return gastZiel(g ? g.platz : 0); }, fertig: () => !nurDuGast() },
  { id: 'eilig', ruhig: true, sofort: true, wann: () => S.lauf.gaeste.some((g) => g.eilig && g.am && !g.bedient),
    text: () => `Ein eiliger Gast (orange Blase)! Er wartet nur kurz, zahlt aber doppelt.${S.aufsicht() ? ' Ihn bedienst nur du - die Wichtel lassen ihn für dich stehen („DU!“).' : ''}`,
    ziel: () => { const g = S.lauf.gaeste.find((x) => x.eilig && x.am); return gastZiel(g ? g.platz : 0); }, dauer: 6 },
  // Aufträge und Socken erst nach den Startzielen (Einstieg in Wellen, 11.10.)
  // Aufsicht und goldene Gäste (17.10.): beim ersten goldenen Gast am Tresen
  // 30.10. (Nutzer: der letzte Satz ergab keinen Sinn): kürzer, und mit dem „DU!“ als Erkennungszeichen.
  // Erklärt zugleich, was `nur_du` sagt - darum ersetzt er ihn.
  { id: 'gold', sofort: true, ersetzt: ['nur_du'], wann: () => S.lauf.gaeste.some((g) => g.gold && g.am && !g.bedient),
    text: () => 'Ein goldener Gast! Deine Wichtel bedienen die normalen Gäste jetzt allein - auch wenn du da bist. Du kümmerst dich um die goldenen (goldene Blase) und die anderen besonderen Gäste: Nur du kannst sie bedienen, sie drängeln sich vor und zahlen viel mehr. Du erkennst sie am „DU!“ über dem Bläschen.',
    ziel: () => { const g = S.lauf.gaeste.find((x) => x.gold && x.am); return gastZiel(g ? g.platz : 0); }, dauer: 10 },
  { id: 'ruf', ruhig: true, wann: () => Z.fertig() && S.ruf().stufe >= 1,
    text: () => 'Dein Stand spricht sich herum! Jeden Tag, an dem du ein bisschen mitarbeitest, steigt sein RUF - und alle Preise mit. Wie weit du heute bist, steht unter AUFTRÄGE.',
    ziel: auftragZiel, dauer: 10 },
  // 21.11.: AUFTRÄGE geht erst mit dem letzten Startziel auf - dann EINE Blase für Aufträge, Erfolge und Album
  { id: 'auftraege_auf', sofort: true, ersetzt: ['auftraege_neu', 'erfolge'], wann: () => S.auftraegeOffen() && !Z.fertig() && !S.st.tipps.auftrag,
    info: () => 'AUFTRÄGE ist jetzt offen! Dort warten jeden Tag drei Aufgaben mit Belohnung. Daneben die ERFOLGSWAND: Für alles, was du schaffst, hängt eine Socke am Kamin. Und im ALBUM sammelst du Gäste, Tiere und Rezepte.',
    text: () => 'Tippe auf AUFTRÄGE und hol dir deinen ersten Auftrag.',
    ziel: auftragZiel, fertig: () => !!S.st.tipps.auftrag },
  { id: 'auftrag', ruhig: true, ersetzt: ['auftraege_neu'], wann: () => Z.fertig() && A.abholbar() > 0,
    text: () => 'Auftrag erfüllt! Unter AUFTRÄGE wartet deine Belohnung. Jeden Tag gibt es drei neue.',
    ziel: auftragZiel, fertig: () => A.abholbar() === 0, dauer: 10 },
  { id: 'auftraege_neu', ruhig: true, ersetzt: ['auftrag'], wann: () => Z.fertig() && S.st.stats.bedient >= 25 && A.abholbar() === 0,
    text: () => 'Neu: Unter AUFTRÄGE warten jeden Tag drei Aufgaben mit Belohnung.',
    ziel: auftragZiel, dauer: 7 },
  { id: 'erfolge', ruhig: true, wann: () => Z.fertig() && E.anzahl() >= 1,
    text: () => (E.anzahl() > 1 ? `Schon ${E.anzahl()} Socken hängen an der Erfolgswand!` : 'Deine erste Socke hängt an der Erfolgswand!') + ' Du findest sie unter AUFTRÄGE → Erfolge. Mit jeder Socke wird es dort weihnachtlicher.',
    ziel: auftragZiel, dauer: 8 },
  // 28.10. (Nutzerwunsch): Den Adventskalender erklärt nicht mehr das Startfenster, sondern dieser Hinweis,
  // sobald das erste echte Türchen wartet (1. Dezember oder der erste Spieltag danach). Verpasste bleiben offen.
  { id: 'kalender_auf', sofort: true, bleibt: true, ersetzt: ['kalender'], wann: () => Z.fertig() && Array.from({ length: 24 }, (_, i) => i + 1).some((n) => S.tuerBereit(n)),
    info: () => `${ZE.dezemberTag() === 1 ? 'Heute ist der 1. Dezember!' : 'Es ist Adventszeit!'} Ab jetzt kannst du im KALENDER jeden Tag ein Türchen öffnen - bis Heiligabend. Dahinter warten Sterne und Deko, die es nur dort gibt. Ein verpasstes Türchen kannst du später nachholen.`,
    text: () => 'Tippe auf KALENDER und öffne dein erstes Türchen.',
    ziel: kalenderZiel, fertig: () => !Array.from({ length: 24 }, (_, i) => i + 1).some((n) => S.tuerBereit(n)) },
  // Kurzer Hinweis: vor dem Dezember für das Vorfreude-Päckchen, danach erst, wenn der Kalender erklärt ist
  { id: 'kalender', ruhig: true, wann: () => S.offeneTueren() > 0 && (S.vorfreudeBereit() || !!S.st.tipps.kalender_auf),
    text: () => S.vorfreudeBereit() ? 'Im Kalender wartet ein Vorfreude-Päckchen auf dich!' : 'Im Adventskalender wartet ein Türchen auf dich!',
    ziel: kalenderZiel, dauer: 6 },
  // 06.12. (Nutzerwunsch: „die Leute checken nicht, dass es Varianten gibt“): einmal ein Tipp vom Wichtel - ab dem
  // 8.12. (Spieldatum) für alle, die schon mindestens 3 Spieltage dabei sind, ein Teil mit Varianten haben, aber noch keine Variante.
  { id: 'varianten_tipp', wann: () => Z.fertig() && variantenTippDran(),
    info: () => `Tipp von einem deiner Wichtel: Viele deiner Deko-Teile gibt es noch in zwei anderen Varianten! Tippe oben links auf HAUS und dann bei einem Teil auf den kleinen Pfeil ▾ - dort siehst du die Varianten, kannst sie kaufen und jederzeit wechseln. Jede Variante bringt ♥ +${C.VARIANTE_HERZEN}.`,
    text: () => 'Tippe auf HAUS und schau bei deinen Teilen rein.',
    ziel: () => domZiel('#btnHaus', { x: 14, y: 30 }), fertig: () => !!S.lauf.hausGeoeffnet },
];
/** 06.12.: Wann der Varianten-Tipp dran ist (siehe Hinweis `varianten_tipp`). */
function variantenTippDran() {
  const tag = S.spieltag();
  if (tag >= 90) return false;   // alter Stand ohne Starttag
  if (!(tag >= 3 && ZE.dezemberTag() >= 8 && ZE.dezemberTag() < 38)) return false;
  const plaetze = Object.keys(C.VARIANTEN).filter((pl) => S.hat(pl));
  if (!plaetze.length) return false;
  return !Object.keys(C.VARIANTEN).some((pl) => S.hatVariante(pl, 1) || S.hatVariante(pl, 2));
}

/** Frei, bezahlbar und noch nicht gekauft - dann lohnt die Führung. */
function kannKaufen(id) {
  const a = S.ARTIKEL_MAP[id] || { id, kosten: C.PRODUKT[id].kosten };
  if (S.hat(id)) return false;
  const st = S.ARTIKEL_MAP[id] ? S.status(a) : null;
  return st ? !st.versteckt && st.leisten : S.st.geld >= a.kosten;
}

/** Backt gerade ein Crêpe, der noch gewendet werden kann? */
function wendenOffen() {
  const cr = S.lauf.crepe;
  return cr.backT >= 0 && !cr.gewendet && !cr.verpasst;
}
/** Welches Glas auf dem Tablett wartet gerade auf Handgriff k? (-1 = keins) */
function griffOffen(k) {
  return S.lauf.hand.findIndex((h) => h.art === 'voll' && h.extra === k && !h.extraFertig && !(h.rest > 0) && !(h.brennT > 0));
}
function griffText(k) {
  const h = S.lauf.hand[griffOffen(k)];
  const g = C.HANDGRIFF[k], p = h ? C.PRODUKT[h.id] : null;
  const bonus = Math.round(((p && p.bonus) || C.EXTRA_BONUS) * 100);
  const satz = g.satz.charAt(0).toUpperCase() + g.satz.slice(1);
  // 28.10. (gemeldet): Der Lebkuchen ist kein Glas - Gebäck heißt beim Namen
  const ding = p && p.art === 'dose' ? `den ${p.name}` : 'das Glas', drueber = p && p.art === 'dose' ? 'darüber' : 'über dem Glas';
  return `${p ? p.name + ': ' : ''}Tippe ${ding} auf dem Tablett an. ${satz}!`
    + (g.n > 1 ? ` Die Zahl ${drueber} zeigt, wie oft noch.` : '')
    + (g.timing ? ' Achte auf den Balken: Der weiße Strich muss im grünen Bereich sein, zu früh oder zu spät gibt es keinen Bonus.' : '')
    + (k === 'zucker' ? ` Danach brennt er ${C.FEUER_FENSTER} Sekunden - nur so lange gibt es den Bonus.` : '')
    + (h && h.schritt > 0 ? ' Manche Getränke brauchen zwei Handgriffe nacheinander.' : '')
    + ` Fertig zahlt der Gast ${bonus} % mehr.`
    // 25.10.: die Wichtel erst erwähnen, wenn es einen gibt (beim ersten Handgriff war noch keiner da)
    + (['spuel', 'nachfuell', 'servier'].some((w) => S.hat(w)) ? ' Das kannst nur du - die Wichtel lassen es weg.' : '');
}

function extraOffen() {
  return S.lauf.hand.findIndex((h) => h.art === 'voll' && h.extra && !h.extraFertig && !(h.rest > 0) && !(h.brennT > 0));
}
function handZiel(i) {
  const n = S.handMax();
  return { x: Math.round(90 - n * 13) + i * 26 + 13, y: G + C.T_GAST + 6 };
}

function leererTopf() {
  for (const p of S.produkteFrei()) if (p.art !== 'platte' && (S.st.toepfe[p.id] || 0) <= 0) return C.PRODUKTE.indexOf(p);
  return -1;
}
function gastWillWasInHand() {
  return S.lauf.gaeste.some((g) => g.am && !g.bedient && S.lauf.hand.some((h) => h.art === 'voll' && h.id === g.wunsch));
}

function hinweise(dt) {
  const st = S.st;
  st.tipps = st.tipps || {};
  if (aktuell) {
    aktuell.t += dt;
    const h = aktuell.h;
    // JEDE Blase hält das Spiel an, bis man „Weiter ▸" tippt (Nutzerwunsch
    // 30.09.: in Ruhe lesen). Erst die Erklärung (`info`, sonst der Text selbst,
    // dann schon mit Zeiger) - sie kommt auch, wenn schon gekauft ist.
    // Danach bleibt nur, wo man etwas TUN soll (fertig + ziel), der Zeiger
    // stehen, ohne Pause, bis es erledigt ist; alles andere ist damit gelesen.
    // RUHIGE Hinweise (seit 02.10.): kurze Sätze zur Lage (Topf leer, falsches
    // Getränk, Auftrag erfüllt …) halten das Spiel NICHT an. Sie stehen da,
    // bis die Lage vorbei ist oder ihre Zeit um ist; Antippen schließt sie.
    // Im Betatest kamen sonst ~15 Pausen in 13 Minuten.
    // 21.11.: kurz alle Blasen mit Pause, am selben Tag auf Nutzerwunsch zurück - kurze Lage-Hinweise ohne Pause
    if (h.ruhig) {
      const fertigR = h.fertig ? h.fertig() : false;
      // 28.10. (gemeldet: „manchmal zu schnell weg"): erst nach 3 s sichtbar darf die erledigte Lage sie
      // schließen, und die Zeit ist mindestens 10 s (vorher 7). `t` läuft nur, solange die Blase zu sehen ist
      // (update() ruft hinweise() nicht, solange ein Fenster, Blatt oder die Karte offen ist).
      if ((fertigR && aktuell.t > 3) || aktuell.t > Math.max(h.dauer || 10, 10) + (h.fertig ? 8 : 0)) { st.tipps[h.id] = true; aktuell = null; ruheT = 0; S.speichere(); return null; }
      return { text: h.text(), ziel: h.ziel ? h.ziel() : null };
    }
    if (!aktuell.gelesen) {
      const a = aktuell; a.t = 0;
      const handeln = !!(h.fertig && h.ziel);
      return { text: h.info ? h.info() : h.text(), ziel: !h.info && h.ziel ? h.ziel() : null,
        weiter: () => { a.gelesen = true; a.t = 0; if (!h.info && !handeln) a.erledigt = true; } };
    }
    if (aktuell.erledigt) { st.tipps[h.id] = true; aktuell = null; ruheT = 0; S.speichere(); return null; }
    const fertig = h.fertig ? h.fertig() : aktuell.t > (h.dauer || 6);
    if (fertig || (!h.lang && aktuell.t > 20)) { st.tipps[h.id] = true; aktuell = null; ruheT = 0; S.speichere(); return null; }
    // Nach „Weiter": Hatte die Blase schon den Handlungstext, bleibt nur der
    // Zeiger - derselbe Satz ein zweites Mal ohne Knopf wirkte doppelt (gemeldet)
    if (!h.info) return { text: '', ziel: h.ziel ? h.ziel() : null };
    return { text: h.text(), ziel: h.ziel ? h.ziel() : null };
  }
  ruheT += dt;
  const spaeter = Z.fertig();   // nach den Startzielen: Vorstellungen sparsam (26.10.)
  for (const h of HINWEISE) {
    if (st.tipps[h.id]) continue;
    if (h.sofort ? ruheT < HINWEIS_PAUSE_SOFORT : ruheT < (spaeter ? HINWEIS_PAUSE_SPAETER : HINWEIS_PAUSE) || (spaeter && besuchZahl >= HINWEISE_JE_BESUCH)) continue;
    if (!h.wann()) continue;
    if (spaeter && !h.sofort) besuchZahl++;
    aktuell = { h, t: 0 };
    if (h.id === 'chef') { st.chefBonus = true; S.speichere(); }   // der Bonus gilt, sobald er erklärt wird
    // 26.10. (gemeldet): Festplatz und Minispiele gehen auf, sobald der Hinweis sie NENNT - vorher erst,
    // wenn er erledigt war (= Karte geöffnet). Wer ihm folgte, sah zuerst nur gesperrte „?"-Schilder.
    if (h.id === 'karte_mehr' || h.id === 'baumarkt') { st.karteMehrGezeigt = true; if (h.id === 'baumarkt') st.tipps.karte_mehr = true; S.speichere(); }
    // Verwandte Hinweise gelten mit als erklärt (Aufträge kam sonst doppelt)
    for (const id of h.ersetzt || []) st.tipps[id] = true;
    return hinweise(0);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Takt und Anzeige
// ---------------------------------------------------------------------------
export function update(dt, blockiert) {
  const st = S.st;
  if (st.lernen == null) st.lernen = st.stats.bedient > 0 ? 99 : 0;   // alte Spielstände
  S.lauf.lernen = st.lernen < 4;
  hinweisT += dt;
  // Erledigt, WÄHREND etwas offen ist (11.10., Betatest): „Tippe auf KARTE"
  // ist genau dann erfüllt, wenn die Karte offen ist - und dann blockiert sie.
  // Ohne diese Prüfung galt der Hinweis nie als erledigt und kam nach jedem
  // Schließen der Karte wieder (bei `lang` für immer).
  // 26.10. (Testbericht): nur, wenn die Erklärung schon mit „Weiter" GELESEN wurde. Vorher
  // reichte `gelesen !== false` - das ist auch bei `undefined` wahr: Wer während der Blase die
  // Zielleiste antippte und kaufte, bekam die Erklärung (etwa zum Spül-Wichtel) nie zu sehen.
  if (blockiert && st.lernen >= 99 && aktuell && aktuell.gelesen === true && aktuell.h.fertig && !aktuell.h.ruhig && aktuell.h.fertig()) {
    st.tipps[aktuell.h.id] = true; aktuell = null; ruheT = 0; S.speichere();
  }
  if (blockiert || !st.intro) { zeige(null); aktuelleBlase = null; return; }
  const z = st.lernen < 99 ? einfuehrung() : hinweise(dt);
  if (z && !z.weiter && st.lernen < 99 && weggetippt === st.lernen + '|' + z.text) { zeige(null); aktuelleBlase = null; return; }
  aktuelleBlase = z;
  zeige(z);
}

function zeige(z) {
  if (!z) { tipp.classList.add('versteckt'); zeiger.classList.add('versteckt'); letzterText = ''; return; }
  // Nur ein Zeiger, keine Blase (nach „Weiter" bei Handlungshinweisen)
  if (!z.text) {
    tipp.classList.add('versteckt'); letzterText = '';
    if (z.ziel) { zeiger.classList.remove('versteckt'); zeiger.style.left = `calc(var(--px) * ${z.ziel.x})`; zeiger.style.top = `calc(var(--px) * ${z.ziel.y})`; }
    else zeiger.classList.add('versteckt');
    return;
  }
  if (z.text !== letzterText) {
    tipp.textContent = z.text;
    if (z.weiter) { const w = document.createElement('span'); w.className = 'weiter'; w.textContent = 'Weiter ▸'; tipp.appendChild(w); }
    const zu = document.createElement('span'); zu.className = 'tipp-zu'; zu.textContent = '✕'; zu.setAttribute('role', 'button'); zu.setAttribute('aria-label', 'Hinweis schließen');
    tipp.appendChild(zu);
    tipp.classList.toggle('mit-weiter', !!z.weiter);
    letzterText = z.text;
  }
  tipp.classList.remove('versteckt');
  // Die Blase steht nie AUF dem Tresen - dort sind Gast und Bläschen, die
  // man gerade lesen soll. Ziele unten: Blase direkt über dem Tresen, mit
  // Pfeil nach unten. Ziele in der Welt: Blase oben unter der Kopfzeile.
  if (z.ziel) {
    zeiger.classList.remove('versteckt');
    zeiger.style.left = `calc(var(--px) * ${z.ziel.x})`;
    zeiger.style.top = `calc(var(--px) * ${z.ziel.y})`;
  } else zeiger.classList.add('versteckt');
  const unten = z.ziel && z.ziel.y >= G;
  if (z.weiter && !unten) {
    // Blasen mit „Weiter" stehen seit 21.11. mittig (Nutzerwunsch, vorher unten über der Leiste)
    tipp.style.bottom = '';
    const hoehe = document.getElementById('huelle').clientHeight;
    let oben = Math.max(8, Math.round((hoehe - tipp.offsetHeight) / 2));
    // 21.11. (gemeldet: „Hier ist dein Haus“ verdeckte den Stand): Zeigt die Blase auf etwas in der Welt,
    // steht sie UNTER dem Zeiger - sofern sie dort noch über die Leiste passt, sonst mittig
    if (z.ziel) {
      const unterZeiger = zeiger.offsetTop + zeiger.offsetHeight + 10;
      if (unterZeiger + tipp.offsetHeight < hoehe - document.getElementById('leiste').offsetHeight - 8) oben = Math.max(oben, unterZeiger);
    }
    tipp.style.top = `${oben}px`;
    tipp.dataset.pfeil = '';
  } else if (unten) {
    tipp.style.top = ''; tipp.style.bottom = `calc(var(--px) * ${H - G + 6})`;
    tipp.dataset.pfeil = 'unten';
    const px = Math.max(12, Math.min(168, z.ziel.x));
    tipp.style.setProperty('--pfeil-x', `calc(var(--px) * ${px - 12})`);
  } else {
    const zl = document.getElementById('ziel');
    const pxw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 2;
    let obenPx = document.getElementById('huelle').classList.contains('mit-ziel') ? zl.offsetTop + zl.offsetHeight + 8 : 24 * pxw;
    // 06.12. (Varianten-Tipp): Liegt das Ziel selbst oben (Knopf HAUS), steht die Blase darunter - sonst verdeckte sie Knopf und Zeiger
    if (z.ziel) obenPx = Math.max(obenPx, (z.ziel.y + 18) * pxw);
    tipp.style.top = `${Math.round(obenPx)}px`;
    tipp.style.bottom = '';
    tipp.dataset.pfeil = '';
    // Läuft gerade eine Einblendung oben, rutscht sie unter die Blase
    const toast = document.getElementById('toast');
    if (toast.classList.contains('zeigen')) toast.style.top = (tipp.offsetTop + tipp.offsetHeight + 6) + 'px';
  }
}

/** Läuft noch etwas von der Einführung (Schritte, Startziele)? Für das Menü. */
export const laeuft = () => S.st.lernen < 99 || !Z.fertig();
/**
 * Einführung überspringen (Menü, Nutzerwunsch 30.09.): Schritte, alle
 * Hinweise und die Startziele gelten als erledigt, nichts blendet sich
 * mehr ein. „Einführung nochmal" holt alles zurück.
 */
export function ueberspringen() {
  const st = S.st;
  st.lernen = 99; st.lernInfo = 2; S.lauf.lernen = false;
  st.tipps = st.tipps || {};
  for (const h of HINWEISE) if (!h.bleibt) st.tipps[h.id] = true;   // `bleibt`: kein Teil der Einführung (Kalender am 1.12.)
  st.ziel = Z.ZIELE.length;
  aktuell = null; aktuelleBlase = null; zeige(null);
  S.speichere();
}

/** Vorführszenen (Instagram): alle Hinweise als gelesen, keine Blase hält das Spiel an. */
export function alleGelesen() {
  for (const h of HINWEISE) S.st.tipps[h.id] = true;
  aktuell = null; aktuelleBlase = null;
}

/** Einführung neu starten (Menü). */
export function nochmal() { S.st.lernen = 0; S.st.lernInfo = 0; S.st.tipps = {}; S.st.ziel = null; Z.nachholen(); aktuell = null; }
