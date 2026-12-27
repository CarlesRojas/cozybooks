// The zod schemas of the domain types, only for the legacy Postgres code in this folder. They
// are kept out of `src/type` because everything there reaches the browser, and zod with it.

import { z } from "zod";

export const FinishedSchema = z.object({ id: z.string(), userId: z.string(), bookId: z.string(), timestamp: z.date() });

export const UnreleasedBookSchema = z.object({ id: z.string(), userId: z.string(), name: z.string() });

export const BookSchema = z.object({
    id: z.string(),

    title: z.string(),
    authors: z.array(z.string()).optional().nullable(),
    publisher: z.string().optional().nullable(),
    publishedDate: z.coerce.date().optional().nullable(),
    description: z.string().optional().nullable(),
    pageCount: z.number().optional().nullable(),
    categories: z.array(z.string()).optional().nullable(),
    mainCategory: z.string().optional().nullable(),
    averageRating: z.number().optional().nullable(),
    ratingsCount: z.number().optional().nullable(),
    language: z.string().optional().nullable(),
    previewLink: z.string().optional().nullable(),

    smallThumbnail: z.string().optional().nullable(),
    thumbnail: z.string().optional().nullable(),
    small: z.string().optional().nullable(),
    medium: z.string().optional().nullable(),
    large: z.string().optional().nullable(),
    extraLarge: z.string().optional().nullable(),

    ownerId: z.string().optional().nullable(),

    finished: z.array(FinishedSchema).optional().nullable(),
    rating: z
        .array(z.object({ rating: z.number().nullable() }))
        .optional()
        .nullable(),
});

const coercedArray = <T extends z.ZodTypeAny>(arg: T) =>
    z
        .array(arg)
        .optional()
        .transform((val) => val ?? []);

export const VolumesResultSchema = z.object({
    totalItems: z.number(),
    items: coercedArray(BookSchema),
});
