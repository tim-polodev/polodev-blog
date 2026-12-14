"use client";

export type TrackerEventType = "pageview" | "engagement" | "code_copy";

export interface TrackerEventPayload {
    event_type: TrackerEventType;
    path: string;
    article_id?: string;
    session_id: string;
    referrer?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    viewport_width?: number;
    duration_ms?: number;
    max_scroll_pct?: number;
    admin_token?: string;
    meta?: Record<string, unknown>;
}

const SESSION_KEY = "pd_sid";
const ADMIN_TOKEN_KEY = "pd_admin_token";

function getEndpoint(): string {
    return process.env.NEXT_PUBLIC_TRACKER_ENDPOINT || "/api/t/v1/collect";
}

export function getSessionId(): string {
    if (typeof window === "undefined") return "";
    try {
        let sid = window.sessionStorage.getItem(SESSION_KEY);
        if (!sid) {
            sid =
                typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                    ? crypto.randomUUID()
                    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
            window.sessionStorage.setItem(SESSION_KEY, sid);
        }
        return sid;
    } catch {
        return "";
    }
}

export function getAdminToken(): string | undefined {
    if (typeof window === "undefined") return undefined;
    try {
        const tok = window.localStorage.getItem(ADMIN_TOKEN_KEY)?.trim();
        return tok || undefined;
    } catch {
        return undefined;
    }
}

export function syncAdminTokenFromUrl(): void {
    if (typeof window === "undefined") return;
    try {
        const url = new URL(window.location.href);
        const param = url.searchParams.get("pd_admin");
        if (param === null) return;

        const trimmed = param.trim();
        if (trimmed === "off" || trimmed === "0" || trimmed === "false" || trimmed === "") {
            window.localStorage.removeItem(ADMIN_TOKEN_KEY);
        } else if (trimmed.length <= 128) {
            window.localStorage.setItem(ADMIN_TOKEN_KEY, trimmed);
        }

        url.searchParams.delete("pd_admin");
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, "", cleanUrl);
    } catch {
        // Fail-silent if storage or history API is restricted.
    }
}

export function extractArticleId(pathname: string): string | undefined {
    if (!pathname.startsWith("/articles/")) return undefined;
    const rest = pathname.slice("/articles/".length).split("/")[0]?.trim();
    return rest || undefined;
}

function sendEvents(events: TrackerEventPayload[]): void {
    if (typeof window === "undefined" || events.length === 0) return;
    try {
        const body = JSON.stringify(events.length === 1 ? events[0] : {events});
        const endpoint = getEndpoint();

        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
            const blob = new Blob([body], {type: "text/plain;charset=UTF-8"});
            if (navigator.sendBeacon(endpoint, blob)) {
                return;
            }
        }

        void fetch(endpoint, {
            method: "POST",
            body,
            headers: {"Content-Type": "text/plain;charset=UTF-8"},
            keepalive: true,
        }).catch(() => {});
    } catch {
        // Fail-silent: analytics must never disrupt reader experience.
    }
}

export function trackPageview(pathname: string, search?: string): void {
    const sessionId = getSessionId();
    if (!sessionId) return;

    const params = new URLSearchParams(search || "");
    sendEvents([
        {
            event_type: "pageview",
            path: pathname || "/",
            article_id: extractArticleId(pathname || "/"),
            session_id: sessionId,
            referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
            utm_source: params.get("utm_source") || undefined,
            utm_medium: params.get("utm_medium") || undefined,
            utm_campaign: params.get("utm_campaign") || undefined,
            viewport_width: typeof window !== "undefined" ? window.innerWidth : undefined,
            admin_token: getAdminToken(),
        },
    ]);
}

export function trackEngagement(pathname: string, durationMs: number, maxScrollPct: number): void {
    const sessionId = getSessionId();
    if (!sessionId) return;
    if (durationMs < 1000 && maxScrollPct <= 0) return;

    sendEvents([
        {
            event_type: "engagement",
            path: pathname || "/",
            article_id: extractArticleId(pathname || "/"),
            session_id: sessionId,
            duration_ms: Math.min(Math.max(0, Math.round(durationMs)), 3600000),
            max_scroll_pct: Math.min(Math.max(0, Math.round(maxScrollPct)), 100),
            admin_token: getAdminToken(),
        },
    ]);
}

export function trackCodeCopy(articleId: string | undefined, language: string, lines: number): void {
    if (typeof window === "undefined") return;
    const sessionId = getSessionId();
    if (!sessionId) return;

    const pathname = window.location.pathname || "/";
    sendEvents([
        {
            event_type: "code_copy",
            path: pathname,
            article_id: articleId || extractArticleId(pathname),
            session_id: sessionId,
            admin_token: getAdminToken(),
            meta: {
                language: language || "plain",
                lines: Math.max(1, lines),
            },
        },
    ]);
}
