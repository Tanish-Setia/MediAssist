import React from 'react';

const StatusBadge = ({ status }) => {
  const config = {
    // Order Statuses
    placed: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Order Placed' },
    confirmed: { bg: 'bg-sky-50 text-sky-700 border-sky-200', label: 'Confirmed' },
    out_for_delivery: { bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', label: 'Out for Delivery' },
    delivered: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Delivered' },
    
    // Ambulance Statuses
    requested: { bg: 'bg-rose-100 text-rose-700 border-rose-300 animate-pulse-emergency', label: '🚑 Request Received' },
    dispatched: { bg: 'bg-orange-100 text-orange-700 border-orange-300 animate-pulse', label: '⚡ Dispatching Vehicle' },
    arrived: { bg: 'bg-emerald-100 text-emerald-700 border-emerald-300 animate-pulse', label: '🏥 Arrived at Scene' },
    completed: { bg: 'bg-slate-100 text-slate-700 border-slate-300', label: '✅ Action Completed' }
  };

  const current = config[status] || { bg: 'bg-slate-50 text-slate-600 border-slate-200', label: status };

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${current.bg}`}>
      {current.label}
    </span>
  );
};

export default StatusBadge;
