import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Shield, Lock, Radio, Key, Award, Cpu, RefreshCw, Smartphone, Eye } from 'lucide-react-native';

export function SecurityFeatures({ onBack }) {
  const securityControls = [
    {
      title: "HMAC QR Signature",
      icon: <Lock size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "HMAC-SHA256 signs the sessionId + amount + merchantId. Prevents customers from modifying QR parameters on their phone."
    },
    {
      title: "Hash-Chain Audit Ledger",
      icon: <Cpu size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "Blockchain-style database hashing. Each session holds auditHash(sessionId+status+amount+prevHash). Spot-tampering breaks the chain, detected by audit/verify."
    },
    {
      title: "Razorpay Webhook Signature",
      icon: <Award size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "Uses X-Razorpay-Signature HMAC headers on webhooks. Independently reconciles captures, converting paise to rupees."
    },
    {
      title: "JWT Token Access Control",
      icon: <Key size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "POST /auth/login returns a 24-hour token. All /api endpoints require Bearer header tokens to block unauthenticated access."
    },
    {
      title: "Biometric & PIN Lock",
      icon: <Eye size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "Expo Local Authentication prompts FaceID/Fingerprint on start. Emulator bypass provides a 4-digit PIN fallback entry (1234)."
    },
    {
      title: "Device Rate Limiting",
      icon: <Smartphone size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "Triplets limit (merchantId + deviceId + IP) restricts session generation to 5/minute, blocking brute-force session spam."
    },
    {
      title: "WS Backoff Reconnection",
      icon: <Radio size={20} color="#10b981" />,
      status: "ACTIVE (PROD)",
      desc: "WebSocket links recover from background dropouts using exponential backoff retry algorithms to preserve screen sync."
    },
    {
      title: "SSL Certificate Pinning",
      icon: <Shield size={20} color="#f59e0b" />,
      status: "EXPO MOCK / PROD ONLY",
      desc: "Demonstrated in src/services/api.js. Production-pinned SHA-256 fingerprint blocks MITM interception, falling back to HTTP log checks in Expo Go."
    }
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Shield size={32} color="#10b981" />
        <Text style={styles.title}>SafeQR Core Security</Text>
        <Text style={styles.subtitle}>Audit logs, Webhooks & Encryption Controls</Text>
      </View>

      <View style={styles.controlsList}>
        {securityControls.map((control, idx) => (
          <View key={idx} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.titleRow}>
                {control.icon}
                <Text style={styles.cardTitle}>{control.title}</Text>
              </View>
              <Text style={control.status.includes("ACTIVE") ? styles.statusActive : styles.statusMock}>
                {control.status}
              </Text>
            </View>
            <Text style={styles.cardDesc}>{control.desc}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backButtonText}>Return to Terminal</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080c14',
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginVertical: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginTop: 10,
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    textAlign: 'center',
  },
  controlsList: {
    gap: 14,
  },
  card: {
    backgroundColor: 'rgba(30, 41, 59, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  cardDesc: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 18,
  },
  statusActive: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#10b981',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  statusMock: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  backButtonText: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
  }
});
