"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function hasMatchingVapidKey(subscription: PushSubscription, vapidPublicKey: string): boolean {
  const existingKey = subscription.options?.applicationServerKey;
  if (!existingKey) return true;
  const currentBytes = new Uint8Array(existingKey);
  const expectedBytes = urlBase64ToUint8Array(vapidPublicKey);
  if (currentBytes.length !== expectedBytes.length) return false;
  for (let i = 0; i < currentBytes.length; ++i) {
    if (currentBytes[i] !== expectedBytes[i]) return false;
  }
  return true;
}

export default function PushNotificationSetup() {
  const { data: session } = useSession();
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const subscribeToPush = useCallback(async (registration: ServiceWorkerRegistration) => {
    try {
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      
      if (!vapidPublicKey) {
        console.error("VAPID public key no configurada");
        return;
      }

      const expectedKey = urlBase64ToUint8Array(vapidPublicKey);
      let subscription: PushSubscription;
      try {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey,
        });
      } catch (subError) {
        // Si el navegador conservaba una suscripción con una clave VAPID anterior, desuscribir y reintentar
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          await fetch(`/api/push/subscribe?endpoint=${encodeURIComponent(existing.endpoint)}`, {
            method: "DELETE",
          }).catch(() => {});
          await existing.unsubscribe();
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: expectedKey,
          });
        } else {
          throw subError;
        }
      }

      // Guardar suscripción en el servidor
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });

      if (response.ok) {
        setIsSubscribed(true);
        setShowPrompt(false);
        console.log("✅ Suscrito a notificaciones push");
        
        // Enviar notificación de prueba inmediatamente
        registration.showNotification("¡Notificaciones Activadas! 🎉", {
          body: "Ahora recibirás avisos del versículo del día y recordatorios",
          icon: "/vuelo/icono-192.png",
          badge: "/vuelo/badge.png",
          tag: "welcome",
          requireInteraction: false,
        });
      }
    } catch (error) {
      console.error("❌ Error suscribiendo a push:", error);
    }
  }, []);

  const registerServiceWorker = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.register("/service-worker.js", {
        scope: "/", updateViaCache: "none"
      });
      
      await navigator.serviceWorker.ready;
      console.log("✅ Service Worker registrado y activo:", registration);

      if (!registration.pushManager) return;
      // Verificar si ya está suscrito
      const subscription = await registration.pushManager.getSubscription();
      setIsSubscribed(!!subscription);

      // Si tiene permiso y no está suscrito, suscribir automáticamente
      if (Notification.permission === "granted" && !subscription) {
        await subscribeToPush(registration);
      }
    } catch (error) {
      console.error("❌ Error registrando Service Worker:", error);
    }
  }, [subscribeToPush]);

  const renewSubscriptionIfNeeded = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      
      if (!subscription) {
        console.log("⚠️ No hay suscripción, creando una nueva...");
        await subscribeToPush(registration);
      } else {
        const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (vapidPublicKey && !hasMatchingVapidKey(subscription, vapidPublicKey)) {
          console.log("⚠️ Clave VAPID actualizada, renovando suscripción...");
          await fetch(`/api/push/subscribe?endpoint=${encodeURIComponent(subscription.endpoint)}`, {
            method: "DELETE",
          }).catch(() => {});
          await subscription.unsubscribe();
          await subscribeToPush(registration);
          return;
        }

        // Verificar si la suscripción es válida en el servidor
        const checkResponse = await fetch("/api/push/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        
        if (!checkResponse.ok || !(await checkResponse.json()).exists) {
          console.log("⚠️ Suscripción no válida en servidor, renovando...");
          await subscription.unsubscribe();
          await subscribeToPush(registration);
        } else {
          console.log("✅ Suscripción activa y válida");
        }
      }
    } catch (error) {
      console.error("Error verificando suscripción:", error);
      try {
        const registration = await navigator.serviceWorker.ready;
        const oldSub = await registration.pushManager.getSubscription();
        if (oldSub) await oldSub.unsubscribe();
        await subscribeToPush(registration);
      } catch (e) {
        console.error("Error renovando suscripción:", e);
      }
    }
  }, [subscribeToPush]);

  useEffect(() => {
    if (!session) return;

    if ("serviceWorker" in navigator) void registerServiceWorker();
    // Verificar soporte de notificaciones
    if (!("Notification" in window)) {
      console.log("Este navegador no soporta notificaciones");
      return;
    }

    setPermission(Notification.permission);



    // Renovar suscripción cada vez que se carga la app si ya hay permiso
    if (Notification.permission === "granted") {
      renewSubscriptionIfNeeded();
    }

    // La invitación aparece solo al pedirla en Configuración.
    const invite = () => setShowPrompt(true);
    window.addEventListener("selapp:reminders", invite);
    return () => window.removeEventListener("selapp:reminders", invite);
  }, [session, registerServiceWorker, renewSubscriptionIfNeeded]);

  const requestPermission = async () => {
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm === "granted") {
        console.log("✅ Permiso de notificaciones concedido");
        // Registrar service worker y suscribir
        const registration = await navigator.serviceWorker.ready;
        await subscribeToPush(registration);
      } else {
        console.log("❌ Permiso de notificaciones denegado");
        setShowPrompt(false);
      }
    } catch (error) {
      console.error("❌ Error solicitando permiso:", error);
    }
  };

  if (!session || !showPrompt || permission === "granted") {
    return null;
  }

  return (
    <div className="fixed bottom-24 sm:bottom-4 left-4 sm:left-auto right-4 z-50 max-w-sm bg-white dark:bg-card rounded-xl shadow-2xl border-2 border-selapp-accent p-6 animate-slide-up">
      <button
        onClick={() => setShowPrompt(false)}
        className="absolute top-2 right-2 text-selapp-brown/60 dark:text-muted-foreground hover:text-selapp-brown text-xl"
      >
        ✕
      </button>

      <div className="flex items-start gap-4">
        <div className="text-4xl">🔔</div>
        <div className="flex-1">
          <h3 className="font-bold text-selapp-brown dark:text-foreground mb-2">
            ¿Activar notificaciones?
          </h3>
          <p className="text-sm text-selapp-brown/70 dark:text-muted-foreground mb-4">
            Recibe avisos del versículo del día, recordatorios y logros directamente en tu dispositivo
          </p>
          <div className="flex gap-2">
            <button
              onClick={requestPermission}
              className="flex-1 bg-selapp-accent hover:bg-selapp-accent-dark text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              Activar
            </button>
            <button
              onClick={() => setShowPrompt(false)}
              className="flex-1 bg-gray-200 dark:bg-muted hover:bg-gray-300 dark:hover:bg-muted/80 text-gray-700 dark:text-foreground font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              Ahora no
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
