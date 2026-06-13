import React, { useState } from 'react';
import { Shield, CheckCircle, AlertOctagon } from 'lucide-react';

/**
 * AttackSimulator Component
 * Placed in the top header. Allows simulating real and fake payment webhooks.
 * Includes a toggle for "Demo Speed Mode" (30-second session expiry).
 */
export function AttackSimulator({ activeSession, isDemoMode, setIsDemoMode }) {
  const [loading, setLoading] = useState(false);

  const simulatePayment = async (fakeValue) => {
    if (!activeSession) return;
    setLoading(true);

    try {
      // Generate a mock transaction ID for the bank payload
      const mockTxnId = `TXN-${Math.floor(1000000000 + Math.random() * 9000000000)}`;

      console.log(`[SIMULATING] Firing test webhook (fake=${fakeValue}) for session: ${activeSession.sessionId}`);

      const response = await fetch('/webhook/test-fire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fake: fakeValue,
          txnId: mockTxnId,
          amount: activeSession.amount || activeSession.expectedAmount,
          senderUPI: 'customer@okaxis',
          note: `SID-${activeSession.sessionId}`,
          status: 'SUCCESS',
          timestamp: Date.now()
        })
      });

      const data = await response.json();
      console.log('[SIMULATOR RESPONSE]', data);
    } catch (error) {
      console.error('[SIMULATOR ERROR] Failed to fire simulator webhook:', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="simulator-panel">
      {/* Demo Speed Mode Checkbox */}
      <label className="sim-toggle-demo" title="Sets session expiration to 30 seconds for quick simulator testing">
        <input
          type="checkbox"
          checked={isDemoMode}
          onChange={(e) => setIsDemoMode(e.target.checked)}
          className="sim-checkbox"
          disabled={activeSession && activeSession.status === 'PENDING'}
        />
        <span>Demo Speed Mode (30s)</span>
      </label>

      <div className="sim-label-container">
        <span className="sim-badge">Attack Simulator</span>
      </div>

      {/* Simulate Real Payment Button */}
      <button
        onClick={() => simulatePayment(false)}
        className="sim-btn sim-btn-real"
        disabled={!activeSession || activeSession.status !== 'PENDING' || loading}
        title={activeSession ? "Simulate a real bank webhook clearing the money transfer" : "Generate a QR code first"}
        style={{ opacity: (!activeSession || activeSession.status !== 'PENDING' || loading) ? 0.5 : 1 }}
      >
        <CheckCircle size={14} />
        <span>Real Payment</span>
      </button>

      {/* Simulate Fake App Attack Button */}
      <button
        onClick={() => simulatePayment(true)}
        className="sim-btn sim-btn-fake"
        disabled={!activeSession || activeSession.status !== 'PENDING' || loading}
        title={activeSession ? "Simulate a fake UPI app screen/audio attack (sends no real bank webhook)" : "Generate a QR code first"}
        style={{ opacity: (!activeSession || activeSession.status !== 'PENDING' || loading) ? 0.5 : 1 }}
      >
        <AlertOctagon size={14} />
        <span>Fake App Attack</span>
      </button>
    </div>
  );
}
