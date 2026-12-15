const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { getMenuConfig } = require('../menuConfig');
const { getVipConfig } = require('../vipConfig');

// Get Comprehensive Admin Dashboard Overview Stats
router.get('/dashboard', requireAdmin, (req, res) => {
  const products = db.find('products');
  const orders = db.find('orders');
  const payments = db.find('payments');
  const vipMemberships = db.find('vipMemberships');
  const users = db.find('users');
  const reviews = db.find('reviews');

  // Revenue calculations
  const orderRevenue = orders
    .filter((o) => o.paymentStatus === 'PAID')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const vipRevenue = vipMemberships.reduce((sum, v) => sum + (v.amount || 1000), 0);
  const totalRevenue = Math.round(orderRevenue + vipRevenue);

  // Inventory analytics
  const soldOutProducts = products.filter((p) => p.isSoldOut || p.totalStock === 0);
  const lowStockProducts = products.filter((p) => !p.isSoldOut && p.totalStock > 0 && p.totalStock <= 10);

  // Orders status distribution
  const orderStatusCounts = {
    PLACED: orders.filter((o) => o.orderStatus === 'PLACED').length,
    PROCESSING: orders.filter((o) => o.orderStatus === 'PROCESSING').length,
    SHIPPED: orders.filter((o) => o.orderStatus === 'SHIPPED').length,
    DELIVERED: orders.filter((o) => o.orderStatus === 'DELIVERED').length,
    CANCELLED: orders.filter((o) => o.orderStatus === 'CANCELLED').length
  };

  // Category distribution
  const categoryStats = {};
  getMenuConfig().categories.forEach((c) => {
    categoryStats[c.id] = products.filter((p) => p.category === c.id).length;
  });

  // Recent 5 orders
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  // Recent 5 transactions
  const recentPayments = [...payments]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  res.json({
    success: true,
    kpis: {
      totalRevenue,
      orderRevenue: Math.round(orderRevenue),
      vipRevenue,
      totalOrders: orders.length,
      paidOrders: orders.filter((o) => o.paymentStatus === 'PAID').length,
      totalProducts: products.length,
      soldOutCount: soldOutProducts.length,
      lowStockCount: lowStockProducts.length,
      activeVipMembers: vipMemberships.filter((v) => v.status === 'ACTIVE').length,
      totalCustomers: users.filter((u) => u.role === 'customer').length,
      totalReviews: reviews.length,
      pendingReviews: reviews.filter((r) => r.status === 'PENDING').length
    },
    inventoryAlerts: {
      soldOutProducts: soldOutProducts.map((p) => ({
        id: p.id,
        title: p.title,
        sku: p.sku,
        category: p.category,
        totalStock: p.totalStock
      })),
      lowStockProducts: lowStockProducts.map((p) => ({
        id: p.id,
        title: p.title,
        sku: p.sku,
        category: p.category,
        totalStock: p.totalStock,
        sizes: p.sizes
      }))
    },
    orderStatusCounts,
    categoryStats,
    recentOrders,
    recentPayments
  });
});

// ADMIN: GET All Reviews with status & search filters
router.get('/reviews', requireAdmin, (req, res) => {
  let reviews = db.find('reviews');
  const { status, search } = req.query;

  if (status && status !== 'ALL') {
    reviews = reviews.filter((r) => (r.status || 'APPROVED').toUpperCase() === status.toUpperCase());
  }

  if (search) {
    const q = search.toLowerCase();
    reviews = reviews.filter(
      (r) =>
        r.productTitle?.toLowerCase().includes(q) ||
        r.userName?.toLowerCase().includes(q) ||
        r.comment?.toLowerCase().includes(q) ||
        r.title?.toLowerCase().includes(q)
    );
  }

  // Attach fresh product details
  const enrichedReviews = reviews.map((r) => {
    const prod = db.findById('products', r.productId);
    return {
      ...r,
      productTitle: prod?.title || r.productTitle,
      productImage: prod?.images?.[0] || r.productImage,
      productSku: prod?.sku || ''
    };
  });

  enrichedReviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({
    success: true,
    total: enrichedReviews.length,
    reviews: enrichedReviews
  });
});

// ADMIN: Update Review Status (APPROVE, REJECT, PENDING)
router.patch('/reviews/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  const review = db.findById('reviews', req.params.id);

  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  const updatedReview = db.updateById('reviews', req.params.id, {
    status: status.toUpperCase()
  });

  // Recalculate product rating & count based on approved reviews only
  const productId = review.productId;
  const approvedReviews = db.find(
    'reviews',
    (r) => r.productId === productId && (r.status === 'APPROVED' || !r.status)
  );

  const totalReviews = approvedReviews.length;
  const avgRating = totalReviews > 0
    ? Number((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1))
    : 5.0;

  db.updateById('products', productId, {
    rating: avgRating,
    reviewsCount: totalReviews
  });

  res.json({
    success: true,
    message: `Review status updated to ${status}`,
    review: updatedReview,
    productRating: avgRating,
    productReviewsCount: totalReviews
  });
});

// ADMIN: Delete Review
router.delete('/reviews/:id', requireAdmin, (req, res) => {
  const review = db.findById('reviews', req.params.id);
  if (!review) {
    return res.status(404).json({ success: false, message: 'Review not found' });
  }

  const productId = review.productId;
  db.deleteById('reviews', req.params.id);

  // Recalculate product rating & count
  const approvedReviews = db.find(
    'reviews',
    (r) => r.productId === productId && (r.status === 'APPROVED' || !r.status)
  );

  const totalReviews = approvedReviews.length;
  const avgRating = totalReviews > 0
    ? Number((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1))
    : 5.0;

  db.updateById('products', productId, {
    rating: avgRating,
    reviewsCount: totalReviews
  });

  res.json({
    success: true,
    message: 'Review deleted successfully',
    productRating: avgRating,
    productReviewsCount: totalReviews
  });
});

// ADMIN: GET All Registered Users with order statistics and VIP status
router.get('/users', requireAdmin, (req, res) => {
  const users = db.find('users');
  const orders = db.find('orders');
  const vipMemberships = db.find('vipMemberships');

  const enrichedUsers = users.map((u) => {
    const userOrders = orders.filter((o) => o.userId === u.id);
    const totalSpent = userOrders
      .filter((o) => o.paymentStatus === 'PAID')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const userVipMembership = vipMemberships.find((v) => v.userId === u.id && v.status === 'ACTIVE');

    let isVip = Boolean(u.isVip);
    if (u.isVip && u.vipExpiry && new Date(u.vipExpiry) < new Date()) {
      isVip = false;
    }

    const { password: _, ...cleanUser } = u;
    return {
      ...cleanUser,
      isVip,
      totalOrders: userOrders.length,
      totalSpent: Math.round(totalSpent),
      vipMembership: userVipMembership || null
    };
  });

  enrichedUsers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({
    success: true,
    total: enrichedUsers.length,
    users: enrichedUsers
  });
});

// ADMIN: Verify if a customer is a valid VIP member by Name, Phone or Email combination
router.post('/verify-vip', requireAdmin, (req, res) => {
  const { name = '', phone = '', email = '' } = req.body;
  const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  const cleanName = (name || '').trim().toLowerCase();
  const cleanEmail = (email || '').trim().toLowerCase();

  if (!cleanPhone && !cleanName && !cleanEmail) {
    return res.status(400).json({ success: false, message: 'Please provide customer name or mobile number' });
  }

  const allUsers = db.find('users');
  const matchedUser = allUsers.find((u) => {
    const uPhone = (u.phone || u.addresses?.find((a) => a.phone)?.phone || '').replace(/[^0-9]/g, '');
    const uName = (u.name || '').trim().toLowerCase();
    const uEmail = (u.email || '').trim().toLowerCase();

    const phoneMatches = cleanPhone.length >= 7 && (uPhone.includes(cleanPhone) || cleanPhone.includes(uPhone));
    const nameMatches = cleanName.length >= 2 && (uName.includes(cleanName) || cleanName.includes(uName));
    const emailMatches = cleanEmail.length >= 4 && uEmail === cleanEmail;

    if (cleanPhone && cleanName) {
      return phoneMatches || (nameMatches && u.isVip);
    }
    if (cleanPhone) return phoneMatches;
    if (cleanName) return nameMatches;
    if (cleanEmail) return emailMatches;
    return false;
  });

  if (matchedUser) {
    let isValidVip = Boolean(matchedUser.isVip);
    if (matchedUser.isVip && matchedUser.vipExpiry && new Date(matchedUser.vipExpiry) < new Date()) {
      isValidVip = false;
    }

    return res.json({
      success: true,
      found: true,
      isVip: isValidVip,
      user: {
        id: matchedUser.id,
        name: matchedUser.name,
        phone: matchedUser.phone || '',
        email: matchedUser.email || '',
        isVip: isValidVip,
        vipExpiry: matchedUser.vipExpiry
      },
      message: isValidVip
        ? `Verified VIP Member: ${matchedUser.name} (${matchedUser.vipExpiry ? `Valid till ${new Date(matchedUser.vipExpiry).toLocaleDateString()}` : 'Active'})`
        : `Customer ${matchedUser.name} found, but VIP membership is inactive.`
    });
  }

  res.json({
    success: true,
    found: false,
    isVip: false,
    message: 'No registered VIP member found for this Name/Mobile combination.'
  });
});

// ADMIN: Update a user's details and saved addresses (role, password and VIP are not changed here)
router.put('/users/:id', requireAdmin, (req, res) => {
  const user = db.findById('users', req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const { name, email, phone, addresses } = req.body;
  const updates = {};

  if (name !== undefined) {
    if (!String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    }
    updates.name = String(name).trim();
  }

  if (email !== undefined) {
    const cleanEmail = String(email).toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (cleanEmail !== user.email.toLowerCase()) {
      // The admin login comes from ADMIN_EMAIL in the environment, so that email must stay in sync with it
      if (user.role === 'admin') {
        return res.status(400).json({ success: false, message: 'The admin email is set by ADMIN_EMAIL and cannot be changed here.' });
      }
      if (db.findOne('users', (u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Another account already uses this email.' });
      }
      updates.email = cleanEmail;
    }
  }

  if (phone !== undefined) {
    updates.phone = String(phone).trim();
  }

  if (addresses !== undefined) {
    if (!Array.isArray(addresses)) {
      return res.status(400).json({ success: false, message: 'Addresses must be a list.' });
    }

    const cleanAddresses = [];
    for (const [i, a] of addresses.entries()) {
      const label = `Address ${i + 1}`;
      const street = String(a.street || '').trim();
      const city = String(a.city || '').trim();
      const state = String(a.state || '').trim();
      const pincode = String(a.pincode || '').trim();

      if (!street || !city || !state) {
        return res.status(400).json({ success: false, message: `${label}: street, city and state are required.` });
      }
      if (!/^\d{6}$/.test(pincode)) {
        return res.status(400).json({ success: false, message: `${label}: pincode must be 6 digits.` });
      }

      cleanAddresses.push({
        id: a.id || `addr_${uuidv4().slice(0, 6)}`,
        name: String(a.name || '').trim() || updates.name || user.name,
        street,
        city,
        state,
        pincode,
        phone: String(a.phone || '').trim() || updates.phone || user.phone || '',
        isDefault: Boolean(a.isDefault)
      });
    }

    // Exactly one default address when any address exists
    if (cleanAddresses.length > 0) {
      const defaultIndex = Math.max(0, cleanAddresses.findIndex((a) => a.isDefault));
      cleanAddresses.forEach((a, i) => { a.isDefault = i === defaultIndex; });
    }
    updates.addresses = cleanAddresses;
  }

  const updated = db.updateById('users', user.id, updates);
  const { password: _, ...cleanUser } = updated;

  res.json({ success: true, message: `${updated.name}'s details updated successfully`, user: cleanUser });
});

// ADMIN: Toggle / Grant or Revoke VIP status for any user
router.patch('/users/:id/vip', requireAdmin, (req, res) => {
  const userId = req.params.id;
  const user = db.findById('users', userId);

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const { isVip, durationDays, customExpiry, notes } = req.body;
  const days = Number(durationDays) || 365;

  let newVipExpiry = null;
  if (isVip) {
    if (customExpiry) {
      newVipExpiry = new Date(customExpiry).toISOString();
    } else {
      newVipExpiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  // Update user record
  const updatedUser = db.updateById('users', userId, {
    isVip: Boolean(isVip),
    vipExpiry: newVipExpiry
  });

  // If granted VIP, insert/update membership record
  if (isVip) {
    const existingMembership = db.findOne('vipMemberships', (m) => m.userId === userId);
    if (existingMembership) {
      db.updateById('vipMemberships', existingMembership.id, {
        status: 'ACTIVE',
        endDate: newVipExpiry,
        plan: `Admin Granted (${days} Days)`,
        updatedAt: new Date().toISOString()
      });
    } else {
      const vipConfig = getVipConfig();
      db.insert('vipMemberships', {
        id: `vip_${uuidv4().slice(0, 8)}`,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        phone: user.phone || '',
        amount: 0,
        discountPercentage: vipConfig.discountPercentage || 15,
        plan: notes || `Admin Special Grant (${days} Days)`,
        startDate: new Date().toISOString(),
        endDate: newVipExpiry,
        razorpayPaymentId: 'admin_complimentary_grant',
        status: 'ACTIVE',
        totalSavings: 0,
        createdAt: new Date().toISOString()
      });
    }
  } else {
    // If revoked
    const existingMembership = db.findOne('vipMemberships', (m) => m.userId === userId && m.status === 'ACTIVE');
    if (existingMembership) {
      db.updateById('vipMemberships', existingMembership.id, {
        status: 'CANCELLED',
        updatedAt: new Date().toISOString()
      });
    }
  }

  const { password: _, ...cleanUser } = updatedUser;
  res.json({
    success: true,
    message: isVip
      ? `VIP status successfully granted to ${user.name} until ${new Date(newVipExpiry).toLocaleDateString()}`
      : `VIP status revoked for ${user.name}`,
    user: cleanUser
  });
});

// ADMIN: POS / Barcode In-Store Bill Generation & Order Completion
router.post('/pos-order', requireAdmin, (req, res) => {
  const {
    items,
    customerName = 'Walk-in Customer',
    customerPhone = '',
    customerEmail = '',
    paymentMethod = 'Cash',
    discountAmount = 0,
    taxPercent = 0,
    isVip = false,
    vipDiscountAmount = 0,
    vipDiscountPercent = 0,
    notes = ''
  } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one item is required to generate bill' });
  }

  let subtotal = 0;
  const processedItems = [];

  for (const item of items) {
    const product = db.findById('products', item.productId);
    if (!product) {
      return res.status(400).json({ success: false, message: `Product not found (ID: ${item.productId})` });
    }

    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = item.price !== undefined ? Number(item.price) : (product.discountPrice || product.price);
    const itemTotal = unitPrice * qty;
    subtotal += itemTotal;

    // Deduct stock for the specific size
    const chosenSize = item.size || 'Standard';
    if (Array.isArray(product.sizes)) {
      const sizeObj = product.sizes.find((s) => s.size === chosenSize) || product.sizes[0];
      if (sizeObj) {
        sizeObj.stock = Math.max(0, (sizeObj.stock || 0) - qty);
      }
      const updatedTotalStock = product.sizes.reduce((sum, s) => sum + (s.stock || 0), 0);
      db.updateById('products', product.id, {
        sizes: product.sizes,
        totalStock: updatedTotalStock,
        isSoldOut: updatedTotalStock === 0
      });
    }

    processedItems.push({
      productId: product.id,
      title: product.title,
      price: unitPrice,
      originalPrice: product.price,
      quantity: qty,
      size: chosenSize,
      barcode: product.barcode || '',
      sku: product.sku || '',
      image: product.images?.[0] || '',
      subtotal: itemTotal
    });
  }

  const numDiscount = Math.max(0, Number(discountAmount) || 0);
  const discountedSubtotal = Math.max(0, subtotal - numDiscount);
  const taxAmount = Math.round((discountedSubtotal * (Number(taxPercent) || 0)) / 100);
  const totalAmount = Math.round(discountedSubtotal + taxAmount);

  const invoiceNumber = `INV-POS-${Math.floor(100000 + Math.random() * 900000)}`;
  const orderId = `ord_pos_${uuidv4().slice(0, 8)}`;

  const newOrder = {
    id: orderId,
    orderNumber: `ORD-POS-${Math.floor(10000 + Math.random() * 90000)}`,
    invoiceNumber,
    source: 'POS_BILLING',
    userId: null,
    customerName,
    customerEmail: customerEmail || 'store@yuvaattire.com',
    customerPhone: customerPhone || 'N/A',
    items: processedItems,
    subtotal,
    discount: numDiscount,
    tax: taxAmount,
    taxPercent: Number(taxPercent) || 0,
    shippingFee: 0,
    totalAmount,
    paymentMethod,
    isVip: Boolean(isVip),
    vipDiscountAmount: Number(vipDiscountAmount) || 0,
    vipDiscountPercent: Number(vipDiscountPercent) || 0,
    paymentStatus: 'PAID',
    orderStatus: 'DELIVERED',
    notes,
    shippingAddress: {
      name: customerName,
      street: 'In-Store POS Counter',
      city: 'Store Counter',
      state: 'Store',
      pincode: '000000',
      phone: customerPhone || 'N/A'
    },
    createdAt: new Date().toISOString()
  };

  db.insert('orders', newOrder);

  // Record payment transaction
  const transaction = {
    id: `pay_tx_${uuidv4().slice(0, 8)}`,
    transactionId: `TXN_POS_${Math.floor(100000 + Math.random() * 900000)}`,
    orderId: newOrder.id,
    userId: null,
    customerName,
    customerEmail: customerEmail || 'store@yuvaattire.com',
    amount: totalAmount,
    currency: 'INR',
    method: paymentMethod,
    status: 'SUCCESS',
    type: 'POS_ORDER',
    createdAt: new Date().toISOString()
  };

  db.insert('payments', transaction);

  res.status(201).json({
    success: true,
    message: 'POS bill generated successfully',
    order: newOrder,
    transaction
  });
});

// ADMIN: Trigger Manual Database Backup Snapshot (Supports both GET and POST)
const handleCreateBackup = (req, res) => {
  try {
    db.createDailyBackup();
    const todayStr = new Date().toISOString().split('T')[0];
    res.json({
      success: true,
      message: `Daily database backup snapshot saved successfully as database-${todayStr}.json`
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create backup', error: err.message });
  }
};

router.get('/backup/create', requireAdmin, handleCreateBackup);
router.post('/backup/create', requireAdmin, handleCreateBackup);

// ADMIN: Download Database Backup File (.json)
router.get('/backup/download', requireAdmin, (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const dataString = JSON.stringify(db.data, null, 2);

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=yuva-attire-backup-${todayStr}.json`);
    res.send(dataString);
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to export database backup', error: err.message });
  }
});

module.exports = router;