import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  // Configuration
  configure(baseUrl: string, customSyncUrl: string | null): Promise<void>;
  signIn(
    userId: string,
    accessToken: string,
    appId: string | null,
    appSecret: string | null,
    baseUrl: string | null,
  ): Promise<void>;
  signOut(): Promise<void>;
  restoreSession(): Promise<string | null>;

  // Status
  isSessionValid(): Promise<boolean>;
  isTokenExpired(): Promise<boolean>;
  isSyncActive(): Promise<boolean>;
  getStoredCredentials(): Promise<{
    userId: string | null;
    accessToken: string | null;
    customSyncUrl: string | null;
    isSyncActive: boolean;
  }>;

  // Authorization
  requestAuthorization(types: string[]): Promise<string>;
  hasAskedForPermission(type: string): Promise<boolean>;

  // Sync
  syncNow(): Promise<void>;
  startBackgroundSync(): Promise<boolean>;
  stopBackgroundSync(): Promise<void>;
  resetAnchors(): Promise<void>;
  getSyncStatus(): Promise<{
    hasResumableSession: boolean;
    sentCount: number;
    completedTypes: number;
    isFullExport: boolean;
    createdAt: string | null;
  }>;
  resumeSync(): Promise<void>;
  clearSyncSession(): Promise<void>;

  // Utilities
  openPlatformHealthApp(): Promise<void>;
  sdkVersion(): Promise<string>;

  // Event emitter (required for RCTEventEmitter)
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.getEnforcing<Spec>(
  'OpenWearablesReactNative',
);
