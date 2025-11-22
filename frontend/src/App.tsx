import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import UploadPage from './components/UploadPage';
import Dashboard from './components/Dashboard';

const AppContent: React.FC = () => {
  const { currentStep } = useApp();

  return (
    <>
      {currentStep === 'upload' && <UploadPage />}
      {currentStep === 'dashboard' && <Dashboard />}
    </>
  );
};

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;