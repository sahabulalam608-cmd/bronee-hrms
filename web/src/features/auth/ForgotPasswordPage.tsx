import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AuthHeading, AuthLayout } from './AuthLayout';

/**
 * Password resets are issued by HR.
 *
 * The employee receives a one-time link by mail and sets a new password with
 * it inside 30 minutes. The page only points to HR: the step-by-step
 * instructions travel with the link, in English, inside the mail itself.
 * There is deliberately no self-service code here — a code that reaches a
 * shared inbox could be used by somebody else.
 */
export function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <AuthHeading
        title="Forgot password"
        subtitle="Contact HR to reset your password."
      />

      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 hover:text-brand-800"
      >
        <ArrowLeft size={14} />
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
