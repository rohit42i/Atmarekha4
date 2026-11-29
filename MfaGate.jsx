import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

const getVerifiedTotpFactors = async () => {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return (data?.totp || []).filter(factor => factor?.status === 'verified');
};

export async function verifyMfaCode(factorId, code) {
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) throw new Error('Enter exactly 6 digits from your authenticator app.');
  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
  if (challengeError) throw challengeError;
  const { error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challengeData.id,
    code: cleanCode,
  });
  if (error) throw error;
  await supabase.auth.refreshSession();
}

export default function MfaGate() {
  const [locked, setLocked] = useState(false);
  const [factors, setFactors] = useState([]);
  const [factorId, setFactorId] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const clearGate = useCallback(() => {
    setLocked(false);
    setFactors([]);
    setFactorId('');
    setCode('');
    setError('');
  }, []);

  const check = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) {
      clearGate();
      setLoading(false);
      return;
    }

    const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalError) {
      setLoading(false);
      return;
    }

    const needsMfa = aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2';
    if (!needsMfa) {
      clearGate();
      setLoading(false);
      return;
    }

    try {
      const available = await getVerifiedTotpFactors();
      setFactors(available);
      setFactorId(current => available.some(item => item.id === current) ? current : available[0]?.id || '');
      setLocked(true);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (factorError) {
      setError(factorError?.message || 'Unable to load your authenticator. Please sign in again.');
      setLocked(true);
      setLoading(false);
    }
  }, [clearGate]);

  useEffect(() => {
    check();
    const { data: listener } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        clearGate();
        return;
      }
      setTimeout(check, 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [check, clearGate]);

  useEffect(() => {
    if (!locked) return;
    const handleKeyDown = event => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.documentElement.setAttribute('data-mfa-locked', 'true');
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.documentElement.removeAttribute('data-mfa-locked');
      document.body.style.overflow = '';
    };
  }, [locked]);

  const submit = async event => {
    event.preventDefault();
    if (verifying || !factorId) return;
    setVerifying(true);
    setError('');
    try {
      await verifyMfaCode(factorId, code);
      setCode('');
      await check();
    } catch (verifyError) {
      setError(verifyError?.message || 'That verification code was not accepted. Try again.');
      inputRef.current?.focus();
    } finally {
      setVerifying(false);
    }
  };

  if (!locked || loading) return null;

  const selectedFactor = factors.find(factor => factor.id === factorId);
  const multipleFactors = factors.length > 1;

  return <div className="mfa-gate-root" role="presentation">
    <div className="mfa-gate-backdrop" />
    <section className="mfa-gate" role="dialog" aria-modal="true" aria-labelledby="mfa-gate-title">
      <div className="mfa-gate-brand" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px' }}>
        <p className="section-eyebrow" style={{ margin: 0 }}>ATMA REKHA SECURITY</p>
        <svg width="30" height="16" viewBox="0 0 49 22" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cloudflare">
          <path d="M33.204 20.4C33.3649 19.9741 33.4217 19.5159 33.3695 19.0636C33.3173 18.6113 33.1577 18.1781 32.904 17.8C32.6435 17.4876 32.3239 17.2297 31.9636 17.0409C31.6032 16.8522 31.2092 16.7363 30.804 16.7L13.404 16.5C13.304 16.5 13.204 16.4 13.104 16.4C13.0808 16.3825 13.061 16.3599 13.048 16.3339C13.035 16.3078 13.029 16.2791 13.029 16.25C13.029 16.2209 13.035 16.1922 13.048 16.1662C13.061 16.1401 13.0808 16.1175 13.104 16.1C13.204 15.9 13.404 15.8 13.504 15.8L31.004 15.6C32.115 15.4767 33.1731 15.0597 34.0695 14.3918C34.9659 13.7239 35.6681 12.8293 36.104 11.8L37.104 9.20002C36.5604 6.47843 35.2411 4.30052 33.3466 2.69721C31.4521 1.09391 29.086 0.152865 26.6079 0.0170769C24.1298 -0.118712 21.675 0.558179 19.6167 1.94489C17.5584 3.33161 16.009 5.35233 15.204 7.70002C14.159 6.95365 12.8843 6.59957 11.604 6.70002C10.4291 6.83102 9.33369 7.35777 8.49774 8.19372C7.66179 9.02966 7.13505 10.1251 7.00404 11.3C6.93745 11.9014 6.97125 12.5097 7.10404 13.1C5.20298 13.1526 3.39743 13.9448 2.07147 15.3081C0.745511 16.6714 0.00377461 18.498 0.00403983 20.4C-0.0123708 20.7695 0.0212658 21.1395 0.104038 21.5C0.10863 21.5781 0.141713 21.6517 0.19701 21.707C0.252307 21.7623 0.325975 21.7954 0.404041 21.8H32.504C32.704 21.8 32.904 21.7 32.904 21.5L33.204 20.4Z" fill="#F38020"/>
          <path d="M38.704 9.20002H38.204C38.104 9.20002 38.004 9.30001 37.904 9.40001L37.204 11.8C37.0431 12.2259 36.9864 12.6841 37.0386 13.1364C37.0908 13.5887 37.2504 14.0219 37.504 14.4C37.7646 14.7124 38.0842 14.9707 38.4445 15.1591C38.8049 15.3479 39.1989 15.4637 39.604 15.5L43.304 15.7C43.404 15.7 43.504 15.8 43.604 15.8C43.6273 15.8175 43.6462 15.8401 43.6592 15.8662C43.6723 15.8922 43.679 15.9209 43.679 15.95C43.679 15.9791 43.6723 16.0078 43.6592 16.0339C43.6723 16.0599 43.6592 16.0826 43.604 16.1C43.504 16.3 43.304 16.4 43.204 16.4L39.404 16.6C38.293 16.7233 37.2349 17.1403 36.3386 17.8082C35.4422 18.4764 34.74 19.3707 34.304 20.4L34.104 21.3C34.004 21.4 34.104 21.6 34.304 21.6H47.504C47.5448 21.6058 47.5863 21.6021 47.6254 21.5891C47.6644 21.5761 47.6999 21.5541 47.729 21.525C47.7581 21.4959 47.7801 21.4604 47.7931 21.4214C47.8061 21.3823 47.8099 21.3408 47.804 21.3C48.0421 20.4527 48.1764 19.5797 48.204 18.7C48.1882 16.1854 47.1822 13.7782 45.404 12C43.6259 10.2218 41.2187 9.21587 38.704 9.20002Z" fill="#FAAD3F"/>
        </svg>
      </div>
      <div className="mfa-gate-icon" aria-hidden="true">2</div>
      <h1 id="mfa-gate-title">Two-step verification</h1>
      <p className="mfa-gate-copy">Enter the code from your authenticator app to continue to your account.</p>

      {multipleFactors && <label className="mfa-gate-label">
        Authenticator
        <select value={factorId} onChange={event => { setFactorId(event.target.value); setError(''); }}>
          {factors.map(factor => <option key={factor.id} value={factor.id}>{factor.friendly_name || 'Authenticator app'}</option>)}
        </select>
      </label>}

      {!factors.length && <p className="mfa-gate-error" role="alert">{error || 'No verified authenticator was found for this account.'}</p>}

      {factors.length > 0 && <form onSubmit={submit}>
        <label className="mfa-gate-label">
          Verification code
          <input
            ref={inputRef}
            value={code}
            onChange={event => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="123456"
            aria-label="Authenticator verification code"
            required
          />
        </label>
        {error && <p className="mfa-gate-error" role="alert">{error}</p>}
        <button type="submit" className="primary-button" disabled={verifying || !/^\d{6}$/.test(code)}>
          {verifying ? 'Verifying…' : 'Verify and continue'}
        </button>
      </form>}

      {selectedFactor && <p className="mfa-gate-footnote">Using {selectedFactor.friendly_name || 'your authenticator app'}.</p>}
    </section>
  </div>;
}
