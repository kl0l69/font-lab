/** تثبيت التطبيق: نلتقط حدث beforeinstallprompt مرة واحدة ونستخدمه من أي مكان. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;

export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    window.dispatchEvent(new Event('fl:installable'));
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    window.dispatchEvent(new Event('fl:installed'));
  });
}

export function canInstall(): boolean {
  return deferred !== null;
}

export function isStandalone(): boolean {
  return (
    installed ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  await deferred.prompt();
  const choice = await deferred.userChoice;
  if (choice.outcome === 'accepted') deferred = null;
  return choice.outcome;
}

export function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}
