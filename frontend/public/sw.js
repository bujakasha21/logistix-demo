// Shows notifications sent by the API (backend/app/push.py), also while no LogistiX page is open. Caches nothing.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const windows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

self.addEventListener("push", (event) => {
  const { title = "LogistiX", body = "", link = "/dashboard", tag } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge.png",
      // A newer one about the same thing replaces the older, with a sound again
      ...(tag && { tag, renotify: true }),
      data: { link },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.link ?? "/dashboard", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    windows().then(async (open) => {
      const page = open.find((w) => w.url === url.href) ?? open.find((w) => new URL(w.url).pathname.startsWith("/dashboard"));
      if (!page) return self.clients.openWindow(url.href);
      await page.focus();
      // A page opened before this file was installed can't be moved, so it gets a new window
      if (page.url !== url.href) await page.navigate(url.href).catch(() => self.clients.openWindow(url.href));
    }),
  );
});
