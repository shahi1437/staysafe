import { useEffect, useSyncExternalStore } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import { useAuthStore } from '../store/authStore';

export interface LiveNotification {
  category: string;
  url?: string;
}

const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1';
const listeners = new Set<(item: LiveNotification) => void>();
const statusListeners = new Set<() => void>();
let connected = false;

function setConnected(value: boolean) {
  connected = value;
  statusListeners.forEach((notify) => notify());
}

/** Opens one live connection while signed in. Pages keep working by normal refresh if it is unavailable. */
export function useLiveConnection() {
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!token) return;
    let closed = false;
    let connection: HubConnection | undefined;

    void (async () => {
      try {
        const { HubConnectionBuilder, HttpTransportType, LogLevel } = await import('@microsoft/signalr');
        if (closed) return;
        connection = new HubConnectionBuilder()
          .withUrl(`${API_BASE_URL}/live`, {
            accessTokenFactory: () => token,
            withCredentials: false,
            // A relative API address means the site proxy is in front, and it cannot carry WebSockets.
            transport: API_BASE_URL.startsWith('http') ? undefined : HttpTransportType.LongPolling,
          })
          .withAutomaticReconnect([2_000, 10_000, 30_000, 60_000, 120_000])
          .configureLogging(LogLevel.None)
          .build();
        connection.on('notification', (item: LiveNotification) => listeners.forEach((notify) => notify(item)));
        connection.onreconnecting(() => setConnected(false));
        connection.onreconnected(() => setConnected(true));
        connection.onclose(() => setConnected(false));
        await connection.start();
        if (closed) await connection.stop();
        else setConnected(true);
      } catch {
        setConnected(false);
      }
    })();

    return () => {
      closed = true;
      setConnected(false);
      void connection?.stop().catch(() => {});
    };
  }, [token]);
}

export function useLiveNotifications(onNotification: (item: LiveNotification) => void) {
  useEffect(() => {
    listeners.add(onNotification);
    return () => {
      listeners.delete(onNotification);
    };
  }, [onNotification]);
}

export const useIsLive = () =>
  useSyncExternalStore(
    (notify) => {
      statusListeners.add(notify);
      return () => statusListeners.delete(notify);
    },
    () => connected,
  );
