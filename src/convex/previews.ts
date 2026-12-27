// What the cover that was pressed already knows about its book, so the book's page opens
// with it. Only in memory: once the page has loaded, the book itself is saved.

import { onClear } from "@/convex/savedQueries";
import type { Book } from "@/type/Book";

const previews = new Map<string, Book>();

onClear(() => previews.clear());

export const setPreview = (book: Book) => void previews.set(book.id, book);

export const getPreview = (bookId: string) => previews.get(bookId);
