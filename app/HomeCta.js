'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import InstallButton from './InstallButton.js';

// Landing-page buttons: "Open my khata" when already signed in, otherwise "Sign in with Google"; plus Install.
export default function HomeCta({ size = 'big' }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((d) => setSignedIn(Boolean(d.signedIn)))
      .catch(() => {});
  }, []);
  return (
    <div className={`lp-cta ${size}`}>
      <Link href={signedIn ? '/app' : '/login'} className="lp-btn solid">
        {signedIn ? 'Open my khata' : 'Get started - sign in with Google'}
      </Link>
      <InstallButton className="lp-btn ghost" label="Install the app" />
    </div>
  );
}
