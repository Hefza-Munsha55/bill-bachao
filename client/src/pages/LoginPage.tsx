import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lightbulb, LogIn, ShieldCheck, User, Zap } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractZodErrors, loginFormSchema } from '../utils/validators';
import { FieldError } from '../components/StateViews';

export function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const user = await login(parsed.data.email, parsed.data.password);
      addToast(`Welcome back, ${user.name}!`, 'success');
      navigate(user.role === 'admin' && from === '/dashboard' ? '/admin' : from, { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: 'user' | 'admin') => {
    setErrors({});
    setServerError('');
    if (role === 'admin') {
      setEmail('admin@billbachao.pk');
      setPassword('Admin123!');
    } else {
      setEmail('ali@billbachao.pk');
      setPassword('User123!');
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8 items-center min-h-[75vh] py-4">
      <div className="hidden lg:flex card-glass rounded-3xl p-12 flex-col items-center justify-center min-h-[460px] text-center relative overflow-hidden">
        <div className="w-28 h-28 rounded-full bg-amber-400 shadow-[0_0_90px_#facc15,0_0_140px_#facc15] flex items-center justify-center mb-8">
          <Lightbulb className="w-12 h-12 text-slate-950" />
        </div>
        <h2 className="text-2xl font-extrabold">Smart Energy Control</h2>
        <p className="text-sm text-[var(--text-muted)] max-w-sm mt-2 leading-relaxed">
          Track WAPDA meter readings, avoid Rs 48/unit overuse slabs, and compare live solar panel quotations tailored for Gujranwala.
        </p>
      </div>

      <div className="card-glass rounded-3xl p-7 sm:p-9 max-w-md w-full mx-auto space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-amber-500 font-extrabold text-sm">
            <Zap className="w-4 h-4 fill-current" />
            Bill Bachao
          </div>
          <h1 className="text-2xl font-black">Welcome Back</h1>
          <p className="text-sm text-[var(--text-muted)]">Sign in to access your energy dashboard</p>
        </div>

        {serverError && (
          <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-sm text-red-500" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold mb-1.5">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className={`input-field ${errors.email ? 'input-error' : ''}`}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldError message={errors.email} />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={`input-field ${errors.password ? 'input-error' : ''}`}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <FieldError message={errors.password} />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <LogIn className="w-4 h-4" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--border)] space-y-2.5">
          <p className="text-[11px] uppercase tracking-wider font-bold text-[var(--text-subtle)] text-center">
            Quick-Fill Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => fillDemo('user')} className="btn-secondary text-xs py-2">
              <User className="w-3.5 h-3.5" />
              User Demo
            </button>
            <button type="button" onClick={() => fillDemo('admin')} className="btn-secondary text-xs py-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Admin Demo
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-[var(--text-muted)]">
          New to Bill Bachao?{' '}
          <Link to="/register" className="text-amber-500 font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
