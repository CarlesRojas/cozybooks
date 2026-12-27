import type { Book } from "@/type/Book";

type BookImages = Pick<Book, "extraLarge" | "large" | "medium" | "small" | "thumbnail" | "smallThumbnail">;

export const getBiggestBookImage = (book: BookImages) =>
    book.extraLarge || book.large || book.medium || book.small || book.thumbnail || book.smallThumbnail || undefined;
