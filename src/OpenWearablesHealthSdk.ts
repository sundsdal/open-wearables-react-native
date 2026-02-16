import NativeOpenWearablesReactNative from './NativeOpenWearablesReactNative';
import type {
  ConfigOptions,
  PermissionOutcome,
  SignInOptions,
  StoredCredentials,
  SyncStatus,
  SyncStatusChangeEvent,
  Subscription,
  User,
} from './types';
import { type HealthDataType, SdkEnvironment, SdkStatus } from './types';
import { onLog, onSyncStatusChange } from './events';
import {
  NotConfiguredError,
  NotSignedInError,
  SignInError,
} from './errors';

const Native = NativeOpenWearablesReactNative;

let _isConfigured = false;
let _currentUserId: string | null = null;
let _isSyncActive = false;

/**
 * Main entry point for the Open Wearables Health SDK.
 *
 * Enables background health data synchronization from Apple HealthKit
 * to the Open Wearables platform.
 *
 * Usage:
 * 1. await OpenWearablesHealthSdk.configure()
 * 2. await OpenWearablesHealthSdk.signIn({ userId, accessToken })
 * 3. await OpenWearablesHealthSdk.requestAuthorization([...types])
 * 4. await OpenWearablesHealthSdk.startBackgroundSync()
 */
export class OpenWearablesHealthSdk {
  private static ensureConfigured(): void {
    if (!_isConfigured) {
      throw new NotConfiguredError();
    }
  }

  private static ensureSignedIn(): void {
    OpenWearablesHealthSdk.ensureConfigured();
    if (!_currentUserId) {
      throw new NotSignedInError();
    }
  }

  // MARK: - Status Properties

  /** Current SDK status: notConfigured, configured, or signedIn. */
  static get status(): SdkStatus {
    if (!_isConfigured) return SdkStatus.NotConfigured;
    if (!_currentUserId) return SdkStatus.Configured;
    return SdkStatus.SignedIn;
  }

  /** Returns true if the SDK has been configured. */
  static get isConfigured(): boolean {
    return _isConfigured;
  }

  /** Returns true if a user is signed in. */
  static get isSignedIn(): boolean {
    return _currentUserId != null;
  }

  /** Returns the currently signed-in user, or null. */
  static get currentUser(): User | null {
    return _currentUserId ? { userId: _currentUserId } : null;
  }

  /** Returns true if background sync is active (local cache; use isSyncActive() for authoritative value). */
  static get isSyncActiveLocal(): boolean {
    return _isSyncActive;
  }

  /**
   * Configures the SDK and restores any existing session.
   *
   * Must be called before any other method. Internally restores
   * a previous user session from secure storage if one exists.
   *
   * Returns the restored userId if a session was found, or null.
   */
  static async configure(
    options: ConfigOptions = {},
  ): Promise<string | null> {
    const baseUrl =
      options.environment ?? SdkEnvironment.Production;
    try {
      await Native.configure(baseUrl, options.customSyncUrl ?? null);
      const userId: string | null = await Native.restoreSession();
      const isSyncActive = userId ? await Native.isSyncActive() : false;

      _isConfigured = true;
      _currentUserId = userId;
      _isSyncActive = isSyncActive;

      return userId;
    } catch (error) {
      _isConfigured = false;
      _currentUserId = null;
      _isSyncActive = false;
      throw error;
    }
  }

  /**
   * Signs in a user with credentials obtained from your backend.
   *
   * Pass appId, appSecret, and baseUrl to enable automatic token refresh.
   * The token is valid for 60 minutes and will be auto-refreshed before
   * sync operations if expired.
   */
  static async signIn(options: SignInOptions): Promise<User> {
    OpenWearablesHealthSdk.ensureConfigured();
    try {
      await Native.signIn(
        options.userId,
        options.accessToken,
        options.appId ?? null,
        options.appSecret ?? null,
        options.baseUrl ?? null,
      );
      _currentUserId = options.userId;
      return { userId: options.userId };
    } catch (error: unknown) {
      const nativeError = error as { message?: string; code?: string | number };
      throw new SignInError(nativeError?.message ?? 'Sign-in failed', nativeError?.code);
    }
  }

  /**
   * Signs out the current user.
   *
   * Stops background sync, clears all tokens from secure storage,
   * and clears the user session and sync state.
   */
  static async signOut(): Promise<void> {
    OpenWearablesHealthSdk.ensureConfigured();
    await Native.signOut();
    _currentUserId = null;
    _isSyncActive = false;
  }

  /**
   * Returns true if a valid user session exists.
   */
  static async isSessionValid(): Promise<boolean> {
    return Native.isSessionValid();
  }

  /**
   * Returns true if background sync is currently active.
   */
  static async isSyncActive(): Promise<boolean> {
    return Native.isSyncActive();
  }

  /**
   * Returns stored credentials for debugging/display purposes.
   */
  static async getStoredCredentials(): Promise<StoredCredentials> {
    return Native.getStoredCredentials();
  }

  /**
   * Requests authorization to access the specified health data types.
   *
   * On iOS, this presents the HealthKit authorization sheet.
   * Note: iOS HealthKit returns 'success' whenever the dialog was shown,
   * regardless of what the user selected (this is an Apple limitation).
   */
  static async requestAuthorization(
    types: HealthDataType[],
  ): Promise<PermissionOutcome> {
    OpenWearablesHealthSdk.ensureSignedIn();
    return Native.requestAuthorization(types as string[]) as Promise<PermissionOutcome>;
  }

  /**
   * Triggers an immediate incremental sync of health data.
   */
  static async syncNow(): Promise<void> {
    OpenWearablesHealthSdk.ensureSignedIn();
    return Native.syncNow();
  }

  /**
   * Starts background health data synchronization.
   *
   * Registers for background updates when new health data is available,
   * performs an initial full export if this is the first sync, and
   * schedules periodic background sync tasks.
   *
   * The sync state is persisted and auto-restores on app restart
   * when configure() is called.
   *
   * Returns true if background sync started successfully.
   */
  static async startBackgroundSync(): Promise<boolean> {
    OpenWearablesHealthSdk.ensureSignedIn();
    const started = await Native.startBackgroundSync();
    if (started) {
      _isSyncActive = true;
    }
    return started;
  }

  /**
   * Stops background health data synchronization.
   *
   * Disables all background observers and cancels scheduled tasks.
   */
  static async stopBackgroundSync(): Promise<void> {
    await Native.stopBackgroundSync();
    _isSyncActive = false;
  }

  /**
   * Resets all sync anchors and forces a full re-export on next sync.
   */
  static async resetAnchors(): Promise<void> {
    OpenWearablesHealthSdk.ensureConfigured();
    return Native.resetAnchors();
  }

  /**
   * Returns the current sync session status.
   *
   * Use this to check if there's an interrupted sync that can be resumed.
   */
  static async getSyncStatus(): Promise<SyncStatus> {
    return Native.getSyncStatus();
  }

  /**
   * Manually resumes an interrupted sync session.
   *
   * The sync is automatically resumed on app restart when configure()
   * is called. Use this to manually trigger resume, e.g. after network
   * connectivity is restored.
   */
  static async resumeSync(): Promise<void> {
    OpenWearablesHealthSdk.ensureSignedIn();
    return Native.resumeSync();
  }

  /**
   * Clears any interrupted sync session without resuming.
   *
   * Does NOT reset sync anchors — the next sync will be incremental
   * from where the last successful sync completed.
   * To fully reset and re-export all data, use resetAnchors() instead.
   */
  static async clearSyncSession(): Promise<void> {
    OpenWearablesHealthSdk.ensureConfigured();
    return Native.clearSyncSession();
  }

  /**
   * Returns true if the user has previously been prompted for the given health data type.
   */
  static async hasAskedForPermission(
    type: HealthDataType,
  ): Promise<boolean> {
    OpenWearablesHealthSdk.ensureConfigured();
    return Native.hasAskedForPermission(type as string);
  }

  /**
   * Returns true if the stored access token has expired.
   */
  static async isTokenExpired(): Promise<boolean> {
    OpenWearablesHealthSdk.ensureConfigured();
    return Native.isTokenExpired();
  }

  /**
   * Opens the platform's health app (Apple Health on iOS).
   */
  static async openPlatformHealthApp(): Promise<void> {
    return Native.openPlatformHealthApp();
  }

  /**
   * Returns the native SDK version string.
   */
  static async sdkVersion(): Promise<string> {
    return Native.sdkVersion();
  }

  /**
   * Subscribe to native SDK log messages.
   */
  static onLog(listener: (message: string) => void): Subscription {
    return onLog(listener);
  }

  /**
   * Subscribe to sync status change events.
   */
  static onSyncStatusChange(
    listener: (status: SyncStatusChangeEvent) => void,
  ): Subscription {
    return onSyncStatusChange(listener);
  }
}

export { HealthDataType, SdkEnvironment, SdkStatus } from './types';
export { NotConfiguredError, NotSignedInError, SignInError } from './errors';
export type {
  ConfigOptions,
  PermissionOutcome,
  SignInOptions,
  StoredCredentials,
  SyncStatus,
  SyncStatusChangeEvent,
  Subscription,
  User,
} from './types';
