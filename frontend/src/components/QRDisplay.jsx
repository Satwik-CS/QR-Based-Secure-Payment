import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Shield, Clock, Lock, Sparkles } from 'lucide-react';

/**
 * QRDisplay Component
 * Displays the generated UPI payment QR code, transaction metadata,
 * session countdown timer, and cryptographic signature indicator.
 */
export function QRDisplay({ activeSession }) {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (!activeSession || !activeSession.expiresAt || activeSession.status !== 'PENDING') {
      setTimeLeft(0);
      return;
    }

    const calculateTimeLeft = () => {
      const difference = new Date(activeSession.expiresAt) - new Date();
      return Math.max(0, Math.floor(difference / 1000));
    };

    setTimeLeft(calculateTimeLeft());

    const intervalId = setInterval(() => {
      const remaining = calculateTimeLeft();
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(intervalId);
      }
    }, 1000);

    return () => clearInterval(intervalId);
  }, [activeSession]);

  // Format seconds to MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!activeSession) {
    return (
      <div className="qr-container glass-panel">
        <div className="qr-placeholder">
          <Shield size={64} className="pos-logo" style={{ color: 'var(--status-pending)' }} />
          <p className="qr-placeholder-text">
            Enter an amount and click <strong>Generate QR</strong> to start a secure transaction.
          </p>
        </div>
      </div>
    );
  }

  const { qrPayload, amount, sessionId, status } = activeSession;
  const shortSessionId = sessionId.slice(-6).toUpperCase();
  const isExpired = timeLeft <= 0;

  return (
    <div className="qr-container glass-panel">
      <h3 className="panel-title">
        <Sparkles size={16} />
        Secure QR Code
      </h3>

      {/* High-Contrast QR Code Wrapper */}
      <div className="qr-box-wrapper" style={{ opacity: isExpired ? 0.35 : 1 }}>
        <QRCodeSVG
          value={qrPayload}
          size={200}
          level="H"
          bgColor="#FFFFFF"
          fgColor="#000000"
          includeMargin={false}
        />
      </div>

      {/* Cryptographically Signed security indicator */}
      <div className="qr-signed-badge">
        <Lock size={12} />
        <span>Cryptographically Signed (HMAC-SHA256)</span>
      </div>

      {/* Amount and ID display */}
      <div className="qr-info-amount">
        ₹{Number(amount).toFixed(2)}
      </div>
      <div className="qr-info-session">
        Ref: SID-{shortSessionId}
      </div>

      {/* Expiry Timer */}
      {status === 'PENDING' && (
        <div className={`qr-timer ${timeLeft <= 10 ? 'warning' : ''}`}>
          <Clock size={16} />
          <span>
            {isExpired ? 'Session Expired' : `Expires in ${formatTime(timeLeft)}`}
          </span>
          {timeLeft > 0 && <span className="pulsing-dot"></span>}
        </div>
      )}
    </div>
  );
}
