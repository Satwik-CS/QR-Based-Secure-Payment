import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Keyboard } from 'react-native';
import { CreditCard, History, Shield, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { QRDisplay } from '../components/QRDisplay';
import { TransactionLog } from '../components/TransactionLog';
import { AttackSimulator } from '../components/AttackSimulator';
import { secureClient } from '../services/api';

export function Dashboard({ 
  merchantId, 
  activeSession, 
  setActiveSession, 
  isDemoMode, 
  setIsDemoMode, 
  refreshLogTrigger,
  setRefreshLogTrigger,
  onOpenSecurity 
}) {
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('terminal'); // 'terminal' or 'history'

  const handleCreateQR = async () => {
    Keyboard.dismiss();
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid amount.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log(`[MOBILE POS] Requesting QR for ₹${amount}...`);
      
      // Axios instance automatically attaches Bearer Token and Device-ID
      const response = await secureClient.post(`/api/session/create${isDemoMode ? '?demo=true' : ''}`, {
        amount: parseFloat(amount)
      });

      if (response.status === 201) {
        const data = response.data;
        setActiveSession({
          sessionId: data.sessionId,
          qrPayload: data.qrPayload,
          amount: parseFloat(amount),
          expiresAt: data.expiresAt,
          status: 'PENDING'
        });
        setAmount('');
      } else {
        throw new Error(response.data.error || 'Failed to generate session.');
      }
    } catch (err) {
      console.error('[MOBILE POS ERROR]', err.message);
      setError(err.response?.data?.error || err.message || 'Connection failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = () => {
    setActiveSession(null);
  };

  return (
    <View style={styles.container}>
      {/* Tab Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'terminal' ? styles.tabActive : {}]}
          onPress={() => setActiveTab('terminal')}
        >
          <CreditCard size={18} color={activeTab === 'terminal' ? '#10b981' : '#94a3b8'} />
          <Text style={[styles.tabText, activeTab === 'terminal' ? styles.tabTextActive : {}]}>
            Terminal
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'history' ? styles.tabActive : {}]}
          onPress={() => setActiveTab('history')}
        >
          <History size={18} color={activeTab === 'history' ? '#10b981' : '#94a3b8'} />
          <Text style={[styles.tabText, activeTab === 'history' ? styles.tabTextActive : {}]}>
            Sales History
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Contents */}
      {activeTab === 'terminal' ? (
        <View style={styles.terminalContent}>
          {/* New Transaction Input Form (only show if no active session PENDING) */}
          {(!activeSession || activeSession.status !== 'PENDING') ? (
            <View style={styles.formCard}>
              <Text style={styles.sectionLabel}>NEW TRANSACTION</Text>
              
              <View style={styles.inputWrapper}>
                <Text style={styles.currencyPrefix}>₹</Text>
                <TextInput
                  value={amount}
                  onChangeText={(val) => {
                    setAmount(val);
                    setError('');
                  }}
                  placeholder="0.00"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  keyboardType="numeric"
                  style={styles.amountInput}
                  disabled={loading}
                  maxLength={10}
                />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity 
                style={styles.submitBtn} 
                onPress={handleCreateQR}
                disabled={loading || !amount}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Text style={styles.submitBtnText}>Generate QR</Text>
                    <ArrowRight size={16} color="#fff" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.activePromptCard}>
              <ShieldCheck size={18} color="#10b981" />
              <Text style={styles.activePromptText}>
                Active session. Awaiting Razorpay webhook capture...
              </Text>
            </View>
          )}

          {/* Active QR Frame */}
          <View style={styles.qrCard}>
            <QRDisplay 
              activeSession={activeSession} 
              isDemoMode={isDemoMode}
              onRegenerate={handleRegenerate}
            />
          </View>

          {/* Webhook trigger controllers */}
          <AttackSimulator 
            activeSession={activeSession}
            isDemoMode={isDemoMode}
            setIsDemoMode={setIsDemoMode}
          />
        </View>
      ) : (
        <View style={styles.historyContent}>
          <TransactionLog 
            merchantId={merchantId} 
            activeSession={activeSession}
            refreshTrigger={refreshLogTrigger}
          />
        </View>
      )}

      {/* Floating Security Button */}
      <TouchableOpacity style={styles.securityFloatingBtn} onPress={onOpenSecurity}>
        <Shield size={20} color="#fff" />
        <Text style={styles.securityFloatingBtnText}>Security Details</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080c14',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#10b981',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabTextActive: {
    color: '#fff',
  },
  terminalContent: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  historyContent: {
    flex: 1,
  },
  formCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    margin: 16,
    padding: 16,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 1,
    marginBottom: 10,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    paddingHorizontal: 16,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#94a3b8',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    paddingVertical: 10,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 11,
    marginTop: 8,
    fontWeight: '600',
  },
  submitBtn: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 14,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  activePromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 10,
    padding: 12,
    margin: 16,
  },
  activePromptText: {
    color: '#10b981',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  qrCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  securityFloatingBtn: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  securityFloatingBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  }
});
