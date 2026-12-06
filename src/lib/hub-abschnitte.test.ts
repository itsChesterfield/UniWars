import { test } from "node:test";
import assert from "node:assert/strict";
import { STANDARD_HUB, hubGeaendert, hubLesen, hubVerschieben, hubZeigen } from "./hub-abschnitte.ts";

test("Hub anpassen: Lesen ist robust", () => {
  assert.deepEqual(hubLesen(undefined), STANDARD_HUB);
  assert.deepEqual(hubLesen({ reihe: ["zuletzt", "zuletzt", "quatsch", "danach"], aus: ["tag", "jetzt", "tag"] }), { reihe: ["zuletzt", "tage", "lernstand"], aus: ["tag"] }, "Jetzt dran lässt sich nicht ausblenden, oben nicht verschieben");
});

test("Hub anpassen: zeigen, ausblenden, verschieben, zurücksetzen", () => {
  const w = hubZeigen(STANDARD_HUB, "lernstand", false);
  assert.deepEqual(w.aus, ["lernstand"]);
  assert.deepEqual(hubZeigen(w, "lernstand", true).aus, []);
  assert.deepEqual(hubVerschieben(STANDARD_HUB, "zuletzt", -1).reihe, ["tage", "zuletzt", "lernstand"]);
  assert.equal(hubVerschieben(STANDARD_HUB, "tage", -1), STANDARD_HUB, "am Rand bleibt alles");
  assert.equal(hubGeaendert(STANDARD_HUB), false);
  assert.equal(hubGeaendert(w), true);
});
