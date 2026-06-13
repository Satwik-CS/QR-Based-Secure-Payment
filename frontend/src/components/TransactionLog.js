import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { History, RefreshCw } from 'lucide-react-native';
import { secureClient } from '../services/api';

export function TransactionLog({ merchantId, activeSession, refreshTrigger }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [timeTicker, setTimeTicker] = useState(0);

  const fetchTransactions = async () => {
    if (!merchantId) return;
    setLoading(true);
    try {
      const response = await secureClient.get(`/api/session/recent/${merchantId}`);
      if (response.status === 200) {
        setTransactions(response.data);
      }
    } catch (error) {
      console.error('[MOBILE LOG ERROR] Failed to fetch transaction log:', error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [merchantId, activeSession, refreshTrigger]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeTicker(prev => prev + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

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

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'PENDING': return [styles.badge, styles.badgePending];
      case 'VERIFIED': return [styles.badge, styles.badgeVerified];
      case 'FAKE': return [styles.badge, styles.badgeFake];
      case 'AMOUNT_MISMATCH': return [styles.badge, styles.badgeMismatch];
      case 'EXPIRED': return [styles.badge, styles.badgeExpired];
      default: return styles.badge;
    }
  };

  const getStatusTextStyle = (status) => {
    switch (status) {
      case 'PENDING': return styles.textPending;
      case 'VERIFIED': return styles.textVerified;
      case 'FAKE': return styles.textFake;
      case 'AMOUNT_MISMATCH': return styles.textMismatch;
      case 'EXPIRED': return styles.textExpired;
      default: return styles.textDefault;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <History size={16} color="#94a3b8" />
          <Text style={styles.headerText}>RECENT SALES</Text>
        </View>
        <TouchableOpacity onPress={fetchTransactions} disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color="#94a3b8" />
          ) : (
            <RefreshCw size={14} color="#94a3b8" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {transactions.length === 0 ? (
          <Text style={styles.emptyText}>No sales logged today.</Text>
        ) : (
          transactions.map((txn) => {
            const shortSid = txn.sessionId.slice(-6).toUpperCase();
            return (
              <View key={txn.sessionId} style={styles.row}>
                <View>
                  <Text style={styles.amountText}>₹{Number(txn.expectedAmount).toFixed(2)}</Text>
                  <Text style={styles.refText}>SID-{shortSid}</Text>
                </View>
                <View style={styles.rightColumn}>
                  <View style={getStatusBadgeStyle(txn.status)}>
                    <Text style={[styles.badgeText, getStatusTextStyle(txn.status)]}>
                      {txn.status}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{formatTimeAgo(txn.createdAt)}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 10,
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  amountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    fontFamily: 'monospace',
  },
  refText: {
    fontSize: 11,
    color: '#94a3b8',
    fontFamily: 'monospace',
    marginTop: 2,
  },
  rightColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgePending: {
    backgroundColor: 'rgba(251, 191, 36, 0.08)',
    borderColor: 'rgba(251, 191, 36, 0.2)',
  },
  badgeVerified: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  badgeFake: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  badgeMismatch: {
    backgroundColor: 'rgba(249, 115, 22, 0.08)',
    borderColor: 'rgba(249, 115, 22, 0.2)',
  },
  badgeExpired: {
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
    borderColor: 'rgba(244, 63, 94, 0.2)',
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  textPending: { color: '#fbbf24' },
  textVerified: { color: '#10b981' },
  textFake: { color: '#ef4444' },
  textMismatch: { color: '#f97316' },
  textExpired: { color: '#f43f5e' },
  textDefault: { color: '#94a3b8' },
  timeText: {
    fontSize: 10,
    color: '#94a3b8',
  }
});
