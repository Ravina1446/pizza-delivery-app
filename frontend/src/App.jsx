import React, { useState, useEffect } from 'react';
import { 
  Pizza, 
  ShoppingBag, 
  User, 
  LogOut, 
  Settings, 
  Loader2, 
  AlertTriangle, 
  Plus, 
  Minus, 
  Check, 
  Clock, 
  Truck, 
  ChefHat, 
  Mail, 
  Lock, 
  ArrowRight,
  TrendingDown,
  RefreshCw,
  CreditCard
} from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

// Topping scatter positions on the visual pizza preview
const TOPPING_POSITIONS = [
  { top: '25%', left: '42%' }, { top: '35%', left: '62%' },
  { top: '50%', left: '28%' }, { top: '55%', left: '72%' },
  { top: '68%', left: '48%' }, { top: '38%', left: '30%' },
  { top: '60%', left: '22%' }, { top: '42%', left: '80%' },
  { top: '72%', left: '68%' }, { top: '20%', left: '50%' },
  { top: '48%', left: '52%' }, { top: '62%', left: '36%' },
  { top: '30%', left: '48%' }, { top: '55%', left: '56%' },
  { top: '68%', left: '28%' }, { top: '25%', left: '70%' },
  { top: '78%', left: '48%' }, { top: '48%', left: '68%' },
  { top: '50%', left: '38%' }, { top: '32%', left: '58%' }
];

export default function App() {
  // Navigation & Session State
  const [view, setView] = useState('login'); // login, register, forgot-password, reset-password, verify-email, dashboard, builder, tracking, admin-dashboard
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('pizza_token') || '');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Email verification and password reset temporary states
  const [verifyToken, setVerifyToken] = useState('');
  const [resetToken, setResetToken] = useState('');

  // Dashboard & Pizza Builder states
  const [pizzas, setPizzas] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [builderStep, setBuilderStep] = useState(1); // 1: Base, 2: Sauce, 3: Cheese, 4: Veggies, 5: Meats
  const [customPizza, setCustomPizza] = useState({
    base: '',
    sauce: '',
    cheese: '',
    veggies: [],
    meats: []
  });
  
  // Tracking & Checkout
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutDetails, setCheckoutDetails] = useState(null);
  const [showMockPayment, setShowMockPayment] = useState(false);

  // Admin states
  const [adminOrders, setAdminOrders] = useState([]);
  const [restockAmount, setRestockAmount] = useState({});

  // Input states for Auth forms
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authRole, setAuthRole] = useState('user');

  // Parse path on initial mount to capture token routes
  useEffect(() => {
    const path = window.location.pathname;
    const verifyMatch = path.match(/\/verify-email\/(.+)/);
    const resetMatch = path.match(/\/reset-password\/(.+)/);

    if (verifyMatch) {
      setView('verify-email');
      setVerifyToken(verifyMatch[1]);
    } else if (resetMatch) {
      setView('reset-password');
      setResetToken(resetMatch[1]);
    } else if (token) {
      // Validate saved user session
      try {
        const decoded = JSON.parse(atob(token.split('.')[1]));
        if (decoded.exp * 1000 < Date.now()) {
          handleLogout();
        } else {
          const storedUser = JSON.parse(localStorage.getItem('pizza_user'));
          setUser(storedUser);
          setView(storedUser.role === 'admin' ? 'admin-dashboard' : 'dashboard');
        }
      } catch (err) {
        handleLogout();
      }
    }
  }, [token]);

  // Fetch standard pizzas and inventory options
  useEffect(() => {
    if (token) {
      fetchPizzas();
      fetchInventory();
      if (user?.role === 'admin') {
        fetchAdminOrders();
      } else {
        fetchUserOrders();
      }
    }
  }, [view, token, user]);

  // Poll active orders status every 6 seconds for live user tracking
  useEffect(() => {
    if (!token || user?.role === 'admin') return;
    const interval = setInterval(() => {
      fetchUserOrders();
    }, 6000);
    return () => clearInterval(interval);
  }, [token, user]);

  // Poll admin orders every 10 seconds to keep track of incoming requests
  useEffect(() => {
    if (!token || user?.role !== 'admin') return;
    const interval = setInterval(() => {
      fetchAdminOrders();
      fetchInventory();
    }, 10000);
    return () => clearInterval(interval);
  }, [token, user]);

  // --- API HELPER FUNCTIONS ---
  const fetchPizzas = async () => {
    try {
      const res = await fetch(`${API_BASE}/pizzas`);
      const data = await res.json();
      setPizzas(data);
    } catch (err) {
      console.error('Error fetching pizzas:', err);
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await fetch(`${API_BASE}/inventory`);
      const data = await res.json();
      setInventory(data);
    } catch (err) {
      console.error('Error fetching inventory:', err);
    }
  };

  const fetchUserOrders = async () => {
    try {
      const res = await fetch(`${API_BASE}/orders/user`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      console.error('Error fetching user orders:', err);
    }
  };

  const fetchAdminOrders = async () => {
    try {
      const res = await fetch(`${API_BASE}/orders/admin`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setAdminOrders(data);
    } catch (err) {
      console.error('Error fetching admin orders:', err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('pizza_token');
    localStorage.removeItem('pizza_user');
    setToken('');
    setUser(null);
    setView('login');
    setAuthEmail('');
    setAuthPassword('');
  };

  // --- AUTH OPERATIONS ---
  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword, role: authRole })
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage(data.message);
        setView('login');
      } else {
        setErrorMessage(data.message || 'Registration failed');
      }
    } catch (err) {
      setErrorMessage('Network error, please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('pizza_token', data.token);
        localStorage.setItem('pizza_user', JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        setView(data.user.role === 'admin' ? 'admin-dashboard' : 'dashboard');
      } else {
        setErrorMessage(data.message || 'Login failed');
      }
    } catch (err) {
      setErrorMessage('Network error, please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage(data.message);
      } else {
        setErrorMessage(data.message || 'Error requesting reset');
      }
    } catch (err) {
      setErrorMessage('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password/${resetToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword })
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage('Password reset successfully! Redirecting...');
        setTimeout(() => {
          window.history.pushState({}, '', '/');
          setView('login');
        }, 2000);
      } else {
        setErrorMessage(data.message || 'Password reset failed');
      }
    } catch (err) {
      setErrorMessage('Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(`${API_BASE}/auth/verify-email/${verifyToken}`);
      const data = await res.json();
      if (res.ok) {
        setSuccessMessage('Email verified successfully! You can now log in.');
        setTimeout(() => {
          window.history.pushState({}, '', '/');
          setView('login');
        }, 3000);
      } else {
        setErrorMessage(data.message || 'Verification link invalid or expired');
      }
    } catch (err) {
      setErrorMessage('Server connection failed');
    } finally {
      setLoading(false);
    }
  };

  // --- PIZZA BUILDER LOGIC ---
  const handleSelectBase = (baseName) => {
    setCustomPizza({ ...customPizza, base: baseName });
  };

  const handleSelectSauce = (sauceName) => {
    setCustomPizza({ ...customPizza, sauce: sauceName });
  };

  const handleSelectCheese = (cheeseName) => {
    setCustomPizza({ ...customPizza, cheese: cheeseName });
  };

  const handleToggleVeggie = (veggieName) => {
    const isSelected = customPizza.veggies.includes(veggieName);
    if (isSelected) {
      setCustomPizza({ ...customPizza, veggies: customPizza.veggies.filter(v => v !== veggieName) });
    } else {
      setCustomPizza({ ...customPizza, veggies: [...customPizza.veggies, veggieName] });
    }
  };

  const handleToggleMeat = (meatName) => {
    const isSelected = customPizza.meats.includes(meatName);
    if (isSelected) {
      setCustomPizza({ ...customPizza, meats: customPizza.meats.filter(m => m !== meatName) });
    } else {
      setCustomPizza({ ...customPizza, meats: [...customPizza.meats, meatName] });
    }
  };

  // Helper: calculate total price based on choices
  const getCustomPizzaPrice = () => {
    let basePrice = 5.00; // Base dough price
    
    // Add base choice price
    const baseObj = inventory.find(i => i.name === customPizza.base);
    if (baseObj) basePrice += baseObj.price;
    
    // Add sauce choice price
    const sauceObj = inventory.find(i => i.name === customPizza.sauce);
    if (sauceObj) basePrice += sauceObj.price;

    // Add cheese choice price
    const cheeseObj = inventory.find(i => i.name === customPizza.cheese);
    if (cheeseObj) basePrice += cheeseObj.price;

    // Add veggies
    customPizza.veggies.forEach(veg => {
      const vObj = inventory.find(i => i.name === veg);
      if (vObj) basePrice += vObj.price;
    });

    // Add meats
    customPizza.meats.forEach(meat => {
      const mObj = inventory.find(i => i.name === meat);
      if (mObj) basePrice += mObj.price;
    });

    return parseFloat(basePrice.toFixed(2));
  };

  // Check ingredient inventory status
  const getIngredientStock = (name) => {
    const item = inventory.find(i => i.name === name);
    return item ? item.stock : 0;
  };

  // --- CHECKOUT & RAZORPAY INTEGRATION ---
  const handleInitiatePredefinedCheckout = (pizza) => {
    setCheckoutDetails({
      pizzaName: pizza.name,
      isCustom: false,
      customDetails: pizza.ingredients,
      price: pizza.price
    });
    setShowCheckoutModal(true);
  };

  const handleInitiateCustomCheckout = () => {
    if (!customPizza.base || !customPizza.sauce || !customPizza.cheese) {
      alert('Please select a base, a sauce, and cheese first!');
      return;
    }
    setCheckoutDetails({
      pizzaName: 'Custom Built Pizza',
      isCustom: true,
      customDetails: customPizza,
      price: getCustomPizzaPrice()
    });
    setShowCheckoutModal(true);
  };

  const loadRazorpaySDK = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleProcessOrder = async () => {
    setLoading(true);
    setErrorMessage('');
    
    try {
      // 1. Create order intent on backend
      const orderRes = await fetch(`${API_BASE}/orders/create-payment-order`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(checkoutDetails)
      });

      const orderData = await orderRes.json();
      
      if (!orderRes.ok) {
        setErrorMessage(orderData.message || 'Checkout failed');
        setLoading(false);
        return;
      }

      // 2. Try loading the Razorpay SDK
      const sdkLoaded = await loadRazorpaySDK();
      
      // If we are in mock mode (no keys configured) OR SDK failed to load, use the mock popup simulator
      if (orderData.isMock || !sdkLoaded) {
        console.log('Using Mock Payment Checkout simulation');
        setCheckoutDetails({
          ...checkoutDetails,
          razorpayOrderId: orderData.razorpayOrderId,
          isMock: true
        });
        setShowCheckoutModal(false);
        setShowMockPayment(true);
        setLoading(false);
        return;
      }

      // 3. Launch Real Razorpay Sandbox Checkout UI
      const options = {
        key: orderData.key || 'rzp_test_dummykey', // Fallback, usually backend will handle if keys exist
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Pizza House',
        description: `Ordering ${checkoutDetails.pizzaName}`,
        order_id: orderData.razorpayOrderId,
        handler: async function (response) {
          // Verify on backend
          await verifyPaymentOnBackend({
            razorpayOrderId: orderData.razorpayOrderId,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            isMock: false
          });
        },
        prefill: {
          email: user.email
        },
        theme: {
          color: '#ff5c28'
        }
      };
      
      const rzp = new window.Razorpay(options);
      rzp.open();
      setShowCheckoutModal(false);
      
    } catch (err) {
      setErrorMessage('Could not process transaction');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulatePayment = async (success) => {
    setShowMockPayment(false);
    if (!success) {
      alert('Mock payment cancelled or failed');
      return;
    }
    
    setLoading(true);
    await verifyPaymentOnBackend({
      razorpayOrderId: checkoutDetails.razorpayOrderId,
      razorpayPaymentId: `pay_mock_${Math.random().toString(36).substring(2, 10)}`,
      razorpaySignature: 'mock_signature',
      isMock: true
    });
  };

  const verifyPaymentOnBackend = async (verificationPayload) => {
    try {
      const res = await fetch(`${API_BASE}/orders/verify-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...verificationPayload,
          pizzaName: checkoutDetails.pizzaName,
          isCustom: checkoutDetails.isCustom,
          customDetails: checkoutDetails.customDetails,
          price: checkoutDetails.price
        })
      });

      const data = await res.json();
      if (res.ok) {
        setSuccessMessage('Order placed successfully!');
        
        // Clear builder
        setCustomPizza({
          base: '',
          sauce: '',
          cheese: '',
          veggies: [],
          meats: []
        });
        setBuilderStep(1);
        
        // Go track order
        await fetchUserOrders();
        setView('tracking');
      } else {
        setErrorMessage(data.message || 'Payment verification failed');
      }
    } catch (err) {
      setErrorMessage('Verification failed due to connectivity issues.');
    } finally {
      setLoading(false);
    }
  };

  // --- ADMIN QUICK OPERATIONS ---
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      
      if (res.ok) {
        fetchAdminOrders();
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handleRestock = async (e, ingredientId) => {
    e.preventDefault();
    const amount = parseInt(restockAmount[ingredientId]);
    if (!amount || amount <= 0) return;

    try {
      const item = inventory.find(i => i._id === ingredientId);
      const newStock = item.stock + amount;

      const res = await fetch(`${API_BASE}/inventory/${ingredientId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ stock: newStock })
      });

      if (res.ok) {
        fetchInventory();
        setRestockAmount({ ...restockAmount, [ingredientId]: '' });
      }
    } catch (err) {
      console.error('Restocking failed:', err);
    }
  };

  const handleRestockAmountChange = (ingredientId, val) => {
    setRestockAmount({
      ...restockAmount,
      [ingredientId]: val
    });
  };

  // --- RENDERING VIEWS ---

  // Auth pages structure
  if (view === 'login' || view === 'register' || view === 'forgot-password' || view === 'reset-password' || view === 'verify-email') {
    return (
      <div className="auth-wrapper">
        <div className="auth-card glass-panel">
          <div className="brand" style={{ justifyContent: 'center', marginBottom: '24px' }}>
            <Pizza size={32} color="#ff5c28" />
            <span>Pizza House</span>
          </div>

          {errorMessage && <div style={{ color: 'var(--error)', padding: '12px', background: 'var(--error-glow)', borderRadius: '8px', marginBottom: '16px', fontSize: '0.85rem' }}>{errorMessage}</div>}
          {successMessage && <div style={{ color: 'var(--success)', padding: '12px', background: 'var(--success-glow)', borderRadius: '8px', marginBottom: '16px', fontSize: '0.85rem' }}>{successMessage}</div>}

          {view === 'login' && (
            <form onSubmit={handleLogin}>
              <h2 className="auth-title">Welcome Back</h2>
              <p className="auth-subtitle">Login to craft and order your favorite pizzas</p>
              
              <div className="form-group">
                <label>Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={18} style={{ position: 'absolute', left: '14px', top: '15px', color: 'var(--text-muted)' }} />
                  <input 
                    type="email" 
                    placeholder="you@example.com" 
                    required 
                    style={{ paddingLeft: '45px' }} 
                    value={authEmail} 
                    onChange={e => setAuthEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <label>Password</label>
                  <a href="#" onClick={(e) => { e.preventDefault(); setView('forgot-password'); }} style={{ fontSize: '0.8rem' }}>Forgot password?</a>
                </div>
                <div style={{ position: 'relative' }}>
                  <Lock size={18} style={{ position: 'absolute', left: '14px', top: '15px', color: 'var(--text-muted)' }} />
                  <input 
                    type="password" 
                    placeholder="••••••••" 
                    required 
                    style={{ paddingLeft: '45px' }} 
                    value={authPassword} 
                    onChange={e => setAuthPassword(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="glow-btn" style={{ width: '100%', padding: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={18} /> : <>Sign In <ArrowRight size={16} /></>}
              </button>

              <div className="auth-footer">
                Don't have an account? <a href="#" onClick={(e) => { e.preventDefault(); setView('register'); }}>Create account</a>
              </div>
            </form>
          )}

          {view === 'register' && (
            <form onSubmit={handleRegister}>
              <h2 className="auth-title">Join Pizza House</h2>
              <p className="auth-subtitle">Register to unlock personalized toppings and tracking</p>

              <div className="form-group">
                <label>Email Address</label>
                <input 
                  type="email" 
                  placeholder="you@example.com" 
                  required 
                  value={authEmail} 
                  onChange={e => setAuthEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input 
                  type="password" 
                  placeholder="Create a strong password" 
                  required 
                  value={authPassword} 
                  onChange={e => setAuthPassword(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Role</label>
                <select value={authRole} onChange={e => setAuthRole(e.target.value)}>
                  <option value="user">User Account</option>
                  <option value="admin">Admin Account (Inventory & Orders)</option>
                </select>
              </div>

              <button type="submit" className="glow-btn" style={{ width: '100%', padding: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={18} /> : <>Register Account <ArrowRight size={16} /></>}
              </button>

              <div className="auth-footer">
                Already registered? <a href="#" onClick={(e) => { e.preventDefault(); setView('login'); }}>Sign In</a>
              </div>
            </form>
          )}

          {view === 'forgot-password' && (
            <form onSubmit={handleForgotPassword}>
              <h2 className="auth-title">Reset Password</h2>
              <p className="auth-subtitle">Enter your email and we'll send a recovery link</p>

              <div className="form-group">
                <label>Email Address</label>
                <input 
                  type="email" 
                  placeholder="you@example.com" 
                  required 
                  value={authEmail} 
                  onChange={e => setAuthEmail(e.target.value)}
                />
              </div>

              <button type="submit" className="glow-btn" style={{ width: '100%', padding: '14px' }} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={18} /> : 'Send Reset Link'}
              </button>

              <div className="auth-footer">
                Remember your password? <a href="#" onClick={(e) => { e.preventDefault(); setView('login'); }}>Back to Login</a>
              </div>
            </form>
          )}

          {view === 'reset-password' && (
            <form onSubmit={handleResetPassword}>
              <h2 className="auth-title">New Password</h2>
              <p className="auth-subtitle">Enter a new strong password below</p>

              <div className="form-group">
                <label>New Password</label>
                <input 
                  type="password" 
                  placeholder="New password (min 6 chars)" 
                  required 
                  value={authPassword} 
                  onChange={e => setAuthPassword(e.target.value)}
                />
              </div>

              <button type="submit" className="glow-btn" style={{ width: '100%', padding: '14px' }} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={18} /> : 'Update Password'}
              </button>
            </form>
          )}

          {view === 'verify-email' && (
            <div style={{ textAlign: 'center' }}>
              <h2 className="auth-title">Verify Email</h2>
              <p className="auth-subtitle" style={{ marginBottom: '24px' }}>Click the button below to verify your email and activate your account.</p>

              <button onClick={handleVerifyEmail} className="glow-btn" style={{ width: '100%', padding: '14px' }} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={18} /> : 'Confirm Verification'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- AUTHENTICATED VIEWS ---
  return (
    <div className="app-container">
      {/* Navigation Header */}
      <header className="navbar">
        <div className="brand" onClick={() => setView(user?.role === 'admin' ? 'admin-dashboard' : 'dashboard')}>
          <Pizza size={28} color="var(--primary)" />
          <span>Pizza House</span>
        </div>

        <div className="nav-links">
          {user?.role === 'admin' ? (
            <>
              <span className="nav-admin-badge">Admin Mode</span>
              <span className={`nav-link ${view === 'admin-dashboard' ? 'active' : ''}`} onClick={() => setView('admin-dashboard')}>Dashboard</span>
            </>
          ) : (
            <>
              <span className={`nav-link ${view === 'dashboard' ? 'active' : ''}`} onClick={() => setView('dashboard')}>Menu</span>
              <span className={`nav-link ${view === 'builder' ? 'active' : ''}`} onClick={() => { setView('builder'); setBuilderStep(1); }}>Custom Pizza</span>
              <span className={`nav-link ${view === 'tracking' ? 'active' : ''}`} onClick={() => setView('tracking')}>
                My Orders
                {orders.some(o => o.status !== 'delivered') && (
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', background: 'var(--primary)', borderRadius: '50%', marginLeft: '6px' }}></span>
                )}
              </span>
            </>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: '10px', paddingLeft: '20px', borderLeft: '1px solid var(--border-glass)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: '600' }}>{user?.email}</span>
            </div>
            <button onClick={handleLogout} className="glass-panel" style={{ padding: '8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', color: 'var(--text-secondary)' }}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Pages Content */}
      <main style={{ flex: '1', display: 'flex', flexDirection: 'column' }}>
        
        {/* --- CUSTOMER DASHBOARD (MENU) --- */}
        {view === 'dashboard' && (
          <div className="dashboard">
            <div className="welcome-banner">
              <div className="welcome-title">
                <h2>Fresh & Hot Pizza Delivery</h2>
                <p>Pick a chef specialty variety or construct your own custom masterpiece!</p>
              </div>
              <button className="glow-btn" style={{ padding: '14px 28px', display: 'flex', alignItems: 'center', gap: '10px' }} onClick={() => { setView('builder'); setBuilderStep(1); }}>
                <Pizza size={20} /> Create Custom Pizza
              </button>
            </div>

            <h3 style={{ fontSize: '1.5rem', marginBottom: '20px' }}>Chef's Special Pizza Varieties</h3>
            <div className="pizza-grid">
              {pizzas.map(pizza => (
                <div key={pizza.id} className="pizza-card glass-panel">
                  <img src={pizza.image} alt={pizza.name} className="pizza-card-img" />
                  <div className="pizza-card-body">
                    <div className="pizza-card-title">
                      <strong>{pizza.name}</strong>
                      <span className="pizza-card-price">${pizza.price}</span>
                    </div>
                    <p className="pizza-card-desc">{pizza.description}</p>
                    <button 
                      onClick={() => handleInitiatePredefinedCheckout(pizza)} 
                      className="glow-btn" 
                      style={{ padding: '10px 16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', width: '100%', fontSize: '0.88rem' }}
                    >
                      <ShoppingBag size={16} /> Order Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* --- CUSTOM PIZZA BUILDER WORKSPACE --- */}
        {view === 'builder' && (
          <div className="dashboard">
            <div className="welcome-title" style={{ marginBottom: '20px' }}>
              <h2>Pizza Customization Studio</h2>
              <p>Step-by-step custom pizza creation using real-time stock levels.</p>
            </div>

            <div className="builder-layout">
              {/* Left Panel: visual preview */}
              <div className="pizza-preview-container glass-panel">
                <div className="pizza-canvas">
                  <div className="pizza-dough-inner">
                    {/* Sauces layer */}
                    <div className={`pizza-sauce classic-marinara ${customPizza.sauce === 'Classic Marinara' ? 'active' : ''}`}></div>
                    <div className={`pizza-sauce creamy-garlic-parmesan ${customPizza.sauce === 'Creamy Garlic Parmesan' ? 'active' : ''}`}></div>
                    <div className={`pizza-sauce spicy-buffalo ${customPizza.sauce === 'Spicy Buffalo' ? 'active' : ''}`}></div>
                    <div className={`pizza-sauce sweet-bbq ${customPizza.sauce === 'Sweet BBQ' ? 'active' : ''}`}></div>
                    <div className={`pizza-sauce basil-pesto ${customPizza.sauce === 'Basil Pesto' ? 'active' : ''}`}></div>

                    {/* Cheese layer */}
                    <div className={`pizza-cheese mozzarella ${customPizza.cheese === 'Mozzarella' ? 'active' : ''}`}></div>
                    <div className={`pizza-cheese cheddar ${customPizza.cheese === 'Cheddar' ? 'active' : ''}`}></div>
                    <div className={`pizza-cheese ricotta ${customPizza.cheese === 'Ricotta' ? 'active' : ''}`}></div>
                    <div className={`pizza-cheese feta ${customPizza.cheese === 'Feta' ? 'active' : ''}`}></div>
                    <div className={`pizza-cheese vegan-cheese ${customPizza.cheese === 'Vegan Cheese' ? 'active' : ''}`}></div>

                    {/* Scattered Veggies */}
                    {customPizza.veggies.map((veg, vegIndex) => {
                      const emojiMap = {
                        'Bell Peppers': '🫑',
                        'Red Onions': '🧅',
                        'Mushrooms': '🍄',
                        'Black Olives': '🫒',
                        'Jalapenos': '🌶️',
                        'Cherry Tomatoes': '🍅',
                        'Fresh Spinach': '🍃'
                      };
                      const emoji = emojiMap[veg] || '🥬';
                      // scatter 4 items of each selected veggie
                      return [0, 1, 2, 3].map(multiplier => {
                        const index = (vegIndex * 4 + multiplier) % TOPPING_POSITIONS.length;
                        const pos = TOPPING_POSITIONS[index];
                        return (
                          <div 
                            key={`veg-${veg}-${multiplier}`} 
                            className="pizza-topping-item" 
                            style={{ top: pos.top, left: pos.left }}
                          >
                            {emoji}
                          </div>
                        );
                      });
                    })}

                    {/* Scattered Meats */}
                    {customPizza.meats.map((meat, meatIndex) => {
                      const emojiMap = {
                        'Classic Pepperoni': '🔴',
                        'Italian Sausage': '🍖',
                        'Grilled Chicken': '🍗',
                        'Smoked Bacon': '🥓',
                        'Shredded Ham': '🥩'
                      };
                      const emoji = emojiMap[meat] || '🍖';
                      // scatter 4 items of each selected meat
                      return [0, 1, 2, 3].map(multiplier => {
                        const index = ((meatIndex + 3) * 4 + multiplier) % TOPPING_POSITIONS.length;
                        const pos = TOPPING_POSITIONS[index];
                        return (
                          <div 
                            key={`meat-${meat}-${multiplier}`} 
                            className="pizza-topping-item" 
                            style={{ top: pos.top, left: pos.left }}
                          >
                            {emoji}
                          </div>
                        );
                      });
                    })}
                  </div>
                </div>

                <div className="pizza-price-tag">
                  Total: <span>${getCustomPizzaPrice()}</span>
                </div>
              </div>

              {/* Right Panel: step control selector */}
              <div className="glass-panel builder-options-container">
                <div>
                  <div className="builder-steps">
                    <div className={`step-indicator ${builderStep === 1 ? 'active' : ''} ${customPizza.base ? 'completed' : ''}`} onClick={() => setBuilderStep(1)}>1. Crust</div>
                    <div className={`step-indicator ${builderStep === 2 ? 'active' : ''} ${customPizza.sauce ? 'completed' : ''}`} onClick={() => setBuilderStep(2)}>2. Sauce</div>
                    <div className={`step-indicator ${builderStep === 3 ? 'active' : ''} ${customPizza.cheese ? 'completed' : ''}`} onClick={() => setBuilderStep(3)}>3. Cheese</div>
                    <div className={`step-indicator ${builderStep === 4 ? 'active' : ''} ${customPizza.veggies.length > 0 ? 'completed' : ''}`} onClick={() => setBuilderStep(4)}>4. Veggies</div>
                    <div className={`step-indicator ${builderStep === 5 ? 'active' : ''} ${customPizza.meats.length > 0 ? 'completed' : ''}`} onClick={() => setBuilderStep(5)}>5. Meats</div>
                  </div>

                  {builderStep === 1 && (
                    <>
                      <h4 className="options-title">Choose Pizza Base (Crust)</h4>
                      <div className="options-grid">
                        {inventory.filter(i => i.type === 'base').map(item => (
                          <div 
                            key={item._id} 
                            onClick={() => item.stock > 0 && handleSelectBase(item.name)}
                            className={`option-card ${customPizza.base === item.name ? 'selected' : ''} ${item.stock <= 0 ? 'disabled' : ''}`}
                            style={{ opacity: item.stock <= 0 ? 0.4 : 1, cursor: item.stock <= 0 ? 'not-allowed' : 'pointer' }}
                          >
                            <div>
                              <div className="option-name">{item.name}</div>
                              <div className="option-price">+${item.price}</div>
                            </div>
                            {item.stock <= 0 ? (
                              <span style={{ fontSize: '0.7rem', color: 'var(--error)' }}>Sold Out</span>
                            ) : customPizza.base === item.name ? (
                              <Check size={18} color="var(--primary)" />
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {builderStep === 2 && (
                    <>
                      <h4 className="options-title">Select Sauce</h4>
                      <div className="options-grid">
                        {inventory.filter(i => i.type === 'sauce').map(item => (
                          <div 
                            key={item._id} 
                            onClick={() => item.stock > 0 && handleSelectSauce(item.name)}
                            className={`option-card ${customPizza.sauce === item.name ? 'selected' : ''} ${item.stock <= 0 ? 'disabled' : ''}`}
                            style={{ opacity: item.stock <= 0 ? 0.4 : 1, cursor: item.stock <= 0 ? 'not-allowed' : 'pointer' }}
                          >
                            <div>
                              <div className="option-name">{item.name}</div>
                              <div className="option-price">+${item.price}</div>
                            </div>
                            {item.stock <= 0 ? (
                              <span style={{ fontSize: '0.7rem', color: 'var(--error)' }}>Sold Out</span>
                            ) : customPizza.sauce === item.name ? (
                              <Check size={18} color="var(--primary)" />
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {builderStep === 3 && (
                    <>
                      <h4 className="options-title">Select Cheese Type</h4>
                      <div className="options-grid">
                        {inventory.filter(i => i.type === 'cheese').map(item => (
                          <div 
                            key={item._id} 
                            onClick={() => item.stock > 0 && handleSelectCheese(item.name)}
                            className={`option-card ${customPizza.cheese === item.name ? 'selected' : ''} ${item.stock <= 0 ? 'disabled' : ''}`}
                            style={{ opacity: item.stock <= 0 ? 0.4 : 1, cursor: item.stock <= 0 ? 'not-allowed' : 'pointer' }}
                          >
                            <div>
                              <div className="option-name">{item.name}</div>
                              <div className="option-price">+${item.price}</div>
                            </div>
                            {item.stock <= 0 ? (
                              <span style={{ fontSize: '0.7rem', color: 'var(--error)' }}>Sold Out</span>
                            ) : customPizza.cheese === item.name ? (
                              <Check size={18} color="var(--primary)" />
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {builderStep === 4 && (
                    <>
                      <h4 className="options-title">Opt Veggies (Select Multiple)</h4>
                      <div className="options-grid">
                        {inventory.filter(i => i.type === 'veggie').map(item => {
                          const isSelected = customPizza.veggies.includes(item.name);
                          return (
                            <div 
                              key={item._id} 
                              onClick={() => item.stock > 0 && handleToggleVeggie(item.name)}
                              className={`option-card ${isSelected ? 'selected' : ''} ${item.stock <= 0 ? 'disabled' : ''}`}
                              style={{ opacity: item.stock <= 0 ? 0.4 : 1, cursor: item.stock <= 0 ? 'not-allowed' : 'pointer' }}
                            >
                              <div>
                                <div className="option-name">{item.name}</div>
                                <div className="option-price">+${item.price}</div>
                              </div>
                              {item.stock <= 0 ? (
                                <span style={{ fontSize: '0.7rem', color: 'var(--error)' }}>Sold Out</span>
                              ) : isSelected ? (
                                <Check size={18} color="var(--primary)" />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {builderStep === 5 && (
                    <>
                      <h4 className="options-title">Add Meats / Protein</h4>
                      <div className="options-grid">
                        {inventory.filter(i => i.type === 'meat').map(item => {
                          const isSelected = customPizza.meats.includes(item.name);
                          return (
                            <div 
                              key={item._id} 
                              onClick={() => item.stock > 0 && handleToggleMeat(item.name)}
                              className={`option-card ${isSelected ? 'selected' : ''} ${item.stock <= 0 ? 'disabled' : ''}`}
                              style={{ opacity: item.stock <= 0 ? 0.4 : 1, cursor: item.stock <= 0 ? 'not-allowed' : 'pointer' }}
                            >
                              <div>
                                <div className="option-name">{item.name}</div>
                                <div className="option-price">+${item.price}</div>
                              </div>
                              {item.stock <= 0 ? (
                                <span style={{ fontSize: '0.7rem', color: 'var(--error)' }}>Sold Out</span>
                              ) : isSelected ? (
                                <Check size={18} color="var(--primary)" />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div className="builder-footer">
                  <button 
                    className="glass-panel" 
                    style={{ padding: '12px 20px', cursor: 'pointer', visibility: builderStep === 1 ? 'hidden' : 'visible' }}
                    onClick={() => setBuilderStep(prev => Math.max(1, prev - 1))}
                  >
                    Back
                  </button>

                  {builderStep < 5 ? (
                    <button 
                      className="glow-btn" 
                      style={{ padding: '12px 24px' }}
                      onClick={() => setBuilderStep(prev => Math.min(5, prev + 1))}
                    >
                      Next Step
                    </button>
                  ) : (
                    <button 
                      className="glow-btn" 
                      style={{ padding: '14px 28px', background: 'linear-gradient(135deg, var(--success), #059669)', boxShadow: '0 4px 14px var(--success-glow)' }}
                      onClick={handleInitiateCustomCheckout}
                    >
                      Order Custom Pizza
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- ORDER TRACKING TIMELINE --- */}
        {view === 'tracking' && (
          <div className="dashboard">
            <div className="tracking-container glass-panel">
              <div className="tracking-title">
                <h2>Track Your Pizzas</h2>
                <button className="glass-panel" onClick={fetchUserOrders} style={{ padding: '10px', borderRadius: '10px', display: 'flex', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>

              {orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                  <ShoppingBag size={48} style={{ marginBottom: '16px', opacity: 0.3 }} />
                  <p>You haven't placed any orders yet.</p>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '30px' }}>
                  
                  {/* Left Column: orders list */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {orders.map(order => (
                      <div 
                        key={order._id} 
                        onClick={() => setSelectedOrder(order)}
                        className={`glass-panel`}
                        style={{ 
                          padding: '20px', 
                          cursor: 'pointer', 
                          borderColor: selectedOrder?._id === order._id ? 'var(--primary)' : 'var(--border-glass)',
                          background: selectedOrder?._id === order._id ? 'rgba(255, 92, 40, 0.05)' : 'var(--bg-card)'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className={`order-status-badge ${order.status}`}>
                            {order.status.replace('_', ' ')}
                          </span>
                        </div>
                        <h4 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>{order.items[0]?.name}</h4>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                            Total Paid: <strong style={{ color: 'var(--text-primary)' }}>${order.totalAmount}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right Column: Active status timeline */}
                  <div>
                    {selectedOrder ? (
                      <div className="glass-panel" style={{ padding: '24px', position: 'sticky', top: '100px' }}>
                        <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px' }}>Order Details</h3>
                        
                        <div style={{ marginBottom: '24px' }}>
                          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Pizza Type:</p>
                          <strong style={{ fontSize: '1.1rem' }}>{selectedOrder.items[0]?.name}</strong>

                          {selectedOrder.items[0]?.isCustom && (
                            <div style={{ marginTop: '10px', padding: '12px', background: 'rgba(0, 0, 0, 0.2)', borderRadius: '8px', fontSize: '0.85rem' }}>
                              <p><strong>Base:</strong> {selectedOrder.items[0].customDetails.base}</p>
                              <p><strong>Sauce:</strong> {selectedOrder.items[0].customDetails.sauce}</p>
                              <p><strong>Cheese:</strong> {selectedOrder.items[0].customDetails.cheese}</p>
                              {selectedOrder.items[0].customDetails.veggies.length > 0 && (
                                <p><strong>Veggies:</strong> {selectedOrder.items[0].customDetails.veggies.join(', ')}</p>
                              )}
                              {selectedOrder.items[0].customDetails.meats.length > 0 && (
                                <p><strong>Meats:</strong> {selectedOrder.items[0].customDetails.meats.join(', ')}</p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Tracker Progress bar */}
                        <div className="tracking-timeline">
                          <div className={`timeline-step ${selectedOrder.status === 'received' || selectedOrder.status === 'in_kitchen' || selectedOrder.status === 'sent_to_delivery' || selectedOrder.status === 'delivered' ? 'completed' : ''} ${selectedOrder.status === 'received' ? 'active' : ''}`}>
                            <div className="timeline-dot">
                              <ShoppingBag size={18} />
                            </div>
                            <div className="timeline-content">
                              <h4>Order Received</h4>
                              <p>Confirmed and waiting for oven</p>
                            </div>
                          </div>

                          <div className={`timeline-step ${selectedOrder.status === 'in_kitchen' || selectedOrder.status === 'sent_to_delivery' || selectedOrder.status === 'delivered' ? 'completed' : ''} ${selectedOrder.status === 'in_kitchen' ? 'active' : ''}`}>
                            <div className="timeline-dot">
                              <ChefHat size={18} />
                            </div>
                            <div className="timeline-content">
                              <h4>In the Kitchen</h4>
                              <p>Baking inside our firebrick oven</p>
                            </div>
                          </div>

                          <div className={`timeline-step ${selectedOrder.status === 'sent_to_delivery' || selectedOrder.status === 'delivered' ? 'completed' : ''} ${selectedOrder.status === 'sent_to_delivery' ? 'active' : ''}`}>
                            <div className="timeline-dot">
                              <Truck size={18} />
                            </div>
                            <div className="timeline-content">
                              <h4>Sent to Delivery</h4>
                              <p>Out with our rider, hot and fresh</p>
                            </div>
                          </div>

                          <div className={`timeline-step ${selectedOrder.status === 'delivered' ? 'completed' : ''} ${selectedOrder.status === 'delivered' ? 'active' : ''}`}>
                            <div className="timeline-dot">
                              <Check size={18} />
                            </div>
                            <div className="timeline-content">
                              <h4>Delivered</h4>
                              <p>Enjoy your hot meal!</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="glass-panel" style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <Clock size={36} style={{ marginBottom: '10px', opacity: 0.3 }} />
                        <p>Select an order from the list to track its real-time status.</p>
                      </div>
                    )}
                  </div>

                </div>
              )}
            </div>
          </div>
        )}

        {/* --- ADMIN DASHBOARD PANEL --- */}
        {view === 'admin-dashboard' && (
          <div className="admin-layout">
            
            {/* Sidebar toggle navigation */}
            <div className="admin-sidebar">
              <h3 style={{ padding: '10px', fontSize: '1.2rem', color: 'var(--text-secondary)' }}>Admin Panel</h3>
              <div className="nav-link active" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={18} /> Inventory & Orders
              </div>
            </div>

            {/* Main content pane */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
              
              {/* Inventory Management Row */}
              <div className="admin-panel-card glass-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                  <div>
                    <h2>Ingredient Inventory</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Real-time stock meters. Low stock alerts will email process.admin@pizzahouse.com.</p>
                  </div>
                  <button className="glass-panel" onClick={fetchInventory} style={{ padding: '10px', borderRadius: '10px', display: 'flex', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <RefreshCw size={16} /> Reload Stock
                  </button>
                </div>

                <div className="inventory-grid">
                  {inventory.map(item => {
                    const isLow = item.stock < item.threshold;
                    // Calculate percentage width (cap at 100%)
                    const pct = Math.min(100, Math.round((item.stock / 60) * 100));
                    
                    return (
                      <div key={item._id} className="inventory-card glass-panel" style={{ background: 'rgba(0,0,0,0.15)' }}>
                        <span className={`inventory-badge ${isLow ? 'low' : 'ok'}`}>
                          {isLow ? 'Low Stock' : 'OK'}
                        </span>
                        
                        <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: '600' }}>
                          {item.type}
                        </span>
                        <h4 style={{ margin: '4px 0 10px 0', fontSize: '1.05rem' }}>{item.name}</h4>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                          <span>Stock: <strong>{item.stock}</strong></span>
                          <span style={{ color: 'var(--text-muted)' }}>Min: {item.threshold}</span>
                        </div>

                        <div className="stock-meter-container">
                          <div 
                            className={`stock-meter-bar ${item.stock < item.threshold ? 'low' : item.stock < item.threshold + 10 ? 'warning' : 'high'}`}
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>

                        <form onSubmit={(e) => handleRestock(e, item._id)} className="restock-form">
                          <input 
                            type="number" 
                            placeholder="+ Qty"
                            value={restockAmount[item._id] || ''}
                            onChange={(e) => handleRestockAmountChange(item._id, e.target.value)}
                          />
                          <button type="submit" className="glow-btn" style={{ padding: '4px 10px', borderRadius: '6px' }}>
                            Restock
                          </button>
                        </form>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Order Status Controller Dashboard */}
              <div className="admin-panel-card glass-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                  <div>
                    <h2>Active Orders Board</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Advance customer delivery steps using quick action buttons.</p>
                  </div>
                  <button className="glass-panel" onClick={fetchAdminOrders} style={{ padding: '10px', borderRadius: '10px', display: 'flex', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <RefreshCw size={16} /> Refresh Queue
                  </button>
                </div>

                {adminOrders.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '30px 0' }}>No active customer orders currently.</p>
                ) : (
                  <div className="order-board-grid">
                    {adminOrders.map(order => (
                      <div key={order._id} className="order-card glass-panel" style={{ background: 'rgba(0,0,0,0.1)' }}>
                        <div>
                          <div className="order-header">
                            <div>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>User ID:</span>
                              <div style={{ fontSize: '0.88rem', fontWeight: '600', color: 'var(--text-secondary)' }}>{order.user?.email}</div>
                            </div>
                            <span className={`order-status-badge ${order.status}`}>
                              {order.status.replace('_', ' ')}
                            </span>
                          </div>

                          <div className="order-body">
                            <h4 style={{ fontSize: '1.05rem', color: 'var(--primary)' }}>{order.items[0]?.name}</h4>
                            
                            {order.items[0]?.isCustom && (
                              <div className="order-details-list">
                                <div>Crust: {order.items[0].customDetails.base}</div>
                                <div>Sauce: {order.items[0].customDetails.sauce}</div>
                                <div>Cheese: {order.items[0].customDetails.cheese}</div>
                                {order.items[0].customDetails.veggies.length > 0 && (
                                  <div>Veggies: {order.items[0].customDetails.veggies.join(', ')}</div>
                                )}
                                {order.items[0].customDetails.meats.length > 0 && (
                                  <div>Meats: {order.items[0].customDetails.meats.join(', ')}</div>
                                )}
                              </div>
                            )}

                            <div style={{ marginTop: '12px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                              Placed: {new Date(order.createdAt).toLocaleTimeString()} (${order.totalAmount})
                            </div>
                          </div>
                        </div>

                        <div className="status-actions">
                          {order.status === 'received' && (
                            <button 
                              className="glow-btn"
                              style={{ background: 'linear-gradient(135deg, var(--warning), #d97706)', boxShadow: '0 4px 12px rgba(245, 158, 11, 0.15)' }}
                              onClick={() => handleUpdateOrderStatus(order._id, 'in_kitchen')}
                            >
                              Move to Kitchen
                            </button>
                          )}
                          {order.status === 'in_kitchen' && (
                            <button 
                              className="glow-btn"
                              onClick={() => handleUpdateOrderStatus(order._id, 'sent_to_delivery')}
                            >
                              Dispatch Order
                            </button>
                          )}
                          {order.status === 'sent_to_delivery' && (
                            <button 
                              className="glow-btn"
                              style={{ background: 'linear-gradient(135deg, var(--success), #059669)', boxShadow: '0 4px 12px var(--success-glow)' }}
                              onClick={() => handleUpdateOrderStatus(order._id, 'delivered')}
                            >
                              Complete Delivery
                            </button>
                          )}
                          {order.status === 'delivered' && (
                            <div style={{ width: '100%', textAlign: 'center', fontSize: '0.85rem', color: 'var(--success)', fontWeight: '600', padding: '8px 0' }}>
                              ✓ Delivered
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

      </main>

      {/* --- PAYMENT INTENT CHECKOUT MODAL --- */}
      {showCheckoutModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ width: '100%', maxW: '400px', maxWidth: '400px', padding: '30px', background: 'var(--bg-surface)' }}>
            <h3 style={{ fontSize: '1.3rem', marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <ShoppingBag color="var(--primary)" /> Confirm Your Order
            </h3>
            
            <div style={{ marginBottom: '24px', background: 'rgba(255, 255, 255, 0.02)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-glass)' }}>
              <div style={{ fontWeight: '700', fontSize: '1.1rem', marginBottom: '4px' }}>{checkoutDetails.pizzaName}</div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                {checkoutDetails.isCustom ? 'Custom build crust and sauces selection' : 'Predefined House Variety'}
              </div>
              <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-glass)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Amount due:</span>
                <strong style={{ fontSize: '1.3rem', color: 'var(--primary)' }}>${checkoutDetails.price}</strong>
              </div>
            </div>

            {errorMessage && <div style={{ color: 'var(--error)', padding: '8px', background: 'var(--error-glow)', borderRadius: '6px', marginBottom: '16px', fontSize: '0.8rem' }}>{errorMessage}</div>}

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="glass-panel" style={{ flex: '1', padding: '12px', cursor: 'pointer' }} onClick={() => setShowCheckoutModal(false)}>
                Cancel
              </button>
              <button className="glow-btn" style={{ flex: '1', padding: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }} onClick={handleProcessOrder} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={16} /> : <>Pay Now <CreditCard size={16} /></>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MOCK RAZORPAY TRANSACTION GATEWAY SIMULATOR --- */}
      {showMockPayment && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1001 }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '440px', padding: '40px', border: '1px solid rgba(255, 92, 40, 0.3)', boxShadow: '0 0 30px rgba(255, 92, 40, 0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CreditCard color="#ff5c28" size={24} />
                <strong style={{ fontSize: '1.2rem' }}>Razorpay Test Mode</strong>
              </div>
              <span style={{ fontSize: '0.7rem', padding: '2px 8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', color: 'var(--text-muted)' }}>SANDBOX SIMULATOR</span>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              You are simulating a secure checkout for order <strong style={{ color: 'var(--text-primary)' }}>{checkoutDetails?.razorpayOrderId}</strong>. In test mode, clicking success will confirm your payment and place the order.
            </p>

            <div style={{ padding: '20px', background: 'rgba(0, 0, 0, 0.2)', borderRadius: '12px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Bill To:</span>
                <div style={{ fontSize: '0.9rem', fontWeight: '600' }}>{user?.email}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Amount:</span>
                <div style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--primary)' }}>${checkoutDetails?.price}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '14px' }}>
              <button 
                onClick={() => handleSimulatePayment(false)} 
                className="glass-panel" 
                style={{ padding: '14px', cursor: 'pointer', fontWeight: '600' }}
              >
                Cancel / Fail
              </button>
              <button 
                onClick={() => handleSimulatePayment(true)} 
                className="glow-btn" 
                style={{ padding: '14px', background: 'linear-gradient(135deg, var(--success), #059669)', boxShadow: '0 4px 14px var(--success-glow)', fontWeight: '700' }}
              >
                Success Flow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Warning Toast if there are ingredients low on stock */}
      {view === 'admin-dashboard' && inventory.some(i => i.stock < i.threshold) && (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', background: 'rgba(239, 68, 68, 0.95)', color: 'white', padding: '16px 24px', borderRadius: '12px', boxShadow: '0 10px 25px rgba(239, 68, 68, 0.4)', display: 'flex', alignItems: 'center', gap: '12px', zIndex: 500, animation: 'slideIn 0.3s ease-out' }}>
          <AlertTriangle size={20} />
          <div>
            <div style={{ fontWeight: '700', fontSize: '0.9rem' }}>Low Stock Alert!</div>
            <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>Check inventory panel to restock items.</div>
          </div>
        </div>
      )}
    </div>
  );
}
