import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { AuthHeading, AuthLayout } from './AuthLayout';
import { Alert, Input } from '@/components/ui/forms';
import { useToast } from '@/components/ui/overlay';
import { api } from '@/lib/api';

/**
 * The employee side of an HR password reset.
 *
 * HR issues a one-time code; the employee opens the link, types the code and
 * chooses a new password. The code only works inside its 30-minute window.
 */
export function SetPasswordPage() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [code, setCode] = useState(params.get('code') ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError('Enter your official email address.');
    if (!code.trim()) return setError('Enter the reset code HR gave you.');
    if (password.length < 8) return setError('Use at least 8 characters for the new password.');
    if (password !== confirmPassword) return setError('The two passwords do not match.');
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(email.trim(), code.trim(), password);
      toast.success('Password updated', 'Sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The password could not be reset.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <AuthHeading
        title="Set a new password"
        subtitle="HR has reset your password. Enter the code you were given and choose a new one — the code works for 30 minutes."
      />

      {error && (
        <Alert tone="bad" className="mb-4">
          {error}
        </Alert>
      )}

      <form className="space-y-4" onSubmit={submit}>
        <Input
          label="Official Email"
          type="email"
          leading={<Mail size={16} />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          label="Reset Code"
          leading={<KeyRound size={16} />}
          className="font-mono text-[14px] tracking-[0.08em]"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          hint="The one-time code from HR."
          required
        />
        <Input
          label="New Password"
          type="password"
          leading={<ShieldCheck size={16} />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters."
          required
        />
        <Input
          label="Confirm Password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>

      <Link
        to="/login"
        className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 hover:text-brand-800"
      >
        <ArrowLeft size={14} />
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
