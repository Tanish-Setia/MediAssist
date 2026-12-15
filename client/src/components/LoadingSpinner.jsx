import React from 'react';

const LoadingSpinner = ({ size = 'medium', color = 'emerald' }) => {
  const sizeClasses = {
    small: 'w-4 h-4 border-2',
    medium: 'w-8 h-8 border-3',
    large: 'w-16 h-16 border-4'
  };

  const colorClasses = {
    emerald: 'border-primary-500 border-t-transparent',
    red: 'border-emergency-500 border-t-transparent',
    white: 'border-white border-t-transparent',
    slate: 'border-slate-500 border-t-transparent'
  };

  return (
    <div className="flex items-center justify-center">
      <div 
        className={`animate-spin rounded-full border-solid ${sizeClasses[size] || sizeClasses.medium} ${colorClasses[color] || colorClasses.emerald}`}
      />
    </div>
  );
};

export default LoadingSpinner;
