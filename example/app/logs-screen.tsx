import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { clearLogs, getLogs, subscribe } from './log-store';

const BG = '#F2F2F7';
const BLUE = '#007AFF';
const RED = '#FF3B30';
const GREEN = '#34C759';
const GRAY_DOT = '#E5E5EA';

export default function LogsScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [, setTick] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    return subscribe(() => setTick((t) => t + 1));
  }, []);

  const logs = getLogs();

  const filteredLogs = useMemo(() => {
    const reversed = [...logs].reverse();
    if (!searchQuery) return reversed;
    const q = searchQuery.toLowerCase();
    return reversed.filter((log) => log.toLowerCase().includes(q));
  }, [logs, searchQuery]);

  const handleClear = useCallback(() => {
    clearLogs();
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: string }) => <LogItem log={item} />,
    [],
  );

  const keyExtractor = useCallback(
    (_item: string, index: number) => `${index}`,
    [],
  );

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.backButton}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Sync Logs</Text>
        <Pressable onPress={handleClear} hitSlop={12}>
          <Text style={styles.trashButton}>🗑</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search in logs..."
            placeholderTextColor="#8E8E93"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      {/* Logs */}
      {logs.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📄</Text>
          <Text style={styles.emptyText}>No logs yet</Text>
        </View>
      ) : filteredLogs.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyText}>No results</Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={filteredLogs}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContent}
          removeClippedSubviews
          maxToRenderPerBatch={20}
          windowSize={11}
        />
      )}
    </View>
  );
}

function LogItem({ log }: { log: string }) {
  let dotColor = GRAY_DOT;
  if (log.includes('❌') || log.toLowerCase().includes('error') || log.toLowerCase().includes('failed')) {
    dotColor = RED;
  } else if (log.includes('✅') || log.toLowerCase().includes('success') || log.toLowerCase().includes('restored')) {
    dotColor = GREEN;
  }

  return (
    <View style={styles.logItem}>
      <View style={[styles.logDot, { backgroundColor: dotColor }]} />
      <Text style={styles.logText}>{log}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 8,
    backgroundColor: BG,
  },
  backButton: {
    fontSize: 17,
    color: BLUE,
    fontWeight: '400',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#000',
  },
  trashButton: {
    fontSize: 20,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(142, 142, 147, 0.12)',
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 36,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 17,
    color: '#000',
    padding: 0,
  },
  listContent: {
    padding: 16,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  logText: {
    flex: 1,
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#666',
    lineHeight: 18,
    marginLeft: 10,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    opacity: 0.3,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 17,
    color: '#C7C7CC',
  },
});
