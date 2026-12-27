export enum LibraryType {
    READING = "READING",
    TO_READ = "TO_READ",
    FINISHED = "FINISHED",
}

export interface LibraryBook {
    bookId: string;
    type: LibraryType;
    userId: string;
    createdAt: Date;
}
