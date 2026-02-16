import { NativeEventEmitter } from 'react-native';
import NativeOpenWearablesReactNative from './NativeOpenWearablesReactNative';
import type { Subscription, SyncStatusChangeEvent } from './types';

let emitterInstance: NativeEventEmitter | null = null;

function getNativeModule() {
  return NativeOpenWearablesReactNative;
}

function getEmitter(): NativeEventEmitter {
  if (!emitterInstance) {
    emitterInstance = new NativeEventEmitter(getNativeModule());
  }
  return emitterInstance;
}

export function onLog(listener: (message: string) => void): Subscription {
  const subscription = getEmitter().addListener('onLog', (event: { message: string }) => {
    listener(event.message);
  });
  return { remove: () => subscription.remove() };
}

export function onSyncStatusChange(
  listener: (status: SyncStatusChangeEvent) => void,
): Subscription {
  const subscription = getEmitter().addListener('onSyncStatus', (event) => {
    listener(event);
  });
  return { remove: () => subscription.remove() };
}
