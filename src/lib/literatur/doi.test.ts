import { test } from "node:test";
import assert from "node:assert/strict";
import { crossrefAlsFelder, doiAus } from "./doi.ts";

test("doiAus: Link, Präfix, Text", () => {
  assert.equal(doiAus("doi.org/10.1007/978-3-662-61532-4"), "10.1007/978-3-662-61532-4");
  assert.equal(doiAus("https://doi.org/10.1037%2Fa0012345."), "10.1037/a0012345");
  assert.equal(doiAus("doi: 10.1016/j.brat.2020.103.") , "10.1016/j.brat.2020.103");
  assert.equal(doiAus("ISBN 978-3-662"), null);
});

test("crossrefAlsFelder: Buch mit Auflage", () => {
  const f = crossrefAlsFelder(
    { type: "book", title: ["Psychologische  Diagnostik"], author: [{ given: "Lothar", family: "Schmidt-Atzert" }, { given: "Stefan", family: "Krumm" }], issued: { "date-parts": [[2021, 3]] }, publisher: "Springer", "edition-number": "6", DOI: "10.1007/978-3-662-61532-4" },
    "10.1007/978-3-662-61532-4",
  );
  assert.deepEqual(f, { typ: "BUCH", autoren: "Schmidt-Atzert, Lothar; Krumm, Stefan", titel: "Psychologische Diagnostik (6. Aufl.)", jahr: 2021, verlag: "Springer", url: "https://doi.org/10.1007/978-3-662-61532-4", seiten: "" });
});

test("crossrefAlsFelder: Artikel mit Heft und Seiten, ohne Jahr null", () => {
  const f = crossrefAlsFelder({ type: "journal-article", title: ["Titel"], author: [{ family: "Lang", given: "A." }], issued: { "date-parts": [[2019]] }, "container-title": ["Psychological Review"], volume: "126", issue: "2", page: "45-60" }, "10.1/x");
  assert.equal(f?.verlag, "Psychological Review, 126(2)");
  assert.equal(f?.seiten, "45–60");
  assert.equal(crossrefAlsFelder({ title: ["T"] }, "10.1/x"), null);
});
