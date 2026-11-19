import { useEffect, useState, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined' && (window as any).deferredPrompt) {
      return (window as any).deferredPrompt as BeforeInstallPromptEvent;
    }
    return null;
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [isRunningInApk, setIsRunningInApk] = useState(false);

  useEffect(() => {
    const userAgent = (window.navigator.userAgent || '').toLowerCase();
    const apkMode = userAgent.includes('kumpimarketapp');
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream;
    const isAndroidDevice = /android/.test(userAgent);
    const isMobile = isIOSDevice || isAndroidDevice || /mobile|tablet/.test(userAgent);

    setIsRunningInApk(apkMode);
    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);
    setIsDesktop(!isMobile && !apkMode);

    const checkStandalone = () => {
      const isStandalone =
        apkMode ||
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://');
      setIsInstalled(isStandalone);
    };

    checkStandalone();

    if (!isMobile && !apkMode && (window as any).deferredPrompt) {
      setDeferredPrompt((window as any).deferredPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      if (isMobile || apkMode) return;
      const promptEvent = e as BeforeInstallPromptEvent;
      (window as any).deferredPrompt = promptEvent;
      setDeferredPrompt(prev => (prev === promptEvent ? prev : promptEvent));
    };

    const handlePromptAvailable = (e: Event) => {
      if (isMobile || apkMode) return;
      const customEvent = e as CustomEvent<BeforeInstallPromptEvent>;
      const promptEvent = customEvent.detail || (window as any).deferredPrompt;
      if (promptEvent) {
        setDeferredPrompt(prev => (prev === promptEvent ? prev : promptEvent));
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as any).deferredPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('pwa-prompt-available', handlePromptAvailable);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('pwa-installed', handleAppInstalled);

    const mediaMatcher = window.matchMedia('(display-mode: standalone)');
    try {
      mediaMatcher.addEventListener('change', checkStandalone);
    } catch {
      mediaMatcher.addListener(checkStandalone);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-prompt-available', handlePromptAvailable);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('pwa-installed', handleAppInstalled);
      try {
        mediaMatcher.removeEventListener('change', checkStandalone);
      } catch {
        mediaMatcher.removeListener(checkStandalone);
      }
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'manual_needed'> => {
    // Phones never prompt browser PWA install — they open the real APK modal
    if (!isDesktop || isRunningInApk) {
      return 'manual_needed';
    }

    const promptEvent: BeforeInstallPromptEvent | null =
      deferredPrompt || (typeof window !== 'undefined' ? (window as any).deferredPrompt : null);

    if (promptEvent && typeof promptEvent.prompt === 'function') {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          if (typeof window !== 'undefined') {
            (window as any).deferredPrompt = null;
          }
          return 'accepted';
        }
        return 'dismissed';
      } catch {
        return 'manual_needed';
      }
    }
    return 'manual_needed';
  }, [deferredPrompt, isDesktop, isRunningInApk]);

  return {
    isInstallable:
      isDesktop &&
      !isRunningInApk &&
      (!!deferredPrompt || (typeof window !== 'undefined' && !!(window as any).deferredPrompt)),
    isInstalled,
    isIOS,
    isAndroid,
    isDesktop,
    isRunningInApk,
    install,
  };
}
