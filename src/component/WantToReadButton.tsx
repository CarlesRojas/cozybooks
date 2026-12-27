import { Button } from "@/component/ui/button";
import { useAddToWantToRead } from "@/convex/use/status/useAddToWantToRead";
import { useRemoveFromWantToRead } from "@/convex/use/status/useRemoveFromWantToRead";
import { useShelfStatus } from "@/convex/use/useBookStatus";
import { cn } from "@/lib/cn";
import type { Book } from "@/type/Book";
import { BookStatus } from "@/type/Book";
import { faBookmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { MouseEvent } from "react";

interface Props {
    book: Book;
}

const WantToReadButton = ({ book }: Props) => {
    const status = useShelfStatus({ bookId: book.id });

    const addToWantToRead = useAddToWantToRead();
    const removeFromWantToRead = useRemoveFromWantToRead();

    if (!status || status === BookStatus.READING_NOW) return null;
    const isAdded = status === BookStatus.WANT_TO_READ;

    const onClick = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();

        // The second half of a double click would undo the first one.
        if (event.detail > 1) return;

        if (isAdded) removeFromWantToRead.mutate({ book });
        else addToWantToRead.mutate({ book });
    };

    return (
        <Button
            variant="frost"
            size="iconSmall"
            className="absolute top-1.5 right-1.5 z-10"
            data-checked={isAdded}
            title={isAdded ? "Remove from want to read" : "Add to want to read"}
            onClick={onClick}
        >
            <FontAwesomeIcon icon={faBookmark} className={cn("icon", isAdded && "fill-current")} />
        </Button>
    );
};

export default WantToReadButton;
