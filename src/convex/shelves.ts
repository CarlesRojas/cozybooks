// The reader's shelves as the app knows them, and how each action changes them.
//
// A shelf row carries the whole book with its finished dates and rating, so one that is on
// any shelf opens complete from here, without asking for anything.
//
// The changes mirror what the mutations in `convex/` do. They run on what is saved and on
// Convex's own optimistic store, which may run them again and again until the server
// answers, so each one has to give the same result over data that already has it.

import type { WireBook } from "@/convex/map";
import type { QueryStore } from "@/convex/savedQueries";
import { getEntry, getSaved } from "@/convex/savedQueries";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { FunctionReturnType } from "convex/server";

export type ShelfType = "READING" | "TO_READ" | "FINISHED";
type Shelf = FunctionReturnType<typeof api.library.getBooks>;
export type ShelfBook = Shelf["items"][number];
export type WireStatus = FunctionReturnType<typeof api.status.getBookStatus>;
type WireDates = FunctionReturnType<typeof api.finished.getForBook>;

export const SHELVES: Array<ShelfType> = ["READING", "TO_READ", "FINISHED"];

// ─── Reading ─────────────────────────────────────────────────────────────────────

const NO_DATES: WireDates = [];

export const findSavedBook = (bookId: string): WireBook | null | undefined => {
    const book = getSaved(api.books.get, { bookId });
    if (book) return book;

    for (const type of SHELVES) {
        const shelved = getSaved(api.library.getBooks, { type })?.items.find((item) => item.id === bookId);
        if (shelved) return shelved;
    }

    return getSaved(api.customBooks.list, {})?.find((item) => item.id === bookId) ?? book;
};

interface Known<T> {
    data: T;
    updatedAt: number;
}

// The same thing can be known from its own query and from the shelves. The latest wins.
const latest = <T>(a: Known<T> | undefined, b: Known<T> | undefined) => (a && b ? (a.updatedAt >= b.updatedAt ? a : b) : (a ?? b))?.data;

const findOnShelves = (bookId: string, types: Array<ShelfType>) => {
    const shelves = types.map((type) => getEntry(api.library.getBooks, { type }));

    let found: Known<ShelfBook & { shelf: ShelfType }> | undefined;
    shelves.forEach((shelf, index) => {
        const book = shelf?.data.items.find((item) => item.id === bookId);
        if (shelf && book && !found) found = { data: { ...book, shelf: types[index] }, updatedAt: shelf.updatedAt };
    });

    // Only with every shelf known does "on none of them" mean something.
    const knownSince = shelves.every((shelf) => shelf !== undefined) ? Math.min(...shelves.map((shelf) => shelf.updatedAt)) : undefined;
    return { found, knownSince };
};

export const readShelfStatus = (bookId: string): Known<WireStatus> | undefined => {
    const { found, knownSince } = findOnShelves(bookId, ["READING", "TO_READ"]);

    if (found) return { data: found.data.shelf === "READING" ? "READING_NOW" : "WANT_TO_READ", updatedAt: found.updatedAt };
    return knownSince === undefined ? undefined : { data: "NONE", updatedAt: knownSince };
};

export const readStatus = (bookId: string) => latest(getEntry(api.status.getBookStatus, { bookId }), readShelfStatus(bookId));

export const readFinishedDates = (bookId: string) => {
    const { found, knownSince } = findOnShelves(bookId, SHELVES);

    const shelved = found
        ? { data: found.data.finished, updatedAt: found.updatedAt }
        : knownSince !== undefined
          ? { data: NO_DATES, updatedAt: knownSince }
          : undefined;

    return latest(getEntry(api.finished.getForBook, { bookId }), shelved);
};

export const readRating = (bookId: string) => {
    const { found } = findOnShelves(bookId, SHELVES);
    const shelved = found && { data: found.data.rating.at(0)?.rating ?? null, updatedAt: found.updatedAt };

    return latest(getEntry(api.ratings.get, { bookId }), shelved);
};

// ─── Changing ────────────────────────────────────────────────────────────────────

const updateShelf = (store: QueryStore, type: ShelfType, update: (items: Array<ShelfBook>) => Array<ShelfBook>) => {
    const shelf = store.getQuery(api.library.getBooks, { type });
    if (!shelf) return;

    const items = update(shelf.items);
    store.setQuery(api.library.getBooks, { type }, { items, totalItems: shelf.totalItems + items.length - shelf.items.length });
};

const updateOnShelves = (store: QueryStore, bookId: string, update: (item: ShelfBook) => ShelfBook) => {
    for (const type of SHELVES) updateShelf(store, type, (items) => items.map((item) => (item.id === bookId ? update(item) : item)));
};

const leaveShelf = (store: QueryStore, type: ShelfType, bookId: string) =>
    updateShelf(store, type, (items) => items.filter((item) => item.id !== bookId));

const toShelfBook = (store: QueryStore, book: WireBook): ShelfBook => {
    for (const type of SHELVES) {
        const shelved = store.getQuery(api.library.getBooks, { type })?.items.find((item) => item.id === book.id);
        if (shelved) return shelved;
    }

    const rating = store.getQuery(api.ratings.get, { bookId: book.id });
    return {
        ...book,
        finished: store.getQuery(api.finished.getForBook, { bookId: book.id }) ?? [],
        rating: typeof rating === "number" ? [{ rating }] : [],
    };
};

// Newest first, like the server sends them.
const enterShelf = (store: QueryStore, type: ShelfType, book: ShelfBook) =>
    updateShelf(store, type, (items) => (items.some((item) => item.id === book.id) ? items : [book, ...items]));

const setStatus = (store: QueryStore, bookId: string, status: WireStatus) => store.setQuery(api.status.getBookStatus, { bookId }, status);

export const wantToRead = (store: QueryStore, book: WireBook) => {
    enterShelf(store, "TO_READ", toShelfBook(store, book));
    setStatus(store, book.id, "WANT_TO_READ");
};

export const stopWantingToRead = (store: QueryStore, bookId: string) => {
    leaveShelf(store, "TO_READ", bookId);
    setStatus(store, bookId, "NONE");
};

export const startReading = (store: QueryStore, book: WireBook) => {
    enterShelf(store, "READING", toShelfBook(store, book));
    leaveShelf(store, "TO_READ", book.id);
    setStatus(store, book.id, "READING_NOW");
};

export const stopReading = (store: QueryStore, book: WireBook) => {
    enterShelf(store, "TO_READ", toShelfBook(store, book));
    leaveShelf(store, "READING", book.id);
    setStatus(store, book.id, "WANT_TO_READ");
};

const updateDates = (store: QueryStore, bookId: string, update: (dates: WireDates) => WireDates) => {
    const updateSorted = (dates: WireDates) => update(dates).sort((a, b) => a.timestamp - b.timestamp);

    const dates = store.getQuery(api.finished.getForBook, { bookId });
    if (dates) store.setQuery(api.finished.getForBook, { bookId }, updateSorted(dates));

    updateOnShelves(store, bookId, (item) => ({ ...item, finished: updateSorted(item.finished) }));
};

// A date the server has not saved yet. Its id says so, because nothing can be done to it
// until it has a real one.
const PENDING_ID_PREFIX = "pending-";

export const isPendingId = (id: string) => id.startsWith(PENDING_ID_PREFIX);

export const pendingId = <TId extends string>(name: string | number) => `${PENDING_ID_PREFIX}${name}` as TId;

export const addFinishedDate = (store: QueryStore, { bookId, timestamp }: { bookId: string; timestamp: number }) => {
    const date = { id: pendingId<Id<"finished">>(timestamp), userId: "", bookId, timestamp };
    updateDates(store, bookId, (dates) => [...dates.filter(({ id }) => id !== date.id), date]);
};

export const changeFinishedDate = (store: QueryStore, { bookId, id, timestamp }: { bookId: string; id: string; timestamp: number }) =>
    updateDates(store, bookId, (dates) => dates.map((date) => (date.id === id ? { ...date, timestamp } : date)));

// Without any date left, the book also leaves the finished shelf.
export const removeFinishedDate = (store: QueryStore, { bookId, id }: { bookId: string; id: string }) => {
    updateDates(store, bookId, (dates) => dates.filter((date) => date.id !== id));
    updateShelf(store, "FINISHED", (items) => items.filter((item) => item.id !== bookId || item.finished.length > 0));
};

export const finishBook = (store: QueryStore, book: WireBook, timestamp: number) => {
    enterShelf(store, "FINISHED", toShelfBook(store, book));
    leaveShelf(store, "READING", book.id);
    setStatus(store, book.id, "NONE");
    addFinishedDate(store, { bookId: book.id, timestamp });
};

export const rateBook = (store: QueryStore, bookId: string, rating: number | null) => {
    store.setQuery(api.ratings.get, { bookId }, rating);
    updateOnShelves(store, bookId, (item) => ({ ...item, rating: rating === null ? [] : [{ rating }] }));
};

export const changeOwnBook = (store: QueryStore, bookId: string, fields: Partial<WireBook>) => {
    const book = store.getQuery(api.books.get, { bookId });
    if (book) store.setQuery(api.books.get, { bookId }, { ...book, ...fields });

    const ownBooks = store.getQuery(api.customBooks.list, {});
    if (ownBooks)
        store.setQuery(
            api.customBooks.list,
            {},
            ownBooks.map((item) => (item.id === bookId ? { ...item, ...fields } : item)),
        );

    updateOnShelves(store, bookId, (item) => ({ ...item, ...fields }));
};

export const removeOwnBook = (store: QueryStore, bookId: string) => {
    const ownBooks = store.getQuery(api.customBooks.list, {});
    if (ownBooks)
        store.setQuery(
            api.customBooks.list,
            {},
            ownBooks.filter((item) => item.id !== bookId),
        );

    for (const type of SHELVES) leaveShelf(store, type, bookId);
};
