import { useState, type FormEvent } from 'react';
import { Clock, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { apiRequest, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { buildWhatsAppUrl } from '../utils/solar';
import { contactFormSchema, extractZodErrors } from '../utils/validators';
import { FieldError } from '../components/StateViews';

export function ContactPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    monthlyUnits: '',
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittedMsg('');

    const parsed = contactFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(extractZodErrors(parsed.error));
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const payload = {
        name: parsed.data.name,
        phone: parsed.data.phone || '',
        email: parsed.data.email || '',
        monthlyUnits: parsed.data.monthlyUnits === '' ? null : Number(parsed.data.monthlyUnits),
        message: parsed.data.message,
      };
      const res = await apiRequest<{ message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubmittedMsg(res.message);
      addToast('Inquiry saved successfully!', 'success');
      setForm({ name: '', phone: '', email: '', monthlyUnits: '', message: '' });
    } catch (err) {
      if (err instanceof ApiError) {
        addToast(err.message, 'error');
        if (err.fieldErrors) setErrors(err.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openWhatsApp = () => {
    const text = `Assalam-o-Alaikum! Name: ${form.name || 'Customer'} | Monthly units: ${
      form.monthlyUnits || 'N/A'
    } | Message: ${form.message || 'Need solar quotation from Bill Bachao.'}`;
    window.open(buildWhatsAppUrl(text), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-solar">Contact &amp; Support</span>
        <h1 className="text-2xl sm:text-3xl font-black mt-2">Talk to our solar engineers</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Submit an inquiry saved directly to our admin desk, or message us instantly on WhatsApp.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-glass rounded-2xl p-6">
          {submittedMsg && (
            <div className="mb-4 p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-sm text-emerald-600 dark:text-emerald-300">
              {submittedMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Your Name</label>
                <input
                  className={`input-field ${errors.name ? 'input-error' : ''}`}
                  placeholder="e.g. Ahmad Raza"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <FieldError message={errors.name} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Phone / WhatsApp</label>
                <input
                  className="input-field"
                  placeholder="+92 300 1234567"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email (optional)</label>
                <input
                  type="email"
                  className={`input-field ${errors.email ? 'input-error' : ''}`}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <FieldError message={errors.email} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Monthly Units (optional)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="e.g. 600"
                  value={form.monthlyUnits}
                  onChange={(e) => setForm({ ...form, monthlyUnits: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Message</label>
              <textarea
                rows={4}
                className={`input-field resize-none ${errors.message ? 'input-error' : ''}`}
                placeholder="I want a quotation for a 5 kW net-metering solar system in Satellite Town..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
              <FieldError message={errors.message} />
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={submitting} className="btn-primary flex-1 sm:flex-none">
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Submit Inquiry'}
              </button>
              <button type="button" onClick={openWhatsApp} className="btn-emerald flex-1 sm:flex-none">
                <MessageCircle className="w-4 h-4" />
                Send on WhatsApp
              </button>
            </div>
          </form>
        </div>

        <div className="card-glass rounded-2xl p-6 space-y-5 h-fit">
          <h2 className="font-bold text-lg">Direct Contact</h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-amber-400 mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[var(--text-subtle)] uppercase font-semibold">WhatsApp / Phone</p>
                <p className="font-bold">+92 300 1234567</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-amber-400 mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[var(--text-subtle)] uppercase font-semibold">Location</p>
                <p className="font-bold">Satellite Town, Gujranwala, PK</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-amber-400 mt-1 shrink-0" />
              <div>
                <p className="text-xs text-[var(--text-subtle)] uppercase font-semibold">Hours</p>
                <p className="font-bold">Mon – Sat, 9:00 AM – 8:00 PM</p>
              </div>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
            Tip: Run the Solar Calculator first and save a quotation so our engineer can confirm exact inverter, structure, and net-metering costs.
          </div>
        </div>
      </div>
    </div>
  );
}
