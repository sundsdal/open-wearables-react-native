import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  OpenWearablesHealthSdk,
  HealthDataType,
  NotSignedInError,
} from 'open-wearables-react-native';
import { addLog } from './log-store';

const GREEN = '#34C759';
const RED = '#FF3B30';
const PINK = '#FF2D55';
const BLUE = '#007AFF';
const BG = '#F2F2F7';

function timestamp(): string {
  return new Date().toISOString().split('T')[1]!.split('.')[0]!;
}

export default function HealthSyncScreen() {
  const router = useRouter();

  const [userId, setUserId] = useState('');
  const [token, setToken] = useState('');
  const [customUrl, setCustomUrl] = useState(
    'https://api.openwearables.io/api/v1/',
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function setStatus(message: string) {
    if (!mountedRef.current) return;
    setStatusMessage(message);
    addLog(`${timestamp()} ${message}`);
  }

  useEffect(() => {
    const logSub = OpenWearablesHealthSdk.onLog((message) => {
      addLog(`${timestamp()} ${message}`);
    });
    const syncSub = OpenWearablesHealthSdk.onSyncStatusChange((status) => {
      if (!mountedRef.current) return;
      setIsSyncing(status.isSyncing);
      if (status.error) {
        setStatus(`Sync error: ${status.error}`);
      }
    });

    autoConfigureOnStartup();

    return () => {
      logSub.remove();
      syncSub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function autoConfigureOnStartup() {
    setIsLoading(true);
    try {
      const credentials = await OpenWearablesHealthSdk.getStoredCredentials();
      const hasUserId = !!credentials.userId;
      const hasToken = !!credentials.accessToken;
      const wasSyncActive = credentials.isSyncActive;

      if (credentials.userId) setUserId(credentials.userId);
      if (credentials.accessToken) setToken(credentials.accessToken);

      if (hasUserId && hasToken && wasSyncActive) {
        const restored = await OpenWearablesHealthSdk.configure({
          customSyncUrl: credentials.customSyncUrl ?? undefined,
        });
        if (restored) {
          setIsSignedIn(true);
          const syncing = await OpenWearablesHealthSdk.isSyncActive();
          setIsSyncing(syncing);
          setStatus('Session restored');
        }
      }
    } catch (e) {
      // Silent — startup restore is best-effort
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function loginWithToken() {
    const trimmedUserId = userId.trim();
    const trimmedToken = token.trim();
    const trimmedUrl = customUrl.trim();

    if (!trimmedUserId || !trimmedToken) {
      setStatus('Please fill User ID and Token');
      return;
    }

    setIsLoading(true);
    try {
      let fullSyncUrl: string;
      if (trimmedUrl.includes('{user_id}')) {
        fullSyncUrl = trimmedUrl;
      } else {
        const baseUrl =
          trimmedUrl || 'https://api.openwearables.io/api/v1/';
        const normalizedBase = baseUrl.endsWith('/')
          ? baseUrl.slice(0, -1)
          : baseUrl;
        fullSyncUrl = `${normalizedBase}/sdk/users/{user_id}/sync/apple`;
      }

      await OpenWearablesHealthSdk.configure({ customSyncUrl: fullSyncUrl });

      setStatus('Signing in...');
      const authToken = trimmedToken.startsWith('Bearer ')
        ? trimmedToken
        : `Bearer ${trimmedToken}`;
      await OpenWearablesHealthSdk.signIn({
        userId: trimmedUserId,
        accessToken: authToken,
      });

      setIsSignedIn(true);
      const syncing = await OpenWearablesHealthSdk.isSyncActive();
      setIsSyncing(syncing);
      setStatus('Connected successfully');
    } catch (e: any) {
      setStatus(`Connection failed: ${e?.message ?? e}`);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function requestAuthorization() {
    setIsLoading(true);
    try {
      const allTypes = Object.values(HealthDataType);
      const outcome = await OpenWearablesHealthSdk.requestAuthorization(
        allTypes,
      );
      const authorized = outcome === 'success';
      setIsAuthorized(authorized);
      setStatus(authorized ? 'Authorized' : 'Authorization denied');
    } catch (e: any) {
      if (e instanceof NotSignedInError) {
        setStatus('Sign in first');
      } else {
        setStatus(`Error: ${e?.message ?? e}`);
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function startBackgroundSync() {
    setIsLoading(true);
    try {
      const started = await OpenWearablesHealthSdk.startBackgroundSync();
      setIsSyncing(started);
      setStatus(started ? 'Sync started' : 'Could not start sync');
    } catch (e: any) {
      if (e instanceof NotSignedInError) {
        setStatus('Sign in first');
      } else {
        setStatus(`Error: ${e?.message ?? e}`);
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function stopBackgroundSync() {
    setIsLoading(true);
    try {
      await OpenWearablesHealthSdk.stopBackgroundSync();
      setIsSyncing(false);
      setStatus('Sync stopped');
    } catch (e: any) {
      setStatus(`Error: ${e?.message ?? e}`);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function syncNow() {
    setIsLoading(true);
    try {
      await OpenWearablesHealthSdk.syncNow();
      setStatus('Sync triggered');
    } catch (e: any) {
      if (e instanceof NotSignedInError) {
        setStatus('Sign in first');
      } else {
        setStatus(`Error: ${e?.message ?? e}`);
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  async function signOut() {
    setIsLoading(true);
    try {
      await OpenWearablesHealthSdk.signOut();
      setStatus('Signed out');
      setIsSignedIn(false);
      setIsAuthorized(false);
      setIsSyncing(false);
      setToken('');
    } catch (e: any) {
      setStatus(`Error: ${e?.message ?? e}`);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }

  const truncatedUserId =
    userId.length > 8 ? `${userId.substring(0, 8)}...` : userId;

  const isError =
    statusMessage.toLowerCase().includes('error') ||
    statusMessage.toLowerCase().includes('failed');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Health Sync</Text>
        <Pressable
          onPress={() => router.push('/logs-screen')}
          hitSlop={12}
        >
          <Text style={styles.headerIcon}>📄</Text>
        </Pressable>
      </View>

      {/* Status Card */}
      <View style={[styles.card, styles.statusCard]}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isSyncing ? GREEN : RED },
          ]}
        >
          <Text style={styles.statusDotIcon}>
            {isSyncing ? '✓' : '✕'}
          </Text>
        </View>
        <View style={styles.statusText}>
          <Text style={styles.statusTitle}>
            {isSyncing ? 'Syncing Active' : 'Not Syncing'}
          </Text>
          <Text style={styles.statusSubtitle}>
            {isSignedIn
              ? `Connected as ${truncatedUserId}`
              : 'Not connected'}
          </Text>
        </View>
        {isLoading && (
          <ActivityIndicator size="small" color="#999" />
        )}
      </View>

      {/* Connect Form or Actions */}
      {!isSignedIn ? (
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>CONNECT</Text>
          </View>

          <InputRow
            icon="👤"
            placeholder="User ID"
            value={userId}
            onChangeText={setUserId}
          />
          <Divider />
          <InputRow
            icon="🔒"
            placeholder="Token"
            value={token}
            onChangeText={setToken}
            secureTextEntry
          />
          <Divider />
          <InputRow
            icon="🔗"
            placeholder="API URL"
            value={customUrl}
            onChangeText={setCustomUrl}
          />

          <View style={styles.buttonContainer}>
            <Pressable
              style={[
                styles.connectButton,
                isLoading && styles.connectButtonDisabled,
              ]}
              onPress={loginWithToken}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.connectButtonText}>Connect</Text>
              )}
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          {!isAuthorized && (
            <ActionTile
              icon="♥"
              iconColor={PINK}
              title="Authorize Health"
              subtitle="Grant access to health data"
              onPress={requestAuthorization}
              disabled={isLoading}
            />
          )}
          {isAuthorized && (
            <>
              <ActionTile
                icon={isSyncing ? '⏸' : '▶'}
                iconColor={GREEN}
                title={isSyncing ? 'Stop Sync' : 'Start Sync'}
                subtitle={
                  isSyncing
                    ? 'Background sync is active'
                    : 'Begin syncing health data'
                }
                onPress={
                  isSyncing ? stopBackgroundSync : startBackgroundSync
                }
                disabled={isLoading}
              />
              <Divider />
              <ActionTile
                icon="↻"
                iconColor={BLUE}
                title="Sync Now"
                subtitle="Force an immediate sync"
                onPress={syncNow}
                disabled={isLoading}
              />
            </>
          )}
          <Divider />
          <ActionTile
            icon="↩"
            iconColor={RED}
            title="Disconnect"
            subtitle="Sign out and stop syncing"
            onPress={signOut}
            disabled={isLoading}
            destructive
          />
        </View>
      )}

      {/* Status Message */}
      {statusMessage !== '' && (
        <View
          style={[
            styles.statusBanner,
            {
              backgroundColor: isError
                ? 'rgba(255, 59, 48, 0.1)'
                : 'rgba(52, 199, 89, 0.1)',
            },
          ]}
        >
          <Text
            style={[
              styles.statusBannerIcon,
              { color: isError ? RED : GREEN },
            ]}
          >
            {isError ? '⚠' : '✓'}
          </Text>
          <Text
            style={[
              styles.statusBannerText,
              { color: isError ? RED : GREEN },
            ]}
          >
            {statusMessage}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function InputRow({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
}: {
  icon: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.inputRow}>
      <Text style={styles.inputIcon}>{icon}</Text>
      <TextInput
        style={styles.textInput}
        placeholder={placeholder}
        placeholderTextColor="#C7C7CC"
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

function ActionTile({
  icon,
  iconColor,
  title,
  subtitle,
  onPress,
  disabled,
  destructive,
}: {
  icon: string;
  iconColor: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionTile,
        pressed && { opacity: 0.6 },
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <View
        style={[
          styles.actionIcon,
          { backgroundColor: `${iconColor}1F` },
        ]}
      >
        <Text style={[styles.actionIconText, { color: iconColor }]}>
          {icon}
        </Text>
      </View>
      <View style={styles.actionText}>
        <Text
          style={[
            styles.actionTitle,
            destructive && { color: RED },
          ]}
        >
          {title}
        </Text>
        <Text style={styles.actionSubtitle}>{subtitle}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BG,
  },
  content: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: '#000',
  },
  headerIcon: {
    fontSize: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 2 },
    }),
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 20,
  },
  statusDot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 20,
  },
  statusDotIcon: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '600',
  },
  statusText: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 20,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: '#000',
  },
  statusSubtitle: {
    fontSize: 15,
    color: '#8E8E93',
    letterSpacing: -0.2,
    marginTop: 4,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  inputIcon: {
    fontSize: 20,
    width: 24,
    textAlign: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    color: '#000',
    marginLeft: 12,
    padding: 0,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5EA',
    marginLeft: 56,
  },
  buttonContainer: {
    padding: 20,
  },
  connectButton: {
    backgroundColor: BLUE,
    borderRadius: 12,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectButtonDisabled: {
    opacity: 0.5,
  },
  connectButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  actionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionIconText: {
    fontSize: 18,
  },
  actionText: {
    flex: 1,
    marginLeft: 14,
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: '500',
    letterSpacing: -0.2,
    color: '#000',
  },
  actionSubtitle: {
    fontSize: 14,
    color: '#8E8E93',
    letterSpacing: -0.1,
  },
  chevron: {
    fontSize: 24,
    color: '#C7C7CC',
    fontWeight: '300',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  statusBannerIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
});
