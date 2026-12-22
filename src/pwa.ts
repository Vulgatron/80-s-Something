import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallOptions {
  installBtn: HTMLButtonElement | null;
  iosModal: HTMLElement | null;
  iosModalCloseBtn: HTMLButtonElement | null;
  onInteract?: () => void;
}

export interface PwaInstallController {
  isModalOpen(): boolean;
  closeModal(): void;
}

function detectStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    nav.standalone === true
  );
}

function detectIOS(): boolean {
  const ua = window.navigator.userAgent.toLowerCase();
  const isLegacyIOS = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isLegacyIOS || isIPadOS;
}

let earlyDeferredPrompt: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    earlyDeferredPrompt = e as BeforeInstallPromptEvent;
  });
}

export function initPwaInstall(options: PwaInstallOptions): PwaInstallController {
  const { installBtn, iosModal, iosModalCloseBtn, onInteract } = options;

  // Register auto-updating service worker for full offline precaching
  if ('serviceWorker' in navigator) {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkForUpdate = () => {
          if (navigator.onLine) {
            void registration.update().catch(() => {});
          }
        };
        window.setInterval(checkForUpdate, 60 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdate();
          }
        });
      },
      onRegisterError() {
        // Ignore registration errors in restricted preview/private browsing contexts
      },
    });
  }

  let deferredPrompt: BeforeInstallPromptEvent | null = earlyDeferredPrompt;
  earlyDeferredPrompt = null;
  let isInstalled = detectStandalone();
  const isIOS = detectIOS();
  let modalOpen = false;

  const updateButtonVisibility = (): void => {
    if (!installBtn) return;
    const canShow = !isInstalled && (deferredPrompt !== null || isIOS);
    installBtn.classList.toggle('hidden', !canShow);
  };

  const openModal = (): void => {
    if (!iosModal) return;
    modalOpen = true;
    iosModal.classList.remove('hidden');
    iosModalCloseBtn?.focus();
  };

  const closeModal = (): void => {
    if (!iosModal) return;
    modalOpen = false;
    iosModal.classList.add('hidden');
  };

  const handleBeforeInstallPrompt = (e: Event): void => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    updateButtonVisibility();
  };

  const handleAppInstalled = (): void => {
    isInstalled = true;
    deferredPrompt = null;
    closeModal();
    updateButtonVisibility();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)');
  standaloneMedia?.addEventListener?.('change', (ev) => {
    if (ev.matches) {
      handleAppInstalled();
    }
  });

  installBtn?.addEventListener('click', () => {
    onInteract?.();
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      void promptEvent.prompt().then(async () => {
        const { outcome } = await promptEvent.userChoice;
        if (outcome === 'accepted') {
          isInstalled = true;
          deferredPrompt = null;
          updateButtonVisibility();
        }
      });
      return;
    }

    if (isIOS && !isInstalled) {
      openModal();
    }
  });

  iosModalCloseBtn?.addEventListener('click', () => {
    onInteract?.();
    closeModal();
  });

  iosModal?.addEventListener('click', (e) => {
    if (e.target === iosModal) {
      onInteract?.();
      closeModal();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (modalOpen && e.key === 'Escape') {
      e.preventDefault();
      onInteract?.();
      closeModal();
    }
  });

  updateButtonVisibility();

  return {
    isModalOpen: () => modalOpen,
    closeModal,
  };
}
