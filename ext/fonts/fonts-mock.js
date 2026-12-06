// Ersatz für Google Fonts beim lokalen Build (Sandbox ohne Zugriff auf fonts.googleapis.com)
const F = "/home/claude/ext/fonts/node_modules/@fontsource-variable";
const css = (fam, datei, gewicht) => `@font-face {
  font-family: '${fam}';
  font-style: normal;
  font-weight: ${gewicht};
  font-display: swap;
  src: url(${datei}) format('woff2');
}
`;
const bric = css("Bricolage Grotesque", `${F}/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2`, "200 800")
  + css("Bricolage Grotesque", `${F}/bricolage-grotesque/files/bricolage-grotesque-latin-ext-opsz-normal.woff2`, "200 800");
const mono = css("JetBrains Mono", `${F}/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2`, "100 800")
  + css("JetBrains Mono", `${F}/jetbrains-mono/files/jetbrains-mono-latin-ext-wght-normal.woff2`, "100 800");
const atkN = css("Atkinson Hyperlegible Next", `${F}/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2`, "200 800")
  + css("Atkinson Hyperlegible Next", `${F}/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-ext-wght-normal.woff2`, "200 800");
const atkM = css("Atkinson Hyperlegible Mono", `${F}/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-wght-normal.woff2`, "200 800")
  + css("Atkinson Hyperlegible Mono", `${F}/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-ext-wght-normal.woff2`, "200 800");
const wahl = (u) => (u.includes("Atkinson+Hyperlegible+Mono") || u.includes("Atkinson Hyperlegible Mono") ? atkM : u.includes("Atkinson") ? atkN : u.includes("Bricolage") ? bric : u.includes("JetBrains") ? mono : undefined);
module.exports = new Proxy({}, { get: (_, url) => wahl(String(url)) });
