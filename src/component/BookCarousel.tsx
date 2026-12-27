import BookCover from "@/component/BookCover";
import type { CarouselApi } from "@/component/ui/carousel";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/component/ui/carousel";
import { cn } from "@/lib/cn";
import type { Book } from "@/type/Book";
import type { ReactElement, ReactNode } from "react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

interface Props {
    title: string | ReactElement;
    books: Array<Book>;
    isLoading?: boolean;
    noBooksChildren?: ReactNode;
    wantToRead?: boolean;

    // Centres the section on desktop when its covers are too few to fill the row.
    // Off by default: the library pages stack several sections down the page, and
    // one centring itself while its neighbours stay left would break that column.
    centerIfShort?: boolean;

    hasNextPage?: boolean;
    isFetchingNextPage?: boolean;
    onLoadMore?: () => void;
}

// Slides are fixed-width — sized on phones so two covers fit with a sliver of the
// third peeking in. The first/last margins line the row up with the `px-6`
// gutter the rest of the page uses while letting the carousel bleed to the
// screen edge.
const itemClassName = cn(
    "basis-auto",
    "w-[44vw] max-w-[44vw] min-w-[44vw] sm:w-52 sm:max-w-52 sm:min-w-52 lg:w-56 lg:max-w-56 lg:min-w-56 xl:w-60 xl:max-w-60 xl:min-w-60",
    // The row is shifted -ml-4 by CarouselContent, which cancels the first slide's
    // pl-4 gap — so the first margin needs the full gutter width.
    "first:ml-6 last:mr-6",
);

// Two books per slide, stacked vertically, so the list reads in column pairs:
// 1 3 5 7
// 2 4 6 8
// Exception: exactly two books sit side by side in a single row instead.
const toColumns = (books: Array<Book>) => {
    if (books.length === 2) return books.map((book) => [book]);
    return Array.from({ length: Math.ceil(books.length / 2) }, (_, index) => books.slice(index * 2, index * 2 + 2));
};

// A screen opens with only the covers it can show. The rest of each row comes right after,
// without holding anything up. The narrowest column is 44% of a phone, or 208px.
// The screen rather than the window, whose width the browser may have to stop and work out.
const countVisibleColumns = () => Math.ceil(window.screen.width / Math.min(208, window.screen.width * 0.44)) + 1;

// Enough for any screen, because the server does not know which one it is.
const SERVER_COLUMNS = 12;

const subscribeToNothing = () => () => {};

// Embla's automatic reInit when slides are added snaps to the nearest snap point and
// kills any in-flight momentum, which reads as a jump when a new page loads. This is
// embla's official infinite-scroll recipe: reInit manually while carrying the engine's
// position and momentum over to the new instance.
const preserveEmblaPosition = (api: NonNullable<CarouselApi>) => {
    const oldEngine = api.internalEngine();
    api.reInit();
    const newEngine = api.internalEngine();

    const oldModules = oldEngine as unknown as Record<string, object | undefined>;
    const newModules = newEngine as unknown as Record<string, object | undefined>;
    ["location", "offsetLocation", "previousLocation", "target", "scrollBody"].forEach((module) => {
        const oldModule = oldModules[module];
        const newModule = newModules[module];
        if (oldModule && newModule) Object.assign(newModule, oldModule);
    });

    newEngine.translate.to(oldEngine.location.get());
    const { index } = newEngine.scrollTarget.byDistance(0, false);
    newEngine.index.set(index);
    newEngine.animation.start();
};

const BookCarousel = ({
    title,
    books,
    isLoading,
    noBooksChildren,
    wantToRead,
    centerIfShort,
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
}: Props) => {
    const [emblaApi, setEmblaApi] = useState<CarouselApi>();
    const sentinelRef = useRef<HTMLDivElement | null>(null);

    const loadMoreRef = useRef({ onLoadMore, hasNextPage, isFetchingNextPage });
    loadMoreRef.current = { onLoadMore, hasNextPage, isFetchingNextPage };

    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    const current = loadMoreRef.current;
                    if (entry.isIntersecting && current.hasNextPage && !current.isFetchingNextPage) current.onLoadMore?.();
                });
            },
            { rootMargin: "0px 400px" },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasNextPage, books.length]);

    const showSkeletons = !!isLoading && books.length === 0;

    const isHydrated = useSyncExternalStore(
        subscribeToNothing,
        () => true,
        () => false,
    );
    const [firstColumns] = useState(() => (isHydrated ? countVisibleColumns() : SERVER_COLUMNS));
    const showsAllColumns = useDeferredValue(true, false);
    const columns = useMemo(() => {
        const allColumns = toColumns(books);
        return showsAllColumns ? allColumns : allColumns.slice(0, firstColumns);
    }, [books, showsAllColumns, firstColumns]);

    // Slide changes don't auto-reInit embla (`watchSlides: false`); reInit here
    // whenever the rendered slides change, preserving the scroll position.
    useEffect(() => {
        if (emblaApi) preserveEmblaPosition(emblaApi);
    }, [emblaApi, columns, showSkeletons, hasNextPage]);

    // A row too short to scroll would otherwise sit against the left gutter with the
    // rest of a wide screen empty beside it. Asking embla whether it can scroll is
    // what makes this exact — the answer accounts for slide widths and the viewport,
    // so it holds at any breakpoint and for any number of books.
    const [fitsInView, setFitsInView] = useState(false);

    // More pages still to come means the row is about to outgrow the screen, so
    // centring now only buys a jump back to the left once they arrive.
    const isCentered = !!centerIfShort && fitsInView && !hasNextPage && !isFetchingNextPage;

    useEffect(() => {
        if (!emblaApi) return;

        const update = () => setFitsInView(!emblaApi.canScrollPrev() && !emblaApi.canScrollNext());
        update();

        emblaApi.on("reInit", update);
        emblaApi.on("resize", update);
        emblaApi.on("select", update);

        return () => {
            emblaApi.off("reInit", update);
            emblaApi.off("resize", update);
            emblaApi.off("select", update);
        };
    }, [emblaApi]);

    // Centring shrinks the whole section — heading included — to the width of its
    // covers and centres that, so the heading keeps its gutter and lands above the
    // first cover on its own: the same 1.5rem inset the first slide carries.
    return (
        <section className={cn("flex h-fit w-full flex-col gap-4", isCentered && "lg:mx-auto lg:w-fit")}>
            {/* Shown while loading too. Withholding it until the books arrived pushed
                the whole row down the moment they did, which read as the covers
                changing size rather than the section gaining a heading. */}
            {typeof title === "string" ? (
                <h2 className="w-full px-6 text-2xl leading-5 font-bold text-neutral-950/90 dark:text-neutral-50/90">{title}</h2>
            ) : (
                <div className="w-full px-6">{title}</div>
            )}

            {!isLoading && books.length === 0 && <div className="w-full px-6">{!!noBooksChildren && noBooksChildren}</div>}

            {(books.length > 0 || showSkeletons) && (
                <div className="relative w-full overflow-hidden">
                    <Carousel
                        opts={{ align: "start", dragFree: true, slidesToScroll: "auto", containScroll: "keepSnaps", watchSlides: false }}
                        setApi={setEmblaApi}
                        className="w-full"
                    >
                        <CarouselPrevious className="mouse:inline-flex z-10 hidden" />

                        <CarouselContent className={cn("pt-1 pb-2", showSkeletons && "animate-pulse")}>
                            {columns.map((column) => (
                                <CarouselItem key={column[0].id} className={itemClassName}>
                                    <div className="flex flex-col gap-4">
                                        {column.map((book) => (
                                            <BookCover key={book.id} book={book} linkToBook maxWidth={300} wantToRead={wantToRead} />
                                        ))}
                                    </div>
                                </CarouselItem>
                            ))}

                            {/* 12 columns of two covers each, so the row stays shimmering
                                past the edge of the widest screen while results load.
                                They take their colours here and their pulse from the
                                row, which animates one layer rather than twenty four. */}
                            {showSkeletons &&
                                Array.from({ length: 12 }, (_, index) => (
                                    <CarouselItem key={`skeleton-${index}`} className={itemClassName}>
                                        <div className="flex flex-col gap-4">
                                            <div className="skeleton-surface aspect-book w-full rounded-[22px]" />
                                            <div className="skeleton-surface aspect-book w-full rounded-[22px]" />
                                        </div>
                                    </CarouselItem>
                                ))}

                            {books.length > 0 && hasNextPage && (
                                <CarouselItem key="load-more" className={itemClassName}>
                                    <div className="flex flex-col gap-4">
                                        <div ref={sentinelRef} className="skeleton aspect-book w-full rounded-[22px]" />
                                        <div className="skeleton aspect-book w-full rounded-[22px]" />
                                    </div>
                                </CarouselItem>
                            )}
                        </CarouselContent>

                        <CarouselNext className="mouse:inline-flex z-10 hidden" />
                    </Carousel>
                </div>
            )}
        </section>
    );
};

export default BookCarousel;
