'use client';

import { useEffect, useState } from 'react';

// "Install app": uses the browser's install prompt where there is one (Chrome/Edge/Android), shows the
// Add to Home Screen steps on iPhone, and hides itself once the app is installed and running on its own.
export default function InstallButton({ className = 'primary', label = 'Install app' }) {
  const [promptEvent, setPromptEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent) && !standalone);
    const onPrompt = (e) => {
      e.preventDefault();
      setPromptEvent(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (promptEvent) {
      promptEvent.prompt();
      await promptEvent.userChoice.catch(() => {});
      setPromptEvent(null);
    } else {
      setHelp((v) => !v);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={install}>
        {label}
      </button>
      {help && (
        <p className="note install-help">
          {ios
            ? 'On iPhone: tap the Share button in Safari, then "Add to Home Screen".'
            : 'In Chrome: open the menu (⋮) and choose "Install app" or "Add to Home screen".'}
        </p>
      )}
    </>
  );
}
