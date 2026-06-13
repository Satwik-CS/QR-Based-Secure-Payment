import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Switch } from 'react-native';
import { Play, AlertOctagon, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react-native';
import axios from 'axios';
import { BACKEND_URL } from '../services/api';

export function AttackSimulator({ activeSession, isDemoMode, setIsDemoMode }) {
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);

  const simulatePayment = async (fakeValue) => {
    if (!activeSession) return;
    setLoading(true);

    try {
      const mockTxnId = `pay_mock_${Math.floor(100000 + Math.random() * 900000)}`;
      
      console.log(`[SIMULATOR] Firing test webhook (fake=${fakeValue}) for: ${activeSession.sessionId}`);

      // Bypasses JWT since it simulates the external bank server firing webhooks
      const response = await axios.post(`${BACKEND_URL}/webhook/test-fire`, {
        fake: fakeValue,
        txnId: mockTxnId,
        amount: activeSession.amount,
        note: `SID-${activeSession.sessionId}`,
        status: 'SUCCESS'
      });

      console.log('[SIMULATOR RESPONSE]', response.data);
    } catch (error) {
      console.error('[SIMULATOR ERROR] Failed to simulate webhook:', error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!activeSession || activeSession.status !== 'PENDING') return null;

  return (
    <View style={styles.container}>
      <TouchableOpacity 
        style={styles.header} 
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.8}
      >
        <Text style={styles.headerTitle}>⚠️ Attack Simulator (Demo Mode)</Text>
        {expanded ? <ChevronDown size={16} color="#fff" /> : <ChevronUp size={16} color="#fff" />}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          {/* Demo Speed Mode Toggle */}
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Demo Speed Mode (30s Expiry)</Text>
            <Switch
              value={isDemoMode}
              onValueChange={setIsDemoMode}
              trackColor={{ false: '#1e293b', true: '#10b981' }}
              thumbColor={isDemoMode ? '#fff' : '#94a3b8'}
              disabled={activeSession && activeSession.status === 'PENDING'}
            />
          </View>

          <Text style={styles.helpText}>
            Trigger webhook events for: SID-{activeSession.sessionId.slice(-6).toUpperCase()}
          </Text>

          <View style={styles.buttonRow}>
            {/* Real Webhook Capture */}
            <TouchableOpacity
              onPress={() => simulatePayment(false)}
              style={[styles.btn, styles.btnReal]}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <CheckCircle size={14} color="#fff" />
                  <Text style={styles.btnText}>Real Payment</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Fake App Spoof */}
            <TouchableOpacity
              onPress={() => simulatePayment(true)}
              style={[styles.btn, styles.btnFake]}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <AlertOctagon size={14} color="#fff" />
                  <Text style={styles.btnText}>Fake App Attack</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  body: {
    padding: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  toggleLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  helpText: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 12,
    fontFamily: 'monospace',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnReal: {
    backgroundColor: '#10b981',
  },
  btnFake: {
    backgroundColor: '#ef4444',
  },
  btnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  }
});
