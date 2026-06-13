import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, SafeAreaView, StatusBar } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Cpu, Lock, ShieldAlert, KeyRound, ArrowLeft } from 'lucide-react-native';
import { Dashboard } from './src/screens/Dashboard';
import { SecurityFeatures } from './src/screens/SecurityFeatures';
import { ResultOverlay } from './src/components/ResultOverlay';
import { secureClient, setAuthToken, BACKEND_URL } from './src/services/api';

export default function App() {
  const merchantId = 'merchant_shop_101'; // Default POS ID
  
  // Auth states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showPinScreen, setShowPinScreen] = useState(false);
  const [enteredPin, setEnteredPin] = useState('');
  const [isLoggingInJWT, setIsLoggingInJWT] = useState(false);

  // App screen navigation
  const [currentScreen, setCurrentScreen] = useState('dashboard'); // 'dashboard' or 'security'
  const [activeSession, setActiveSession] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [refreshLogTrigger, setRefreshLogTrigger] = useState(0);

  // WebSocket Ref
  const wsRef = useRef(null);
  const retryDelayRef = useRef(1000);

  // 1. Biometric Authentication Trigger
  useEffect(() => {
    triggerAuthentication();
  }, []);

  const triggerAuthentication = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        console.log("[SECURITY - BIOMETRICS] Device supports biometrics. Prompting authentication...");
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Access SafeQR POS Cash Counter',
          fallbackLabel: 'Enter PIN Code',
          disableDeviceFallback: false,
        });

        if (result.success) {
          console.log("[SECURITY - BIOMETRICS] Authentication successful.");
          handleBootstrapping();
        } else {
          console.log("[SECURITY - BIOMETRICS] Biometrics canceled/failed. Loading PIN keypad fallback.");
          setShowPinScreen(true);
        }
      } else {
        // Emulator Limitation or Hardware Missing: Fallback to PIN
        console.log("[SECURITY - BIOMETRICS] Biometric sensors not available. Prompting PIN lock fallback.");
        setShowPinScreen(true);
      }
    } catch (error) {
      console.error("[SECURITY ERROR] Biometric authentication crashed:", error.message);
      setShowPinScreen(true);
    }
  };

  // 2. Automated JWT Bootstrapping
  const handleBootstrapping = async () => {
    setIsLoggingInJWT(true);
    try {
      console.log("[SECURITY - JWT] Attempting background auth token capture...");
      const response = await secureClient.post('/auth/login', {
        merchantId,
        password: 'admin123' // demo presentation credential
      });

      if (response.status === 200 && response.data.token) {
        setAuthToken(response.data.token);
        console.log("[SECURITY - JWT] Token successfully saved and globally attached.");
        setIsAuthenticated(true);
        setShowPinScreen(false);
        // Connect Live WebSocket stream
        connectWebSocket();
      } else {
        Alert.alert("Authentication Failure", "Failed to retrieve security token from backend.");
      }
    } catch (error) {
      console.error("[SECURITY - JWT ERROR] Connection to backend failed during login:", error.message);
      Alert.alert(
        "Offline counter", 
        "Cannot verify server state. Check if node server.js is running.",
        [{ text: "Retry", onPress: handleBootstrapping }]
      );
    } finally {
      setIsLoggingInJWT(false);
    }
  };

  // 3. WebSockets Reconnection with Exponential Backoff
  const connectWebSocket = () => {
    // Replace http:// with ws:// for socket stream
    const wsUrl = `${BACKEND_URL.replace(/^http/, 'ws')}`;
    console.log(`[WEBSOCKET] Connecting status stream to: ${wsUrl}`);

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[WEBSOCKET] Status broadcast channel successfully bound.");
      retryDelayRef.current = 1000; // Reset exponential backoff on success
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("[WEBSOCKET RECEIVE]", data);
        
        if (data.type === 'SESSION_UPDATE') {
          // Check if update corresponds to our active transaction
          setActiveSession((prev) => {
            if (prev && prev.sessionId === data.sessionId) {
              console.log(`[STATE SYNC - WS] Active session transition: ${prev.status} -> ${data.status}`);
              return {
                ...prev,
                status: data.status,
                txnId: data.txnId || prev.txnId
              };
            }
            return prev;
          });
          // Refresh transaction log list in history tab
          setRefreshLogTrigger(prev => prev + 1);
        }
      } catch (err) {
        console.error("[WEBSOCKET] Failed to parse broadcast message:", err.message);
      }
    };

    ws.onclose = () => {
      // Reconnect with exponential backoff (Requirements: dropouts, app backgrounding)
      const delay = retryDelayRef.current;
      console.warn(`[WEBSOCKET DISCONNECT] Connection closed. Retrying in ${delay}ms...`);
      setTimeout(() => {
        retryDelayRef.current = Math.min(delay * 2, 30000); // Caps out at 30 seconds backoff
        connectWebSocket();
      }, delay);
    };

    ws.onerror = (error) => {
      console.error("[WEBSOCKET ERROR] WebSocket caught exception:", error.message);
      ws.close();
    };
  };

  // 4. Fallback PIN Verification keypad logic
  const handleKeyPress = (num) => {
    if (enteredPin.length >= 4) return;
    const newPin = enteredPin + num;
    setEnteredPin(newPin);

    // Verify when 4 digits are complete
    if (newPin.length === 4) {
      if (newPin === '1234') {
        console.log("[SECURITY - PIN] 4-Digit passcode verified. Entering POS dashboard.");
        handleBootstrapping();
      } else {
        Alert.alert("Access Denied", "Incorrect Security PIN. Please try again.", [
          { text: "Retry", onPress: () => setEnteredPin('') }
        ]);
      }
    }
  };

  const handleClear = () => {
    setEnteredPin('');
  };

  const handleBackspace = () => {
    setEnteredPin(enteredPin.slice(0, -1));
  };

  const handleDismissOverlay = () => {
    setActiveSession(null);
  };

  // Render Lock Screen if not authenticated
  if (!isAuthenticated && showPinScreen) {
    return (
      <SafeAreaView style={styles.lockContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.lockHeader}>
          <KeyRound size={48} color="#10b981" />
          <Text style={styles.lockTitle}>POS Secure Lock</Text>
          <Text style={styles.lockSubtitle}>Enter 4-Digit Counter PIN to unlock terminal</Text>
        </View>

        {/* PIN Indicators */}
        <View style={styles.dotContainer}>
          {[1, 2, 3, 4].map((dot) => (
            <View 
              key={dot} 
              style={[
                styles.pinDot, 
                enteredPin.length >= dot ? styles.pinDotFilled : {}
              ]} 
            />
          ))}
        </View>

        {isLoggingInJWT ? (
          <View style={styles.authLoading}>
            <ActivityIndicator size="large" color="#10b981" />
            <Text style={styles.authLoadingText}>Authorizing JWT Credentials...</Text>
          </View>
        ) : (
          /* Keypad Layout */
          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['CLR', '0', '⌫']
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.keypadRow}>
                {row.map((key) => (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.keypadBtn, 
                      key === 'CLR' || key === '⌫' ? styles.keypadUtilityBtn : {}
                    ]}
                    onPress={() => {
                      if (key === 'CLR') handleClear();
                      else if (key === '⌫') handleBackspace();
                      else handleKeyPress(key);
                    }}
                  >
                    <Text style={styles.keypadBtnText}>{key}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
          </View>
        )}
      </SafeAreaView>
    );
  }

  // Render Loader if authenticating in background but not shown PIN lock
  if (!isAuthenticated) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" />
        <Cpu size={48} color="#10b981" style={{ marginBottom: 16 }} />
        <ActivityIndicator size="large" color="#10b981" />
        <Text style={styles.loadingText}>Unlocking SafeQR Terminal...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.appContainer}>
      <StatusBar barStyle="light-content" />
      
      {/* App Header */}
      <View style={styles.appHeader}>
        {currentScreen === 'security' ? (
          <TouchableOpacity style={styles.backBtn} onPress={() => setCurrentScreen('dashboard')}>
            <ArrowLeft size={20} color="#fff" />
            <Text style={styles.backBtnText}>Terminal</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerTitleRow}>
            <Cpu size={22} color="#10b981" />
            <Text style={styles.headerText}>SafeQR POS</Text>
          </View>
        )}
        <Text style={styles.merchantLabel}>Counter: #{merchantId.split('_').pop()}</Text>
      </View>

      {/* View routing */}
      {currentScreen === 'dashboard' ? (
        <Dashboard
          merchantId={merchantId}
          activeSession={activeSession}
          setActiveSession={setActiveSession}
          isDemoMode={isDemoMode}
          setIsDemoMode={setIsDemoMode}
          refreshLogTrigger={refreshLogTrigger}
          setRefreshLogTrigger={setRefreshLogTrigger}
          onOpenSecurity={() => setCurrentScreen('security')}
        />
      ) : (
        <SecurityFeatures onBack={() => setCurrentScreen('dashboard')} />
      )}

      {/* Webhook Captured Result Screens */}
      {activeSession && activeSession.status !== 'PENDING' && (
        <ResultOverlay 
          session={activeSession} 
          onDismiss={handleDismissOverlay} 
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  lockContainer: {
    flex: 1,
    backgroundColor: '#080c14',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 48,
  },
  lockHeader: {
    alignItems: 'center',
    marginTop: 24,
    paddingHorizontal: 32,
  },
  lockTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 14,
  },
  lockSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 6,
    textAlign: 'center',
  },
  dotContainer: {
    flexDirection: 'row',
    gap: 20,
    marginVertical: 32,
  },
  pinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#94a3b8',
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  authLoading: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authLoadingText: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 12,
  },
  keypad: {
    width: '100%',
    maxWidth: 280,
    marginBottom: 24,
    gap: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  keypadBtn: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadUtilityBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  keypadBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#080c14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 16,
  },
  appContainer: {
    flex: 1,
    backgroundColor: '#080c14',
  },
  appHeader: {
    height: 56,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  merchantLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
    textTransform: 'uppercase',
  }
});
