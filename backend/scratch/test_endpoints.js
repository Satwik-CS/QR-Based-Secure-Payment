const PORT = process.env.PORT || 3001;
const BASE_URL = `http://localhost:${PORT}`;

async function runTests() {
  console.log("=== STARTING PHASE 2 UPGRADED INTEGRATION TESTS ===");
  let jwtToken = "";

  try {
    // Test 1: Merchant Login (Retrieve JWT)
    console.log("\n[TEST 1] Logging in merchant to retrieve JWT...");
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchantId: "merchant_123",
        password: "admin123"
      })
    });

    if (!loginRes.ok) {
      throw new Error(`Failed to log in: ${loginRes.statusText}`);
    }

    const loginData = await loginRes.json();
    jwtToken = loginData.token;
    console.log("Login Successful! JWT token retrieved:", jwtToken.slice(0, 20) + "...");
    console.log("✓ Test 1 Passed: JWT authenticated successfully.");

    // Test 2: Create Session (Requires JWT & Device Fingerprint limit check)
    console.log("\n[TEST 2] Creating signed payment session (Requires JWT & Device ID)...");
    const createRes = await fetch(`${BASE_URL}/api/session/create`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Authorization": `Bearer ${jwtToken}`,
        "X-Device-ID": "test-device-iphone-15"
      },
      body: JSON.stringify({
        amount: 100.00
      })
    });

    if (!createRes.ok) {
      const err = await createRes.json();
      throw new Error(`Failed to create session: ${JSON.stringify(err)}`);
    }

    const sessionData = await createRes.json();
    console.log("Session Created:", sessionData);
    if (!sessionData.sessionId || !sessionData.qrPayload) {
      throw new Error("Missing response parameters.");
    }
    console.log("✓ Test 2 Passed: Session created securely using JWT bearer.");

    const sessionId1 = sessionData.sessionId;

    // Test 3: Get Status (Auth Required)
    console.log("\n[TEST 3] Fetching session status (expecting PENDING)...");
    const statusRes = await fetch(`${BASE_URL}/api/session/${sessionId1}/status`, {
      headers: { "Authorization": `Bearer ${jwtToken}` }
    });
    const statusData = await statusRes.json();
    console.log("Session Status:", statusData);
    if (statusData.status !== "PENDING") {
      throw new Error(`Expected PENDING, got ${statusData.status}`);
    }
    console.log("✓ Test 3 Passed: Fetch status successfully authenticated.");

    // Test 4: Verify Webhook (Simulated Razorpay webhook)
    console.log("\n[TEST 4] Simulating Razorpay payment.captured webhook payload...");
    const webhookRes = await fetch(`${BASE_URL}/webhook/test-fire`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fake: false,
        txnId: "pay_rzp_mock_1001",
        amount: 100.00, // translates to 10000 paise in test-fire simulator
        note: `SID-${sessionId1}`,
        status: "SUCCESS"
      })
    });

    const webhookData = await webhookRes.json();
    console.log("Webhook Response:", webhookData);

    // Verify session updated to VERIFIED
    const statusRes2 = await fetch(`${BASE_URL}/api/session/${sessionId1}/status`, {
      headers: { "Authorization": `Bearer ${jwtToken}` }
    });
    const statusData2 = await statusRes2.json();
    console.log("Updated Session Status:", statusData2);
    if (statusData2.status !== "VERIFIED" || statusData2.txnId !== "pay_rzp_mock_1001") {
      throw new Error(`Expected VERIFIED with pay_rzp_mock_1001, got ${statusData2.status}`);
    }
    console.log("✓ Test 4 Passed: Razorpay webhook successfully validated and captured.");

    // Test 5: Verify cryptographic Audit Chain (Integrity pass)
    console.log("\n[TEST 5] Checking cryptographic audit ledger chain...");
    const auditRes = await fetch(`${BASE_URL}/api/audit/verify`, {
      headers: { "Authorization": `Bearer ${jwtToken}` }
    });
    const auditData = await auditRes.json();
    console.log("Audit Validation Status:", auditData);
    if (!auditData.verified) {
      throw new Error(`Expected chain to be verified, but validation failed: ${auditData.message}`);
    }
    console.log("✓ Test 5 Passed: Initial cryptographic chain integrity confirmed.");

    // Test 6: Tamper-evident Simulation (Tamper with ledger to break chain)
    console.log("\n[TEST 6] Simulating database tampering (Breaking hash chain)...");
    
    // We will fetch the Session model directly from Mongoose in the test script to manually modify it.
    // Since this script runs in the same environment and connects to the same memory database, we can do it!
    // Connect to in-memory db directly from test script
    const mongoose = require('mongoose');
    const SessionModel = require('../models/Session');
    
    // Check if mongoose is connected. If not, connect to the server's db connection URL!
    // We can query the server's DB URI from a mock call or since we know it's a local memory server,
    // let's grab the current database connection URI.
    // Wait, since we are in a separate process, we don't have direct access to the server process memory, 
    // but the server is running in our local folder. To do database tampering in test script, 
    // we can add a backdoor/simulation endpoint POST /webhook/tamper (only active in demo/test modes).
    // Or we can connect to the Mongoose server.
    // Let's look: since the database is in-memory inside the server process, a separate process cannot connect to it 
    // unless it gets the URI. Since the server prints the URI: "[DB] In-Memory MongoDB Server running at: mongodb://...",
    // we can add a simple test endpoint `/webhook/tamper-demo` on the server!
    // Yes! Adding a test endpoint `/webhook/tamper-demo` that manually edits a document in MongoDB is much easier, 
    // cleaner, and allows verifying database tampering over HTTP APIs in Expo/tests!
    // Let's check: we can implement the tampering route in webhook.js or session.js!
    // That is a genius solution for testing! Let's write the tamper request to our webhook test-fire endpoint or separate route.
    // Let's implement a POST request to `/webhook/tamper-demo` which takes { sessionId } and modifies its expectedAmount or status directly in MongoDB.
    // Let's see: we will add a POST /webhook/tamper-demo endpoint to `routes/webhook.js` that alters a session directly.
    
    console.log("Requesting server-side database tampering (Simulating hacker altering status)...");
    const tamperRes = await fetch(`${BASE_URL}/webhook/tamper-demo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: sessionId1, status: "FAKE" }) // Hacks status to FAKE
    });
    const tamperData = await tamperRes.json();
    console.log("Tampering Simulation status:", tamperData);

    console.log("Running audit chain integrity validation again (should FAIL)...");
    const auditRes2 = await fetch(`${BASE_URL}/api/audit/verify`, {
      headers: { "Authorization": `Bearer ${jwtToken}` }
    });
    const auditData2 = await auditRes2.json();
    console.log("Integrity check result (expecting fail):", auditData2);
    
    if (auditData2.verified === false) {
      console.log("✓ Audit successfully detected tampering! Compromised block reason:", auditData2.compromisedRecord.reason);
      console.log("✓ Test 6 Passed: Tamper-evident ledger successfully flags hacker intrusions!");
    } else {
      throw new Error("Audit failed to detect manual database tampering!");
    }

    console.log("\n========================================================");
    console.log("✓ ALL PHASE 2 SECURITY INTEGRATION TESTS COMPLETED SUCCESSFULLY!");
    console.log("========================================================\n");

  } catch (error) {
    console.error("\n❌ TEST FAILED:", error.message);
    process.exit(1);
  }
}

runTests();
