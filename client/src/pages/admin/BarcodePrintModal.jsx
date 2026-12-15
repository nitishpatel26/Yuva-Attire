import React, { useState } from 'react';
import { X, Printer, Barcode as BarcodeIcon, Tag, Check, Copy } from 'lucide-react';

export default function BarcodePrintModal({ product, isOpen, onClose }) {
  const [copies, setCopies] = useState(1);
  const [selectedSize, setSelectedSize] = useState(product?.sizes?.[0]?.size || 'Standard');
  const [copied, setCopied] = useState(false);

  if (!isOpen || !product) return null;

  const barcode = product.barcode || `8904561${product.id.slice(-5)}`;
  const price = product.discountPrice || product.price;

  const handleCopyBarcode = () => {
    navigator.clipboard.writeText(barcode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-pink/20 text-brand-pink p-2 flex items-center justify-center border border-brand-pink/30">
              <BarcodeIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">Product Barcode & Price Tag</h3>
              <p className="text-xs text-slate-400">Generate, copy, or print retail barcode labels</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Controls */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Select Size on Tag</label>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-pink"
              >
                {product.sizes?.map((s) => (
                  <option key={s.size} value={s.size}>
                    Size: {s.size} ({s.stock} in stock)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Number of Labels to Print</label>
              <input
                type="number"
                min={1}
                max={50}
                value={copies}
                onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-pink"
              />
            </div>
          </div>

          {/* Barcode Number Display & Copy */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Barcode Number: <strong className="font-mono text-sm tracking-wider">{barcode}</strong>
              </span>
            </div>
            <button
              onClick={handleCopyBarcode}
              className="px-3 py-1.5 rounded-xl bg-amber-200/80 hover:bg-amber-300 font-bold text-amber-900 flex items-center gap-1 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Printable Labels Preview Area */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Label Preview (Print Ready)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto p-3 bg-slate-100 rounded-2xl border border-slate-200" id="printable-barcode-sheet">
              {Array.from({ length: copies }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-sm flex flex-col items-center text-center space-y-1.5"
                >
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-800">
                    YUVA ATTIRE KIDS
                  </span>
                  <p className="text-[11px] font-bold text-slate-700 line-clamp-1 max-w-[180px]">
                    {product.title}
                  </p>

                  <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-slate-500">
                    <span>SKU: {product.sku || 'N/A'}</span>
                    <span>•</span>
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">Size: {selectedSize}</span>
                  </div>

                  {/* SVG Barcode Graphic Rendering */}
                  <div className="py-1">
                    <svg
                      className="w-44 h-11"
                      viewBox="0 0 200 40"
                      preserveAspectRatio="none"
                      fill="currentColor"
                    >
                      {/* Generated Barcode lines pattern */}
                      <rect x="0" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="5" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="9" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="15" y="0" width="1" height="30" fill="#0f172a" />
                      <rect x="18" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="23" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="30" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="34" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="40" y="0" width="1" height="30" fill="#0f172a" />
                      <rect x="43" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="48" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="52" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="59" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="63" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="69" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="73" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="78" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="85" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="89" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="95" y="0" width="1" height="30" fill="#0f172a" />
                      <rect x="98" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="103" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="110" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="114" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="120" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="124" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="129" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="135" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="139" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="146" y="0" width="1" height="30" fill="#0f172a" />
                      <rect x="149" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="154" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="160" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="164" y="0" width="5" height="30" fill="#0f172a" />
                      <rect x="171" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="175" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="180" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="184" y="0" width="4" height="30" fill="#0f172a" />
                      <rect x="190" y="0" width="2" height="30" fill="#0f172a" />
                      <rect x="194" y="0" width="3" height="30" fill="#0f172a" />
                      <rect x="198" y="0" width="2" height="30" fill="#0f172a" />
                    </svg>
                    <span className="font-mono text-[10px] tracking-widest font-bold text-slate-800">
                      {barcode}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-center gap-1.5 pt-0.5">
                    <span className="text-xs font-black text-slate-900">MRP: ₹{price}</span>
                    {product.price > price && (
                      <span className="text-[10px] text-slate-400 line-through">₹{product.price}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
          >
            Close
          </button>

          <button
            onClick={handlePrint}
            className="px-6 py-2.5 rounded-xl bg-brand-pink hover:bg-brand-pink/90 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-brand-pink/20 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print {copies} {copies === 1 ? 'Label' : 'Labels'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}