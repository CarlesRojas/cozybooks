import { Button } from "@/component/ui/button";
import { cn } from "@/lib/cn";
import type { UseEmblaCarouselType } from "embla-carousel-react";
import useEmblaCarousel from "embla-carousel-react";
import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ComponentProps, KeyboardEvent } from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

type CarouselApi = UseEmblaCarouselType[1];
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>;
type CarouselOptions = UseCarouselParameters[0];
type CarouselPlugin = UseCarouselParameters[1];

interface CarouselProps {
    opts?: CarouselOptions;
    plugins?: CarouselPlugin;
    orientation?: "horizontal" | "vertical";
    setApi?: (api: CarouselApi) => void;
}

type CarouselContextProps = {
    carouselRef: ReturnType<typeof useEmblaCarousel>[0];
    api: ReturnType<typeof useEmblaCarousel>[1];
    scrollPrev: () => void;
    scrollNext: () => void;
    canScrollPrev: boolean;
    canScrollNext: boolean;
} & CarouselProps;

const CarouselContext = createContext<CarouselContextProps | null>(null);

const useCarousel = () => {
    const context = useContext(CarouselContext);
    if (!context) throw new Error("useCarousel must be used within a <Carousel />");
    return context;
};

const Carousel = ({
    orientation = "horizontal",
    opts,
    setApi,
    plugins,
    className,
    children,
    ...props
}: ComponentProps<"div"> & CarouselProps) => {
    const [carouselRef, api] = useEmblaCarousel({ ...opts, axis: orientation === "horizontal" ? "x" : "y" }, plugins);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const onSelect = useCallback((carouselApi: CarouselApi) => {
        if (!carouselApi) return;
        setCanScrollPrev(carouselApi.canScrollPrev());
        setCanScrollNext(carouselApi.canScrollNext());
    }, []);

    const scrollPrev = useCallback(() => {
        api?.scrollPrev();
    }, [api]);

    const scrollNext = useCallback(() => {
        api?.scrollNext();
    }, [api]);

    const handleKeyDown = useCallback(
        (event: KeyboardEvent<HTMLDivElement>) => {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                scrollPrev();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                scrollNext();
            }
        },
        [scrollPrev, scrollNext],
    );

    useEffect(() => {
        if (!setApi) return;

        setApi(api);
        return () => setApi(undefined);
    }, [api, setApi]);

    useEffect(() => {
        if (!api) return;
        onSelect(api);
        api.on("reInit", onSelect);
        api.on("select", onSelect);

        return () => {
            api.off("select", onSelect);
        };
    }, [api, onSelect]);

    return (
        <CarouselContext.Provider
            value={{
                carouselRef,
                api,
                opts,
                orientation: opts?.axis === "y" ? "vertical" : "horizontal",
                scrollPrev,
                scrollNext,
                canScrollPrev,
                canScrollNext,
            }}
        >
            <div
                onKeyDownCapture={handleKeyDown}
                className={cn("relative", className)}
                role="region"
                aria-roledescription="carousel"
                data-slot="carousel"
                {...props}
            >
                {children}
            </div>
        </CarouselContext.Provider>
    );
};

const CarouselContent = ({ className, ...props }: ComponentProps<"div">) => {
    const { carouselRef, orientation } = useCarousel();
    const [viewport, setViewport] = useState<HTMLDivElement | null>(null);

    // Embla measures every slide as it starts. A page of carousels leaves the ones further
    // down for when they are about to be seen.
    useEffect(() => {
        if (!viewport) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                carouselRef(viewport);
                observer.disconnect();
            },
            { rootMargin: "300px 0px" },
        );

        observer.observe(viewport);
        return () => {
            observer.disconnect();
            carouselRef(null);
        };
    }, [viewport, carouselRef]);

    return (
        <div ref={setViewport} className="touch-pan-y overflow-visible" data-slot="carousel-content">
            <div className={cn("flex", orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col", className)} {...props} />
        </div>
    );
};

const CarouselItem = ({ className, ...props }: ComponentProps<"div">) => {
    const { orientation } = useCarousel();

    return (
        <div
            role="group"
            aria-roledescription="slide"
            data-slot="carousel-item"
            className={cn("min-w-0 shrink-0 grow-0 basis-full", orientation === "horizontal" ? "pl-4" : "pt-4", className)}
            {...props}
        />
    );
};

const CarouselPrevious = ({ className, variant = "frost", size = "icon", ...props }: ComponentProps<typeof Button>) => {
    const { orientation, scrollPrev, canScrollPrev } = useCarousel();

    return (
        <Button
            data-slot="carousel-previous"
            variant={variant}
            size={size}
            className={cn(
                "absolute size-10 min-h-10 min-w-10 disabled:opacity-0",
                orientation === "horizontal" ? "top-1/2 left-4 -translate-y-1/2" : "-top-6 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            disabled={!canScrollPrev}
            onClick={scrollPrev}
            {...props}
        >
            <FontAwesomeIcon icon={faArrowLeft} className="size-4 min-h-4 min-w-4 stroke-[3]" />
            <span className="sr-only">Previous slide</span>
        </Button>
    );
};

const CarouselNext = ({ className, variant = "frost", size = "icon", ...props }: ComponentProps<typeof Button>) => {
    const { orientation, scrollNext, canScrollNext } = useCarousel();

    return (
        <Button
            data-slot="carousel-next"
            variant={variant}
            size={size}
            className={cn(
                "absolute size-10 min-h-10 min-w-10 disabled:opacity-0",
                orientation === "horizontal" ? "top-1/2 right-4 -translate-y-1/2" : "-bottom-6 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            disabled={!canScrollNext}
            onClick={scrollNext}
            {...props}
        >
            <FontAwesomeIcon icon={faArrowRight} className="size-4 min-h-4 min-w-4 stroke-[3]" />
            <span className="sr-only">Next slide</span>
        </Button>
    );
};

export { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi };
