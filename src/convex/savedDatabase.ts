// Where the data of the last session stays on the device, so the app opens with it.

// Increase it when a query changes its result in a way older saved data can't be read as:
// every device then starts from an empty database.
const VERSION = 1;
const NAME = "COZYBOOKS";
const UPDATED_AT = "updatedAt";

// `queries` is read whole when the app opens. `related` holds the related books of each
// book, bigger and only needed on its page, so it is read one by one.
export type StoreName = "queries" | "related";

const MAX_ENTRIES: Record<StoreName, number> = { queries: 300, related: 100 };
const MAX_AGE_MS: Record<StoreName, number> = { queries: 60 * 24 * 60 * 60 * 1000, related: 14 * 24 * 60 * 60 * 1000 };

export interface SavedEntry {
    data: unknown;
    updatedAt: number;
    // Whose data it is. Entries of anybody but the reader are never used.
    userId: string;
}

const toPromise = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("The request failed"));
    });

let opening: Promise<IDBDatabase> | undefined;

const openDatabase = () => {
    opening ??= new Promise((resolve, reject) => {
        const request = window.indexedDB.open(NAME, VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;
            for (const name of Array.from(database.objectStoreNames)) database.deleteObjectStore(name);
            for (const name of Object.keys(MAX_ENTRIES)) database.createObjectStore(name).createIndex(UPDATED_AT, UPDATED_AT);
        };

        request.onsuccess = () => {
            // Another tab opened with a newer version. This one goes on without saving.
            request.result.onversionchange = () => request.result.close();
            resolve(request.result);
        };

        request.onerror = () => reject(request.error ?? new Error("The database could not be opened"));
    });

    return opening;
};

// Saving only makes things faster, so when the browser refuses (private mode, no space left)
// the app goes on as if nothing had been saved.
const withStore = async <T>(name: StoreName, mode: IDBTransactionMode, run: (store: IDBObjectStore) => Promise<T>) => {
    try {
        const database = await openDatabase();
        return await run(database.transaction(name, mode).objectStore(name));
    } catch {
        return undefined;
    }
};

const isUsable = (name: StoreName, entry: SavedEntry | undefined, userId: string): entry is SavedEntry =>
    !!entry && entry.userId === userId && entry.updatedAt > Date.now() - MAX_AGE_MS[name];

export const readEntry = async (name: StoreName, key: string, userId: string) => {
    const entry = await withStore(name, "readonly", (store) => toPromise<SavedEntry | undefined>(store.get(key)));
    return isUsable(name, entry, userId) ? entry : undefined;
};

export const readEntries = async (name: StoreName, userId: string) => {
    const entries = await withStore(name, "readonly", async (store) => {
        const [keys, values] = await Promise.all([toPromise(store.getAllKeys()), toPromise<Array<SavedEntry>>(store.getAll())]);
        return keys.map((key, index) => [String(key), values[index]] as const);
    });

    return (entries ?? []).filter(([, entry]) => isUsable(name, entry, userId));
};

export const writeEntries = async (name: StoreName, entries: Array<[string, SavedEntry]>) => {
    await withStore(name, "readwrite", async (store) => {
        await Promise.all(entries.map(([key, entry]) => toPromise(store.put(entry, key))));
    });
};

// Deletes what is too old, and the oldest entries when there are too many.
export const pruneEntries = async () => {
    for (const name of Object.keys(MAX_ENTRIES) as Array<StoreName>)
        await withStore(name, "readwrite", async (store) => {
            const index = store.index(UPDATED_AT);
            const [oldestFirst, expired] = await Promise.all([
                toPromise(index.getAllKeys()),
                toPromise(index.getAllKeys(IDBKeyRange.upperBound(Date.now() - MAX_AGE_MS[name]))),
            ]);

            const excess = oldestFirst.slice(0, Math.max(0, oldestFirst.length - MAX_ENTRIES[name]));
            for (const key of [...expired, ...excess]) store.delete(key);
        });
};

export const clearEntries = async () => {
    for (const name of Object.keys(MAX_ENTRIES) as Array<StoreName>)
        await withStore(name, "readwrite", (store) => toPromise(store.clear()));
};
