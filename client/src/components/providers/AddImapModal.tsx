import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { addImapProfile, fetchProfiles } from '../../store/profileSlice';

interface Props {
  onClose: () => void;
}

const DEFAULT_FORM = {
  email: '',
  displayName: '',
  appPassword: '',
  imapHost: '',
  imapPort: '993',
  imapSecure: true,
  smtpHost: '',
  smtpPort: '465',
  smtpSecure: true,
};

export default function AddImapModal({ onClose }: Props) {
  const dispatch = useAppDispatch();
  const error = useAppSelector((s) => s.profiles.error);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [loading, setLoading] = useState(false);

  const set = (field: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const result = await dispatch(
      addImapProfile({
        ...form,
        imapPort: Number(form.imapPort),
        smtpPort: Number(form.smtpPort),
      })
    );

    setLoading(false);

    if (addImapProfile.fulfilled.match(result)) {
      await dispatch(fetchProfiles());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-xl w-full max-w-md p-6 shadow-2xl border border-gray-800">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-white">Connect IMAP account</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none">✕</button>
        </div>

        {error && (
          <div className="mb-4 text-sm text-red-400 bg-red-950 border border-red-800 rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Email" value={form.email} onChange={(v) => set('email', v)} type="email" required />
          <Field label="Display name" value={form.displayName} onChange={(v) => set('displayName', v)} />
          <Field label="App password" value={form.appPassword} onChange={(v) => set('appPassword', v)} type="password" required />

          <div className="pt-2 border-t border-gray-800">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">IMAP</p>
            <div className="flex gap-2">
              <div className="flex-1">
                <Field label="Host" value={form.imapHost} onChange={(v) => set('imapHost', v)} required />
              </div>
              <div className="w-24">
                <Field label="Port" value={form.imapPort} onChange={(v) => set('imapPort', v)} />
              </div>
            </div>
            <SecureToggle label="Use TLS" checked={form.imapSecure} onChange={(v) => set('imapSecure', v)} />
          </div>

          <div className="pt-2 border-t border-gray-800">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">SMTP</p>
            <div className="flex gap-2">
              <div className="flex-1">
                <Field label="Host" value={form.smtpHost} onChange={(v) => set('smtpHost', v)} required />
              </div>
              <div className="w-24">
                <Field label="Port" value={form.smtpPort} onChange={(v) => set('smtpPort', v)} />
              </div>
            </div>
            <SecureToggle label="Use TLS" checked={form.smtpSecure} onChange={(v) => set('smtpSecure', v)} />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg py-2.5 text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg py-2.5 text-sm font-medium transition-colors"
            >
              {loading ? 'Verifying...' : 'Connect'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label, value, onChange, type = 'text', required = false,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-400 mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-gray-800 text-white rounded-lg px-3 py-2 text-sm border border-gray-700 focus:outline-none focus:border-indigo-500"
      />
    </div>
  );
}

function SecureToggle({
  label, checked, onChange,
}: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 mt-2 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-indigo-500"
      />
      <span className="text-xs text-gray-400">{label}</span>
    </label>
  );
}