// `id` is a Convex document id (the old Postgres serial ids were dropped in the migration).
export interface Finished {
    id: string;
    userId: string;
    bookId: string;
    timestamp: Date;
}
