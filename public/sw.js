// UniVerse: Service Worker für den Offline-Hinweis (Didi, 20.11.) und Push-Erinnerungen (FEA-163).
// Er speichert genau eine Seite (offline.html) und zeigt sie, wenn eine Seite ohne Netz nicht lädt.
// Daten werden nicht zwischengespeichert, damit nie veraltete Stände erscheinen.
const CACHE = "universe-offline-1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { cache: "reload" }))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const namen = await caches.keys();
      await Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      // Seitenaufrufe laufen parallel zum Start des Workers, damit nichts langsamer wird
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        const vorgeladen = await event.preloadResponse;
        if (vorgeladen) return vorgeladen;
        return await fetch(event.request);
      } catch {
        return (await caches.match(OFFLINE)) ?? Response.error();
      }
    })(),
  );
});

// FEA-163: Erinnerung vor Vorlesungen. Die Nachricht kommt als JSON { titel, text, url, tag } von der Edge Function vorlesung-push.
self.addEventListener("push", (event) => {
  let daten = {};
  try {
    daten = event.data ? event.data.json() : {};
  } catch {
    daten = { titel: event.data ? event.data.text() : "" };
  }
  const titel = typeof daten.titel === "string" && daten.titel ? daten.titel : "UniVerse";
  const url = typeof daten.url === "string" && daten.url.startsWith("/") && !daten.url.startsWith("//") ? daten.url : "/dashboard";
  event.waitUntil(
    self.registration.showNotification(titel, {
      body: typeof daten.text === "string" ? daten.text : "",
      icon: "/app/icon-192.png",
      tag: typeof daten.tag === "string" ? daten.tag : undefined,
      lang: "de",
      data: { url },
    }),
  );
});

// Klick: ein offenes UniVerse-Fenster nach vorn holen und dorthin wechseln, sonst ein neues öffnen. Nur Adressen dieser Seite.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const pfad = event.notification.data && typeof event.notification.data.url === "string" ? event.notification.data.url : "/dashboard";
  const ziel = new URL(pfad, self.location.origin);
  if (ziel.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const fenster = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const offen = fenster.find((f) => new URL(f.url).origin === self.location.origin);
      if (offen) {
        await offen.focus();
        if ("navigate" in offen) {
          try {
            await offen.navigate(ziel.href);
            return;
          } catch {
            // nicht steuerbares Fenster: unten ein neues öffnen
          }
        } else return;
      }
      await self.clients.openWindow(ziel.href);
    })(),
  );
});
