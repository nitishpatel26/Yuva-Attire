import React, { useState } from 'react';
import { X, Plus, Trash2, MapPin, Star, AlertTriangle } from 'lucide-react';

const emptyAddress = () => ({
  id: '',
  name: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  isDefault: false
});

// Admin modal: edit a customer's details and manage all of their saved delivery addresses
export default function UserEditModal({ user, onClose, onSaved }) {
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [addresses, setAddresses] = useState(
    (user.addresses || []).map((a) => ({ ...emptyAddress(), ...a }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isAdminAccount = user.role === 'admin';

  const updateAddress = (index, patch) =>
    setAddresses((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));

  const setDefault = (index) =>
    setAddresses((prev) => prev.map((a, i) => ({ ...a, isDefault: i === index })));

  const removeAddress = (index) =>
    setAddresses((prev) => {
      const next = prev.filter((_, i) => i !== index);
      // Keep one default address if any remain
      if (next.length > 0 && !next.some((a) => a.isDefault)) next[0] = { ...next[0], isDefault: true };
      return next;
    });

  const addAddress = () =>
    setAddresses((prev) => [
      ...prev,
      { ...emptyAddress(), name, phone, isDefault: prev.length === 0 }
    ]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('yuva_token')}`
        },
        body: JSON.stringify({ name, email, phone, addresses })
      });
      const data = await res.json();
      if (data.success) {
        onSaved(data.message);
      } else {
        setError(data.message || 'Could not save changes.');
      }
    } catch {
      setError('Could not save changes. Please try again.');
    }
    setSaving(false);
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:border-brand-pink disabled:bg-slate-50 disabled:text-slate-400';
  const labelClass = 'block text-[11px] font-bold text-slate-600 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <form
        onSubmit={handleSave}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Edit Customer</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Update contact details and manage saved delivery addresses
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Contact details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Full Name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Mobile Number</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Email</label>
              <input
                type="email"
                required
                value={email}
                disabled={isAdminAccount}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
              {isAdminAccount && (
                <p className="text-[10px] text-slate-400 mt-1">The admin email is set by ADMIN_EMAIL and can't be changed here.</p>
              )}
            </div>
          </div>

          {/* Addresses */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-brand-pink" />
                Delivery Addresses ({addresses.length})
              </h4>
              <button type="button" onClick={addAddress} className="inline-flex items-center gap-1 text-xs font-bold text-brand-pink hover:underline">
                <Plus className="w-3.5 h-3.5" /> Add Address
              </button>
            </div>

            {addresses.length === 0 && (
              <p className="text-xs text-slate-400 p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                No saved addresses yet. Click "Add Address" to create one.
              </p>
            )}

            {addresses.map((addr, index) => (
              <div key={addr.id || `new-${index}`} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Address {index + 1}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDefault(index)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                        addr.isDefault
                          ? 'bg-brand-pink/10 text-brand-pink'
                          : 'bg-white border border-slate-200 text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${addr.isDefault ? 'fill-brand-pink' : ''}`} />
                      {addr.isDefault ? 'Default' : 'Make Default'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAddress(index)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Remove address"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Contact Name</label>
                    <input type="text" value={addr.name} onChange={(e) => updateAddress(index, { name: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input type="text" value={addr.phone} onChange={(e) => updateAddress(index, { phone: e.target.value })} className={inputClass} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Street / Flat / Area <span className="text-rose-500">*</span></label>
                    <input type="text" required value={addr.street} onChange={(e) => updateAddress(index, { street: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>City <span className="text-rose-500">*</span></label>
                    <input type="text" required value={addr.city} onChange={(e) => updateAddress(index, { city: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>State <span className="text-rose-500">*</span></label>
                    <input type="text" required value={addr.state} onChange={(e) => updateAddress(index, { state: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Pincode <span className="text-rose-500">*</span></label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={addr.pincode}
                      onChange={(e) => updateAddress(index, { pincode: e.target.value.replace(/\D/g, '') })}
                      placeholder="6 digits"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 p-4 border-t border-slate-100 bg-slate-50">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-brand-pink hover:bg-brand-coral text-white text-xs font-bold shadow-md shadow-brand-pink/25 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
