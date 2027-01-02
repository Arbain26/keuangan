import { useEffect, useState } from 'react';

let deferredPromptEvent = null;
let isStandaloneMode = false;
let guideModalOpen = false;
let listenerInitialized = false;
const subscribers = new Set();

function notifySubscribers() {
  subscribers.forEach((fn) => fn());
}

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
}

export function initPwaInstallListener() {
  if (typeof window === 'undefined' || listenerInitialized) return;
  listenerInitialized = true;
  isStandaloneMode = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptEvent = e;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptEvent = null;
    isStandaloneMode = true;
    guideModalOpen = false;
    notifySubscribers();
  });
}

// Initialize immediately on module load
initPwaInstallListener();

export function usePwaInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initPwaInstallListener();
    const onUpdate = () => setTick((n) => n + 1);
    subscribers.add(onUpdate);
    return () => {
      subscribers.delete(onUpdate);
    };
  }, []);

  const ua = typeof window !== 'undefined' ? window.navigator.userAgent || '' : '';
  const isIos = /iphone|ipad|ipod/i.test(ua);

  const triggerInstall = async () => {
    if (deferredPromptEvent) {
      const promptEvent = deferredPromptEvent;
      promptEvent.prompt();
      try {
        const { outcome } = await promptEvent.userChoice;
        if (outcome === 'accepted') {
          deferredPromptEvent = null;
        }
      } catch {
        // Ignore prompt cancellation errors
      }
      notifySubscribers();
      return true;
    }

    // Fallback when native prompt isn't available (iOS Safari, Firefox, or already installed)
    guideModalOpen = true;
    notifySubscribers();
    return false;
  };

  const closeGuideModal = () => {
    guideModalOpen = false;
    notifySubscribers();
  };

  return {
    canPromptNatively: Boolean(deferredPromptEvent),
    isStandalone: isStandaloneMode,
    isIos,
    showGuideModal: guideModalOpen,
    triggerInstall,
    closeGuideModal,
  };
}
