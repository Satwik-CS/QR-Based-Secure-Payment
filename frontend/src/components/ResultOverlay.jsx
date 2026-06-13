import React, { useEffect } from 'react';
import { Check, X, AlertTriangle, ShieldCheck, ShieldAlert } from 'lucide-react';

/**
 * ResultOverlay Component
 * Renders full-screen overlays based on transaction completion state:
 * - VERIFIED (Green)
 * - FAKE / EXPIRED (Red)
 * - AMOUNT_MISMATCH (Orange)
 */
export function ResultOverlay({ session, onDismiss }) {
  useEffect(() => {
    // Event listener to dismiss overlay on any key press
    const handleKeyDown = () => {
      onDismiss();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  if (!session || session.status === 'PENDING') return null;

  const { status, amount, expectedAmount, txnId } = session;
  const displayAmount = amount || expectedAmount || 0;
  const shortTxnId = txnId ? txnId.slice(-8).toUpperCase() : 'N/A';

  // Render Green Screen (VERIFIED)
  if (status === 'VERIFIED') {
    return (
      <div className="overlay overlay-success" onClick={onDismiss}>
        <div className="overlay-icon-wrapper">
          <Check size={56} strokeWidth={3} />
        </div>
        <h1 className="overlay-title">Payment Verified</h1>
        <p className="overlay-subtitle">Funds settled in merchant account</p>
        
        <div className="overlay-card">
          <div className="overlay-card-row">
            <span className="overlay-card-label">Received Amount:</span>
            <span className="overlay-card-value">₹{Number(displayAmount).toFixed(2)}</span>
          </div>
          <div className="overlay-card-row">
            <span className="overlay-card-label">Txn Ref ID:</span>
            <span className="overlay-card-value">{shortTxnId}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3rem' }}>
          <ShieldCheck size={28} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Safe to hand over product</h2>
        </div>

        <div className="overlay-footer">Click anywhere or press any key to dismiss</div>
      </div>
    );
  }

  // Render Orange Screen (AMOUNT_MISMATCH)
  if (status === 'AMOUNT_MISMATCH') {
    // Try to find the mismatch amount from test session object (if passed)
    const receivedAmount = session.receivedAmount || 0;
    
    return (
      <div className="overlay overlay-mismatch" onClick={onDismiss}>
        <div className="overlay-icon-wrapper">
          <AlertTriangle size={56} strokeWidth={3} />
        </div>
        <h1 className="overlay-title">Wrong Amount Paid</h1>
        <p className="overlay-subtitle">Bank webhook reported a discrepancy</p>
        
        <div className="overlay-card">
          <div className="overlay-card-row">
            <span className="overlay-card-label">Expected Amount:</span>
            <span className="overlay-card-value">₹{Number(expectedAmount).toFixed(2)}</span>
          </div>
          <div className="overlay-card-row">
            <span className="overlay-card-label">Received (Bank):</span>
            <span className="overlay-card-value" style={{ textDecoration: 'underline' }}>
              ₹{Number(receivedAmount || displayAmount).toFixed(2)}
            </span>
          </div>
          {txnId && (
            <div className="overlay-card-row">
              <span className="overlay-card-label">Txn Ref ID:</span>
              <span className="overlay-card-value">{shortTxnId}</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3rem' }}>
          <AlertTriangle size={28} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>DO NOT hand over product</h2>
        </div>

        <div className="overlay-footer">Click anywhere or press any key to dismiss</div>
      </div>
    );
  }

  // Render Red Screen (EXPIRED / FAKE)
  if (status === 'EXPIRED' || status === 'FAKE') {
    const isFake = status === 'FAKE';
    
    return (
      <div className="overlay overlay-failed" onClick={onDismiss}>
        <div className="overlay-icon-wrapper">
          <X size={56} strokeWidth={3} />
        </div>
        <h1 className="overlay-title">
          {isFake ? 'Payment Spoofed' : 'Payment Not Received'}
        </h1>
        <p className="overlay-subtitle">
          {isFake 
            ? 'Invalid payment request rejected by bank server.' 
            : 'Session timed out without confirming bank transaction.'}
        </p>

        <div className="overlay-card">
          <div className="overlay-card-row">
            <span className="overlay-card-label">Expected Amount:</span>
            <span className="overlay-card-value">₹{Number(displayAmount).toFixed(2)}</span>
          </div>
          <div className="overlay-card-row">
            <span className="overlay-card-label">Verification:</span>
            <span className="overlay-card-value">{isFake ? 'FAKE WEBHOOK BLOCKED' : 'TIMED OUT (30s/5m)'}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3rem' }}>
          <ShieldAlert size={28} />
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>DO NOT hand over product</h2>
        </div>

        <div className="overlay-footer">Click anywhere or press any key to dismiss</div>
      </div>
    );
  }

  return null;
}
