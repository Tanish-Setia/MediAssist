import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Pill, ChevronLeft, ShoppingBag, Plus, Minus, 
  MapPin, ShoppingCart, Info, CheckCircle2, AlertTriangle 
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const PharmacyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, api } = useAuth();

  const [pharmacy, setPharmacy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Cart state: object mapping medicine name to quantity
  const [cart, setCart] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    const fetchPharmacy = async () => {
      try {
        const response = await api.get(`/pharmacies/${id}`);
        setPharmacy(response.data);
        
        // Default delivery address to first saved address if available
        if (user && user.addresses && user.addresses.length > 0) {
          setDeliveryAddress(user.addresses[0]);
        }
      } catch (err) {
        console.error(err);
        setError('Failed to fetch pharmacy details.');
      } finally {
        setLoading(false);
      }
    };

    fetchPharmacy();
  }, [id, api, user]);

  const updateCartQuantity = (itemName, diff, maxStock) => {
    setCart(prev => {
      const current = prev[itemName] || 0;
      const next = current + diff;
      
      if (next <= 0) {
        const updated = { ...prev };
        delete updated[itemName];
        return updated;
      }
      
      if (next > maxStock) {
        return prev; // stock limit hit
      }
      
      return { ...prev, [itemName]: next };
    });
  };

  const getCartSubtotal = () => {
    if (!pharmacy) return 0;
    return Object.entries(cart).reduce((sum, [name, qty]) => {
      const item = pharmacy.inventory.find(i => i.name === name);
      return sum + (item ? item.price * qty : 0);
    }, 0);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setCheckoutError('');

    if (Object.keys(cart).length === 0) {
      setCheckoutError('Your shopping cart is empty.');
      return;
    }

    if (!deliveryAddress.trim()) {
      setCheckoutError('Please enter a delivery address.');
      return;
    }

    setOrdering(true);
    
    // Map cart object to API list structure
    const orderItems = Object.entries(cart).map(([name, quantity]) => {
      const invItem = pharmacy.inventory.find(i => i.name === name);
      return {
        name,
        price: invItem.price,
        quantity
      };
    });

    try {
      const orderRes = await api.post('/orders', {
        pharmacyId: pharmacy._id || pharmacy.id,
        items: orderItems,
        deliveryAddress
      });

      // Clear local cart
      setCart({});
      
      // Navigate to live tracker
      navigate(`/order-tracking/${orderRes.data._id || orderRes.data.id}`);
    } catch (err) {
      console.error(err);
      setCheckoutError(err.response?.data?.error || 'Failed to place delivery order. Please try again.');
    } finally {
      setOrdering(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (error || !pharmacy) {
    return (
      <div className="max-w-md mx-auto my-12 text-center p-6 bg-white border border-slate-200 rounded-3xl shadow-premium">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-900">Pharmacy Error</h3>
        <p className="text-slate-500 text-sm mt-1">{error || 'Could not load details.'}</p>
        <Link to="/pharmacies" className="mt-5 inline-block text-xs font-bold text-primary-600 hover:underline">
          &larr; Back to Locator
        </Link>
      </div>
    );
  }

  const filteredInventory = pharmacy.inventory.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const cartItemsCount = Object.values(cart).reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Breadcrumb Back Button */}
      <Link 
        to="/pharmacies" 
        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Locator
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Medicine Inventory Grid Selection */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{pharmacy.name}</h1>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500 mt-2">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {pharmacy.address}
              </span>
              <span>•</span>
              <span>Rating: {pharmacy.rating.toFixed(1)}★</span>
              <span>•</span>
              <span className="text-primary-600">{pharmacy.contact}</span>
            </div>

            {/* Medicine Keyword search filter bar */}
            <div className="mt-5 relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search catalog (e.g. Paracetamol, Cough Syrup)..."
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-primary-500 focus:bg-white transition-all text-slate-800"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <h2 className="text-base font-extrabold text-slate-900 tracking-tight pl-1">Available Medicines</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredInventory.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-100 p-8 rounded-3xl text-center text-slate-400 font-semibold text-sm">
                No items match your search.
              </div>
            ) : (
              filteredInventory.map((item) => {
                const cartQty = cart[item.name] || 0;
                return (
                  <div 
                    key={item.name}
                    className="bg-white border border-slate-200/60 rounded-3xl p-5 shadow-premium hover:border-slate-300 transition-all duration-200 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-primary-500 shrink-0">
                          <Pill className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                          item.stock > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {item.stock > 0 ? `In Stock: ${item.stock}` : 'Out of Stock'}
                        </span>
                      </div>
                      
                      <h3 className="font-extrabold text-slate-900 text-sm mt-3">{item.name}</h3>
                      <p className="text-slate-800 font-extrabold text-base mt-1.5">${item.price.toFixed(2)}</p>
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Quantity</span>
                      
                      {item.stock > 0 ? (
                        cartQty > 0 ? (
                          <div className="flex items-center gap-3 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                            <button
                              onClick={() => updateCartQuantity(item.name, -1, item.stock)}
                              className="w-5 h-5 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold text-slate-800 min-w-4 text-center">{cartQty}</span>
                            <button
                              onClick={() => updateCartQuantity(item.name, 1, item.stock)}
                              className="w-5 h-5 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => updateCartQuantity(item.name, 1, item.stock)}
                            className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
                          >
                            Add to Cart
                          </button>
                        )
                      ) : (
                        <button
                          disabled
                          className="px-3 py-1.5 bg-slate-100 text-slate-400 text-xs font-bold rounded-xl cursor-not-allowed border border-slate-200"
                        >
                          Unavailable
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right column: Cart Check-out and Address Details */}
        <div className="bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium shrink-0">
          <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2 mb-4">
            <ShoppingCart className="w-5 h-5 text-slate-600" />
            Shopping Cart
          </h2>

          {Object.keys(cart).length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-semibold text-xs flex flex-col items-center">
              <ShoppingBag className="w-8 h-8 text-slate-300 mb-2" />
              <span>Your cart is empty.</span>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Select medicines on the left to start checkout.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Cart items list */}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {Object.entries(cart).map(([name, qty]) => {
                  const item = pharmacy.inventory.find(i => i.name === name);
                  if (!item) return null;
                  return (
                    <div key={name} className="flex justify-between items-center text-xs text-slate-700 border-b border-slate-50 pb-2">
                      <div className="font-semibold text-slate-900 truncate max-w-[150px]">
                        {name} <span className="text-[10px] text-slate-400 font-bold ml-1">x{qty}</span>
                      </div>
                      <div className="font-bold text-slate-800">${(item.price * qty).toFixed(2)}</div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-100 pt-3 flex justify-between items-center text-sm font-bold text-slate-950">
                <span>Subtotal:</span>
                <span className="text-base">${getCartSubtotal().toFixed(2)}</span>
              </div>

              {/* Checkout Form */}
              <form onSubmit={handleCheckout} className="border-t border-slate-100 pt-4 space-y-4">
                {checkoutError && (
                  <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-100 text-rose-700 text-[11px] font-semibold rounded-2xl">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                {/* Delivery address selector */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Delivery Address
                  </label>
                  
                  {user && user.addresses && user.addresses.length > 0 ? (
                    <div className="space-y-2">
                      <select
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="block w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-2xl px-3.5 py-2.5 outline-none focus:border-primary-500 focus:bg-white transition-all"
                      >
                        {user.addresses.map((addr, idx) => (
                          <option key={idx} value={addr}>{addr}</option>
                        ))}
                        <option value="">-- Custom Address --</option>
                      </select>

                      {!user.addresses.includes(deliveryAddress) && (
                        <textarea
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Type specific delivery address..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-2.5 px-3.5 text-xs outline-none focus:border-primary-500 focus:bg-white transition-all text-slate-800 resize-none h-16"
                          required
                        />
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <textarea
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Type delivery address..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-2.5 px-3.5 text-xs outline-none focus:border-primary-500 focus:bg-white transition-all text-slate-800 resize-none h-20"
                        required
                      />
                      <p className="text-[10px] text-slate-400 font-semibold pl-1">
                        Note: You can save default addresses in your <Link to="/profile" className="text-primary-600 underline">Profile</Link> page.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={ordering}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-md shadow-emerald-100 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 text-xs"
                >
                  {ordering ? (
                    <>
                      <LoadingSpinner size="small" color="white" />
                      <span>Placing Order...</span>
                    </>
                  ) : (
                    <>
                      <span>Place Delivery Order</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4 bg-slate-50 p-3 rounded-2xl border border-slate-100 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span className="text-[10px] leading-relaxed text-slate-500 font-semibold">
              <strong>Interactive Notice</strong>: Placing an order starts an automated status tracking timer (placed &rarr; confirmed &rarr; out for delivery &rarr; delivered) simulated live on the tracking page.
            </span>
          </div>

        </div>

      </div>
    </div>
  );
};

export default PharmacyDetail;
