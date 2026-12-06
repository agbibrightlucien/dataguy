// Service Worker for DataGuy Web Push Notifications

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {
    title: "DataGuy Update",
    body: "You have a new notification",
    url: "/dashboard",
    icon: "/icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      data.body = event.data.text();
    }
  }

  const iconUrl =
    data.icon && data.icon !== "/logo192.png" ? data.icon : "/icon-192.png";

  const options = {
    body: data.body,
    icon: iconUrl,
    badge: "/favicon.png",
    tag: data.tag || undefined,
    vibrate: [100, 50, 100],
    data: {
      url: data.url || "/dashboard",
    },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "DataGuy Update", options),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || "/";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  const clickActionPromise = self.clients
    .matchAll({
      type: "window",
      includeUncontrolled: true,
    })
    .then(async (windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          try {
            if ("navigate" in client) {
              await client.navigate(targetUrl);
            }
          } catch {
            // Fall through to focusing the existing tab
          }
          return client.focus();
        }
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    });

  event.waitUntil(clickActionPromise);
});
