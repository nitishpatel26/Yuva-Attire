import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, ExternalLink, X, AlertCircle } from 'lucide-react';
import { useVip } from '../../context/VipContext';

export default function RazorpayModal({
  isOpen,
  onClose,
  amount,
  orderData,
  type = 'ORDER', // 'ORDER' | 'VIP_MEMBERSHIP'
  onSuccess,
  onFailure
}) {
  const { vipDurationLabel } = useVip();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Automatically trigger Razorpay standard checkout popup as soon as modal is opened
  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      handleLaunchOfficialRazorpay();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLaunchOfficialRazorpay = async () => {
    setIsProcessing(true);
    setErrorMessage('');

    try {
      // 1. Create order on backend (calls Razorpay orders API)
      const res = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('yuva_token')
            ? { Authorization: `Bearer ${localStorage.getItem('yuva_token')}` }
            : {})
        },
        body: JSON.stringify({
          amount,
          currency: 'INR',
          receipt: `rcpt_${Date.now()}`,
          notes: {
            type,
            customerName: orderData?.customerName || 'Customer',
            customerEmail: orderData?.customerEmail || 'customer@example.com'
          }
        })
      });

      const data = await res.json();
      if (!data.success || !data.order) {
        throw new Error(data.message || 'Failed to create payment order on Razorpay');
      }

      // 2. Launch official Razorpay Checkout popup
      if (typeof window !== 'undefined' && window.Razorpay) {
        const options = {
          key: data.keyId,
          amount: data.order.amount,
          currency: data.order.currency || 'INR',
          name: 'Yuva Attire',
          description: type === 'VIP_MEMBERSHIP' ? `VIP Club (${vipDurationLabel})` : 'Kids Apparel & Footwear Order',
          order_id: data.order.id,
          prefill: {
            name: orderData?.customerName || '',
            email: orderData?.customerEmail || '',
            contact: orderData?.customerPhone || ''
          },
          theme: {
            color: '#2563EB'
          },
          handler: async function (response) {
            try {
              // 3. Verify payment signature on backend
              const verifyRes = await fetch('/api/payment/verify', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(localStorage.getItem('yuva_token')
                    ? { Authorization: `Bearer ${localStorage.getItem('yuva_token')}` }
                    : {})
                },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  orderId: orderData?.orderId || null,
                  type,
                  amount,
                  customerName: orderData?.customerName || 'Yuva Attire Customer',
                  customerEmail: orderData?.customerEmail || 'customer@example.com',
                  paymentMethod: 'Razorpay Gateway'
                })
              });

              const verifyData = await verifyRes.json();
              setIsProcessing(false);
              if (verifyData.success) {
                onSuccess({
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature,
                  transaction: verifyData.transaction
                });
                onClose();
              } else {
                setErrorMessage(verifyData.message || 'Payment verification failed');
                onFailure(verifyData.message || 'Payment verification failed');
              }
            } catch (err) {
              setIsProcessing(false);
              setErrorMessage(err.message || 'Verification error');
              onFailure(err.message || 'Verification error');
            }
          },
          modal: {
            ondismiss: function () {
              setIsProcessing(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (resp) {
          setIsProcessing(false);
          const failMsg = resp.error?.description || 'Payment was declined or cancelled';
          setErrorMessage(failMsg);
          onFailure(failMsg);
        });
        rzp.open();
        setIsProcessing(false);
        return;
      }

      throw new Error('Razorpay SDK failed to load. Please check your internet connection.');
    } catch (err) {
      setIsProcessing(false);
      setErrorMessage(err.message || 'Unable to open Razorpay payment gateway');
      onFailure(err.message || 'Payment error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-100">
        {/* Header - Official Razorpay Gateway Style */}
        <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-md">
              <span className="font-display font-bold text-blue-700 text-xl tracking-tighter">R</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-wide text-xs uppercase text-blue-200">Razorpay Secure Gateway</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-400/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> LIVE
                </span>
              </div>
              <h3 className="text-xl font-bold tracking-tight">Yuva Attire Official Checkout</h3>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/15 flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wider text-blue-200">
              {type === 'VIP_MEMBERSHIP' ? `VIP Club (${vipDurationLabel})` : 'Total Payable Amount'}
            </span>
            <div className="text-2xl font-bold tracking-tight text-white flex items-center gap-1">
              <span>₹{Number(amount).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Content Box */}
        <div className="p-6 text-center space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-slate-600 text-xs space-y-2">
            <p className="font-semibold text-slate-800 text-sm">
              Connecting to Razorpay Standard Checkout...
            </p>
            <p className="text-[12px] text-slate-500 leading-relaxed">
              Razorpay official payment gateway will open on your screen with dynamic <strong>UPI QR Code</strong>, <strong>Google Pay / PhonePe</strong>, <strong>Credit & Debit Cards</strong>, and <strong>Netbanking</strong>.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 space-y-2.5">
            <button
              disabled={isProcessing}
              onClick={handleLaunchOfficialRazorpay}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 transition disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Opening Razorpay Gateway...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Open Razorpay Payment Popup</span>
                  <ExternalLink className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition"
            >
              Cancel Payment
            </button>
          </div>

          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-slate-400 border-t border-slate-100">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>256-bit Bank-Grade SSL Encryption | Powered by Razorpay</span>
          </div>
        </div>
      </div>
    </div>
  );
}