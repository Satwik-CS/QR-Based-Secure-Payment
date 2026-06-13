import React, { useEffect, useState } from 'react';
import { History, RefreshCw, IndianRupee } from 'lucide-react';

/**
 * TransactionLog Component
 * Displays the 10 most recent merchant sessions in a scrollable sidebar.
 * Includes auto-refreshing relative times and a manual refresh trigger.
 */
export function TransactionLog({ merchantId, activeSession, refreshTrigger }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [timeUpdater, setTimeUpdater] = useState(0);

  const fetchTransactions = async () => {
    if (!merchantId) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/session/recent/${merchantId}`);
      if (response.ok) {
        const data = await response.json();
        setTransactions(data);
      }
    } catch (error) {
      console.error('[TRANSACTION LOG ERROR] Failed to fetch recent transactions:', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch recent transactions on mount, merchant change, or when triggered
  useEffect(() => {
    fetchTransactions();
  }, [merchantId, activeSession, refreshTrigger]);

  // Tick relative times every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeUpdater(prev => prev + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Format creation time to relative time (e.g., "Just now", "2m ago")
  const formatTimeAgo = (dateString) => {
    const now = new Date();
    const created = new Date(dateString);
    const diffMs = now - created;
    const diffSecs = Math.floor(diffMs / 1000);

    if (diffSecs < 10) return 'Just now';
    if (diffSecs < 60) return `${diffSecs}s ago`;
    
    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    return created.toLocaleDateString();
  };

  // Render correct status badge class
  const getBadgeClass = (status) => {
    switch (status) {
      case 'PENDING': return 'badge badge-pending';
      case 'VERIFIED': return 'badge badge-verified';
      case 'FAKE': return 'badge badge-fake';
      case 'AMOUNT_MISMATCH': return 'badge badge-mismatch';
      case 'EXPIRED': return 'badge badge-expired';
      default: return 'badge';
    }
  };

  return (
    <div className="log-container glass-panel">
      <h3 className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <History size={16} />
          Recent Sales
        </span>
        <button
          onClick={fetchTransactions}
          className="sim-btn"
          style={{ background: 'transparent', boxShadow: 'none', padding: '4px', opacity: loading ? 0.5 : 0.8 }}
          disabled={loading}
          title="Refresh transaction log"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </h3>

      <div className="log-list">
        {loading && transactions.length === 0 ? (
          <div className="no-transactions">Loading history...</div>
        ) : transactions.length === 0 ? (
          <div className="no-transactions">No sales logged today.</div>
        ) : (
          transactions.map((txn) => {
            const shortSid = txn.sessionId.slice(-6).toUpperCase();
            return (
              <div key={txn.sessionId} className="log-row">
                <div className="log-left">
                  <span className="log-amount">₹{Number(txn.expectedAmount).toFixed(2)}</span>
                  <span className="log-meta">SID-{shortSid}</span>
                </div>
                <div className="log-right">
                  <span className={getBadgeClass(txn.status)}>{txn.status}</span>
                  <span className="log-time" title={new Date(txn.createdAt).toLocaleString()}>
                    {formatTimeAgo(txn.createdAt)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
