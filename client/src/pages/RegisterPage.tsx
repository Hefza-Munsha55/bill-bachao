import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Zap } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractZodErrors, registerFormSchema } from '../utils/validators';
import { FieldError } from '../components/StateViews';

export function RegisterPage() {
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    city: 'Gujranwala',
    phone: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const parsed = registerFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const user = await register(parsed.data);
      addToast(`Account created! Welcome, ${user.name}.`, 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.fieldErrors) setErrors(err.fieldErrors);
      } else {
        setServerError('Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="card-glass rounded-3xl p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-amber-500 font-extrabold text-sm">
            <Zap className="w-4 h-4 fill-current" />
            Bill Bachao
          </div>
          <h1 className="text-2xl font-black">Create Your Account</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Save meter readings, predict bills, and request solar quotations
          </p>
        </div>

        {serverError && (
          <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/30 text-sm text-red-500" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold mb-1.5">
              Full Name
            </label>
            <input
              id="reg-name"
              className={`input-field ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g. Ahmad Raza"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <FieldError message={errors.name} />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold mb-1.5">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              className={`input-field ${errors.email ? 'input-error' : ''}`}
              placeholder="ahmad@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FieldError message={errors.email} />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold mb-1.5">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              className={`input-field ${errors.password ? 'input-error' : ''}`}
              placeholder="Min 8 chars, 1 uppercase & 1 number"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <FieldError message={errors.password} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-city" className="block text-xs font-semibold mb-1.5">
                City
              </label>
              <input
                id="reg-city"
                className={`input-field ${errors.city ? 'input-error' : ''}`}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
              <FieldError message={errors.city} />
            </div>
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-semibold mb-1.5">
                Phone (optional)
              </label>
              <input
                id="reg-phone"
                className="input-field"
                placeholder="+92 300 0000000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating account...' : 'Create Free Account'}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="text-amber-500 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
