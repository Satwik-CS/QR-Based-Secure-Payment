import React, { useState } from 'react';
import { ShieldCheck, Cpu } from 'lucide-react';
import { Dashboard } from './pages/Dashboard';
import { AttackSimulator } from './components/AttackSimulator';
import { ResultOverlay } from './components/ResultOverlay';
import { useWebSocket } from './hooks/useWebSocket';
import { useSessionPoller } from './hooks/useSessionPoller';

function App() {
  const merchantId = 'merchant_shop_101'; // Default POS Merchant ID
  const [activeSession, setActiveSession] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [refreshLogTrigger, setRefreshLogTrigger] = useState(0);

  // 1. WebSocket Hook
  // Receives server-side payment updates instantly
  useWebSocket((data) => {
    if (data.type === 'SESSION_UPDATE') {
      if (activeSession && activeSession.sessionId === data.sessionId) {
        if (data.status !== activeSession.status) {
          console.log(`[STATE SYNC - WS] Active session transitioned: ${activeSession.status} -> ${data.status}`);
          setActiveSession((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              status: data.status,
              // In case of verified, store transaction reference
              txnId: data.txnId || prev.txnId
            };
          });
          // Refresh the log logs in the sidebar
          setRefreshLogTrigger(prev => prev + 1);
        }
      }
    }
  });

  // 2. HTTP Poller Hook (Backup Channel)
  // Executes status polls only when the session status is 'PENDING'
  useSessionPoller(
    activeSession?.sessionId,
    activeSession && activeSession.status === 'PENDING',
    (statusData) => {
      if (activeSession && activeSession.sessionId === statusData.sessionId) {
        if (statusData.status !== activeSession.status) {
          console.log(`[STATE SYNC - POLL] Active session transitioned: ${activeSession.status} -> ${statusData.status}`);
          setActiveSession((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              status: statusData.status,
              txnId: statusData.txnId || prev.txnId
            };
          });
          // Refresh the log logs in the sidebar
          setRefreshLogTrigger(prev => prev + 1);
        }
      }
    }
  );

  const handleDismissOverlay = () => {
    console.log('[DASHBOARD] Dismissing overlay. Resetting active session...');
    setActiveSession(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Premium POS Header */}
      <header className="pos-header">
        <div className="pos-title-container">
          <Cpu className="pos-logo" size={26} />
          <div>
            <h1 className="pos-title">SafeQR POS</h1>
            <p className="pos-subtitle">Anti-Fraud UPI Terminal</p>
          </div>
        </div>

        {/* Demo Attack Simulator Panel */}
        <AttackSimulator 
          activeSession={activeSession}
          isDemoMode={isDemoMode}
          setIsDemoMode={setIsDemoMode}
        />
      </header>

      {/* Main Grid Workspace */}
      <Dashboard
        merchantId={merchantId}
        activeSession={activeSession}
        setActiveSession={setActiveSession}
        isDemoMode={isDemoMode}
        refreshLogTrigger={refreshLogTrigger}
      />

      {/* Full-screen feedback alert overlay */}
      {activeSession && activeSession.status !== 'PENDING' && (
        <ResultOverlay 
          session={activeSession} 
          onDismiss={handleDismissOverlay} 
        />
      )}
    </div>
  );
}

export default App;
