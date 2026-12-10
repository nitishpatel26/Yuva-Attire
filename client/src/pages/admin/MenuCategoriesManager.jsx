import React, { useState, useEffect } from 'react';
import { Layers, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';

const STYLE_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'highlight', label: 'Highlight (purple)' },
  { value: 'sale', label: 'Sale (red, pulsing)' }
];

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Swap an item with its neighbour (direction -1 = up, +1 = down)
const moveItem = (list, index, direction) => {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

export default function MenuCategoriesManager() {
  const { allCategories, allMenuItems, refreshMenu } = useMenu();

  // Start from the menu & categories the storefront is using right now (including hidden ones)
  const [categories, setCategories] = useState(allCategories);
  const [menu, setMenu] = useState(allMenuItems);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Pick up the server's version once it has loaded
  useEffect(() => {
    setCategories(allCategories);
    setMenu(allMenuItems);
  }, [allCategories, allMenuItems]);

  const updateCategory = (index, patch) =>
    setCategories((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));

  const updateMenuItem = (index, patch) =>
    setMenu((prev) => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  const addCategory = () =>
    setCategories((prev) => [...prev, { id: '', label: '', isActive: true, isNew: true }]);

  const addMenuItem = () =>
    setMenu((prev) => [
      ...prev,
      { id: '', name: '', icon: '', path: '/shop', style: 'normal', isActive: true }
    ]);

  const handleSave = async () => {
    setSaving(true);
    setSuccess('');
    setError('');

    // New categories get their key from the name unless it was typed in
    const payloadCategories = categories.map((c) => ({
      id: c.isNew ? (c.id || slugify(c.label)) : c.id,
      label: c.label,
      isActive: c.isActive
    }));

    try {
      const res = await fetch('/api/menu', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('yuva_token')}`
        },
        body: JSON.stringify({ categories: payloadCategories, menu })
      });
      if (res.status === 404) {
        setError('The menu API was not found. Please restart the backend server (stop it and run npm run dev again), then try again.');
        setSaving(false);
        return;
      }
      const data = await res.json();
      if (data.success) {
        setCategories(data.categories);
        setMenu(data.menu);
        setSuccess('✅ Menu & categories saved. The storefront is updated.');
        refreshMenu();
        setTimeout(() => setSuccess(''), 4000);
      } else {
        setError(data.message || 'Could not save changes.');
      }
    } catch {
      setError('Could not save changes. Please try again.');
    }
    setSaving(false);
  };

  const inputClass =
    'px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-brand-pink';
  const iconBtn =
    'p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-brand-pink" />
            <span>Menu & Categories</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Control the header menu and the product categories used in the shop filters and product forms.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 rounded-2xl bg-brand-pink hover:bg-brand-coral text-white text-xs font-bold shadow-md shadow-brand-pink/25 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {success && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Product Categories */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Product Categories</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Shown in the shop sidebar and in the product category dropdowns. The key is what products are saved with, so it
            cannot be changed after saving. A category that still has products cannot be removed — hide it instead.
          </p>
        </div>

        <div className="space-y-2">
          {categories.map((c, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <input
                type="text"
                value={c.label}
                onChange={(e) => updateCategory(index, { label: e.target.value })}
                placeholder="Category name (e.g. Kids Clothing)"
                className={`${inputClass} flex-1 min-w-[180px]`}
              />
              <input
                type="text"
                value={c.isNew && !c.id ? slugify(c.label) : c.id}
                onChange={(e) => updateCategory(index, { id: e.target.value.toLowerCase() })}
                readOnly={!c.isNew}
                title="Key stored on products"
                placeholder="key"
                className={`${inputClass} w-40 font-mono ${!c.isNew ? 'bg-slate-100 text-slate-500' : ''}`}
              />
              <button
                type="button"
                onClick={() => updateCategory(index, { isActive: !c.isActive })}
                className={`${iconBtn} flex items-center gap-1 text-[11px] font-bold`}
                title={c.isActive ? 'Visible - click to hide' : 'Hidden - click to show'}
              >
                {c.isActive ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
                <span>{c.isActive ? 'Visible' : 'Hidden'}</span>
              </button>
              <button type="button" className={iconBtn} disabled={index === 0} onClick={() => setCategories((p) => moveItem(p, index, -1))} title="Move up">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" className={iconBtn} disabled={index === categories.length - 1} onClick={() => setCategories((p) => moveItem(p, index, 1))} title="Move down">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" className={`${iconBtn} hover:text-rose-600`} onClick={() => setCategories((p) => p.filter((_, i) => i !== index))} title="Remove">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <button type="button" onClick={addCategory} className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-pink hover:underline">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      {/* Header Menu */}
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Header Menu</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Links shown in the storefront menu bar. The link must start with "/" — for example{' '}
            <span className="font-mono">/shop?category=toys</span> or <span className="font-mono">/shop?gender=girls</span>.
          </p>
          {allCategories.length > 0 && (
            <p className="text-[11px] text-slate-400 mt-1">
              Category links: {allCategories.map((c) => `/shop?category=${c.id}`).join('  •  ')}
            </p>
          )}
        </div>

        <div className="space-y-2">
          {menu.map((m, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <input
                type="text"
                value={m.icon}
                onChange={(e) => updateMenuItem(index, { icon: e.target.value })}
                placeholder="🙂"
                className={`${inputClass} w-14 text-center`}
                title="Emoji icon"
              />
              <input
                type="text"
                value={m.name}
                onChange={(e) => updateMenuItem(index, { name: e.target.value })}
                placeholder="Menu name"
                className={`${inputClass} flex-1 min-w-[140px]`}
              />
              <input
                type="text"
                value={m.path}
                onChange={(e) => updateMenuItem(index, { path: e.target.value })}
                placeholder="/shop?category=toys"
                className={`${inputClass} flex-1 min-w-[200px] font-mono`}
              />
              <select
                value={m.style}
                onChange={(e) => updateMenuItem(index, { style: e.target.value })}
                className={inputClass}
              >
                {STYLE_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => updateMenuItem(index, { isActive: !m.isActive })}
                className={`${iconBtn} flex items-center gap-1 text-[11px] font-bold`}
                title={m.isActive ? 'Visible - click to hide' : 'Hidden - click to show'}
              >
                {m.isActive ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
                <span>{m.isActive ? 'Visible' : 'Hidden'}</span>
              </button>
              <button type="button" className={iconBtn} disabled={index === 0} onClick={() => setMenu((p) => moveItem(p, index, -1))} title="Move up">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" className={iconBtn} disabled={index === menu.length - 1} onClick={() => setMenu((p) => moveItem(p, index, 1))} title="Move down">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" className={`${iconBtn} hover:text-rose-600`} onClick={() => setMenu((p) => p.filter((_, i) => i !== index))} title="Remove">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <button type="button" onClick={addMenuItem} className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-pink hover:underline">
          <Plus className="w-4 h-4" /> Add Menu Item
        </button>
      </div>
    </div>
  );
}
