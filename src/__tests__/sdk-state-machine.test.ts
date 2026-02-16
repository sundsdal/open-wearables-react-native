import { SdkStatus } from '../types';

// Mock the native module before importing the SDK
jest.mock('../NativeOpenWearablesReactNative');
jest.mock('react-native', () => ({
  NativeEventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeAllListeners: jest.fn(),
  })),
  TurboModuleRegistry: {
    getEnforcing: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/consistent-type-imports
let OpenWearablesHealthSdk: typeof import('../OpenWearablesHealthSdk').OpenWearablesHealthSdk;
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
let NativeMock: typeof import('../__mocks__/NativeOpenWearablesReactNative').default;

beforeEach(async () => {
  jest.resetModules();
  const sdkModule = await import('../OpenWearablesHealthSdk');
  OpenWearablesHealthSdk = sdkModule.OpenWearablesHealthSdk;
  const nativeMock = await import('../NativeOpenWearablesReactNative');
  NativeMock = nativeMock.default as typeof NativeMock;
});

function expectErrorWithName(promise: Promise<unknown>, name: string) {
  return expect(promise).rejects.toThrow(
    expect.objectContaining({ name }),
  );
}

describe('SDK state machine', () => {
  describe('initial state', () => {
    it('has status NotConfigured', () => {
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.NotConfigured);
    });

    it('isConfigured is false', () => {
      expect(OpenWearablesHealthSdk.isConfigured).toBe(false);
    });

    it('isSignedIn is false', () => {
      expect(OpenWearablesHealthSdk.isSignedIn).toBe(false);
    });
  });

  describe('after configure()', () => {
    beforeEach(async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();
    });

    it('has status Configured', () => {
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.Configured);
    });

    it('isConfigured is true', () => {
      expect(OpenWearablesHealthSdk.isConfigured).toBe(true);
    });
  });

  describe('after configure() with restored session', () => {
    beforeEach(async () => {
      NativeMock.restoreSession.mockResolvedValue('user-abc');
      NativeMock.isSyncActive.mockResolvedValue(false);
      await OpenWearablesHealthSdk.configure();
    });

    it('has status SignedIn', () => {
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.SignedIn);
    });

    it('currentUser is populated', () => {
      expect(OpenWearablesHealthSdk.currentUser).toEqual({ userId: 'user-abc' });
    });
  });

  describe('after signIn()', () => {
    beforeEach(async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();
      await OpenWearablesHealthSdk.signIn({
        userId: 'user-123',
        accessToken: 'tok',
      });
    });

    it('has status SignedIn', () => {
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.SignedIn);
    });

    it('currentUser.userId matches', () => {
      expect(OpenWearablesHealthSdk.currentUser?.userId).toBe('user-123');
    });
  });

  describe('after signOut()', () => {
    beforeEach(async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();
      await OpenWearablesHealthSdk.signIn({
        userId: 'user-123',
        accessToken: 'tok',
      });
      await OpenWearablesHealthSdk.signOut();
    });

    it('has status Configured', () => {
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.Configured);
    });

    it('currentUser is null', () => {
      expect(OpenWearablesHealthSdk.currentUser).toBeNull();
    });
  });

  describe('configure() failure resets state', () => {
    it('resets all state on error', async () => {
      NativeMock.configure.mockRejectedValueOnce(new Error('network error'));

      await expect(OpenWearablesHealthSdk.configure()).rejects.toThrow('network error');
      expect(OpenWearablesHealthSdk.status).toBe(SdkStatus.NotConfigured);
      expect(OpenWearablesHealthSdk.isConfigured).toBe(false);
    });
  });

  describe('guard: signIn() before configure()', () => {
    it('throws NotConfiguredError', async () => {
      await expectErrorWithName(
        OpenWearablesHealthSdk.signIn({ userId: 'u', accessToken: 't' }),
        'NotConfiguredError',
      );
    });
  });

  describe('guard: requestAuthorization() before signIn()', () => {
    it('throws NotSignedInError', async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();

      await expectErrorWithName(
        OpenWearablesHealthSdk.requestAuthorization([]),
        'NotSignedInError',
      );
    });
  });

  describe('guard: signOut() before configure()', () => {
    it('throws NotConfiguredError', async () => {
      await expectErrorWithName(OpenWearablesHealthSdk.signOut(), 'NotConfiguredError');
    });
  });

  describe('guard: resetAnchors() before configure()', () => {
    it('throws NotConfiguredError', async () => {
      await expectErrorWithName(OpenWearablesHealthSdk.resetAnchors(), 'NotConfiguredError');
    });
  });

  describe('guard: clearSyncSession() before configure()', () => {
    it('throws NotConfiguredError', async () => {
      await expectErrorWithName(OpenWearablesHealthSdk.clearSyncSession(), 'NotConfiguredError');
    });
  });

  describe('startBackgroundSync() sets isSyncActiveLocal', () => {
    it('sets isSyncActiveLocal when native returns true', async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();
      await OpenWearablesHealthSdk.signIn({ userId: 'u', accessToken: 't' });

      NativeMock.startBackgroundSync.mockResolvedValue(true);
      const result = await OpenWearablesHealthSdk.startBackgroundSync();

      expect(result).toBe(true);
      expect(OpenWearablesHealthSdk.isSyncActiveLocal).toBe(true);
    });
  });

  describe('stopBackgroundSync() clears isSyncActiveLocal', () => {
    it('clears isSyncActiveLocal', async () => {
      NativeMock.restoreSession.mockResolvedValue(null);
      await OpenWearablesHealthSdk.configure();
      await OpenWearablesHealthSdk.signIn({ userId: 'u', accessToken: 't' });

      NativeMock.startBackgroundSync.mockResolvedValue(true);
      await OpenWearablesHealthSdk.startBackgroundSync();
      expect(OpenWearablesHealthSdk.isSyncActiveLocal).toBe(true);

      await OpenWearablesHealthSdk.stopBackgroundSync();
      expect(OpenWearablesHealthSdk.isSyncActiveLocal).toBe(false);
    });
  });
});
