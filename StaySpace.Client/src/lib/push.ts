import { getData, postData } from './apiHelpers';

export type PushState = 'unsupported' | 'blocked' | 'off' | 'on';

const isSupported = () =>
  import.meta.env.PROD && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const currentSubscription = async () => {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.pushManager.getSubscription() ?? null;
};

export async function getPushState(): Promise<PushState> {
  if (!isSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return (await currentSubscription()) ? 'on' : 'off';
}

const decodeKey = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const toDto = (subscription: PushSubscription) => {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint, p256dh: keys?.p256dh, auth: keys?.auth };
};

export async function enablePush(): Promise<PushState> {
  const publicKey = await getData<string | null>('/client/push/public-key');
  if (!publicKey) return 'unsupported';
  if ((await Notification.requestPermission()) !== 'granted') return getPushState();

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) }));
  try {
    await postData('/client/push/subscribe', toDto(subscription));
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return 'on';
}

export async function disablePush(): Promise<void> {
  if (!isSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  const body = toDto(subscription);
  await subscription.unsubscribe();
  await postData('/client/push/unsubscribe', body).catch(() => {});
}
