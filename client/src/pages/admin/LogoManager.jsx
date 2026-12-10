import React, { useState, useRef } from 'react';
import { Image as ImageIcon, Upload, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import logoImg from '../../assets/logo.jpeg';
import { useSite } from '../../context/SiteContext';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // picked-file limit; raster images are shrunk before upload
const MAX_DIMENSION = 800; // px - plenty for a header logo, keeps the upload small

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });

// Shrinks large raster images (keeps transparency for PNG/WebP/GIF). SVGs are used as-is.
const prepareLogo = async (file) => {
  const dataUrl = await readAsDataUrl(file);
  if (file.type === 'image/svg+xml') return dataUrl;

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('This file is not a valid image.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  if (scale === 1 && dataUrl.length < 900_000) return dataUrl;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return file.type === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/png');
};

export default function LogoManager() {
  const { customLogo, refreshSite } = useSite();
  const fileInput = useRef(null);

  const [preview, setPreview] = useState(null); // chosen but not yet saved
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('yuva_token')}`
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setError('');
    setSuccess('');
    if (!file) return;

    if (!ACCEPTED.includes(file.type)) {
      return setError('Please choose a PNG, JPG, WebP, GIF or SVG image.');
    }
    if (file.size > MAX_FILE_BYTES) {
      return setError('This file is larger than 5 MB. Please choose a smaller image.');
    }

    try {
      setPreview(await prepareLogo(file));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/site/logo', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ logo: preview })
      });
      const data = await res.json();
      if (data.success) {
        setPreview(null);
        setSuccess('✅ Logo updated. It now shows in the header, footer, login and admin screens.');
        await refreshSite();
      } else {
        setError(data.message || 'Could not save the logo.');
      }
    } catch {
      setError('Could not save the logo. Please try again.');
    }
    setSaving(false);
  };

  const handleReset = async () => {
    if (!window.confirm('Go back to the original Yuva Attire logo?')) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/site/logo', { method: 'DELETE', headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setPreview(null);
        setSuccess('Logo reset to the original.');
        await refreshSite();
      } else {
        setError(data.message || 'Could not reset the logo.');
      }
    } catch {
      setError('Could not reset the logo. Please try again.');
    }
    setSaving(false);
  };

  const currentLogo = customLogo || logoImg;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-brand-pink" />
          <span>Logo & Branding</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Upload your store logo. It replaces the logo in the header, footer, login window and admin screens.
        </p>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current logo */}
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Current Logo</h3>
          <div className="rounded-2xl border border-slate-100 bg-white p-4 flex items-center justify-center min-h-[160px]">
            <img src={currentLogo} alt="Current logo" className="max-h-32 max-w-full object-contain" />
          </div>
          <p className="text-[11px] text-slate-400">
            {customLogo ? 'A custom logo is in use.' : 'The original Yuva Attire logo is in use.'}
          </p>
          {customLogo && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to Original
            </button>
          )}
        </div>

        {/* Upload new */}
        <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Upload New Logo</h3>

          <input ref={fileInput} type="file" accept={ACCEPTED.join(',')} onChange={handleFileChange} className="hidden" />

          {preview ? (
            <>
              <div className="rounded-2xl border border-brand-pink/30 bg-white p-4 flex items-center justify-center min-h-[160px]">
                <img src={preview} alt="New logo preview" className="max-h-32 max-w-full object-contain" />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-5 py-2 rounded-2xl bg-brand-pink hover:bg-brand-coral text-white text-xs font-bold shadow-md shadow-brand-pink/25 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Logo'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  disabled={saving}
                  className="px-4 py-2 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="w-full rounded-2xl border-2 border-dashed border-slate-300 hover:border-brand-pink hover:bg-brand-pink/5 transition p-8 flex flex-col items-center gap-2 text-slate-500"
            >
              <Upload className="w-6 h-6" />
              <span className="text-xs font-bold">Click to choose an image</span>
              <span className="text-[11px] text-slate-400">PNG, JPG, WebP, GIF or SVG</span>
            </button>
          )}

          <p className="text-[11px] text-slate-400">
            Tip: use a logo with a white or transparent background, wider than it is tall. Large images are shrunk
            automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
