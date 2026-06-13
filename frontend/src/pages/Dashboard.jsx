import React, { useState } from 'react';
import { CreditCard, ArrowRight, Sparkles, IndianRupee } from 'lucide-react';
import { QRDisplay } from '../components/QRDisplay';
import { TransactionLog } from '../components/TransactionLog';

/**
 * Dashboard Component
 * Arranges the 3-panel POS terminal screen:
 * - Panel 1 (Left): New Transaction entry form
 * - Panel 2 (Center): QR Code generator and timer display
 * - Panel 3 (Right): Recent sales transaction logs
 */
export function Dashboard({ 
  merchantId, 
  activeSession, 
  setActiveSession, 
  isDemoMode,
  refreshLogTrigger 
}) {
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount greater than zero.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Build API request path, appending demo=true for 30s quick expiry if toggled
      const url = `/api/session/create${isDemoMode ? '?demo=true' : ''}`;
      
      console.log(`[DASHBOARD] Requesting QR generation for ₹${amount}...`);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId,
          amount: parseFloat(amount),
          currency: 'INR'
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error creating QR session.');
      }

      const sessionData = await response.json();
      console.log('[DASHBOARD] Session received:', sessionData);

      // Save to active session state (expectedAmount structure maps cleanly)
      setActiveSession({
        sessionId: sessionData.sessionId,
        qrPayload: sessionData.qrPayload,
        amount: parseFloat(amount),
        expiresAt: sessionData.expiresAt,
        status: 'PENDING'
      });

      // Clear input amount
      setAmount('');
    } catch (err) {
      console.error('[DASHBOARD ERROR] Failed to create QR:', err.message);
      setError(err.message || 'Connection failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="dashboard-grid">
      {/* PANEL 1: New Transaction Form */}
      <section className="glass-panel form-container">
        <h3 className="panel-title">
          <CreditCard size={16} />
          New Transaction
        </h3>
        
        <form onSubmit={handleCreateSession}>
          <div className="form-group">
            <label htmlFor="amount-input" className="form-label">
              Amount (INR)
            </label>
            <div className="input-wrapper">
              <span className="input-prefix">₹</span>
              <input
                id="amount-input"
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="form-input"
                disabled={loading || (activeSession && activeSession.status === 'PENDING')}
                required
                autoComplete="off"
              />
            </div>
            {error && (
              <span style={{ color: 'var(--status-fake)', fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}>
                {error}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={loading || (activeSession && activeSession.status === 'PENDING') || !amount}
            style={{ 
              opacity: (loading || (activeSession && activeSession.status === 'PENDING') || !amount) ? 0.6 : 1,
              cursor: (loading || (activeSession && activeSession.status === 'PENDING') || !amount) ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Generating...' : 'Generate QR'}
            <ArrowRight size={16} />
          </button>
        </form>

        {activeSession && activeSession.status === 'PENDING' && (
          <div style={{ marginTop: '2rem', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
            <span className="pulsing-dot" style={{ marginRight: '8px', verticalAlign: 'middle' }}></span>
            <span>Awaiting bank settlement... Use simulator in header to complete.</span>
          </div>
        )}
      </section>

      {/* PANEL 2: QR Code display frame */}
      <section style={{ height: '100%' }}>
        <QRDisplay activeSession={activeSession} />
      </section>

      {/* PANEL 3: Recent Transactions sidebar log */}
      <section style={{ height: '100%' }}>
        <TransactionLog 
          merchantId={merchantId} 
          activeSession={activeSession}
          refreshTrigger={refreshLogTrigger}
        />
      </section>
    </main>
  );
}
