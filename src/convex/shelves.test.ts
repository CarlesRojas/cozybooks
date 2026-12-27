import type { WireBook } from "@/convex/map";
import { clearSavedData, getSaved, saveQuery, updateSaved } from "@/convex/savedQueries";
import type { ShelfBook, ShelfType } from "@/convex/shelves";
import {
    addFinishedDate,
    findSavedBook,
    finishBook,
    isPendingId,
    rateBook,
    readFinishedDates,
    readRating,
    readStatus,
    removeFinishedDate,
    startReading,
    stopReading,
    stopWantingToRead,
    wantToRead,
} from "@/convex/shelves";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session/session", () => ({ getUser: () => null, isUserOnDevice: () => false }));

const book: WireBook = { id: "book", title: "Book" };

const shelved = (id: string, timestamps: Array<number> = []): ShelfBook => ({
    id,
    title: id,
    finished: timestamps.map((timestamp) => ({ id: `date-${timestamp}` as Id<"finished">, userId: "user", bookId: id, timestamp })),
    rating: [],
});

const saveShelf = (type: ShelfType, items: Array<ShelfBook>) =>
    saveQuery(api.library.getBooks, { type }, { items, totalItems: items.length });

const shelf = (type: ShelfType) => getSaved(api.library.getBooks, { type })?.items.map(({ id }) => id);

const saveShelves = ({
    reading = [],
    toRead = [],
    finished = [],
}: Partial<Record<"reading" | "toRead" | "finished", Array<ShelfBook>>>) => {
    saveShelf("READING", reading);
    saveShelf("TO_READ", toRead);
    saveShelf("FINISHED", finished);
};

beforeEach(() => clearSavedData());

describe("what the shelves say of a book", () => {
    it("knows nothing until every shelf is known", () => {
        saveShelf("READING", []);
        saveShelf("TO_READ", []);
        expect(readStatus("book")).toBe("NONE");
        expect(readFinishedDates("book")).toBeUndefined();

        saveShelf("FINISHED", []);
        expect(readFinishedDates("book")).toEqual([]);
        expect(readRating("book")).toBeUndefined();
    });

    it("finds the book, its status, dates and rating on the shelf it is on", () => {
        saveShelves({ reading: [{ ...shelved("book", [5]), rating: [{ rating: 7 }] }] });

        expect(findSavedBook("book")?.title).toBe("book");
        expect(readStatus("book")).toBe("READING_NOW");
        expect(readFinishedDates("book")).toHaveLength(1);
        expect(readRating("book")).toBe(7);
    });

    it("believes whatever was known last", () => {
        vi.useFakeTimers({ now: 1000 });
        saveShelves({ toRead: [shelved("book")] });
        vi.setSystemTime(2000);
        saveQuery(api.status.getBookStatus, { bookId: "book" }, "NONE");
        expect(readStatus("book")).toBe("NONE");

        vi.setSystemTime(3000);
        saveShelf("TO_READ", [shelved("book"), shelved("other")]);
        expect(readStatus("book")).toBe("WANT_TO_READ");
        vi.useRealTimers();
    });
});

describe("actions", () => {
    it("takes a book through the shelves", () => {
        saveShelves({ toRead: [shelved("other")] });

        updateSaved((store) => wantToRead(store, book));
        expect(shelf("TO_READ")).toEqual(["book", "other"]);

        updateSaved((store) => startReading(store, book));
        expect([shelf("READING"), shelf("TO_READ")]).toEqual([["book"], ["other"]]);

        updateSaved((store) => stopReading(store, book));
        expect([shelf("READING"), shelf("TO_READ")]).toEqual([[], ["book", "other"]]);

        updateSaved((store) => startReading(store, book));
        updateSaved((store) => finishBook(store, book, 100));
        expect([shelf("READING"), shelf("FINISHED")]).toEqual([[], ["book"]]);
        expect(readStatus("book")).toBe("NONE");
        expect(readFinishedDates("book")?.map(({ id, timestamp }) => [isPendingId(id), timestamp])).toEqual([[true, 100]]);

        updateSaved((store) => stopWantingToRead(store, "other"));
        expect(shelf("TO_READ")).toEqual([]);
    });

    it("gives the same result when it runs again over its own", () => {
        saveShelves({ reading: [shelved("book", [5])] });
        const finish = () => updateSaved((store) => finishBook(store, book, 100));

        finish();
        const once = getSaved(api.library.getBooks, { type: "FINISHED" });
        finish();
        expect(getSaved(api.library.getBooks, { type: "FINISHED" })).toEqual(once);
        expect(once).toMatchObject({ totalItems: 1, items: [{ finished: [{ timestamp: 5 }, { timestamp: 100 }] }] });
    });

    it("keeps the dates in order, and takes the book off the shelf with the last one", () => {
        saveShelves({ finished: [shelved("book", [50])] });

        updateSaved((store) => addFinishedDate(store, { bookId: "book", timestamp: 10 }));
        expect(readFinishedDates("book")?.map(({ timestamp }) => timestamp)).toEqual([10, 50]);

        updateSaved((store) => removeFinishedDate(store, { bookId: "book", id: "pending-10" }));
        expect(shelf("FINISHED")).toEqual(["book"]);
        updateSaved((store) => removeFinishedDate(store, { bookId: "book", id: "date-50" }));
        expect(shelf("FINISHED")).toEqual([]);
    });

    it("rates the book on every shelf", () => {
        saveShelves({ reading: [shelved("book")], finished: [shelved("book")] });

        updateSaved((store) => rateBook(store, "book", 9));
        expect(readRating("book")).toBe(9);
        updateSaved((store) => rateBook(store, "book", null));
        expect(readRating("book")).toBeNull();
    });

    it("goes back when it fails, but not over something newer", () => {
        saveShelves({ toRead: [shelved("book")] });
        const undo = updateSaved((store) => startReading(store, book));

        saveShelf("TO_READ", [shelved("new")]);
        undo();
        expect([shelf("READING"), shelf("TO_READ")]).toEqual([[], ["new"]]);
    });
});

describe("saved queries", () => {
    it("keeps what did not change as the same object", () => {
        saveShelves({ toRead: [shelved("a"), shelved("b")] });
        const before = getSaved(api.library.getBooks, { type: "TO_READ" })?.items[0];

        saveShelf("TO_READ", [shelved("a"), shelved("c")]);
        expect(getSaved(api.library.getBooks, { type: "TO_READ" })?.items[0]).toBe(before);
    });
});
