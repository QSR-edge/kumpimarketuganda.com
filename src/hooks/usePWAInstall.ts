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
  const getEnv = () => {
    if (typeof window === 'undefined') {
      return {
        apkMode: false,
        isIOSDevice: false,
        isAndroidDevice: false,
        isDesktopDevice: true,
        isStandalone: false,
      };
    }
    const ua = (window.navigator.userAgent || '').toLowerCase();
    const apkMode = ua.includes('kumpimarketapp');
    const isIOSDevice = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream;
    const isAndroidDevice = /android/.test(ua);
    const isMobile = isIOSDevice || isAndroidDevice || /mobile|tablet/.test(ua);
    const hasStandaloneMedia = (() => {
      try {
        return typeof window.matchMedia === 'function' && Boolean(window.matchMedia('(display-mode: standalone)')?.matches);
      } catch {
        return false;
      }
    })();
    const isStandalone =
      apkMode ||
      hasStandaloneMedia ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      document.referrer.includes('android-app://');
    return {
      apkMode,
      isIOSDevice,
      isAndroidDevice,
      isDesktopDevice: !isMobile && !apkMode,
      isStandalone,
    };
  };

  const initialEnv = getEnv();
  const [isInstalled, setIsInstalled] = useState(initialEnv.isStandalone);
  const [isIOS, setIsIOS] = useState(initialEnv.isIOSDevice);
  const [isAndroid, setIsAndroid] = useState(initialEnv.isAndroidDevice);
  const [isDesktop, setIsDesktop] = useState(initialEnv.isDesktopDevice);
  const [isRunningInApk, setIsRunningInApk] = useState(initialEnv.apkMode);

  useEffect(() => {
    const env = getEnv();
    const apkMode = env.apkMode;
    const isMobile = !env.isDesktopDevice && !apkMode;

    setIsRunningInApk(env.apkMode);
    setIsIOS(env.isIOSDevice);
    setIsAndroid(env.isAndroidDevice);
    setIsDesktop(env.isDesktopDevice);

    const checkStandalone = () => {
      let hasStandaloneMedia = false;
      try {
        hasStandaloneMedia =
          typeof window.matchMedia === 'function' && Boolean(window.matchMedia('(display-mode: standalone)')?.matches);
      } catch {}
      const isStandalone =
        apkMode ||
        hasStandaloneMedia ||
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

    let mediaMatcher: MediaQueryList | null = null;
    try {
      if (typeof window.matchMedia === 'function') {
        mediaMatcher = window.matchMedia('(display-mode: standalone)');
        if (mediaMatcher) {
          if (typeof mediaMatcher.addEventListener === 'function') {
            mediaMatcher.addEventListener('change', checkStandalone);
          } else if (typeof mediaMatcher.addListener === 'function') {
            mediaMatcher.addListener(checkStandalone);
          }
        }
      }
    } catch {}

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-prompt-available', handlePromptAvailable);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('pwa-installed', handleAppInstalled);
      try {
        if (mediaMatcher) {
          if (typeof mediaMatcher.removeEventListener === 'function') {
            mediaMatcher.removeEventListener('change', checkStandalone);
          } else if (typeof mediaMatcher.removeListener === 'function') {
            mediaMatcher.removeListener(checkStandalone);
          }
        }
      } catch {}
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
