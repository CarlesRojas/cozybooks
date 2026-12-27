import BackButton from "@/component/BackButton";
import CustomBookForm from "@/component/CustomBookForm";
import NotFound, { NotFoundType } from "@/component/NotFound";
import { useBook } from "@/convex/use/book/useBook";
import { createFileRoute } from "@tanstack/react-router";
import { useRef } from "react";

export const Route = createFileRoute("/_protected/custom/$bookId/")({ component: RouteComponent });

function RouteComponent() {
    const { bookId } = Route.useParams();

    // Reactive, and it answers null for anything that isn't this user's — a
    // catalogue volume can't be edited, and another user's custom book is not visible to
    // this query at all, so a book that comes back with an owner is this reader's own.
    const { data } = useBook({ bookId });

    // Deleting it empties the query a moment before the form leaves the page.
    const lastBook = useRef(data);
    if (data) lastBook.current = data;
    const book = data ?? lastBook.current;

    if (book === undefined) return null;
    if (!book?.ownerId) return <NotFound type={NotFoundType.BOOK} />;

    return (
        <main className="ios:mb-28 relative mb-24 flex h-fit w-full flex-col gap-6 py-6 lg:pt-25">
            <BackButton className="sticky top-6 mx-6 lg:hidden" />

            <h1 className="px-6 text-center text-2xl leading-tight font-bold tracking-wide">Edit book</h1>

            {/* Keyed by the book so switching between two custom books remounts the
                form: its fields take their starting values on mount only. */}
            <CustomBookForm key={book.id} book={book} />
        </main>
    );
}
