import { useEffect, useRef } from 'react';

/**
 * Custom React hook to poll the backend for a session's payment status.
 * 
 * @param {string} sessionId - The session ID to track.
 * @param {boolean} enabled - True if polling should run.
 * @param {function} onUpdate - Callback function triggered when a status update occurs.
 */
export function useSessionPoller(sessionId, enabled, onUpdate) {
  const onUpdateRef = useRef(onUpdate);
  
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    if (!sessionId || !enabled) return;

    console.log(`[POLLING] Initiating status polling for session: ${sessionId}`);
    let intervalId = null;

    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/session/${sessionId}/status`);
        if (!response.ok) {
          throw new Error(`Polling status error: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log(`[POLLING STATUS] Session ${sessionId}: ${data.status}`);
        
        if (onUpdateRef.current) {
          onUpdateRef.current(data);
        }

        // Stop polling if the status is no longer PENDING (e.g. VERIFIED, EXPIRED, AMOUNT_MISMATCH)
        if (data.status !== "PENDING") {
          console.log(`[POLLING] Stopping poll for ${sessionId}. Final status: ${data.status}`);
          clearInterval(intervalId);
        }
      } catch (error) {
        console.error("[POLLING ERROR] Failed to fetch session status:", error.message);
      }
    };

    // Run immediately, then every 2 seconds
    checkStatus();
    intervalId = setInterval(checkStatus, 2000);

    return () => {
      console.log(`[POLLING] Cleaning up poll for session: ${sessionId}`);
      clearInterval(intervalId);
    };
  }, [sessionId, enabled]);
}
