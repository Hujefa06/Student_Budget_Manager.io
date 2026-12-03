import { DEFAULT_SETTINGS } from '../constants/finance';
import type {
  AppSettings,
  BackupPayload,
  MonthlyBudget,
  SavingsGoal,
  SyncQueueItem,
  Transaction,
} from '../types/finance';

const DB_NAME = 'spendwise_db';
const DB_VERSION = 1;

const STORES = {
  TRANSACTIONS: 'transactions',
  BUDGETS: 'budgets',
  GOALS: 'savings_goals',
  SETTINGS: 'settings',
  SYNC_QUEUE: 'sync_queue',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORES.TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('date', 'date', { unique: false });
        txStore.createIndex('type', 'type', { unique: false });
        txStore.createIndex('category', 'category', { unique: false });
        txStore.createIndex('syncStatus', 'syncStatus', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.BUDGETS)) {
        const budgetStore = db.createObjectStore(STORES.BUDGETS, { keyPath: 'id' });
        budgetStore.createIndex('month', 'month', { unique: true });
      }

      if (!db.objectStoreNames.contains(STORES.GOALS)) {
        const goalsStore = db.createObjectStore(STORES.GOALS, { keyPath: 'id' });
        goalsStore.createIndex('targetDate', 'targetDate', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        const syncStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
        syncStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
    };
  });

  return dbPromise;
}

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

async function enqueueSyncOperation(
  db: IDBDatabase,
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation']
): Promise<void> {
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  const item: SyncQueueItem = {
    id: `${entityType}:${entityId}`,
    entityType,
    entityId,
    operation,
    timestamp: new Date().toISOString(),
  };
  tx.objectStore(STORES.SYNC_QUEUE).put(item);
  await waitForTransaction(tx);
}

export async function getAllTransactions(): Promise<Transaction[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readonly');
  const records = await wrapRequest<Transaction[]>(tx.objectStore(STORES.TRANSACTIONS).getAll());
  return records
    .filter((item) => !item.deletedAt)
    .sort((a, b) => {
      const dateDiff = b.date.localeCompare(a.date);
      if (dateDiff !== 0) return dateDiff;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export async function upsertTransaction(record: Transaction): Promise<Transaction> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readwrite');
  tx.objectStore(STORES.TRANSACTIONS).put(record);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'transaction', record.id, 'upsert');
  return record;
}

export async function bulkUpsertTransactions(records: Transaction[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction([STORES.TRANSACTIONS, STORES.SYNC_QUEUE], 'readwrite');
  const txStore = tx.objectStore(STORES.TRANSACTIONS);
  const syncStore = tx.objectStore(STORES.SYNC_QUEUE);
  const timestamp = new Date().toISOString();

  for (const record of records) {
    txStore.put(record);
    syncStore.put({
      id: `transaction:${record.id}`,
      entityType: 'transaction',
      entityId: record.id,
      operation: 'upsert',
      timestamp,
    } satisfies SyncQueueItem);
  }
  await waitForTransaction(tx);
}

export async function deleteTransactionById(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readwrite');
  tx.objectStore(STORES.TRANSACTIONS).delete(id);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'transaction', id, 'delete');
}

export async function getAllBudgets(): Promise<MonthlyBudget[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.BUDGETS, 'readonly');
  const records = await wrapRequest<MonthlyBudget[]>(tx.objectStore(STORES.BUDGETS).getAll());
  return records.sort((a, b) => b.month.localeCompare(a.month));
}

export async function upsertBudget(budget: MonthlyBudget): Promise<MonthlyBudget> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.BUDGETS, 'readwrite');
  tx.objectStore(STORES.BUDGETS).put(budget);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'budget', budget.id, 'upsert');
  return budget;
}

export async function getAllSavingsGoals(): Promise<SavingsGoal[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readonly');
  const records = await wrapRequest<SavingsGoal[]>(tx.objectStore(STORES.GOALS).getAll());
  return records
    .filter((item) => !item.deletedAt)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
}

export async function upsertSavingsGoal(goal: SavingsGoal): Promise<SavingsGoal> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readwrite');
  tx.objectStore(STORES.GOALS).put(goal);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'savings_goal', goal.id, 'upsert');
  return goal;
}

export async function deleteSavingsGoalById(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readwrite');
  tx.objectStore(STORES.GOALS).delete(id);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'savings_goal', id, 'delete');
}

export async function getSettings(): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SETTINGS, 'readonly');
  const stored = await wrapRequest<AppSettings | undefined>(
    tx.objectStore(STORES.SETTINGS).get('user_settings')
  );
  return stored ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SETTINGS, 'readwrite');
  tx.objectStore(STORES.SETTINGS).put(settings);
  await waitForTransaction(tx);
  await enqueueSyncOperation(db, 'settings', settings.id, 'upsert');
  return settings;
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readonly');
  return wrapRequest<number>(tx.objectStore(STORES.SYNC_QUEUE).count());
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRANSACTIONS, STORES.BUDGETS, STORES.GOALS, STORES.SYNC_QUEUE],
    'readwrite'
  );
  tx.objectStore(STORES.TRANSACTIONS).clear();
  tx.objectStore(STORES.BUDGETS).clear();
  tx.objectStore(STORES.GOALS).clear();
  tx.objectStore(STORES.SYNC_QUEUE).clear();
  await waitForTransaction(tx);
}

export async function restoreBackupPayload(payload: BackupPayload): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRANSACTIONS, STORES.BUDGETS, STORES.GOALS, STORES.SETTINGS, STORES.SYNC_QUEUE],
    'readwrite'
  );

  tx.objectStore(STORES.TRANSACTIONS).clear();
  tx.objectStore(STORES.BUDGETS).clear();
  tx.objectStore(STORES.GOALS).clear();
  tx.objectStore(STORES.SYNC_QUEUE).clear();

  for (const item of payload.transactions) {
    tx.objectStore(STORES.TRANSACTIONS).put(item);
  }
  for (const budget of payload.budgets) {
    tx.objectStore(STORES.BUDGETS).put(budget);
  }
  for (const goal of payload.savingsGoals) {
    tx.objectStore(STORES.GOALS).put(goal);
  }
  if (payload.settings) {
    tx.objectStore(STORES.SETTINGS).put({ ...DEFAULT_SETTINGS, ...payload.settings });
  }

  await waitForTransaction(tx);
}
