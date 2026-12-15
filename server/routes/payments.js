const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { verifyToken, requireAdmin, optionalAuth } = require('../middleware/auth');
const { getVipConfig } = require('../vipConfig');

// Razorpay setup - dynamically reads env or uses configured keys
const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_UCJmr0rfGPjkFl';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || 'kHrByp2YKnQAjnYb8znrd08k';

  let instance = null;
  if (!keyId.includes('DemoKey')) {
    try {
      instance = new Razorpay({
        key_id: keyId,
        key_secret: keySecret
      });
    } catch (e) {
      console.error('Error creating Razorpay instance:', e.message);
    }
  }

  return { instance, keyId, keySecret };
};

// Get Razorpay Public Key for Frontend Checkout Modal
router.get('/key', (req, res) => {
  const { keyId } = getRazorpayClient();
  res.json({
    success: true,
    keyId
  });
});

// Create Razorpay Order
router.post('/create-order', optionalAuth, async (req, res) => {
  const { amount, currency = 'INR', receipt, notes = {} } = req.body;

  if (!amount || Number(amount) <= 0) {
    return res.status(400).json({ success: false, message: 'Valid amount is required' });
  }

  const amountInPaise = Math.round(Number(amount) * 100);
  const orderReceipt = receipt || `rcpt_${uuidv4().slice(0, 10)}`;
  const { instance: razorpayInstance, keyId: currentKeyId } = getRazorpayClient();

  try {
    if (razorpayInstance) {
      const options = {
        amount: amountInPaise,
        currency,
        receipt: orderReceipt,
        notes
      };
      const rzpOrder = await razorpayInstance.orders.create(options);
      console.log('Razorpay live order created successfully:', rzpOrder.id, 'Amount (paise):', amountInPaise);
      return res.json({
        success: true,
        order: rzpOrder,
        keyId: currentKeyId
      });
    }

    // Sandbox / Test fallback order
    const mockRzpOrder = {
      id: `order_rzp_${uuidv4().slice(0, 12)}`,
      entity: 'order',
      amount: amountInPaise,
      amount_paid: 0,
      amount_due: amountInPaise,
      currency,
      receipt: orderReceipt,
      status: 'created',
      attempts: 0,
      notes,
      created_at: Math.floor(Date.now() / 1000)
    };

    res.json({
      success: true,
      order: mockRzpOrder,
      keyId: RAZORPAY_KEY_ID,
      isSandbox: true
    });
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    res.status(500).json({ success: false, message: 'Failed to create payment order', error: error.message });
  }
});

// Verify Payment Signature & Process Order / VIP Membership (Supports /verify and /verify-payment)
const handleVerifyPayment = (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId,
    type = 'ORDER', // 'ORDER' or 'VIP_MEMBERSHIP'
    amount,
    customerName,
    customerEmail,
    paymentMethod = 'Razorpay Card/UPI'
  } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id) {
    return res.status(400).json({ success: false, message: 'Missing payment verification credentials' });
  }

  // Signature verification
  let isSignatureValid = true;
  const isMockSignature = typeof razorpay_signature === 'string' && (
    razorpay_signature.startsWith('sig_') ||
    razorpay_signature === 'sandbox_verified' ||
    razorpay_order_id.startsWith('order_rzp_')
  );

  const { instance: razorpayInstance, keySecret: currentKeySecret } = getRazorpayClient();

  // Validate strict HMAC signature only for real Razorpay SDK responses
  if (razorpayInstance && razorpay_signature && !isMockSignature) {
    const generatedSignature = crypto
      .createHmac('sha256', currentKeySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    isSignatureValid = generatedSignature === razorpay_signature;
  }

  if (!isSignatureValid) {
    return res.status(400).json({ success: false, message: 'Invalid payment signature' });
  }

  // Record Transaction in Payments table for backend tracking
  const transaction = {
    id: `pay_tx_${uuidv4().slice(0, 8)}`,
    transactionId: `TXN_YUV_${Math.floor(100000 + Math.random() * 900000)}`,
    orderId: orderId || null,
    userId: req.user?.id || null,
    customerName: customerName || req.user?.name || 'Customer',
    customerEmail: customerEmail || req.user?.email || 'guest@yuvaattire.com',
    amount: Number(amount) || 0,
    currency: 'INR',
    method: paymentMethod,
    status: 'SUCCESS',
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature || 'sandbox_verified',
    type,
    createdAt: new Date().toISOString()
  };

  db.insert('payments', transaction);

  // If order verification, update order payment status
  if (orderId && type === 'ORDER') {
    db.updateById('orders', orderId, {
      paymentStatus: 'PAID',
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      orderStatus: 'PROCESSING'
    });
  }

  // If VIP subscription, activate VIP status for user
  if (type === 'VIP_MEMBERSHIP' && req.user?.id) {
    // Price, duration & plan name come from the admin's VIP Club Settings, not from the client
    const vipConfig = getVipConfig();
    const vipExpiry = new Date(Date.now() + (vipConfig.durationDays || 365) * 24 * 60 * 60 * 1000).toISOString();
    db.updateById('users', req.user.id, {
      isVip: true,
      vipExpiry
    });

    const vipRecord = {
      id: `vip_${uuidv4().slice(0, 8)}`,
      userId: req.user.id,
      userName: customerName || req.user.name,
      userEmail: customerEmail || req.user.email,
      phone: req.user.phone || '',
      amount: vipConfig.price,
      discountPercentage: vipConfig.discountPercentage,
      plan: vipConfig.durationLabel || `${vipConfig.durationDays} Days VIP`,
      startDate: new Date().toISOString(),
      endDate: vipExpiry,
      razorpayPaymentId: razorpay_payment_id,
      status: 'ACTIVE',
      totalSavings: 0,
      createdAt: new Date().toISOString()
    };
    db.insert('vipMemberships', vipRecord);
  }

  res.json({
    success: true,
    message: 'Payment verified and recorded successfully',
    transaction
  });
};

router.post('/verify', optionalAuth, handleVerifyPayment);
router.post('/verify-payment', optionalAuth, handleVerifyPayment);

// GET Payment Transactions / Tracking (Admin: all, User: their own)
router.get('/transactions', verifyToken, (req, res) => {
  let transactions = [];
  if (req.user.role === 'admin') {
    transactions = db.find('payments');
  } else {
    transactions = db.find('payments', (p) => p.userId === req.user.id);
  }

  // Sort newest first
  transactions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({
    success: true,
    total: transactions.length,
    transactions
  });
});

module.exports = router;