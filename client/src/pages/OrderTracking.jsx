import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';
import { 
  ShoppingBag, Pill, MapPin, ChevronLeft, 
  Check, Clock, ArrowRight, ShieldCheck, Activity 
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';

const OrderTracking = () => {
  const { id } = useParams();
  const { api } = useAuth();
  
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsConnected, setWsConnected] = useState(false);

  const socketRef = useRef(null);

  // Status mapping to timeline order
  const STATUSES = ['placed', 'confirmed', 'out_for_delivery', 'delivered'];
  const getStatusIndex = (status) => STATUSES.indexOf(status);

  useEffect(() => {
    // 1. Fetch initial order details
    const fetchOrder = async () => {
      try {
        const response = await api.get(`/orders/${id}`);
        setOrder(response.data);
      } catch (err) {
        console.error(err);
        setError('Order not found or access denied.');
      } finally {
        setLoading(false);
      }
    };
    fetchOrder();

    // 2. Establish Socket.IO subscription
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';
    socketRef.current = io(socketUrl);

    socketRef.current.on('connect', () => {
      setWsConnected(true);
      socketRef.current.emit('join_order', id);
    });

    socketRef.current.on('orderStatusUpdate', (updatedOrder) => {
      console.log('WS Order Status Update Received:', updatedOrder.status);
      setOrder(updatedOrder);
    });

    socketRef.current.on('disconnect', () => {
      setWsConnected(false);
    });

    // Clean up
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [id, api]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-md mx-auto my-12 text-center p-6 bg-white border border-slate-200 rounded-3xl shadow-premium">
        <ShoppingBag className="w-12 h-12 text-rose-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-slate-900">Tracking Error</h3>
        <p className="text-slate-500 text-sm mt-1">{error || 'Could not fetch tracking parameters.'}</p>
        <Link to="/" className="mt-5 inline-block text-xs font-bold text-primary-600 hover:underline">
          &larr; Return to Dashboard
        </Link>
      </div>
    );
  }

  const currentStep = getStatusIndex(order.status);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <Link 
        to="/" 
        className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Dashboard
      </Link>

      {/* Main Card */}
      <div className="bg-white border border-slate-200/60 rounded-3xl p-6 sm:p-8 shadow-premium space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">
              Order Tracking ID: {order._id || order.id}
            </span>
            <h1 className="text-xl font-extrabold text-slate-900 mt-1">
              Tracking your Medicine Order
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              From: <strong className="font-bold text-slate-700">{order.pharmacyName}</strong>
            </p>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <StatusBadge status={order.status} />
            <span className="text-[9px] font-bold text-slate-400 flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
              {wsConnected ? 'Live Connection Active' : 'Polling Updates'}
            </span>
          </div>
        </div>

        {/* Live Timeline Tracker */}
        <div className="py-4">
          <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-8 md:gap-0">
            
            {/* Horizontal timeline connector bar for md+ screens */}
            <div className="hidden md:block absolute left-1/12 right-1/12 top-5 h-0.5 bg-slate-100 -z-10">
              <div 
                className="h-full bg-emerald-500 transition-all duration-500" 
                style={{ width: `${(currentStep / (STATUSES.length - 1)) * 100}%` }}
              />
            </div>

            {/* Vertical connector line for small screens */}
            <div className="md:hidden absolute left-5 top-5 bottom-5 w-0.5 bg-slate-100 -z-10">
              <div 
                className="w-full bg-emerald-500 transition-all duration-500" 
                style={{ height: `${(currentStep / (STATUSES.length - 1)) * 100}%` }}
              />
            </div>

            {STATUSES.map((step, idx) => {
              const isActive = currentStep >= idx;
              const isCurrent = currentStep === idx;

              const stepConfig = {
                placed: { label: 'Order Placed', desc: 'Sent to Pharmacy' },
                confirmed: { label: 'Confirmed', desc: 'Meds packed & ready' },
                out_for_delivery: { label: 'Dispatched', desc: 'Courier on the way' },
                delivered: { label: 'Delivered', desc: 'Arrived at your door' }
              };

              return (
                <div key={step} className="flex md:flex-col items-center gap-4 md:gap-2 md:text-center md:flex-1 relative z-10">
                  {/* Indicator Icon circle */}
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                    isCurrent 
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-glow-green ring-4 ring-emerald-50' 
                      : isActive 
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-300' 
                        : 'bg-white text-slate-300 border-slate-200'
                  }`}>
                    {isActive && !isCurrent ? (
                      <Check className="w-5 h-5 stroke-[3px]" />
                    ) : step === 'placed' ? (
                      <Clock className="w-5 h-5" />
                    ) : step === 'confirmed' ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : step === 'out_for_delivery' ? (
                      <Activity className="w-5 h-5" />
                    ) : (
                      <Check className="w-5 h-5" />
                    )}
                  </div>

                  {/* Labels */}
                  <div>
                    <h3 className={`text-xs font-extrabold ${isActive ? 'text-slate-900' : 'text-slate-400'}`}>
                      {stepConfig[step].label}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-semibold md:max-w-[120px] md:mx-auto">
                      {stepConfig[step].desc}
                    </p>
                  </div>
                </div>
              );
            })}

          </div>
        </div>

        {/* Address and items summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-100">
          {/* Order Details List */}
          <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 space-y-3.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Deliver To:
            </h3>
            <div className="flex items-start gap-2 text-xs font-semibold text-slate-700 leading-relaxed">
              <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{order.deliveryAddress}</span>
            </div>
            
            <hr className="border-slate-200/60" />
            
            <div className="text-[11px] text-slate-400 font-medium">
              Payment Method: <span className="font-bold text-slate-700">Cash on Delivery (COD)</span>
            </div>
          </div>

          {/* Cart items listing */}
          <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 space-y-3.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Order Receipt:
            </h3>
            
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-700 truncate max-w-[160px]">
                    {item.name} <span className="text-[10px] text-slate-400 font-bold ml-1">x{item.quantity}</span>
                  </span>
                  <span className="font-bold text-slate-900">${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <hr className="border-slate-200/60" />

            <div className="flex justify-between items-center text-sm font-bold text-slate-900">
              <span>Total Paid:</span>
              <span>${order.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default OrderTracking;
