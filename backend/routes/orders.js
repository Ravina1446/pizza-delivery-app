const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Order = require('../models/Order');
const Ingredient = require('../models/Ingredient');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { sendLowStockAlert } = require('../services/emailService');

// Initialize Razorpay if keys are available
let razorpayInstance = null;
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  try {
    razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
    console.log('Razorpay: Initialized with key', process.env.RAZORPAY_KEY_ID);
  } catch (error) {
    console.error('Failed to initialize Razorpay:', error.message);
  }
} else {
  console.log('Razorpay: Keys not set. Running in MOCK checkout mode.');
}

// Helper to check and validate stock for a custom pizza (Mongoose Mode)
const validateCustomPizzaStockDB = async (customDetails) => {
  const { base, sauce, cheese, veggies = [], meats = [] } = customDetails;
  const ingredientsToCheck = [];

  if (base) ingredientsToCheck.push({ name: base, type: 'base' });
  if (sauce) ingredientsToCheck.push({ name: sauce, type: 'sauce' });
  if (cheese) ingredientsToCheck.push({ name: cheese, type: 'cheese' });
  
  veggies.forEach(veg => ingredientsToCheck.push({ name: veg, type: 'veggie' }));
  meats.forEach(meat => ingredientsToCheck.push({ name: meat, type: 'meat' }));

  const outOfStock = [];
  const validIngredients = [];

  for (const item of ingredientsToCheck) {
    const ing = await Ingredient.findOne({ name: item.name, type: item.type });
    if (!ing || ing.stock <= 0) {
      outOfStock.push(item.name);
    } else {
      validIngredients.push(ing);
    }
  }

  return { isValid: outOfStock.length === 0, outOfStock, validIngredients };
};

// Helper to check and validate stock for a custom pizza (Mock DB Mode)
const validateCustomPizzaStockMock = (customDetails) => {
  const { base, sauce, cheese, veggies = [], meats = [] } = customDetails;
  const ingredientsToCheck = [];

  if (base) ingredientsToCheck.push({ name: base, type: 'base' });
  if (sauce) ingredientsToCheck.push({ name: sauce, type: 'sauce' });
  if (cheese) ingredientsToCheck.push({ name: cheese, type: 'cheese' });
  
  veggies.forEach(veg => ingredientsToCheck.push({ name: veg, type: 'veggie' }));
  meats.forEach(meat => ingredientsToCheck.push({ name: meat, type: 'meat' }));

  const outOfStock = [];
  const validIngredients = [];

  for (const item of ingredientsToCheck) {
    const ing = global.mockIngredients.find(i => i.name === item.name && i.type === item.type);
    if (!ing || ing.stock <= 0) {
      outOfStock.push(item.name);
    } else {
      validIngredients.push(ing);
    }
  }

  return { isValid: outOfStock.length === 0, outOfStock, validIngredients };
};

// @route   POST api/orders/create-payment-order
router.post('/create-payment-order', verifyToken, async (req, res) => {
  const { pizzaName, isCustom, customDetails, price } = req.body;

  if (global.useMockDB) {
    if (isCustom) {
      const stockCheck = validateCustomPizzaStockMock(customDetails);
      if (!stockCheck.isValid) {
        return res.status(400).json({ 
          message: `Some ingredients are out of stock: ${stockCheck.outOfStock.join(', ')}` 
        });
      }
    }

    const finalAmount = Math.round(price * 100);
    const mockOrderId = `order_mock_${Math.random().toString(36).substring(2, 15)}`;
    return res.json({
      isMock: true,
      razorpayOrderId: mockOrderId,
      amount: finalAmount,
      currency: 'INR'
    });
  }

  // MongoDB path
  try {
    if (isCustom) {
      const stockCheck = await validateCustomPizzaStockDB(customDetails);
      if (!stockCheck.isValid) {
        return res.status(400).json({ 
          message: `Some ingredients are out of stock: ${stockCheck.outOfStock.join(', ')}` 
        });
      }
    }

    const finalAmount = Math.round(price * 100);

    if (razorpayInstance) {
      const options = {
        amount: finalAmount,
        currency: 'INR',
        receipt: `receipt_${Date.now()}`
      };

      razorpayInstance.orders.create(options, (err, order) => {
        if (err) {
          console.error('Razorpay Error:', err);
          return res.status(500).json({ message: 'Razorpay order creation failed', error: err });
        }
        res.json({
          isMock: false,
          razorpayOrderId: order.id,
          amount: order.amount,
          currency: order.currency
        });
      });
    } else {
      const mockOrderId = `order_mock_${Math.random().toString(36).substring(2, 15)}`;
      res.json({
        isMock: true,
        razorpayOrderId: mockOrderId,
        amount: finalAmount,
        currency: 'INR'
      });
    }
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/orders/verify-payment
router.post('/verify-payment', verifyToken, async (req, res) => {
  const { 
    razorpayOrderId, 
    razorpayPaymentId, 
    razorpaySignature, 
    pizzaName, 
    isCustom, 
    customDetails, 
    price,
    isMock
  } = req.body;

  if (global.useMockDB) {
    // Validate stock and collect items to deduct
    let ingredientsToDeduct = [];
    if (isCustom) {
      const stockCheck = validateCustomPizzaStockMock(customDetails);
      if (!stockCheck.isValid) {
        return res.status(400).json({ 
          message: `Items became unavailable: ${stockCheck.outOfStock.join(', ')}` 
        });
      }
      ingredientsToDeduct = stockCheck.validIngredients;
    } else {
      // Predefined pizza stock deduction in mock db
      const base = global.mockIngredients.find(i => i.type === 'base');
      const sauce = global.mockIngredients.find(i => i.type === 'sauce');
      const cheese = global.mockIngredients.find(i => i.type === 'cheese');
      
      if (base && base.stock > 0) ingredientsToDeduct.push(base);
      if (sauce && sauce.stock > 0) ingredientsToDeduct.push(sauce);
      if (cheese && cheese.stock > 0) ingredientsToDeduct.push(cheese);
    }

    // Deduct stock
    const lowStockAlerts = [];
    ingredientsToDeduct.forEach(ing => {
      ing.stock = Math.max(0, ing.stock - 1);
      if (ing.stock < ing.threshold) {
        lowStockAlerts.push(ing);
      }
    });

    // Create mock order
    const newOrder = {
      _id: `mock_ord_${Date.now()}`,
      user: req.user._id,
      items: [{
        name: pizzaName,
        price: price,
        isCustom: isCustom,
        customDetails: isCustom ? customDetails : undefined
      }],
      totalAmount: price,
      status: 'received',
      paymentStatus: 'completed',
      razorpayOrderId: razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId,
      createdAt: new Date().toISOString()
    };

    global.mockOrders.push(newOrder);
    console.log(`[MOCK DB] Placed order: ${pizzaName} ($${price}). Current stock details modified.`);

    // Trigger low stock emails
    if (lowStockAlerts.length > 0) {
      try {
        await sendLowStockAlert(lowStockAlerts);
      } catch (err) {
        console.error('Failed to send stock alert email:', err);
      }
    }

    return res.json({
      message: 'Order placed successfully! (MOCK DB)',
      order: newOrder
    });
  }

  // MongoDB path
  try {
    if (!isMock && razorpayInstance) {
      const text = razorpayOrderId + "|" + razorpayPaymentId;
      const generated_signature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(text)
        .digest('hex');

      if (generated_signature !== razorpaySignature) {
        return res.status(400).json({ message: 'Payment verification failed' });
      }
    }

    let ingredientsToDeduct = [];
    if (isCustom) {
      const stockCheck = await validateCustomPizzaStockDB(customDetails);
      if (!stockCheck.isValid) {
        return res.status(400).json({ 
          message: `Items became unavailable: ${stockCheck.outOfStock.join(', ')}` 
        });
      }
      ingredientsToDeduct = stockCheck.validIngredients;
    } else {
      const base = await Ingredient.findOne({ type: 'base' });
      const sauce = await Ingredient.findOne({ type: 'sauce' });
      const cheese = await Ingredient.findOne({ type: 'cheese' });
      
      if (base && base.stock > 0) ingredientsToDeduct.push(base);
      if (sauce && sauce.stock > 0) ingredientsToDeduct.push(sauce);
      if (cheese && cheese.stock > 0) ingredientsToDeduct.push(cheese);
    }

    const lowStockAlerts = [];
    for (const ing of ingredientsToDeduct) {
      ing.stock = Math.max(0, ing.stock - 1);
      await ing.save();

      if (ing.stock < ing.threshold) {
        lowStockAlerts.push(ing);
      }
    }

    const newOrder = new Order({
      user: req.user.id,
      items: [{
        name: pizzaName,
        price: price,
        isCustom: isCustom,
        customDetails: isCustom ? customDetails : undefined
      }],
      totalAmount: price,
      status: 'received',
      paymentStatus: 'completed',
      razorpayOrderId: razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId
    });

    await newOrder.save();

    if (lowStockAlerts.length > 0) {
      try {
        await sendLowStockAlert(lowStockAlerts);
      } catch (err) {
        console.error('Failed to send stock alert email:', err);
      }
    }

    res.json({
      message: 'Order placed successfully!',
      order: newOrder
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/orders/user
router.get('/user', verifyToken, async (req, res) => {
  if (global.useMockDB) {
    const userOrders = global.mockOrders
      .filter(o => o.user === req.user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json(userOrders);
  }

  try {
    const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/orders/admin
router.get('/admin', verifyAdmin, async (req, res) => {
  if (global.useMockDB) {
    const populated = global.mockOrders.map(o => {
      const u = global.mockUsers.find(usr => usr._id === o.user);
      return {
        ...o,
        user: u ? { _id: u._id, email: u.email } : null
      };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json(populated);
  }

  try {
    const orders = await Order.find()
      .populate('user', 'email')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/orders/:id/status
router.put('/:id/status', verifyAdmin, async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['received', 'in_kitchen', 'sent_to_delivery', 'delivered'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid order status' });
  }

  if (global.useMockDB) {
    const order = global.mockOrders.find(o => o._id === req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    order.status = status;
    console.log(`[MOCK DB] Order ${order._id} status updated to ${status}`);
    return res.json(order);
  }

  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.status = status;
    await order.save();

    res.json(order);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
