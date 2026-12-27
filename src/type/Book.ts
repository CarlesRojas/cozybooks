import type { Finished } from "@/type/Finished";

export enum BookStatus {
    NONE = "NONE",
    READING_NOW = "READING_NOW",
    WANT_TO_READ = "WANT_TO_READ",
}

// Plain types on purpose: this file reaches the browser, and the zod schemas that used to
// live here (now in `BookSchema.ts`, for the legacy server code) brought zod with them.
export interface Book {
    id: string;

    title: string;
    authors?: Array<string> | null;
    publisher?: string | null;
    publishedDate?: Date | null;
    description?: string | null;
    pageCount?: number | null;
    categories?: Array<string> | null;
    mainCategory?: string | null;
    averageRating?: number | null;
    ratingsCount?: number | null;
    language?: string | null;
    previewLink?: string | null;

    smallThumbnail?: string | null;
    thumbnail?: string | null;
    small?: string | null;
    medium?: string | null;
    large?: string | null;
    extraLarge?: string | null;

    // Set only on books the user wrote themselves, and only ever to their own id —
    // a custom book never reaches anybody else. Its presence is what puts the edit
    // and delete controls on the book page.
    ownerId?: string | null;

    finished?: Array<Finished> | null;
    rating?: Array<{ rating: number | null }> | null;
}

export interface VolumesResult {
    totalItems: number;
    items: Array<Book>;
}
