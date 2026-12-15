import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Activity, Pill, HeartPulse, MessageSquare, Tent, 
  MapPin, Clock, ArrowRight, PhoneCall, Compass, AlertTriangle, ShieldCheck
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

const Dashboard = () => {
  const { user, api } = useAuth();
  const navigate = useNavigate();
  
  const [activeOrder, setActiveOrder] = useState(null);
  const [activeAmbulance, setActiveAmbulance] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActiveItems = async () => {
      try {
        // Fetch active order
        const orderRes = await api.get('/orders');
        const activeOrd = orderRes.data.find(o => o.status !== 'delivered');
        setActiveOrder(activeOrd || null);

        // Fetch active ambulance request
        const ambRes = await api.get('/ambulance');
        const activeAmb = ambRes.data.find(a => a.status !== 'completed');
        setActiveAmbulance(activeAmb || null);
      } catch (err) {
        console.warn('Could not load dashboard status items', err);
      } finally {
        setLoading(false);
      }
    };

    fetchActiveItems();
  }, [api]);

  const quickActions = [
    {
      title: 'Emergency Ambulance',
      description: 'Request urgent dispatch with automatic GPS detection.',
      icon: HeartPulse,
      path: '/ambulance',
      bg: 'bg-rose-50 border-rose-100 hover:bg-rose-100/50',
      iconBg: 'bg-rose-500',
      textColor: 'text-rose-700',
      badge: 'URGENT'
    },
    {
      title: 'Find Pharmacies',
      description: 'Locate nearby drugstores and order home medicine delivery.',
      icon: Pill,
      path: '/pharmacies',
      bg: 'bg-emerald-50 border-emerald-100 hover:bg-emerald-100/50',
      iconBg: 'bg-emerald-500',
      textColor: 'text-emerald-700'
    },
    {
      title: 'AI First Aid Chat',
      description: 'Ask the medical AI assistant for symptom check and guide.',
      icon: MessageSquare,
      path: '/chat',
      bg: 'bg-sky-50 border-sky-100 hover:bg-sky-100/50',
      iconBg: 'bg-sky-500',
      textColor: 'text-sky-700'
    },
    {
      title: 'Community Camps',
      description: 'Browse nearby eye checkups, blood drives, and vaccination camps.',
      icon: Tent,
      path: '/camps',
      bg: 'bg-indigo-50 border-indigo-100 hover:bg-indigo-100/50',
      iconBg: 'bg-indigo-500',
      textColor: 'text-indigo-700'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden mb-8 border border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.15),transparent_45%)]" />
        <div className="relative z-10 max-w-2xl">
          <span className="bg-primary-500/20 text-primary-400 text-[10px] font-bold px-3 py-1 rounded-full border border-primary-500/30 uppercase tracking-wider">
            Your Healthcare Companion
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight mt-3 text-white">
            Hello, {user?.name}
          </h1>
          <p className="text-slate-300 text-sm sm:text-base mt-2 font-medium">
            Locate pharmacies, request live ambulances, RSVP to local health drives, or get immediate first-aid instructions.
          </p>
        </div>
      </div>

      {/* EMERGENCY PANEL (Visible if there is an active ambulance request) */}
      {activeAmbulance && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-5 mb-8 shadow-glow-red flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-pulse-emergency">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-rose-200">
              <HeartPulse className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-rose-950 text-base">Active Ambulance Dispatch</h3>
                <StatusBadge status={activeAmbulance.status} />
              </div>
              <p className="text-rose-800 text-xs font-medium mt-1">
                Emergency Type: <strong className="font-bold">{activeAmbulance.emergencyType}</strong> ({activeAmbulance.severity})
              </p>
              {activeAmbulance.assignedDriver?.name && (
                <p className="text-slate-600 text-xs font-semibold mt-1">
                  Driver: {activeAmbulance.assignedDriver.name} • {activeAmbulance.assignedDriver.vehicleNo}
                </p>
              )}
            </div>
          </div>
          <Link
            to={`/ambulance?id=${activeAmbulance._id || activeAmbulance.id}`}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md shadow-rose-100"
          >
            <span>Track Live Position</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* ORDER TRACKING PANEL (Visible if there is an active medicine delivery) */}
      {activeOrder && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 mb-8 shadow-glow-green flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-emerald-200">
              <Pill className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-emerald-950 text-base">Medicine Delivery in Progress</h3>
                <StatusBadge status={activeOrder.status} />
              </div>
              <p className="text-emerald-800 text-xs font-semibold mt-1">
                Ordering from <strong className="font-bold">{activeOrder.pharmacyName}</strong>
              </p>
              <p className="text-slate-600 text-[10px] font-semibold mt-0.5">
                Total Amount: ${activeOrder.totalAmount.toFixed(2)} • {activeOrder.items.length} item(s)
              </p>
            </div>
          </div>
          <Link
            to={`/order-tracking/${activeOrder._id || activeOrder.id}`}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md shadow-emerald-100"
          >
            <span>View Tracker</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main Grid: Quick Action Cards */}
      <h2 className="text-lg font-extrabold text-slate-900 mb-4 tracking-tight">Services Navigator</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.title}
              to={action.path}
              className={`flex flex-col p-6 rounded-3xl border transition-all ${action.bg} group`}
            >
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-2xl ${action.iconBg} flex items-center justify-center text-white shadow-md shadow-slate-100 group-hover:scale-105 transition-all`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                {action.badge && (
                  <span className="bg-rose-100 text-rose-700 text-[9px] font-extrabold px-2 py-0.5 rounded border border-rose-300">
                    {action.badge}
                  </span>
                )}
              </div>
              <h3 className={`text-base font-extrabold text-slate-900 ${action.textColor} flex items-center gap-1`}>
                {action.title}
              </h3>
              <p className="text-slate-500 text-xs font-medium mt-1 leading-relaxed">
                {action.description}
              </p>
              <div className="mt-6 flex items-center gap-1 text-slate-900 text-xs font-bold group-hover:translate-x-1 transition-all">
                <span>Navigate</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Help Section Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white border border-slate-200/60 rounded-3xl p-6 shadow-premium">
          <h2 className="text-base font-extrabold text-slate-900 mb-3 flex items-center gap-1.5">
            <ShieldCheck className="w-5 h-5 text-primary-500" />
            Your Health Companion
          </h2>
          <div className="text-xs text-slate-600 font-medium space-y-2.5">
            <p>
              MediAssist is built to connect you to local healthcare services instantly when you need them most. Track active medicine deliveries in real-time, get emergency ambulance dispatch assistance, and register for community health workshops near you.
            </p>
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span className="text-[11px] leading-relaxed text-slate-600">
                <strong>First Aid Disclaimer</strong>: The AI First-Aid assistant chat uses diagnostic prompts for educational reference. It is not an alternative to emergency call responders. For critical conditions, dial standard national emergency services.
              </span>
            </div>
          </div>
        </div>

        {/* Emergency Info contacts widget */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-premium relative overflow-hidden flex flex-col justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(244,63,94,0.1),transparent_50%)]" />
          <div className="relative z-10">
            <span className="text-[9px] font-extrabold bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded uppercase tracking-wider">
              Emergency Contacts
            </span>
            <h3 className="font-extrabold text-white text-base mt-2.5">Quick Dial Medical Helpline</h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              If the system has latency, dial these toll-free medical services immediately:
            </p>
          </div>
          <div className="mt-5 space-y-2 relative z-10">
            <a
              href="tel:911"
              className="flex justify-between items-center bg-white/5 border border-white/10 hover:bg-white/10 px-3.5 py-2.5 rounded-xl transition-all"
            >
              <span className="text-xs font-bold">Emergency Dispatch</span>
              <span className="text-xs font-extrabold text-rose-400">911 / 112</span>
            </a>
            <a
              href="tel:102"
              className="flex justify-between items-center bg-white/5 border border-white/10 hover:bg-white/10 px-3.5 py-2.5 rounded-xl transition-all"
            >
              <span className="text-xs font-bold">National Medical Line</span>
              <span className="text-xs font-extrabold text-primary-400">102 / 999</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
