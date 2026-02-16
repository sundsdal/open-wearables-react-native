let logs: string[] = [];
let updateCounter = 0;
let listeners: Array<() => void> = [];
let lastUpdate = Date.now();
let pendingUpdate = false;

const MAX_ENTRIES = 500;
const THROTTLE_MS = 200;

export function addLog(message: string) {
  logs.push(message);
  if (logs.length > MAX_ENTRIES) {
    logs = logs.slice(logs.length - MAX_ENTRIES);
  }

  const now = Date.now();
  if (now - lastUpdate > THROTTLE_MS) {
    lastUpdate = now;
    pendingUpdate = false;
    updateCounter++;
    notifyListeners();
  } else if (!pendingUpdate) {
    pendingUpdate = true;
    setTimeout(() => {
      if (pendingUpdate) {
        lastUpdate = Date.now();
        pendingUpdate = false;
        updateCounter++;
        notifyListeners();
      }
    }, THROTTLE_MS);
  }
}

export function getLogs(): readonly string[] {
  return logs;
}

export function clearLogs() {
  logs = [];
  updateCounter++;
  notifyListeners();
}

export function getUpdateCounter(): number {
  return updateCounter;
}

export function subscribe(listener: () => void): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}
