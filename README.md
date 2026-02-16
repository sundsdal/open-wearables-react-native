# Open Wearables React Native SDK

A React Native library for secure background health data synchronization from Apple HealthKit (iOS) to the Open Wearables platform.

> **Part of [Open Wearables](https://github.com/the-momentum/open-wearables)** - a self-hosted platform to unify wearable health data through one AI-ready API.

## Features

- **Simple Token Authentication** - Backend generates accessToken, SDK uses it directly
- **Background Sync** - Health data syncs even when app is in background
- **Incremental Updates** - Only syncs new data using anchored queries
- **Secure Storage** - Credentials stored in iOS Keychain
- **Wide Data Support** - Steps, heart rate, workouts, sleep, and more
- **Expo Compatible** - Includes config plugin for automated setup

---

## Authentication Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SECURE ZONE                                    │
│                         (Server-to-Server, HTTPS)                           │
│                                                                             │
│  ┌──────────────────┐                      ┌─────────────────┐             │
│  │  Your Backend    │   Generate Token     │  Open Wearables │             │
│  │                  │   (with API Key)     │  Platform       │             │
│  │  [API Key here]  │─────────────────────>│                 │             │
│  │                  │                      │                 │             │
│  │                  │<─────────────────────│                 │             │
│  │                  │   { accessToken,     │                 │             │
│  │                  │     userId }         │                 │             │
│  └────────┬─────────┘                      └────────┬────────┘             │
│           │                                         │                       │
└───────────│─────────────────────────────────────────│───────────────────────┘
            │                                         │
            │ userId + accessToken                    │
            │ (NO API Key!)                          │
            ▼                                         │
┌───────────────────────┐                            │
│  Mobile App           │                            │
│  (React Native SDK)   │   Health data sync         │
│                       │───────────────────────────>│
│  [Keychain storage]   │   (Bearer accessToken)     │
└───────────────────────┘                            │
```

### Step-by-Step Flow

1. **User logs into your app** (your own authentication)

2. **Mobile app requests credentials from YOUR backend**
   ```
   POST /api/health/connect
   Authorization: Bearer <your-user-jwt>
   ```

3. **Your backend generates credentials** (server-to-server with API Key)
   ```http
   POST https://api.openwearables.com/v1/tokens
   X-API-Key: sk_live_your_secret_key
   Content-Type: application/json

   { "externalId": "user-123" }
   ```

   Response:
   ```json
   {
     "userId": "usr_abc123",
     "accessToken": "at_..."
   }
   ```

4. **Your backend returns credentials to mobile app**
   ```json
   {
     "userId": "usr_abc123",
     "accessToken": "at_..."
   }
   ```

5. **Mobile app signs in with the SDK**
   ```typescript
   const user = await OpenWearablesHealthSdk.signIn({
     userId: response.userId,
     accessToken: response.accessToken,
   });
   ```

6. **SDK stores credentials securely** in iOS Keychain

7. **Health data syncs using accessToken**
   ```http
   POST https://api.openwearables.com/sdk/users/{userId}/sync/apple
   Authorization: at_...
   ```

---

## Requirements

- iOS 14+
- React Native 0.73+
- Not compatible with Expo Go (requires custom native modules)
- HealthKit enabled in Xcode target

---

## Installation

### 1. Install Package

```sh
npm install open-wearables-react-native
cd ios && pod install
```

### 2. iOS Configuration

Add to your `Info.plist`:

```xml
<key>NSHealthShareUsageDescription</key>
<string>This app syncs your health data to your account.</string>

<key>UIBackgroundModes</key>
<array>
    <string>processing</string>
</array>

<key>BGTaskSchedulerPermittedIdentifiers</key>
<array>
    <string>com.openwearables.healthsdk.task.refresh</string>
    <string>com.openwearables.healthsdk.task.process</string>
</array>
```

Enable HealthKit in Xcode: Target > Signing & Capabilities > + HealthKit.

### 3. AppDelegate Hooks (Required for Background Sync)

#### Swift (`AppDelegate.swift`)

```swift
import OpenWearablesReactNative

@main
class AppDelegate: RCTAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    OpenWearablesReactNativeAppDelegateHelper.restoreOnLaunch()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  override func application(
    _ application: UIApplication,
    handleEventsForBackgroundURLSession identifier: String,
    completionHandler: @escaping () -> Void
  ) {
    OpenWearablesReactNativeAppDelegateHelper.setBackgroundCompletionHandler(completionHandler)
  }
}
```

#### Objective-C (`AppDelegate.mm`)

```objc
#if __has_include(<OpenWearablesReactNative/OpenWearablesReactNative-Swift.h>)
#import <OpenWearablesReactNative/OpenWearablesReactNative-Swift.h>
#else
#import <open_wearables_react_native/open_wearables_react_native-Swift.h>
#endif

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  [OpenWearablesReactNativeAppDelegateHelper restoreOnLaunch];
  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (void)application:(UIApplication *)application
handleEventsForBackgroundURLSession:(NSString *)identifier
  completionHandler:(void (^)(void))completionHandler
{
  [OpenWearablesReactNativeAppDelegateHelper setBackgroundCompletionHandler:completionHandler];
}
```

### Expo Setup

If using Expo with a development build, add the plugin to `app.json`:

```json
{
  "expo": {
    "plugins": [
      [
        "open-wearables-react-native",
        {
          "healthSharePermission": "Allow MyApp to sync your health data"
        }
      ]
    ]
  }
}
```

The Expo plugin automatically configures Info.plist, entitlements, background modes, and injects the AppDelegate hooks.

---

## Backend Integration

Your backend needs ONE endpoint to generate credentials:

```javascript
// Node.js / Express example
app.post('/api/health/connect', authenticateUser, async (req, res) => {
  // 1. Get your authenticated user
  const userId = req.user.id;

  // 2. Call Open Wearables API to generate token
  const response = await fetch('https://api.openwearables.com/v1/tokens', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': process.env.OPENWEARABLES_API_KEY, // Secret! Never expose!
    },
    body: JSON.stringify({
      externalId: userId.toString(),
    }),
  });

  const { userId: owUserId, accessToken } = await response.json();

  // 3. Return credentials (NOT the API Key!)
  res.json({ userId: owUserId, accessToken });
});
```

---

## SDK Usage

### 1. Configure (once at app start)

```typescript
import { OpenWearablesHealthSdk, SdkEnvironment } from 'open-wearables-react-native';

await OpenWearablesHealthSdk.configure({
  environment: SdkEnvironment.Production,
});

// Or with custom URL for local testing:
await OpenWearablesHealthSdk.configure({
  customSyncUrl: 'http://localhost:3000/sdk/users/{user_id}/sync/apple',
});

// Session is automatically restored if user was previously signed in
if (OpenWearablesHealthSdk.isSignedIn) {
  console.log('Welcome back,', OpenWearablesHealthSdk.currentUser?.userId);
}
```

### 2. Sign In

```typescript
// Get credentials from YOUR backend
const response = await yourApi.post('/health/connect');

// Sign in with the credentials
try {
  const user = await OpenWearablesHealthSdk.signIn({
    userId: response.userId,
    accessToken: response.accessToken,
  });
  console.log('Connected:', user.userId);
} catch (error) {
  if (error instanceof SignInError) {
    console.log('Failed:', error.message);
  }
}

// With automatic token refresh (optional):
const user = await OpenWearablesHealthSdk.signIn({
  userId: response.userId,
  accessToken: response.accessToken,
  appId: 'your-app-id',
  appSecret: 'your-app-secret',
  baseUrl: 'https://api.openwearables.io',
});
```

### 3. Request Permissions

```typescript
import { HealthDataType } from 'open-wearables-react-native';

const outcome = await OpenWearablesHealthSdk.requestAuthorization([
  HealthDataType.Steps,
  HealthDataType.HeartRate,
  HealthDataType.Sleep,
  HealthDataType.Workout,
]);
```

> **Note:** iOS HealthKit always returns `'success'` when the authorization dialog is shown, regardless of the user's choices. This is an Apple privacy limitation.

### 4. Start Background Sync

```typescript
await OpenWearablesHealthSdk.startBackgroundSync();
```

### 5. Monitor Sync (optional)

```typescript
// Listen to log messages
const logSub = OpenWearablesHealthSdk.onLog((message) => {
  console.log('[HealthSDK]', message);
});

// Listen to sync status changes
const statusSub = OpenWearablesHealthSdk.onSyncStatusChange((event) => {
  if (event.isSyncing) {
    console.log('Sync in progress...');
  } else if (event.error) {
    console.log('Sync error:', event.error);
  } else {
    console.log('Sync completed');
  }
});

// Clean up when done
logSub.remove();
statusSub.remove();
```

### 6. Check Sync Status

```typescript
const status = await OpenWearablesHealthSdk.getSyncStatus();
if (status.hasResumableSession) {
  console.log(`Sync interrupted, ${status.sentCount} records already sent`);
  // Manually resume if needed
  await OpenWearablesHealthSdk.resumeSync();
}
```

### 7. Sign Out

```typescript
await OpenWearablesHealthSdk.signOut();
// All credentials cleared from Keychain
```

---

## Complete Example

```typescript
import {
  OpenWearablesHealthSdk,
  HealthDataType,
  SdkStatus,
  SignInError,
} from 'open-wearables-react-native';

class HealthService {
  private api: ApiClient;

  async connect() {
    // 1. Configure SDK (once)
    await OpenWearablesHealthSdk.configure();

    // 2. Check current status
    switch (OpenWearablesHealthSdk.status) {
      case SdkStatus.SignedIn:
        // Already signed in, check if sync is active
        if (!OpenWearablesHealthSdk.isSyncActiveLocal) {
          await this.startSync();
        }
        return;

      case SdkStatus.Configured:
        // Need to sign in
        await this.signIn();
        await this.startSync();
        return;

      case SdkStatus.NotConfigured:
        throw new Error('SDK not configured');
    }
  }

  private async signIn() {
    // Get credentials from your backend
    const response = await this.api.post('/health/connect');

    // Sign in with SDK (with optional auto-refresh)
    await OpenWearablesHealthSdk.signIn({
      userId: response.userId,
      accessToken: response.accessToken,
      appId: response.appId,       // optional, for token refresh
      appSecret: response.appSecret, // optional, for token refresh
      baseUrl: response.baseUrl,    // optional, for token refresh
    });
  }

  private async startSync() {
    await OpenWearablesHealthSdk.requestAuthorization(
      Object.values(HealthDataType),
    );
    await OpenWearablesHealthSdk.startBackgroundSync();
  }

  async disconnect() {
    await OpenWearablesHealthSdk.stopBackgroundSync();
    await OpenWearablesHealthSdk.signOut();
  }

  async checkSyncStatus() {
    const status = await OpenWearablesHealthSdk.getSyncStatus();
    if (status.hasResumableSession) {
      console.log(`Resumable sync: ${status.sentCount} records sent`);
      await OpenWearablesHealthSdk.resumeSync();
    }
  }
}
```

---

## Supported Health Data Types

| Category | Types |
|----------|-------|
| **Activity** | Steps, DistanceWalkingRunning, DistanceCycling, FlightsClimbed, WalkingSpeed, WalkingStepLength, WalkingAsymmetryPercentage, WalkingDoubleSupportPercentage, SixMinuteWalkTestDistance |
| **Energy** | ActiveEnergy, BasalEnergy |
| **Heart** | HeartRate, RestingHeartRate, HeartRateVariabilitySDNN, Vo2Max, OxygenSaturation |
| **Respiratory** | RespiratoryRate |
| **Body** | BodyMass, Height, BMI, BodyFatPercentage, LeanBodyMass, WaistCircumference (iOS 16+), BodyTemperature |
| **Blood Glucose / Insulin** | BloodGlucose, InsulinDelivery (iOS 16+) |
| **Blood Pressure** | BloodPressure, BloodPressureSystolic, BloodPressureDiastolic |
| **Nutrition** | DietaryEnergyConsumed, DietaryCarbohydrates, DietaryProtein, DietaryFatTotal, DietaryWater |
| **Sleep** | Sleep, MindfulSession |
| **Reproductive** | MenstrualFlow, CervicalMucusQuality, OvulationTestResult, SexualActivity |
| **Workouts** | Workout |

---

## API Reference

### OpenWearablesHealthSdk

| Method | Description |
|--------|-------------|
| `configure(options?)` | Initialize SDK and restore session |
| `signIn(options)` | Sign in with credentials from backend |
| `signOut()` | Sign out and clear all credentials |
| `requestAuthorization(types)` | Request health data permissions |
| `startBackgroundSync()` | Enable background sync |
| `stopBackgroundSync()` | Disable background sync |
| `syncNow()` | Trigger immediate sync |
| `resetAnchors()` | Reset sync state (forces full re-export) |
| `getStoredCredentials()` | Get stored credentials for debugging |
| `getSyncStatus()` | Get current sync session status |
| `resumeSync()` | Manually resume interrupted sync |
| `clearSyncSession()` | Clear interrupted sync without resuming |
| `isSessionValid()` | Check if session is valid (async, authoritative) |
| `isSyncActive()` | Check if sync is active (async, authoritative) |
| `onLog(listener)` | Subscribe to native SDK log messages |
| `onSyncStatusChange(listener)` | Subscribe to sync status changes |

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `status` | `SdkStatus` | Current SDK status |
| `isConfigured` | `boolean` | SDK is configured |
| `isSignedIn` | `boolean` | User is signed in |
| `currentUser` | `User \| null` | Current user info |
| `isSyncActiveLocal` | `boolean` | Background sync active (cached) |

### SdkStatus

| Status | Description |
|--------|-------------|
| `NotConfigured` | SDK not configured, call `configure()` |
| `Configured` | SDK configured, but no user signed in |
| `SignedIn` | User signed in, ready to sync |

### SdkEnvironment

| Environment | Description |
|-------------|-------------|
| `Production` | Production environment (default) |
| `Sandbox` | Sandbox/Development environment for testing |

### SyncStatus

| Field | Type | Description |
|-------|------|-------------|
| `hasResumableSession` | `boolean` | Whether there's an interrupted sync to resume |
| `sentCount` | `number` | Number of records already sent in this session |
| `completedTypes` | `number` | Number of data types completed |
| `isFullExport` | `boolean` | Whether this is a full export or incremental sync |
| `createdAt` | `string \| null` | ISO 8601 timestamp when sync started |

### Errors

| Error | When Thrown |
|-------|------------|
| `NotConfiguredError` | `configure()` was not called |
| `NotSignedInError` | No user signed in |
| `SignInError` | Sign-in failed (has `.code` property) |

---

## Troubleshooting

### `The package doesn't seem to be linked`

Make sure you've run `pod install` in the `ios/` directory and rebuilt the app. This SDK is not compatible with Expo Go.

### Background sync not working

1. Verify `restoreOnLaunch()` is called in your AppDelegate
2. Check that `UIBackgroundModes` includes `processing` in Info.plist
3. Ensure `BGTaskSchedulerPermittedIdentifiers` includes both task IDs
4. HealthKit capability must be enabled in Xcode

### Authorization always returns `'success'`

This is expected iOS behavior. Apple HealthKit does not reveal whether the user granted or denied specific permissions. The SDK returns `'success'` whenever the authorization dialog was presented.

### Token refresh

Access tokens expire after 60 minutes. To enable automatic refresh, pass `appId`, `appSecret`, and `baseUrl` when calling `signIn()`. The SDK will refresh the token before sync operations when it's close to expiry.

---

## License

MIT License
