/*
 * erfolge.js - die Erfolgswand: 24 Socken, eine je Erfolg.
 *
 * Gezählt wird in `st.stats` (spiel.js zählt mit, siehe `zaehleErfolg`),
 * erreicht wird einmal und für immer (`st.erfolge[id]` = Zeitpunkt).
 * Neu Erreichtes steht in `st.erfolgNeu`, bis man die Wand ansieht -
 * das zählt in die Marke am Aufträge-Knopf.
 *
 * Besondere Gäste werden in den Texten nicht beim Namen genannt.
 */
import * as C from './config.js?v=202612111100';
import * as S from './spiel.js?v=202612111100';

const stats = () => S.st.stats;
const typ = (t) => (stats().typ || {})[t] || 0;
const zahl = (k) => stats()[k] || 0;
const SONDER = Object.keys(C.GAESTE).filter((t) => C.GAESTE[t].spezial);
const WICHTEL = ['spuel', 'nachfuell', 'servier'];

// Reihenfolge = Platz an der Wand (oben links nach unten rechts), grob von leicht nach schwer
export const ERFOLGE = [
  // id bleibt 'bedient1' (alte Spielstände), das Ziel sind seit 29.09. 15 Gäste.
  // 27.11. (Nutzerwunsch): Die vier Gäste-Socken zählen nur noch SELBST Bediente (stats.selbst) - vorher
  // zählten Wichtel und Kiste mit, und man hatte nach vier Tagen 1.900 „bediente" Gäste.
  { id: 'bedient1',    name: 'Die ersten Becher',      text: 'Bediene deine ersten 15 Gäste selbst.',        ziel: 15,   wert: () => zahl('selbst') },
  { id: 'schwung',     name: 'In Schwung',             text: 'Erreiche vollen Schwung (40 % mehr Sterne).',            ziel: 1,    wert: () => zahl('schwungVoll') },
  { id: 'bedient100',  name: 'Stammkundschaft',        text: 'Bediene 100 Gäste selbst.',                   ziel: 100,  wert: () => zahl('selbst') },
  { id: 'sonder1',     name: 'Hoher Besuch',           text: 'Bediene einen besonderen Gast.',              ziel: 1,    wert: () => SONDER.reduce((a, t) => a + typ(t), 0) },
  { id: 'kinder',      name: 'Leuchtende Kinderaugen', text: 'Bediene 25 Kinder.',                          ziel: 25,   wert: () => typ('kind') },
  { id: 'omas',        name: 'Omas Liebling',          text: 'Bediene 25 Omas und Opas.',                   ziel: 25,   wert: () => typ('oma') + typ('opa') },
  { id: 'nikolaus1',   name: 'Ho ho ho!',              text: 'Tippe den Nikolaus an, wenn er über den Himmel fliegt.', ziel: 1, wert: () => zahl('nikolaus') },
  { id: 'wichtel',     name: 'Wichtelwerkstatt',       text: 'Hol dir Spül-, Nachfüll- und Servier-Wichtel.', ziel: 3,  wert: () => WICHTEL.filter((w) => S.hat(w)).length },
  { id: 'gross1',      name: 'Großer Durst',           text: 'Schaffe eine Großbestellung.',                ziel: 1,    wert: () => zahl('gross') },
  { id: 'extras',      name: 'Mit Sahnehäubchen',      text: 'Serviere 50 Getränke mit allen Handgriffen (Zuckerstange, Umrühren, Sahne …).', ziel: 50, wert: () => zahl('extras') },
  { id: 'eilig',       name: 'Flinke Hände',           text: 'Bediene 25 eilige Gäste.',                    ziel: 25,   wert: () => zahl('eilig') },
  { id: 'auftraege',   name: 'Fleißbienchen',          text: 'Hole 10 Aufträge ab.',                        ziel: 10,   wert: () => zahl('auftraege') },
  { id: 'herz100',     name: 'Gemütlich',              text: 'Erreiche 100 ♥ Stimmung.',                    ziel: 100,  wert: () => S.stimmung() },
  { id: 'bedient1000', name: 'Dorfgespräch',           text: 'Bediene 1.000 Gäste selbst.',                 ziel: 1000, wert: () => zahl('selbst') },
  { id: 'serie',       name: 'Keiner geht leer aus',   text: 'Bediene 50 Gäste hintereinander, ohne dass einer weitergeht.', ziel: 50, wert: () => Math.max(zahl('serie'), zahl('serieBest')) },
  { id: 'getraenke',   name: 'Volle Karte',            text: 'Hol dir alle Getränke und Leckereien.',        ziel: C.PRODUKTE.length, wert: () => S.produkteBesessen().length },
  { id: 'nikolaus5',   name: 'Nikolaus-Freund',        text: 'Tippe den Nikolaus 5-mal an.',                ziel: 5,    wert: () => zahl('nikolaus') },
  { id: 'sonderAlle',  name: 'Alle Jahre wieder',      text: 'Bediene jeden besonderen Gast mindestens einmal.', ziel: SONDER.length, wert: () => SONDER.filter((t) => typ(t) > 0).length },
  { id: 'gross10',     name: 'Gruppenreise',           text: 'Schaffe 10 Großbestellungen.',                ziel: 10,   wert: () => zahl('gross') },
  { id: 'sammlung',    name: 'Sammlerglück',           text: 'Sammle alle Sammelstücke aus den schweren Aufträgen.', ziel: C.AUFTRAG_DEKO.length, wert: () => C.AUFTRAG_DEKO.filter((d) => S.st.kalDeko[d.id]).length },
  // 27.11. (Nutzerwunsch): 5.000 → 2.500 - gemessen schafft ein Mensch mit 10 min am Tag bis Weihnachten
  // etwa 2.000 selbst Bediente (Bot 3.000); id bleibt wegen alter Spielstände
  { id: 'bedient5000', name: 'Punschlegende',          text: 'Bediene 2.500 Gäste selbst.',                 ziel: 2500, wert: () => zahl('selbst') },
  { id: 'herz300',     name: 'Schöne Bescherung',      text: 'Erreiche 300 ♥ Stimmung.',                    ziel: 300,  wert: () => S.stimmung() },
  { id: 'kalender',    name: 'Türchen um Türchen',     text: 'Öffne alle 24 Türchen im Adventskalender.',   ziel: 24,   wert: () => Object.keys(S.st.kalender || {}).length },
  // 25.10. (Nutzerwunsch, „61 Dinge voll ausgebaut ist zu schwer"): 50 gekaufte Dinge, jedes ab dem ersten Kauf
  { id: 'alles',       name: 'Das schönste Haus im Dorf', text: 'Kaufe 50 Dinge in den Geschäften - die ✦ Extras für Profis zählen nicht mit.', ziel: 50, wert: () => S.zumZiel().filter((a) => S.stufe(a.id) > 0).length },
];

/**
 * 11.12. (Nutzerwunsch): Bonus-Socken fürs Ehrenbrett unter dem Kaminzimmer - für alle, die wirklich alles machen.
 * Sie zählen NICHT zu den 24 (Wand, Stufen, Finale bleiben gleich), gemerkt in st.erfolge wie die anderen.
 */
const MINI_DEKO = () => Object.values(C.MINISPIELE).flatMap((m) => m.deko || []);
export const BONUS = [
  { id: 'b_varianten', name: 'Variantenreich', text: 'Kaufe alle Varianten unter HAUS.',
    ziel: Object.keys(C.VARIANTEN).length * 2, wert: () => Object.keys(C.VARIANTEN).reduce((n, pl) => n + (S.hatVariante(pl, 1) ? 1 : 0) + (S.hatVariante(pl, 2) ? 1 : 0), 0) },
  { id: 'b_minideko', name: 'Minispiel-Meister', text: 'Spiel dir alle Deko-Stücke aus den Minispielen frei.',
    ziel: MINI_DEKO().length, wert: () => MINI_DEKO().filter((d) => S.st.kalDeko[d.id]).length },
  { id: 'b_medaillen', name: 'Medaillenregen', text: 'Hol dir in allen sechs Minispielen mindestens eine Silbermedaille.',
    ziel: Object.keys(C.MINI_MEDAILLEN).length, wert: () => Object.keys(C.MINI_MEDAILLEN).filter((n) => S.miniMedaille(n) >= 2).length },
  { id: 'b_stamm', name: 'Gute Zuhörer', text: 'Hör dir die ganzen Geschichten aller fünf Stammgäste an.',
    ziel: Object.keys(C.STAMMGAESTE).length, wert: () => Object.keys(C.STAMMGAESTE).filter((id) => (((S.st.stamm || {})[id] || {}).n || 0) >= C.STAMMGAESTE[id].saetze.length).length },
  { id: 'b_geschenke', name: 'Bescherung fürs Dorf', text: 'Mach allen fünf Stammgästen ein Geschenk vom Weihnachtsmarkt.',
    ziel: Object.keys(C.STAMM_GESCHENKE).length, wert: () => Object.keys(C.STAMM_GESCHENKE).filter((id) => S.geschenkStatus(id)).length },
  { id: 'b_lichterfest', name: 'Lichterfest', text: 'Bring das Lichterfest im Dorf auf 100 % (Spenden im Weihnachtsladen).',
    ziel: C.LICHTERFEST.stufen.length, wert: () => S.lichterfestStufe() },
];

/** Was die Wand ab wie vielen Socken zeigt - für den Hinweis unter dem Bild. */
export const STUFEN = [
  [2, 'Kerzen auf dem Kaminsims'], [4, 'Tannengrün'], [6, 'Girlanden'], [8, 'ein Kranz'],
  [10, 'ein Christbaum'], [12, 'Lichter'], [14, 'Kugeln und Schleifen'], [16, 'noch mehr Lichter'],
  [18, 'Baumlichter und ein Stern'], [20, 'das Kaminfeuer'], [22, 'ein Teppich'], [24, 'Geschenke'],
];

const e = () => { S.st.erfolge = S.st.erfolge || {}; return S.st.erfolge; };
export const erreicht = (id) => !!e()[id];
export const anzahl = () => ERFOLGE.filter((x) => erreicht(x.id)).length;
export function stand(x) { return Math.min(x.ziel, Math.floor(x.wert())); }
export function neu() { return S.st.erfolgNeu || {}; }
export function neuZahl() { return Object.keys(neu()).length; }
export function gesehen() { S.st.erfolgNeu = {}; S.speichere(); }

/** Jede Sekunde: gibt die neu erreichten Erfolge zurück. Erst nach der Einführung. */
export function pruefe() {
  if (S.st.lernen < 99) return [];
  const liste = [];
  for (const x of [...ERFOLGE, ...BONUS]) {   // 11.12.: Bonus-Socken genauso
    if (erreicht(x.id) || x.wert() < x.ziel) continue;
    e()[x.id] = Date.now();
    S.st.erfolgNeu = S.st.erfolgNeu || {};
    S.st.erfolgNeu[x.id] = true;
    liste.push(x);
  }
  return liste;
}
