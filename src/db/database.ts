import { DEFAULT_SETTINGS } from '../constants/finance';
import type {
  AppSettings,
  BackupPayload,
  MonthlyBudget,
  SavingsGoal,
  SyncQueueItem,
  Transaction,
} from '../types/finance';
import { deterministicUuid, isValidUuid } from '../utils/format';

const DB_NAME = 'spendwise_db';
const DB_VERSION = 2;

export const GUEST_OWNER_ID = 'guest';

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

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const upgradeTx = request.transaction;

      if (!db.objectStoreNames.contains(STORES.TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORES.TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('date', 'date', { unique: false });
        txStore.createIndex('type', 'type', { unique: false });
        txStore.createIndex('category', 'category', { unique: false });
        txStore.createIndex('syncStatus', 'syncStatus', { unique: false });
        txStore.createIndex('ownerId', 'ownerId', { unique: false });
      } else if (upgradeTx && event.oldVersion < 2) {
        const txStore = upgradeTx.objectStore(STORES.TRANSACTIONS);
        if (!txStore.indexNames.contains('ownerId')) {
          txStore.createIndex('ownerId', 'ownerId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(STORES.BUDGETS)) {
        const budgetStore = db.createObjectStore(STORES.BUDGETS, { keyPath: 'id' });
        budgetStore.createIndex('month', 'month', { unique: false });
        budgetStore.createIndex('ownerId', 'ownerId', { unique: false });
      } else if (upgradeTx && event.oldVersion < 2) {
        const budgetStore = upgradeTx.objectStore(STORES.BUDGETS);
        if (budgetStore.indexNames.contains('month')) {
          budgetStore.deleteIndex('month');
        }
        budgetStore.createIndex('month', 'month', { unique: false });
        if (!budgetStore.indexNames.contains('ownerId')) {
          budgetStore.createIndex('ownerId', 'ownerId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(STORES.GOALS)) {
        const goalsStore = db.createObjectStore(STORES.GOALS, { keyPath: 'id' });
        goalsStore.createIndex('targetDate', 'targetDate', { unique: false });
        goalsStore.createIndex('ownerId', 'ownerId', { unique: false });
      } else if (upgradeTx && event.oldVersion < 2) {
        const goalsStore = upgradeTx.objectStore(STORES.GOALS);
        if (!goalsStore.indexNames.contains('ownerId')) {
          goalsStore.createIndex('ownerId', 'ownerId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        const syncStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
        syncStore.createIndex('timestamp', 'timestamp', { unique: false });
        syncStore.createIndex('ownerId', 'ownerId', { unique: false });
      } else if (upgradeTx && event.oldVersion < 2) {
        const syncStore = upgradeTx.objectStore(STORES.SYNC_QUEUE);
        if (!syncStore.indexNames.contains('ownerId')) {
          syncStore.createIndex('ownerId', 'ownerId', { unique: false });
        }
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

export function budgetStorageId(ownerId: string, month: string): string {
  return `${ownerId}:${month}`;
}

function belongsToOwner(recordOwnerId: string | undefined, activeOwnerId: string): boolean {
  return (recordOwnerId ?? GUEST_OWNER_ID) === activeOwnerId;
}

async function enqueueSyncOperation(
  db: IDBDatabase,
  ownerId: string,
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation']
): Promise<void> {
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  const item: SyncQueueItem = {
    id: `${ownerId}:${entityType}:${entityId}`,
    ownerId,
    entityType,
    entityId,
    operation,
    timestamp: new Date().toISOString(),
  };
  tx.objectStore(STORES.SYNC_QUEUE).put(item);
  await waitForTransaction(tx);
}

export async function getAllTransactions(ownerId = GUEST_OWNER_ID): Promise<Transaction[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readonly');
  const records = await wrapRequest<Transaction[]>(tx.objectStore(STORES.TRANSACTIONS).getAll());
  return records
    .filter((item) => !item.deletedAt && belongsToOwner(item.ownerId, ownerId))
    .sort((a, b) => {
      const dateDiff = b.date.localeCompare(a.date);
      if (dateDiff !== 0) return dateDiff;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export async function getTransactionById(id: string): Promise<Transaction | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readonly');
  return wrapRequest<Transaction | undefined>(tx.objectStore(STORES.TRANSACTIONS).get(id));
}

export async function upsertTransaction(
  record: Transaction,
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<Transaction> {
  const ownerId = options.ownerId ?? record.ownerId ?? GUEST_OWNER_ID;
  const queueSync = options.queueSync ?? true;
  const normalizedId = isValidUuid(record.id) ? record.id : deterministicUuid(record.id);
  const stored: Transaction = { ...record, id: normalizedId, ownerId };

  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readwrite');
  tx.objectStore(STORES.TRANSACTIONS).put(stored);
  await waitForTransaction(tx);

  if (queueSync) {
    await enqueueSyncOperation(db, ownerId, 'transaction', stored.id, 'upsert');
  }
  return stored;
}

export async function bulkUpsertTransactions(
  records: Transaction[],
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<void> {
  if (records.length === 0) return;
  const queueSync = options.queueSync ?? true;
  const db = await openDatabase();
  const tx = db.transaction([STORES.TRANSACTIONS, STORES.SYNC_QUEUE], 'readwrite');
  const txStore = tx.objectStore(STORES.TRANSACTIONS);
  const syncStore = tx.objectStore(STORES.SYNC_QUEUE);
  const timestamp = new Date().toISOString();

  for (const record of records) {
    const ownerId = options.ownerId ?? record.ownerId ?? GUEST_OWNER_ID;
    const normalizedId = isValidUuid(record.id) ? record.id : deterministicUuid(record.id);
    const stored: Transaction = { ...record, id: normalizedId, ownerId };
    txStore.put(stored);
    if (queueSync) {
      syncStore.put({
        id: `${ownerId}:transaction:${stored.id}`,
        ownerId,
        entityType: 'transaction',
        entityId: stored.id,
        operation: 'upsert',
        timestamp,
      } satisfies SyncQueueItem);
    }
  }
  await waitForTransaction(tx);
}

export async function deleteTransactionById(
  id: string,
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<void> {
  const ownerId = options.ownerId ?? GUEST_OWNER_ID;
  const queueSync = options.queueSync ?? true;
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRANSACTIONS, 'readwrite');
  tx.objectStore(STORES.TRANSACTIONS).delete(id);
  await waitForTransaction(tx);

  if (queueSync) {
    await enqueueSyncOperation(db, ownerId, 'transaction', id, 'delete');
  }
}

export async function getAllBudgets(ownerId = GUEST_OWNER_ID): Promise<MonthlyBudget[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.BUDGETS, 'readonly');
  const records = await wrapRequest<MonthlyBudget[]>(tx.objectStore(STORES.BUDGETS).getAll());
  return records
    .filter((b) => belongsToOwner(b.ownerId, ownerId))
    .sort((a, b) => b.month.localeCompare(a.month));
}

export async function getBudgetByMonth(
  month: string,
  ownerId = GUEST_OWNER_ID
): Promise<MonthlyBudget | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.BUDGETS, 'readonly');
  const all = await wrapRequest<MonthlyBudget[]>(tx.objectStore(STORES.BUDGETS).getAll());
  return all.find((b) => b.month === month && belongsToOwner(b.ownerId, ownerId));
}

export async function upsertBudget(
  budget: MonthlyBudget,
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<MonthlyBudget> {
  const ownerId = options.ownerId ?? budget.ownerId ?? GUEST_OWNER_ID;
  const queueSync = options.queueSync ?? true;
  const stored: MonthlyBudget = {
    ...budget,
    id: budgetStorageId(ownerId, budget.month),
    ownerId,
  };

  const db = await openDatabase();
  const tx = db.transaction(STORES.BUDGETS, 'readwrite');
  tx.objectStore(STORES.BUDGETS).put(stored);
  await waitForTransaction(tx);

  if (queueSync) {
    await enqueueSyncOperation(db, ownerId, 'budget', stored.month, 'upsert');
  }
  return stored;
}

export async function getAllSavingsGoals(ownerId = GUEST_OWNER_ID): Promise<SavingsGoal[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readonly');
  const records = await wrapRequest<SavingsGoal[]>(tx.objectStore(STORES.GOALS).getAll());
  return records
    .filter((item) => !item.deletedAt && belongsToOwner(item.ownerId, ownerId))
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
}

export async function getSavingsGoalById(id: string): Promise<SavingsGoal | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readonly');
  return wrapRequest<SavingsGoal | undefined>(tx.objectStore(STORES.GOALS).get(id));
}

export async function upsertSavingsGoal(
  goal: SavingsGoal,
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<SavingsGoal> {
  const ownerId = options.ownerId ?? goal.ownerId ?? GUEST_OWNER_ID;
  const queueSync = options.queueSync ?? true;
  const normalizedId = isValidUuid(goal.id) ? goal.id : deterministicUuid(goal.id);
  const stored: SavingsGoal = { ...goal, id: normalizedId, ownerId };

  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readwrite');
  tx.objectStore(STORES.GOALS).put(stored);
  await waitForTransaction(tx);

  if (queueSync) {
    await enqueueSyncOperation(db, ownerId, 'savings_goal', stored.id, 'upsert');
  }
  return stored;
}

export async function deleteSavingsGoalById(
  id: string,
  options: { ownerId?: string; queueSync?: boolean } = {}
): Promise<void> {
  const ownerId = options.ownerId ?? GUEST_OWNER_ID;
  const queueSync = options.queueSync ?? true;
  const db = await openDatabase();
  const tx = db.transaction(STORES.GOALS, 'readwrite');
  tx.objectStore(STORES.GOALS).delete(id);
  await waitForTransaction(tx);

  if (queueSync) {
    await enqueueSyncOperation(db, ownerId, 'savings_goal', id, 'delete');
  }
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
  return settings;
}

export async function getSyncQueueItems(ownerId = GUEST_OWNER_ID): Promise<SyncQueueItem[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readonly');
  const all = await wrapRequest<SyncQueueItem[]>(tx.objectStore(STORES.SYNC_QUEUE).getAll());
  return all
    .filter((item) => belongsToOwner(item.ownerId, ownerId))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  tx.objectStore(STORES.SYNC_QUEUE).delete(id);
  await waitForTransaction(tx);
}

export async function updateSyncQueueItemError(id: string, errorMsg: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  const store = tx.objectStore(STORES.SYNC_QUEUE);
  const existing = await wrapRequest<SyncQueueItem | undefined>(store.get(id));
  if (existing) {
    store.put({ ...existing, lastError: errorMsg });
  }
  await waitForTransaction(tx);
}

export async function getPendingSyncCount(ownerId = GUEST_OWNER_ID): Promise<number> {
  const items = await getSyncQueueItems(ownerId);
  return items.length;
}

export async function replaceSyncedCloudSnapshot(
  ownerId: string,
  cloudData: {
    transactions: Transaction[];
    budgets: MonthlyBudget[];
    goals: SavingsGoal[];
  }
): Promise<void> {
  const db = await openDatabase();
  const pending = await getSyncQueueItems(ownerId);
  const pendingTxIds = new Set(
    pending.filter((p) => p.entityType === 'transaction').map((p) => p.entityId)
  );
  const pendingBudgetMonths = new Set(
    pending.filter((p) => p.entityType === 'budget').map((p) => p.entityId)
  );
  const pendingGoalIds = new Set(
    pending.filter((p) => p.entityType === 'savings_goal').map((p) => p.entityId)
  );

  const tx = db.transaction([STORES.TRANSACTIONS, STORES.BUDGETS, STORES.GOALS], 'readwrite');
  const txStore = tx.objectStore(STORES.TRANSACTIONS);
  const budgetStore = tx.objectStore(STORES.BUDGETS);
  const goalStore = tx.objectStore(STORES.GOALS);

  const [existingTx, existingBudgets, existingGoals] = await Promise.all([
    wrapRequest<Transaction[]>(txStore.getAll()),
    wrapRequest<MonthlyBudget[]>(budgetStore.getAll()),
    wrapRequest<SavingsGoal[]>(goalStore.getAll()),
  ]);

  for (const row of existingTx) {
    if (belongsToOwner(row.ownerId, ownerId) && !pendingTxIds.has(row.id)) {
      txStore.delete(row.id);
    }
  }
  for (const row of cloudData.transactions) {
    if (!pendingTxIds.has(row.id)) {
      txStore.put({ ...row, ownerId, syncStatus: 'synced' });
    }
  }

  for (const row of existingBudgets) {
    if (belongsToOwner(row.ownerId, ownerId) && !pendingBudgetMonths.has(row.month)) {
      budgetStore.delete(row.id);
    }
  }
  for (const row of cloudData.budgets) {
    if (!pendingBudgetMonths.has(row.month)) {
      budgetStore.put({
        ...row,
        id: budgetStorageId(ownerId, row.month),
        ownerId,
        syncStatus: 'synced',
      });
    }
  }

  for (const row of existingGoals) {
    if (belongsToOwner(row.ownerId, ownerId) && !pendingGoalIds.has(row.id)) {
      goalStore.delete(row.id);
    }
  }
  for (const row of cloudData.goals) {
    if (!pendingGoalIds.has(row.id)) {
      goalStore.put({ ...row, ownerId, syncStatus: 'synced' });
    }
  }

  await waitForTransaction(tx);
}

export async function clearOwnerLocalData(ownerId = GUEST_OWNER_ID): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRANSACTIONS, STORES.BUDGETS, STORES.GOALS, STORES.SYNC_QUEUE],
    'readwrite'
  );

  const txStore = tx.objectStore(STORES.TRANSACTIONS);
  const bStore = tx.objectStore(STORES.BUDGETS);
  const gStore = tx.objectStore(STORES.GOALS);
  const sStore = tx.objectStore(STORES.SYNC_QUEUE);

  const [allTx, allB, allG, allS] = await Promise.all([
    wrapRequest<Transaction[]>(txStore.getAll()),
    wrapRequest<MonthlyBudget[]>(bStore.getAll()),
    wrapRequest<SavingsGoal[]>(gStore.getAll()),
    wrapRequest<SyncQueueItem[]>(sStore.getAll()),
  ]);

  for (const r of allTx) if (belongsToOwner(r.ownerId, ownerId)) txStore.delete(r.id);
  for (const r of allB) if (belongsToOwner(r.ownerId, ownerId)) bStore.delete(r.id);
  for (const r of allG) if (belongsToOwner(r.ownerId, ownerId)) gStore.delete(r.id);
  for (const r of allS) if (belongsToOwner(r.ownerId, ownerId)) sStore.delete(r.id);

  await waitForTransaction(tx);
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

export async function restoreBackupPayload(
  payload: BackupPayload,
  ownerId = GUEST_OWNER_ID
): Promise<void> {
  await clearOwnerLocalData(ownerId);
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRANSACTIONS, STORES.BUDGETS, STORES.GOALS, STORES.SETTINGS, STORES.SYNC_QUEUE],
    'readwrite'
  );
  const ts = new Date().toISOString();

  for (const item of payload.transactions) {
    const id = isValidUuid(item.id) ? item.id : deterministicUuid(item.id);
    tx.objectStore(STORES.TRANSACTIONS).put({ ...item, id, ownerId, syncStatus: 'pending' });
    tx.objectStore(STORES.SYNC_QUEUE).put({
      id: `${ownerId}:transaction:${id}`,
      ownerId,
      entityType: 'transaction',
      entityId: id,
      operation: 'upsert',
      timestamp: ts,
    } satisfies SyncQueueItem);
  }
  for (const budget of payload.budgets) {
    tx.objectStore(STORES.BUDGETS).put({
      ...budget,
      id: budgetStorageId(ownerId, budget.month),
      ownerId,
      syncStatus: 'pending',
    });
    tx.objectStore(STORES.SYNC_QUEUE).put({
      id: `${ownerId}:budget:${budget.month}`,
      ownerId,
      entityType: 'budget',
      entityId: budget.month,
      operation: 'upsert',
      timestamp: ts,
    } satisfies SyncQueueItem);
  }
  for (const goal of payload.savingsGoals) {
    const id = isValidUuid(goal.id) ? goal.id : deterministicUuid(goal.id);
    tx.objectStore(STORES.GOALS).put({ ...goal, id, ownerId, syncStatus: 'pending' });
    tx.objectStore(STORES.SYNC_QUEUE).put({
      id: `${ownerId}:savings_goal:${id}`,
      ownerId,
      entityType: 'savings_goal',
      entityId: id,
      operation: 'upsert',
      timestamp: ts,
    } satisfies SyncQueueItem);
  }
  if (payload.settings) {
    tx.objectStore(STORES.SETTINGS).put({ ...DEFAULT_SETTINGS, ...payload.settings });
  }

  await waitForTransaction(tx);
}

export async function promoteGuestDataToOwner(targetOwnerId: string): Promise<number> {
  if (!targetOwnerId || targetOwnerId === GUEST_OWNER_ID) return 0;
  const guestTx = await getAllTransactions(GUEST_OWNER_ID);
  const guestBudgets = await getAllBudgets(GUEST_OWNER_ID);
  const guestGoals = await getAllSavingsGoals(GUEST_OWNER_ID);

  const count = guestTx.length + guestBudgets.length + guestGoals.length;
  if (count === 0) return 0;

  for (const tx of guestTx) {
    await upsertTransaction({ ...tx, syncStatus: 'pending' }, { ownerId: targetOwnerId, queueSync: true });
  }
  for (const b of guestBudgets) {
    await upsertBudget({ ...b, syncStatus: 'pending' }, { ownerId: targetOwnerId, queueSync: true });
  }
  for (const g of guestGoals) {
    await upsertSavingsGoal({ ...g, syncStatus: 'pending' }, { ownerId: targetOwnerId, queueSync: true });
  }
  await clearOwnerLocalData(GUEST_OWNER_ID);
  return count;
}
