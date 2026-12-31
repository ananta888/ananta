// Fixed offline copy only. No account data, remote embed or network prefetch.
// A source stays next to the claim it supports. The site reference is optional.
const region = [
  {
    text: "Auf Teilen der Hochflächen versickert Regen. Im Tal kann Wasser aus Karstquellen austreten. Wo saures Wasser Kalk löst, können sich über Jahrmillionen Klüfte zu Höhlen erweitern.",
    ref: [
      "LfU · Geologische Wanderung durch Bayern, Teil 1, S. 13",
      "https://www.lfu.bayern.de/veranstaltungen/doc/ausstellung_geologische_wanderung_1.pdf#page=13",
    ],
  },
  {
    text: "Wasser kann lösliches Gestein wie Kalk angreifen. Typisch für Karst ist, dass ein großer Teil des Wassers unterirdisch abfließt.",
    ref: [
      "LfU · Bodenreise, Karstlandschaften",
      "https://www.lfu.bayern.de/boden/bodenreise/06_br/index.htm#karstlandschaften",
    ],
  },
];
const example = {
  text: "Die Cäciliengrotte bei Hirschbach ist ein Beispiel für eine Höhle der Region. Der Schnitt zeigt keinen vermessenen Wasserweg dieser Grotte.",
  ref: [
    "Hirschbachtal · Höhlenrundwanderweg Nr. 3, Punkt 4",
    "https://www.hirschbachtal.de/Wanderparadies/Hohlenrundweg/Hohlenwanderweg-mit-Himmel.pdf#page=1",
  ],
};
export function regionCard(includeExample = true) {
  const sources = includeExample ? [...region, example] : region;
  const sections = sources.map(
    ({ text, ref: [label, href] }) =>
      "<p>" +
      text +
      '</p><a class="study-ref" rel="noopener noreferrer" target="_blank" href="' +
      href +
      '">' +
      label +
      " ↗</a>",
  );
  return (
    '<details class="karst-region"><summary>Region · Fränkische Alb</summary>' +
    "<p><strong>Der Felsschnitt ist erfunden.</strong> Die Mengen sind frei gewählte Beispielwerte.</p>" +
    sections.join("") +
    "<p>Hier zählen wir, wie viel Wasser in einer Minute fließt. In G02 verfolgst du abgetragene Körner über Modelljahre.</p></details>"
  );
}
