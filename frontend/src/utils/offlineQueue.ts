import { api } from '../lib/api';

const OFFLINE_QUEUE_KEY = 'qahwapos_offline_orders_v1';

export type OfflineTask =
  | {
      id: string;
      type: 'ORDER';
      payload: { items: { productId: string; quantity: number }[] };
      createdAt: string;
    }
  | {
      id: string;
      type: 'AUDIT';
      payload: { action: string; details: string; amountImpact: number };
      createdAt: string;
    }
  | {
      id: string;
      type: 'COFFEE_PACK';
      payload: { count: number };
      createdAt: string;
    }
  | {
      id: string;
      type: 'RESTOCK';
      payload: { ingredientId: string; quantity: number };
      createdAt: string;
    };

function notifyQueueChange(count: number): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('offline-queue-updated', { detail: count }));
}

export function getOfflineQueue(): OfflineTask[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineTask[]) : [];
  } catch {
    return [];
  }
}

export function getQueueCount(): number {
  return getOfflineQueue().length;
}

function saveQueue(tasks: OfflineTask[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(tasks));
    notifyQueueChange(tasks.length);
  } catch {
    // Ignore storage quota errors so cashier is never blocked
  }
}

export function clearOfflineQueue(): void {
  saveQueue([]);
}

export function enqueueTask(task: Omit<OfflineTask, 'id' | 'createdAt'>): void {
  const current = getOfflineQueue();
  current.push({
    ...task,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  } as OfflineTask);
  saveQueue(current);
}

let flushing = false;
let syncInitialized = false;

export async function flush(): Promise<number> {
  if (flushing || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return 0;
  }

  const queue = getOfflineQueue();
  if (queue.length === 0) return 0;

  flushing = true;
  let synced = 0;
  const remaining: OfflineTask[] = [];

  try {
    for (let i = 0; i < queue.length; i += 1) {
      const task = queue[i];
      try {
        if (task.type === 'ORDER') {
          await api.post('/orders', task.payload);
        } else if (task.type === 'AUDIT') {
          await api.post('/audit', task.payload);
        } else if (task.type === 'COFFEE_PACK') {
          await api.post('/shifts/coffee-pack', task.payload);
        } else if (task.type === 'RESTOCK') {
          await api.post('/shifts/restock', task.payload);
        }
        synced += 1;
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500 && status !== 401) {
          // Non-retryable client error (e.g., shift closed), discard invalid task
          continue;
        }
        remaining.push(...queue.slice(i));
        break;
      }
    }
    saveQueue(remaining);
  } finally {
    flushing = false;
  }

  return synced;
}

export const flushOfflineQueue = flush;

export function initOfflineSync(): () => void {
  if (typeof window === 'undefined' || syncInitialized) {
    return () => {};
  }
  syncInitialized = true;

  const handleOnline = () => {
    void flush();
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      void flush();
    }
  };

  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibility);

  const retryInterval = window.setInterval(() => {
    if (navigator.onLine && getQueueCount() > 0) {
      void flush();
    }
  }, 30000);

  if (navigator.onLine && getQueueCount() > 0) {
    void flush();
  }

  return () => {
    syncInitialized = false;
    window.removeEventListener('online', handleOnline);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.clearInterval(retryInterval);
  };
}
