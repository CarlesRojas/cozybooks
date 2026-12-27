import Settings from "@/component/Settings";
import type { Sort } from "@/component/SortMenu";
import SortMenu from "@/component/SortMenu";
import { Button } from "@/component/ui/button";
import { cn } from "@/lib/cn";
import { NO_NAVBAR_ROUTES, Route } from "@/type/Route";
import { Link, useLocation } from "@tanstack/react-router";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactElement } from "react";
import { useLayoutEffect, useRef, useState } from "react";

interface Props {
    // Whether there is a session at all, which is all the navigation needs to know.
    // Who it belongs to is the session's own business — `Settings` reads it there.
    isAuthenticated: boolean;
    sort?: Sort;
    repeats?: boolean;
}

const Navigation = ({ isAuthenticated, sort, repeats }: Props) => {
    const location = useLocation();

    const homeRoute: string = Route.READING;
    const routes: Array<string> = [Route.READING, Route.FINISHED, Route.SEARCH];
    const routeTitle: Partial<Record<string, ReactElement>> = {
        [Route.READING]: <p className="z-40 transition-colors">Reading</p>,
        [Route.FINISHED]: <p className="z-40 transition-colors">Finished</p>,
        [Route.SEARCH]: <FontAwesomeIcon icon={faMagnifyingGlass} className="icon z-40 min-w-10 transition-colors" />,
    };

    const showSortButton = location.pathname === Route.FINISHED;

    // The indicator is positioned from DOM measurements local to the pill instead
    // of page coordinates: the scroll reset on navigation would make the indicator
    // animate vertically. Local offsets are immune to page scroll. Until they are
    // measured, which takes JavaScript, the active tab paints its own background.
    const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
    const pillRef = useRef<HTMLDivElement | null>(null);
    const [indicator, setIndicator] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

    useLayoutEffect(() => {
        const active = linkRefs.current[location.pathname];
        if (!active || !pillRef.current) {
            setIndicator(null);
            return;
        }

        const update = () =>
            setIndicator({ left: active.offsetLeft, top: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight });
        update();

        const observer = new ResizeObserver(update);
        observer.observe(pillRef.current);
        observer.observe(active);
        return () => observer.disconnect();
    }, [location.pathname]);

    if (NO_NAVBAR_ROUTES.includes(location.pathname as Route) || !isAuthenticated) return null;

    return (
        <nav
            className={cn(
                "animate-in fade-in max-lg:ios:bottom-4 fixed inset-x-0 bottom-0 z-40 flex h-20 w-full items-center justify-center gap-2 px-4 duration-300",
                "lg:top-6 lg:bottom-auto lg:h-fit lg:justify-normal lg:gap-3 lg:px-6",
            )}
        >
            <div
                ref={pillRef}
                className="relative flex h-fit grow items-center gap-1 rounded-full bg-neutral-300/70 p-1 backdrop-blur-md sm:grow-0 dark:bg-neutral-700/60"
            >
                <Link
                    to={homeRoute}
                    className="mr-5 hidden h-12 items-center gap-3 px-5 text-neutral-600 select-none hover:text-black lg:flex dark:text-neutral-200 hover:dark:text-white"
                >
                    {/* The mark punched out of the link's own colour, so it follows the
                        wordmark beside it through both themes and the hover — painted
                        flat, a black silhouette would disappear on the dark one. */}
                    <div
                        className="size-5 min-h-5 min-w-5 bg-current"
                        style={{
                            maskImage: 'url("/logoDark.svg")',
                            maskSize: "contain",
                            maskRepeat: "no-repeat",
                            maskPosition: "center",
                            WebkitMaskImage: 'url("/logoDark.svg")',
                            WebkitMaskSize: "contain",
                            WebkitMaskRepeat: "no-repeat",
                            WebkitMaskPosition: "center",
                        }}
                    />

                    <p className="text-base font-semibold whitespace-nowrap">CozyBooks</p>
                </Link>

                {indicator && (
                    <div
                        className="spring pointer-events-none absolute top-0 left-0 z-30 rounded-full bg-neutral-600/60 transition-[transform,width,height] dark:bg-neutral-400/50"
                        style={{
                            transform: `translate(${indicator.left}px, ${indicator.top}px)`,
                            width: indicator.width,
                            height: indicator.height,
                        }}
                    />
                )}

                {routes.map((route) => (
                    <Button
                        asChild
                        key={route}
                        variant="navigation"
                        className={cn(
                            "group relative grow px-3 hover:text-black sm:grow-0 sm:px-4 lg:px-5 hover:dark:text-white",
                            route === location.pathname && "!text-neutral-50",
                            route === location.pathname && !indicator && "bg-neutral-600/60 transition-none dark:bg-neutral-400/50",
                        )}
                    >
                        <Link
                            to={route}
                            ref={(element) => {
                                linkRefs.current[route] = element;
                            }}
                        >
                            {routeTitle[route]}
                        </Link>
                    </Button>
                ))}
            </div>

            <SortMenu className={cn("lg:ml-auto", !showSortButton && "pointer-events-none opacity-0")} sort={sort} repeats={repeats} />

            <Settings />
        </nav>
    );
};

export default Navigation;
