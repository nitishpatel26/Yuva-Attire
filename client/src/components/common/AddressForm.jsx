import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

const blank = { id: '', name: '', phone: '', street: '', city: '', state: '', pincode: '', isDefault: false };

// Form to add a new delivery address, or edit an existing one when `address.id` is set
export default function AddressForm({ address, defaultName = '', defaultPhone = '', onSave, onCancel }) {
  const [form, setForm] = useState({
    ...blank,
    name: defaultName,
    phone: defaultPhone,
    ...address
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(form.pincode)) {
      return setError('Pincode must be 6 digits.');
    }

    setSaving(true);
    const result = await onSave(form);
    setSaving(false);
    if (!result?.success) setError(result?.message || 'Could not save the address.');
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-pink bg-white';
  const labelClass = 'block text-xs font-bold text-slate-700 mb-1';

  return (
    <form onSubmit={handleSubmit} className="p-4 rounded-2xl border border-brand-pink/30 bg-brand-pink/5 space-y-3">
      <h4 className="text-xs font-bold text-slate-800">{form.id ? 'Edit Address' : 'Add New Address'}</h4>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Contact Name *</label>
          <input type="text" required value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone Number *</label>
          <input type="tel" required value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Flat / House No / Street Address *</label>
          <input
            type="text"
            required
            value={form.street}
            onChange={(e) => set({ street: e.target.value })}
            placeholder="e.g. 402, Green Valley Apartments"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>City *</label>
          <input type="text" required value={form.city} onChange={(e) => set({ city: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>State *</label>
          <input type="text" required value={form.state} onChange={(e) => set({ state: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Pincode *</label>
          <input
            type="text"
            required
            inputMode="numeric"
            maxLength={6}
            value={form.pincode}
            onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })}
            placeholder="6 digits"
            className={`${inputClass} font-mono`}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={form.isDefault}
          onChange={(e) => set({ isDefault: e.target.checked })}
          className="w-4 h-4 accent-brand-pink"
        />
        Make this my default address
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-2xl bg-brand-pink hover:bg-brand-coral text-white text-xs font-bold shadow-md shadow-brand-pink/25 disabled:opacity-50"
        >
          {saving ? 'Saving...' : form.id ? 'Update Address' : 'Save Address'}
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </form>
  );
}
