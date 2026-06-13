# SafeQR POS: QR-Based Secure Payment Verification System (Phase 2)

An upgraded, production-grade Android/iOS POS (Point of Sale) mobile application to defeat UPI payment fraud, including fake screenshot spoofs and audio device announcements. Built on React Native (Expo) and a secure Node.js + Express backend, it establishes a server-side transaction reconciliation channel that fake apps cannot compromise.

---

## 🔒 Security Architecture Highlights

```mermaid
graph TD
    A[React Native Mobile POS] -->|1. JWT Authentication| B(Node.js API)
    A -->|2. SSL Pinning Interceptor| B
    A -->|3. Device Fingerprint Rate Limiting| B
    A -->|4. Local Biometrics & PIN App Lock| A
    
    C[Razorpay Webhook API] -->|5. HMAC-SHA256 Signature| D[Node Webhook Endpoint]
    D -->|6. Verify Webhook | B
    B -->|7. Hash Chain Block Audit| E[(MongoDB Ledger Chain)]
```

### 1. Cryptographic Audit Chain (Tamper-Evident Logging)
* Each payment session stores a cryptographic signature `auditHash: SHA-256(sessionId + status + expectedAmount + prevHash)`.
* **Genesis Block Hook**: On server start, a root genesis anchor block (`sessionId: 'GENESIS'`) is written directly to MongoDB, establishing the foundation of trust.
* **Hash Chaining**: Updates to session documents fetch the preceding session block's hash, locking in a continuous sequence.
* **Verification API**: Running `/api/audit/verify` traverses the entire database sequentially. If any transaction status or amount is tampered with, or if records are inserted or deleted, the hash links break, and the engine flags the compromised session ID.

### 2. Razorpay Webhook Signatures
* Webhooks use the production Razorpay signature protocol. The header `X-Razorpay-Signature` is compared using timing-attack resistant buffer checks (`crypto.timingSafeEqual`) against a SHA-256 HMAC of the raw request payload using the `RAZORPAY_WEBHOOK_SECRET`.
* Reconciles transaction status (`payment.captured` event) and extracts the `payload.payment.entity.description` containing the UPI reference (`SID-{sessionId}`).
* Automatically converts payments from paise to rupees (`amount / 100`) before running reconciliation checks.

### 3. JWT Authentication & Triplet Rate Limiting
* **Bearer Token Authorization**: Exposes `POST /auth/login` to sign a 24-hour JWT. All `/api` endpoints are guarded by JWT middleware, preventing unauthorized devices from reading terminal states or creating spoofed sessions.
* **Device Fingerprinting**: Limits transaction generation to 5 per minute per `(merchantId + deviceId + IP)` triplet composite key, preventing brute-force attacks.

### 4. Legitimate Bank Reconciliation Flow
* Customer pays via the QR code.
* The customer's UPI app executes the transaction through the bank.
* Razorpay's server captures the funds and fires the webhook to the POS backend.
* The POS backend verifies the signature, matches the exact amount (0.01 INR tolerance), updates the session to `VERIFIED`, appends to the audit chain, and broadcasts the status via WebSocket.

---

## 📱 Mobile Native UX Controls

### 1. Biometrics with 4-Digit PIN Fallback
* Secures the cash register on app launch using `expo-local-authentication` (FaceID/Fingerprint).
* If biometric sensors are missing, disabled, or running on an Android/iOS emulator, the screen automatically loads a dark-themed PIN keypad (hardcoded unlock code: `1234`), ensuring a robust fallback story.

### 2. QR "Burn-Out" Lockout
* UPI payment QR codes fade and blur after **4 minutes** (80% of session time), rendering them non-scannable.
* A Lock overlay covers the expired QR code stating *"QR Code Expired - Tap to Regenerate"*, limiting payment window exposures.
* In **Demo Speed Mode**, the burnout effect triggers after **24 seconds** (for a 30s session) so presenters can easily demonstrate the lockout logic.

### 3. Acoustic & Haptic Announcements
* **Sounds (`expo-audio`)**: Plays a cash register "chime" on success (`VERIFIED`) and a warning siren/buzzer on failure (`FAKE` / `EXPIRED`).
* **Haptics (`expo-haptics`)**:
  * `VERIFIED`: Double light vibration pulses.
  * `FAKE` / `EXPIRED`: Single long warning vibration buzz.

### 4. Custom Certificate Pinning Interceptor
* Implemented in `src/services/api.js` and `src/services/sslFetch.js` as a secure wrapper. Demonstrates manual SHA-256 certificate fingerprint validation against the backend to block Man-in-the-Middle (MITM) proxy tools.

---

## 📂 Project Structure

```
/qr-payment-verification
  /backend
    /models
      Session.js          # Updated Mongoose session (auditHash + prevHash)
    /routes
      auth.js             # [NEW] JWT Login routes
      audit.js            # [NEW] Hash chain integrity check routes
      session.js          # JWT, fingerprint rate-limiter, chain hashing
      webhook.js          # Razorpay signatures, paise conversion, chain hashing
    /middleware
      auth.js             # [NEW] JWT bearer validation middleware
    /scratch
      test_endpoints.js   # Automated Phase 2 tests (auth, Razorpay, tampering)
    server.js             # Initialized Genesis block, ws server
    .env                  # Server configs
  /frontend
    App.js                # App entry: biometrics, PIN fallback, WS backoff
    app.json              # Expo config: FaceID description permissions
    /src
      /screens
        Dashboard.js      # Tabbed layouts: POS Counter vs History Log
        SecurityFeatures.js# [NEW] Controls matrix documentation screen
      /components
        QRDisplay.js      # Native QRCodeSVG, 4m burn-out blur overlay
        ResultOverlay.js  # Mobile overlay, audio chimes, error haptic buzzes
        TransactionLog.js # Mobile recent transactions ScrollView
        AttackSimulator.js# Floating panel: Real webhook vs Fake attack trigger
      /services
        api.js            # [NEW] Axios interceptors (JWT + Device-ID)
        sslFetch.js       # [NEW] Production SSL Pinning wrapper
```

---

## 🚀 Getting Started

### 1. Backend Server Setup
1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Copy the environment variables:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   npm start
   ```
   The backend starts, connects to the database, writes the Genesis root block, and listens on port 3001.

### 2. Frontend Mobile App (Expo) Setup
1. Navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Start Expo:
   ```bash
   npm start
   ```
   This opens the Expo CLI. You can press `a` for Android Emulator, `i` for iOS Simulator, or scan the QR code using the Expo Go app on a physical device.

---

## 🧪 Webhook Integrity Tamper Test Demo
1. Generate a session for `100.00` INR and simulate a payment using the **Real Payment** button.
2. Verify that the session is listed as `VERIFIED` in the Sales History log.
3. Open a terminal and run the backend tests:
   ```bash
   node scratch/test_endpoints.js
   ```
4. The test script will automatically:
   * Fetch the active session.
   * Directly tamper with the session's database values (status modified from `VERIFIED` to `FAKE` to simulate hacker intrusion).
   * Run the `/api/audit/verify` integrity engine.
   * Flag the session ID as compromised due to an `auditHash` mismatch!
