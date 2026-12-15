import React, { useState, useEffect, useRef } from 'react';
import {
  Barcode as BarcodeIcon, Search, Plus, Minus, Trash2, ShoppingCart,
  Printer, CheckCircle2, User, Phone, IndianRupee, CreditCard,
  Smartphone, RefreshCw, X, Receipt, Tag, AlertCircle, ArrowRight,
  History, Download, FileText, Calendar, Eye, Crown, Sparkles, ShieldCheck
} from 'lucide-react';
import { useVip } from '../../context/VipContext';

export default function PosBillingManager({ productsList = [], onOrderCompleted }) {
  const { vipDiscountPercent = 10, vipDiscountRate = 0.10 } = useVip();
  const [activePosView, setActivePosView] = useState('counter'); // 'counter' | 'history'
  const [barcodeInput, setBarcodeInput] = useState('');
  const [billItems, setBillItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash'); // 'Cash' | 'UPI / QR' | 'Card POS' | 'Razorpay'
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0); // 0% or 5% GST
  const [cashTendered, setCashTendered] = useState('');
  const [isProcessingOrder, setIsProcessingOrder] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [actionError, setActionError] = useState('');
  const [scanFeedback, setScanFeedback] = useState('');

  // VIP Customer Verification State
  const [isVipMember, setIsVipMember] = useState(false);
  const [isVerifyingVip, setIsVerifyingVip] = useState(false);
  const [vipVerificationMessage, setVipVerificationMessage] = useState('');
  const [vipVerifiedUser, setVipVerifiedUser] = useState(null);

  // Saved Invoices History State
  const [savedBills, setSavedBills] = useState([]);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [storeInfo, setStoreInfo] = useState({
    storeName: 'YUVA ATTIRE KIDS STORE',
    email: 'yuva@yuvaattire.com',
    phone: '+91 8839140189',
    formattedAddress: 'Arya Samaj Mandir, Station Road, Rau, Indore, Madhya Pradesh - 453441'
  });

  const barcodeInputRef = useRef(null);

  // Load dynamic store info & default address from yuva@yuvaattire.com
  const loadStoreInfo = () => {
    fetch('/api/site/store-info')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.storeInfo) {
          setStoreInfo(data.storeInfo);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadStoreInfo();
  }, [completedOrder]);

  // Auto-focus barcode input when on counter view
  useEffect(() => {
    if (activePosView === 'counter') {
      barcodeInputRef.current?.focus();
    }
  }, [completedOrder, activePosView]);

  // Fetch Saved Bills / POS Orders History
  const fetchSavedBills = async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${localStorage.getItem('yuva_token')}` }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        // Filter for POS In-Store orders
        const posOrders = data.orders.filter(
          (o) => o.source === 'POS_BILLING' || o.invoiceNumber?.startsWith('INV-POS-')
        );
        posOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setSavedBills(posOrders);
      }
    } catch (e) {
      console.error('Error fetching POS bills:', e);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchSavedBills();
  }, []);

  // Product search filter
  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matches = productsList.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q)
      );
      setFilteredProducts(matches.slice(0, 8));
    } else {
      setFilteredProducts([]);
    }
  }, [searchQuery, productsList]);

  // Audio Beep generator on scan
  const playBeep = (type = 'success') => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'success' ? 880 : 330, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + (type === 'success' ? 0.12 : 0.25));
    } catch (e) {}
  };

  // Add product to bill by barcode or product object
  const handleAddProductToBill = (product, chosenSize = null) => {
    setActionError('');
    if (!product) return;

    if (product.totalStock <= 0) {
      setActionError(`⚠️ "${product.title}" is currently out of stock`);
      playBeep('error');
      return;
    }

    const defaultSize = chosenSize || product.sizes?.[0]?.size || 'Standard';
    const unitPrice = product.discountPrice || product.price;

    setBillItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && item.size === defaultSize
      );

      if (existingIndex >= 0) {
        return prev.map((item, i) =>
          i === existingIndex ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [
          ...prev,
          {
            productId: product.id,
            title: product.title,
            barcode: product.barcode || '',
            sku: product.sku || '',
            image: product.images?.[0] || '',
            size: defaultSize,
            availableSizes: product.sizes || [{ size: 'Standard', stock: product.totalStock }],
            price: unitPrice,
            originalPrice: product.price,
            quantity: 1
          }
        ];
      }
    });

    playBeep('success');
    setScanFeedback(`Added: ${product.title} (${defaultSize})`);
    setTimeout(() => setScanFeedback(''), 3000);
  };

  // Handle Barcode Scan / Enter submission
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;

    // Look up in products list by barcode or SKU or ID
    const found = productsList.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase() === code.toLowerCase()) ||
        p.id.toLowerCase() === code.toLowerCase()
    );

    if (found) {
      handleAddProductToBill(found);
      setBarcodeInput('');
    } else {
      // Fallback search via backend API
      fetch(`/api/products/barcode/${encodeURIComponent(code)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.product) {
            handleAddProductToBill(data.product);
            setBarcodeInput('');
          } else {
            setActionError(`❌ No product found matching barcode: "${code}"`);
            playBeep('error');
          }
        })
        .catch(() => {
          setActionError(`❌ Product lookup failed for barcode: "${code}"`);
          playBeep('error');
        });
    }
  };

  // Update item quantity (immutable state update)
  const handleUpdateQty = (index, delta) => {
    setBillItems((prev) => {
      if (!prev[index]) return prev;
      const newQty = prev[index].quantity + delta;
      if (newQty <= 0) {
        return prev.filter((_, i) => i !== index);
      }
      return prev.map((item, i) => (i === index ? { ...item, quantity: newQty } : item));
    });
  };

  // Update item size (immutable state update)
  const handleUpdateSize = (index, newSize) => {
    setBillItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, size: newSize } : item))
    );
  };

  // Update item unit price (immutable state update)
  const handleUpdatePrice = (index, newPrice) => {
    const val = Math.max(0, Number(newPrice) || 0);
    setBillItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, price: val } : item))
    );
  };

  // Remove item
  const handleRemoveItem = (index) => {
    setBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Verify VIP Membership based on Name / Phone combination
  const handleVerifyVipCustomer = async () => {
    if (!customerPhone && !customerName) {
      setVipVerificationMessage('Please enter Customer Name or Mobile Number to verify VIP status.');
      return;
    }

    setIsVerifyingVip(true);
    setVipVerificationMessage('');

    try {
      const res = await fetch('/api/admin/verify-vip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('yuva_token')}`
        },
        body: JSON.stringify({
          name: customerName.trim(),
          phone: customerPhone.trim(),
          email: customerEmail.trim()
        })
      });

      const data = await res.json();
      setIsVerifyingVip(false);

      if (data.success && data.found) {
        if (data.isVip) {
          setIsVipMember(true);
          setVipVerifiedUser(data.user);
          setVipVerificationMessage(`✓ Valid VIP Member: ${data.user.name}`);
          if (data.user.name && (!customerName || customerName === 'Walk-in Customer')) {
            setCustomerName(data.user.name);
          }
          if (data.user.phone && !customerPhone) {
            setCustomerPhone(data.user.phone);
          }
        } else {
          setIsVipMember(false);
          setVipVerifiedUser(null);
          setVipVerificationMessage(`⚠️ Customer "${data.user.name}" found, but VIP membership is not active.`);
        }
      } else {
        setIsVipMember(false);
        setVipVerifiedUser(null);
        setVipVerificationMessage('No registered VIP member found for this Name/Mobile combination.');
      }
    } catch (err) {
      setIsVerifyingVip(false);
      setVipVerificationMessage('Error checking VIP membership status.');
    }
  };

  // Calculations
  const subtotal = billItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItemsCount = billItems.reduce((sum, item) => sum + item.quantity, 0);

  // VIP discount calculation
  const vipDiscountAmount = isVipMember ? Math.round(subtotal * vipDiscountRate) : 0;
  const manualDiscount = Math.max(0, Number(discountAmount) || 0);
  const totalDiscount = vipDiscountAmount + manualDiscount;

  const discountedSubtotal = Math.max(0, subtotal - totalDiscount);
  const taxAmount = Math.round((discountedSubtotal * (Number(taxPercent) || 0)) / 100);
  const grandTotal = Math.round(discountedSubtotal + taxAmount);
  const changeDue = Math.max(0, (Number(cashTendered) || 0) - grandTotal);

  // Complete POS Sale
  const handleCompleteSale = async () => {
    if (billItems.length === 0) {
      setActionError('Please add at least one item to generate a bill.');
      return;
    }

    setIsProcessingOrder(true);
    setActionError('');

    try {
      const res = await fetch('/api/admin/pos-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('yuva_token')}`
        },
        body: JSON.stringify({
          items: billItems.map((item) => ({
            productId: item.productId,
            size: item.size,
            quantity: item.quantity,
            price: isVipMember ? Math.round(item.price * (1 - vipDiscountRate)) : item.price,
            originalPrice: item.price
          })),
          customerName: customerName.trim() || 'Walk-in Customer',
          customerPhone: customerPhone.trim() || 'N/A',
          customerEmail: customerEmail.trim() || '',
          paymentMethod,
          isVip: isVipMember,
          vipDiscountAmount,
          vipDiscountPercent: isVipMember ? vipDiscountPercent : 0,
          discountAmount: manualDiscount,
          taxPercent: Number(taxPercent) || 0,
          notes: `In-Store POS Sale (${paymentMethod})${isVipMember ? ' [VIP Member Discount Applied]' : ''}`
        })
      });

      const data = await res.json();
      setIsProcessingOrder(false);

      if (data.success && data.order) {
        setCompletedOrder(data.order);
        setBillItems([]);
        setDiscountAmount(0);
        setCashTendered('');
        setIsVipMember(false);
        setVipVerifiedUser(null);
        setVipVerificationMessage('');
        fetchSavedBills();
        if (onOrderCompleted) onOrderCompleted();
      } else {
        setActionError(data.message || 'Failed to complete POS order');
      }
    } catch (err) {
      setIsProcessingOrder(false);
      setActionError(err.message || 'Error processing POS order');
    }
  };

  // Dedicated 1-Page POS Thermal Receipt Print Handler
  const handlePrintReceipt = () => {
    const receiptContent = document.getElementById('printable-pos-receipt');
    if (!receiptContent) {
      window.print();
      return;
    }

    let iframe = document.getElementById('print-receipt-iframe');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'print-receipt-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
    }

    const invoiceTitle = completedOrder?.invoiceNumber || completedOrder?.orderNumber || 'POS-Bill';
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice - ${invoiceTitle}</title>
          <style>
            @page {
              size: 80mm auto;
              margin: 2mm 3mm;
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: monospace;
              font-size: 11px;
              line-height: 1.35;
              color: #0f172a;
              background: #fff;
              width: 100%;
              max-width: 74mm;
              margin: 0 auto;
              padding: 4px 2px;
            }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .uppercase { text-transform: uppercase; }
            .font-bold { font-weight: 700; }
            .font-black { font-weight: 900; }
            .font-mono { font-family: monospace; }
            .font-sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
            .tracking-wider { letter-spacing: 0.05em; }
            .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            .grid { display: grid; }
            .grid-cols-12 { grid-template-columns: repeat(12, 1fr); }
            .col-span-6 { grid-column: span 6; }
            .col-span-2 { grid-column: span 2; }
            .border-b { border-bottom: 1px dashed #cbd5e1; }
            .border-b-2 { border-bottom: 2px dashed #94a3b8; }
            .border-t { border-top: 1px dashed #cbd5e1; }
            .border-t-2 { border-top: 2px dashed #0f172a; }
            .pb-1 { padding-bottom: 4px; }
            .pb-2 { padding-bottom: 8px; }
            .pb-3 { padding-bottom: 10px; }
            .pt-1 { padding-top: 4px; }
            .pt-2 { padding-top: 8px; }
            .pt-4 { padding-top: 12px; }
            .py-2 { padding-top: 6px; padding-bottom: 6px; }
            .space-y-1 > * + * { margin-top: 4px; }
            .space-y-1\\.5 > * + * { margin-top: 5px; }
            .space-y-4 > * + * { margin-top: 12px; }
            .text-base { font-size: 13px; font-weight: 900; }
            .text-sm { font-size: 12px; font-weight: 900; }
            .text-xs { font-size: 11px; }
            .text-\\[11px\\] { font-size: 11px; }
            .text-\\[10px\\] { font-size: 10px; }
            .text-\\[9px\\] { font-size: 9px; }
            .text-slate-900 { color: #0f172a; }
            .text-slate-800 { color: #1e293b; }
            .text-slate-700 { color: #334155; }
            .text-slate-600 { color: #475569; }
            .text-slate-500 { color: #64748b; }
            .text-slate-400 { color: #94a3b8; }
            .text-emerald-700 { color: #047857; }
          </style>
        </head>
        <body>
          ${receiptContent.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }, 150);
  };

  // Filtered History by Search Query & Date
  const filteredHistory = savedBills.filter((b) => {
    // 1. Date Filter
    if (historyDateFilter) {
      const billDateUTC = new Date(b.createdAt).toISOString().split('T')[0];
      const billDateLocal = new Date(b.createdAt).toLocaleDateString('en-CA');
      if (billDateUTC !== historyDateFilter && billDateLocal !== historyDateFilter) {
        return false;
      }
    }

    // 2. Text Search Query
    if (!historySearchQuery) return true;
    const q = historySearchQuery.toLowerCase();
    const formattedDate = new Date(b.createdAt).toLocaleDateString('en-IN');
    return (
      b.invoiceNumber?.toLowerCase().includes(q) ||
      b.customerName?.toLowerCase().includes(q) ||
      b.customerPhone?.toLowerCase().includes(q) ||
      b.orderNumber?.toLowerCase().includes(q) ||
      formattedDate.toLowerCase().includes(q)
    );
  });

  const filteredRevenue = filteredHistory.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
  const totalPosRevenue = savedBills.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner / Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-brand-pink/20 text-brand-pink border border-brand-pink/30 flex items-center justify-center shadow-inner">
            <BarcodeIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-400/30">
                POS ACTIVE
              </span>
              <h2 className="text-xl font-bold tracking-tight">In-Store Barcode Billing & POS Counter</h2>
            </div>
            <p className="text-xs text-slate-300">
              Scan barcode to bill, automatically save invoices to database, and print receipts
            </p>
          </div>
        </div>

        {/* View Switcher: Live Counter vs Saved Bills */}
        <div className="flex items-center gap-2 bg-white/10 p-1.5 rounded-2xl border border-white/10">
          <button
            onClick={() => setActivePosView('counter')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activePosView === 'counter'
                ? 'bg-brand-pink text-white shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <BarcodeIcon className="w-3.5 h-3.5" />
            <span>Billing Counter</span>
          </button>

          <button
            onClick={() => {
              setActivePosView('history');
              fetchSavedBills();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activePosView === 'history'
                ? 'bg-brand-pink text-white shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Saved Bills ({savedBills.length})</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{actionError}</span>
        </div>
      )}

      {scanFeedback && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{scanFeedback}</span>
        </div>
      )}

      {/* VIEW 1: ACTIVE BILLING COUNTER */}
      {activePosView === 'counter' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: BARCODE SCANNER & SCANNED ITEMS LIST */}
          <div className="lg:col-span-7 space-y-6">
            {/* Scanner Input Card */}
            <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
              <form onSubmit={handleBarcodeSubmit} className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>Scan Barcode / Enter Product SKU</span>
                  <span className="text-[11px] text-brand-pink font-semibold">Ready for Gun Scanner (Auto Enter)</span>
                </label>

                <div className="relative flex items-center">
                  <div className="absolute left-4 text-slate-400">
                    <BarcodeIcon className="w-5 h-5 text-brand-pink" />
                  </div>
                  <input
                    ref={barcodeInputRef}
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Scan barcode with scanner or type barcode number..."
                    className="w-full pl-12 pr-28 py-3.5 rounded-2xl border-2 border-brand-pink/30 focus:border-brand-pink focus:ring-4 focus:ring-brand-pink/10 text-sm font-mono font-bold tracking-wider text-slate-800 transition outline-none"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 px-4 py-2 rounded-xl bg-brand-pink hover:bg-brand-pink/90 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </form>

              {/* Quick Product Name Search Dropdown */}
              <div className="relative">
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Or search by title / category..."
                    className="w-full text-xs font-medium text-slate-700 border-none bg-slate-50 px-3 py-2 rounded-xl focus:outline-none focus:bg-slate-100"
                  />
                </div>

                {filteredProducts.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
                    {filteredProducts.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          handleAddProductToBill(p);
                          setSearchQuery('');
                        }}
                        className="p-2.5 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={p.images?.[0] || 'https://via.placeholder.com/40'}
                            alt={p.title}
                            className="w-8 h-8 rounded-lg object-cover"
                          />
                          <div>
                            <p className="text-xs font-bold text-slate-800 line-clamp-1">{p.title}</p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              Barcode: {p.barcode || 'N/A'} • SKU: {p.sku}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-900">₹{p.discountPrice || p.price}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Items in Current Bill */}
            <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-brand-pink" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Scanned Items ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
                  </h3>
                </div>
                {billItems.length > 0 && (
                  <button
                    onClick={() => setBillItems([])}
                    className="text-xs font-bold text-rose-500 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear Cart
                  </button>
                )}
              </div>

              {billItems.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <BarcodeIcon className="w-7 h-7" />
                  </div>
                  <p className="text-xs font-bold text-slate-500">Cart is empty. Scan product barcode to begin.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {billItems.map((item, idx) => (
                    <div
                      key={`${item.productId}_${item.size}_${idx}`}
                      className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 line-clamp-1">{item.title}</p>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                            <span>BC: {item.barcode}</span>
                            <span>•</span>
                            <span>SKU: {item.sku}</span>
                          </div>

                          {/* Size Dropdown */}
                          <div className="mt-1 flex items-center gap-2">
                            <label className="text-[10px] font-bold text-slate-500">Size:</label>
                            <select
                              value={item.size}
                              onChange={(e) => handleUpdateSize(idx, e.target.value)}
                              className="text-[11px] font-bold bg-white px-2 py-0.5 rounded-lg border border-slate-200 focus:outline-none"
                            >
                              {item.availableSizes.map((s) => (
                                <option key={s.size} value={s.size}>
                                  {s.size} ({s.stock} left)
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                        {/* Price / Unit */}
                        <div className="text-right">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400">₹</span>
                            <input
                              type="number"
                              min={0}
                              value={item.price}
                              onChange={(e) => handleUpdatePrice(idx, e.target.value)}
                              className="w-16 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-right focus:outline-none"
                            />
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">unit price</span>
                          {isVipMember && (
                            <span className="block text-[10px] font-bold text-amber-700">
                              ₹{Math.round(item.price * (1 - vipDiscountRate))} (VIP)
                            </span>
                          )}
                        </div>

                        {/* Quantity Controls */}
                        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(idx, -1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold text-slate-900">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(idx, 1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Line Subtotal */}
                        <div className="text-right min-w-[65px]">
                          <p className="text-xs font-bold text-slate-900">
                            ₹{(isVipMember ? Math.round(item.price * (1 - vipDiscountRate)) : item.price) * item.quantity}
                          </p>
                          {isVipMember && (
                            <span className="text-[9px] line-through text-slate-400 block">
                              ₹{item.price * item.quantity}
                            </span>
                          )}
                        </div>

                        {/* Remove */}
                        <button
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: BILL SUMMARY, CUSTOMER & PAYMENT CONTROLS */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-6">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <Receipt className="w-4 h-4 text-brand-pink" />
                <h3 className="text-sm font-bold text-slate-800">Bill & Customer Details</h3>
              </div>

              {/* Customer Inputs */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> Customer Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Walk-in Customer"
                    className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-pink"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> Mobile Number for SMS / WhatsApp Bill
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-pink"
                  />
                </div>

                {/* VIP Membership Checkbox & Verification based on Name / Mobile */}
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isVipMember}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIsVipMember(checked);
                          if (checked && (customerName || customerPhone) && !vipVerifiedUser) {
                            handleVerifyVipCustomer();
                          }
                        }}
                        className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                        Valid VIP Member (Apply {vipDiscountPercent}% OFF)
                      </span>
                    </label>

                    {(customerPhone || customerName) && (
                      <button
                        type="button"
                        onClick={handleVerifyVipCustomer}
                        disabled={isVerifyingVip}
                        className="px-2.5 py-1 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-900 font-bold text-[10px] transition flex items-center gap-1"
                      >
                        {isVerifyingVip ? 'Checking...' : 'Check VIP'}
                      </button>
                    )}
                  </div>

                  {vipVerificationMessage && (
                    <p className={`text-[11px] font-semibold ${isVipMember ? 'text-emerald-700' : 'text-amber-800'}`}>
                      {vipVerificationMessage}
                    </p>
                  )}

                  {isVipMember && (
                    <div className="flex items-center justify-between text-[11px] font-bold text-amber-900 pt-1 border-t border-amber-200/60">
                      <span>VIP Member Rate:</span>
                      <span className="text-emerald-700 font-black">Flat {vipDiscountPercent}% OFF Applied to Bill</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Mode Selector */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'Cash', label: 'Cash', icon: IndianRupee },
                    { id: 'UPI / QR', label: 'UPI / QR', icon: Smartphone },
                    { id: 'Card POS', label: 'Card POS', icon: CreditCard },
                    { id: 'Razorpay', label: 'Razorpay PG', icon: Tag }
                  ].map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setPaymentMethod(mode.id)}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                          paymentMethod === mode.id
                            ? 'border-brand-pink bg-brand-pink/5 text-brand-pink shadow-sm'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash Tendered Calculator (if Cash chosen) */}
              {paymentMethod === 'Cash' && (
                <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900">Cash Received from Customer:</span>
                    <div className="flex items-center gap-1 font-bold">
                      <span>₹</span>
                      <input
                        type="number"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        placeholder="0"
                        className="w-20 px-2 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  {Number(cashTendered) > 0 && (
                    <div className="flex items-center justify-between pt-1 border-t border-amber-200 text-amber-900">
                      <span className="font-bold">Change to Return:</span>
                      <span className="text-sm font-black text-emerald-700">₹{changeDue}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Discounts & Tax */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">GST Tax (%)</label>
                  <select
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white focus:outline-none"
                  >
                    <option value={0}>0% (Tax Inclusive / None)</option>
                    <option value={5}>5% GST (Apparel)</option>
                    <option value={12}>12% GST</option>
                    <option value={18}>18% GST (Accessories/Toys)</option>
                  </select>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 pt-3 border-t border-slate-100 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({totalItemsCount} items):</span>
                  <span className="font-bold">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {isVipMember && vipDiscountAmount > 0 && (
                  <div className="flex justify-between text-amber-700 font-bold animate-fadeIn">
                    <span className="flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5 fill-amber-500" /> VIP Discount ({vipDiscountPercent}%):
                    </span>
                    <span>- ₹{vipDiscountAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {manualDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Store Discount:</span>
                    <span>- ₹{manualDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>GST Tax ({taxPercent}%):</span>
                    <span className="font-bold">+ ₹{taxAmount}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-slate-200 text-base font-black text-slate-900">
                  <span>Grand Total:</span>
                  <span className="text-xl text-brand-pink">₹{grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Complete Sale & Generate Bill Button */}
              <button
                disabled={isProcessingOrder || billItems.length === 0}
                onClick={handleCompleteSale}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition disabled:opacity-50"
              >
                {isProcessingOrder ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Saving Bill & Generating Invoice...</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-4 h-4" />
                    <span>Save Bill & Print Receipt (₹{grandTotal})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: SAVED INVOICES & BILLS HISTORY */}
      {activePosView === 'history' && (
        <div className="space-y-6">
          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {historyDateFilter ? 'Filtered Bills' : 'Total POS Bills'}
              </span>
              <p className="text-2xl font-black text-slate-900">{filteredHistory.length}</p>
              <p className="text-[11px] text-emerald-600 font-bold">
                {historyDateFilter ? `For ${historyDateFilter}` : `${savedBills.length} Saved in Database`}
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {historyDateFilter ? 'Filtered POS Revenue' : 'Total POS Revenue'}
              </span>
              <p className="text-2xl font-black text-brand-pink">
                ₹{(historyDateFilter ? filteredRevenue : totalPosRevenue).toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-500 font-bold">
                {historyDateFilter ? `Settlements on ${historyDateFilter}` : 'Cash, UPI & Card Settlements'}
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Store Contact & Default Address</span>
              <p className="text-sm font-bold text-slate-800 truncate">{storeInfo.email}</p>
              <p className="text-[11px] text-slate-500 font-bold truncate">{storeInfo.formattedAddress}</p>
            </div>
          </div>

          {/* Search & Date Filter Controls */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-4 rounded-3xl bg-white border border-slate-100 shadow-sm">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
              {/* Text Search */}
              <div className="relative flex-1 min-w-[200px]">
                <input
                  type="text"
                  value={historySearchQuery}
                  onChange={(e) => setHistorySearchQuery(e.target.value)}
                  placeholder="Search bills by Invoice No, Customer Name, Phone, or Date..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-brand-pink outline-none"
                />
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              </div>

              {/* Date Filter */}
              <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                <div className="relative flex items-center">
                  <Calendar className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="date"
                    max={new Date().toLocaleDateString('en-CA')}
                    value={historyDateFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      const today = new Date().toLocaleDateString('en-CA');
                      if (val && val > today) return;
                      setHistoryDateFilter(val);
                    }}
                    className="pl-9 pr-3 py-2 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 focus:ring-2 focus:ring-brand-pink outline-none cursor-pointer transition"
                    title="Filter Saved Bills by Date (Future dates disabled)"
                  />
                </div>

                {/* Today Quick Filter */}
                <button
                  type="button"
                  onClick={() => setHistoryDateFilter(new Date().toLocaleDateString('en-CA'))}
                  className={`px-3 py-2 rounded-2xl text-xs font-bold transition whitespace-nowrap ${
                    historyDateFilter === new Date().toLocaleDateString('en-CA')
                      ? 'bg-brand-pink text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Today
                </button>

                {/* Clear Date Filter */}
                {historyDateFilter && (
                  <button
                    type="button"
                    onClick={() => setHistoryDateFilter('')}
                    className="px-3 py-2 rounded-2xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold transition flex items-center gap-1 whitespace-nowrap"
                    title="Show All Dates"
                  >
                    <X className="w-3.5 h-3.5" /> Clear Date
                  </button>
                )}
              </div>
            </div>

            <button
              onClick={fetchSavedBills}
              disabled={isLoadingHistory}
              className="px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Bills Table */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Invoice No</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Items</th>
                    <th className="p-4">Payment</th>
                    <th className="p-4">Total Amount</th>
                    <th className="p-4">Date & Time</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {filteredHistory.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/50 transition">
                      <td className="p-4">
                        <span className="font-mono font-bold text-slate-900 block">{bill.invoiceNumber || bill.orderNumber}</span>
                        <span className="text-[10px] text-emerald-600 font-bold uppercase">PAID & DELIVERED</span>
                      </td>

                      <td className="p-4">
                        <p className="font-bold text-slate-900">{bill.customerName}</p>
                        <p className="text-[10px] text-slate-400">{bill.customerPhone || 'N/A'}</p>
                      </td>

                      <td className="p-4">
                        <p className="font-bold text-slate-800">{bill.items?.length || 0} items</p>
                        <p className="text-[10px] text-slate-400 line-clamp-1 max-w-[180px]">
                          {bill.items?.map((it) => `${it.title} (x${it.quantity})`).join(', ')}
                        </p>
                      </td>

                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold">
                          {bill.paymentMethod || 'Cash'}
                        </span>
                      </td>

                      <td className="p-4 font-black text-brand-pink text-sm">
                        ₹{bill.totalAmount?.toLocaleString('en-IN')}
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-1.5 text-slate-800">
                          <Calendar className="w-3.5 h-3.5 text-brand-pink shrink-0" />
                          <span className="font-bold text-slate-900">
                            {new Date(bill.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 pl-5">
                          {new Date(bill.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </td>

                      <td className="p-4 text-right">
                        <button
                          onClick={() => setCompletedOrder(bill)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-brand-pink hover:text-white text-slate-700 font-bold text-xs transition shadow-sm"
                          title="View and Re-print this Saved Bill"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View / Re-Print Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredHistory.length === 0 && (
                <div className="py-16 text-center space-y-3">
                  <Receipt className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs font-bold text-slate-500">No saved POS bills found.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Completed / Selected Invoice Print Receipt Modal */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="p-4 bg-emerald-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                <span className="text-sm font-bold">Saved Bill: {completedOrder.invoiceNumber || completedOrder.orderNumber}</span>
              </div>
              <button
                onClick={() => setCompletedOrder(null)}
                className="p-1 rounded-lg hover:bg-white/20 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thermal / Standard Printable Receipt */}
            <div className="p-6 overflow-y-auto space-y-4 font-mono text-xs bg-white" id="printable-pos-receipt">
              <div className="text-center space-y-1 pb-3 border-b-2 border-dashed border-slate-300">
                <h2 className="text-base font-black tracking-wider text-slate-900 uppercase">{storeInfo.storeName || 'YUVA ATTIRE KIDS STORE'}</h2>
                <p className="text-[10px] text-slate-500 font-sans">{storeInfo.formattedAddress}</p>
                {(storeInfo.phone || storeInfo.email) && (
                  <p className="text-[10px] text-slate-500 font-sans">
                    {[
                      storeInfo.phone ? `Ph: ${storeInfo.phone}` : null,
                      storeInfo.email ? `Email: ${storeInfo.email}` : null
                    ].filter(Boolean).join(' | ')}
                  </p>
                )}
              </div>

              <div className="flex justify-between text-[11px] text-slate-600 pb-2 border-b border-dashed border-slate-200">
                <div>
                  <p><strong>Invoice:</strong> {completedOrder.invoiceNumber || completedOrder.orderNumber}</p>
                  <p><strong>Customer:</strong> {completedOrder.customerName} {completedOrder.isVip ? '★ VIP' : ''}</p>
                  <p><strong>Phone:</strong> {completedOrder.customerPhone || 'N/A'}</p>
                </div>
                <div className="text-right">
                  <p><strong>Date:</strong> {new Date(completedOrder.createdAt).toLocaleDateString()}</p>
                  <p><strong>Time:</strong> {new Date(completedOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  <p><strong>Mode:</strong> {completedOrder.paymentMethod || 'Cash'}</p>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="space-y-1.5 py-2 border-b-2 border-dashed border-slate-300">
                <div className="grid grid-cols-12 text-[10px] font-black uppercase text-slate-400 pb-1">
                  <span className="col-span-6">Item Description</span>
                  <span className="col-span-2 text-center">Size</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-2 text-right">Amt</span>
                </div>

                {completedOrder.items?.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 text-[11px] text-slate-800">
                    <span className="col-span-6 font-bold truncate">{it.title}</span>
                    <span className="col-span-2 text-center text-slate-500">{it.size || 'Std'}</span>
                    <span className="col-span-2 text-center">{it.quantity}</span>
                    <span className="col-span-2 text-right font-bold">₹{it.subtotal || it.price * it.quantity}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1 pt-2 text-right text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{completedOrder.subtotal}</span>
                </div>
                {completedOrder.vipDiscountAmount > 0 && (
                  <div className="flex justify-between text-amber-800 font-bold">
                    <span>VIP Member ({completedOrder.vipDiscountPercent || vipDiscountPercent}% OFF):</span>
                    <span>- ₹{completedOrder.vipDiscountAmount}</span>
                  </div>
                )}
                {completedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Store Discount:</span>
                    <span>- ₹{completedOrder.discount}</span>
                  </div>
                )}
                {completedOrder.tax > 0 && (
                  <div className="flex justify-between">
                    <span>GST Tax ({completedOrder.taxPercent}%):</span>
                    <span>+ ₹{completedOrder.tax}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black pt-1 border-t-2 border-dashed border-slate-800 text-slate-900">
                  <span>NET PAYABLE:</span>
                  <span>₹{completedOrder.totalAmount}</span>
                </div>
              </div>

              <div className="text-center pt-4 space-y-1 border-t border-dashed border-slate-300 text-[10px] text-slate-500">
                <p className="font-bold text-slate-700">Thank you for shopping at Yuva Attire!</p>
                <p>Goods once sold can be exchanged within 7 days with intact price tag & bill.</p>
                <p className="font-mono text-[9px] pt-1">*** END OF BILL ***</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => setCompletedOrder(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition"
              >
                Close
              </button>

              <button
                onClick={handlePrintReceipt}
                className="px-6 py-2.5 rounded-xl bg-brand-pink hover:bg-brand-pink/90 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-brand-pink/25 transition"
              >
                <Printer className="w-4 h-4" />
                <span>Print Bill / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}