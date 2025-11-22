import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import LoginPage from './components/LoginPage';
import SignupPage from './components/SignupPage';
import UploadPage from './components/UploadPage';
import Dashboard from './components/Dashboard';

const AppContent: React.FC = () => {
  const { currentStep, isAuthenticated, authChecked } = useApp();

  // Wait for auth check to complete before rendering
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600"></div>
      </div>
    );
  }

  // Simple routing - always show the page based on currentStep
  // Login/Signup pages are always accessible
  // Upload/Dashboard require authentication
  switch (currentStep) {
    case 'login':
      return <LoginPage />;
    case 'signup':
      return <SignupPage />;
    case 'upload':
      // Only show upload if authenticated
      if (isAuthenticated) {
        return <UploadPage />;
      }
      // If not authenticated, show login page
      return <LoginPage />;
    case 'dashboard':
      // Only show dashboard if authenticated
      if (isAuthenticated) {
        return <Dashboard />;
      }
      // If not authenticated, show login page
      return <LoginPage />;
    default:
      // Default to login page - this ensures login always shows first
      return <LoginPage />;
  }
};

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;