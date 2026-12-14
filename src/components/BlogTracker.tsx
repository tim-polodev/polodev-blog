"use client";

import {useEffect, useRef} from "react";
import {usePathname, useSearchParams} from "next/navigation";
import {syncAdminTokenFromUrl, trackEngagement, trackPageview} from "@/lib/tracker";

function computeScrollPct(): number {
    const docEl = document.documentElement;
    const articleEl = document.querySelector("article");

    if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const articleTop = window.scrollY + rect.top;
        const articleHeight = rect.height;
        if (articleHeight > 0) {
            const viewportBottom = window.scrollY + window.innerHeight;
            const progress = ((viewportBottom - articleTop) / articleHeight) * 100;
            return Math.min(100, Math.max(0, Math.round(progress)));
        }
    }

    const scrollable = docEl.scrollHeight - window.innerHeight;
    if (scrollable <= 0) {
        return 100;
    }
    return Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100)));
}

export function BlogTracker() {
    const pathname = usePathname() || "/";
    const searchParams = useSearchParams();
    const search = searchParams?.toString() || "";

    const lastPageviewRef = useRef<{ key: string; at: number } | null>(null);
    const activeStartRef = useRef<number>(0);
    const accumulatedMsRef = useRef<number>(0);
    const maxScrollRef = useRef<number>(0);
    const currentPathRef = useRef<string>(pathname);

    useEffect(() => {
        syncAdminTokenFromUrl();
        const pageKey = `${pathname}?${search}`;
        const now = Date.now();

        // Guard against React StrictMode immediate double-invocation in development.
        if (
            !lastPageviewRef.current ||
            lastPageviewRef.current.key !== pageKey ||
            now - lastPageviewRef.current.at > 1000
        ) {
            lastPageviewRef.current = {key: pageKey, at: now};
            trackPageview(pathname, search);
        }

        currentPathRef.current = pathname;
        accumulatedMsRef.current = 0;
        maxScrollRef.current = computeScrollPct();
        activeStartRef.current = document.visibilityState === "visible" ? performance.now() : 0;

        let rafPending = false;
        const onScroll = () => {
            if (rafPending) return;
            rafPending = true;
            window.requestAnimationFrame(() => {
                rafPending = false;
                const pct = computeScrollPct();
                if (pct > maxScrollRef.current) {
                    maxScrollRef.current = pct;
                }
            });
        };

        const flushEngagement = () => {
            if (activeStartRef.current > 0) {
                accumulatedMsRef.current += performance.now() - activeStartRef.current;
                activeStartRef.current = document.visibilityState === "visible" ? performance.now() : 0;
            }
            const dur = accumulatedMsRef.current;
            const scroll = maxScrollRef.current;
            if (dur >= 1000 || scroll > 0) {
                trackEngagement(currentPathRef.current, dur, scroll);
                accumulatedMsRef.current = 0;
            }
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                flushEngagement();
            } else {
                activeStartRef.current = performance.now();
            }
        };

        window.addEventListener("scroll", onScroll, {passive: true});
        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("pagehide", flushEngagement);

        return () => {
            window.removeEventListener("scroll", onScroll);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            window.removeEventListener("pagehide", flushEngagement);
            flushEngagement();
        };
    }, [pathname, search]);

    return null;
}
