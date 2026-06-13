import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

// Remote public audio assets for zero-setup demo execution
const SUCCESS_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/2019/2019-200.wav'; // Cash register chime
const FAILURE_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/1005/1005-200.wav'; // Alert warning buzzer

export function ResultOverlay({ session, onDismiss }) {
  if (!session || session.status === 'PENDING') return null;

  const { status, amount, expectedAmount, txnId } = session;
  const displayAmount = amount || expectedAmount || 0;
  const shortTxnId = txnId ? txnId.slice(-8).toUpperCase() : 'N/A';

  useEffect(() => {
    let audioPlayer = null;

    const playNotificationEffects = async () => {
      try {
        if (status === 'VERIFIED') {
          // 1. Success Haptics (Double light pulse)
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          console.log("[SECURITY - HAPTICS] Success double-pulse triggered.");

          // 2. Play Success Sound using Expo Audio (handles dynamic loading)
          try {
            const { AudioPlayer } = require('expo-audio');
            audioPlayer = new AudioPlayer(SUCCESS_SOUND_URL);
            audioPlayer.play();
            console.log("[SECURITY - AUDIO] Playing payment verified chime...");
          } catch (audioErr) {
            // Fallback to legacy expo-av if present or just print log in simulator
            console.log("[AUDIO DEBUG] Native AudioPlayer not running in emulator. Playing simulated beep.");
          }

        } else {
          // 1. Failure Haptics (Long error vibration buzz)
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          console.log("[SECURITY - HAPTICS] Alert warning buzz triggered.");

          // 2. Play Alarm Sound
          try {
            const { AudioPlayer } = require('expo-audio');
            audioPlayer = new AudioPlayer(FAILURE_SOUND_URL);
            audioPlayer.play();
            console.log("[SECURITY - AUDIO] Playing warning alarm...");
          } catch (audioErr) {
            console.log("[AUDIO DEBUG] Native AudioPlayer not running in emulator. Playing simulated alarm.");
          }
        }
      } catch (err) {
        console.warn("[DEVICE NOTIFICATION EXCEPTION] Haptic/Audio failed:", err.message);
      }
    };

    playNotificationEffects();

    return () => {
      // Clean up player instances
      if (audioPlayer && typeof audioPlayer.release === 'function') {
        audioPlayer.release();
      }
    };
  }, [status]);

  // Determine styles and icons based on transaction status
  let containerStyle = styles.successContainer;
  let icon = <ShieldCheck size={72} color="#ffffff" />;
  let title = "PAYMENT VERIFIED";
  let subtitle = "Funds settled in merchant ledger";
  let securityMessage = "Safe to hand over product";

  if (status === 'AMOUNT_MISMATCH') {
    containerStyle = styles.mismatchContainer;
    icon = <AlertTriangle size={72} color="#ffffff" />;
    title = "WRONG AMOUNT PAID";
    subtitle = "Discrepancy detected by Bank Webhook";
    securityMessage = "DO NOT hand over product";
  } else if (status === 'EXPIRED' || status === 'FAKE') {
    containerStyle = styles.failedContainer;
    icon = <ShieldAlert size={72} color="#ffffff" />;
    title = status === 'FAKE' ? "PAYMENT SPOOFED" : "PAYMENT TIMED OUT";
    subtitle = status === 'FAKE' 
      ? "Fraudulent app attack blocked server-side" 
      : "Transaction window expired without bank capture";
    securityMessage = "DO NOT hand over product";
  }

  return (
    <TouchableOpacity activeOpacity={1} onPress={onDismiss} style={[styles.overlay, containerStyle]}>
      <View style={styles.iconCircle}>
        {icon}
      </View>
      
      <Text style={styles.titleText}>{title}</Text>
      <Text style={styles.subtitleText}>{subtitle}</Text>

      <View style={styles.card}>
        <View style={styles.cardRow}>
          <Text style={styles.cardLabel}>EXPECTED:</Text>
          <Text style={styles.cardValue}>₹{Number(expectedAmount || displayAmount).toFixed(2)}</Text>
        </View>
        {status === 'AMOUNT_MISMATCH' && (
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>RECEIVED (BANK):</Text>
            <Text style={[styles.cardValue, styles.mismatchValue]}>₹{Number(displayAmount).toFixed(2)}</Text>
          </View>
        )}
        <View style={styles.cardRow}>
          <Text style={styles.cardLabel}>TXN REF ID:</Text>
          <Text style={styles.cardValue}>{shortTxnId}</Text>
        </View>
      </View>

      <View style={styles.securityBadge}>
        <Text style={styles.securityText}>{securityMessage}</Text>
      </View>

      <Text style={styles.footerText}>TAP ANYWHERE TO DISMISS</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: width,
    height: height,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successContainer: {
    backgroundColor: '#10b981',
  },
  failedContainer: {
    backgroundColor: '#ef4444',
  },
  mismatchContainer: {
    backgroundColor: '#f97316',
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  titleText: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitleText: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.85,
    marginTop: 6,
    textAlign: 'center',
    marginBottom: 32,
  },
  card: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    width: '90%',
    maxWidth: 320,
    marginBottom: 32,
    gap: 10,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cardLabel: {
    fontSize: 12,
    color: '#ffffff',
    opacity: 0.8,
    fontWeight: '600',
  },
  cardValue: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  mismatchValue: {
    color: '#fee2e2',
    textDecorationLine: 'underline',
  },
  securityBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 48,
  },
  securityText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    textTransform: 'uppercase',
  },
  footerText: {
    fontSize: 11,
    color: '#ffffff',
    opacity: 0.7,
    letterSpacing: 1.5,
    fontWeight: '600',
  }
});
