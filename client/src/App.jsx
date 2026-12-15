import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';

// Import Views
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';
import PharmacyLocator from './pages/PharmacyLocator';
import PharmacyDetail from './pages/PharmacyDetail';
import OrderTracking from './pages/OrderTracking';
import AmbulanceRequest from './pages/AmbulanceRequest';
import FirstAidChat from './pages/FirstAidChat';
import CampsExplorer from './pages/CampsExplorer';
import CampDetail from './pages/CampDetail';

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-slate-50 flex flex-col">
          {/* Header Navigation */}
          <Navbar />
          
          {/* Page Routing */}
          <main className="flex-1 w-full pb-12">
            <Routes>
              {/* Unprotected Pages */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />

              {/* Protected Dashboards and Actions */}
              <Route path="/" element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } />

              <Route path="/profile" element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              } />

              <Route path="/pharmacies" element={
                <ProtectedRoute>
                  <PharmacyLocator />
                </ProtectedRoute>
              } />

              <Route path="/pharmacies/:id" element={
                <ProtectedRoute>
                  <PharmacyDetail />
                </ProtectedRoute>
              } />

              <Route path="/order-tracking/:id" element={
                <ProtectedRoute>
                  <OrderTracking />
                </ProtectedRoute>
              } />

              <Route path="/ambulance" element={
                <ProtectedRoute>
                  <AmbulanceRequest />
                </ProtectedRoute>
              } />

              <Route path="/chat" element={
                <ProtectedRoute>
                  <FirstAidChat />
                </ProtectedRoute>
              } />

              <Route path="/camps" element={
                <ProtectedRoute>
                  <CampsExplorer />
                </ProtectedRoute>
              } />

              <Route path="/camps/:id" element={
                <ProtectedRoute>
                  <CampDetail />
                </ProtectedRoute>
              } />

              {/* Fallback route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
