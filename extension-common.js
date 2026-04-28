export const DEFAULT_SETTINGS = {
    lookbackDays: 30,
    maxRecommendations: 24,
    minVisitCount: 3,
    bookmarkFolderName: "智能收藏",
    excludeDomains: ["chrome.google.com"],
    hideBookmarked: true,
    includeSubdomains: true
};

const TRACKING_PARAMS = new Set([
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_id",
    "gclid",
    "fbclid",
    "msclkid",
    "spm",
    "from"
]);

const ROOT_PATH_ALIASES = new Set([
    "home",
    "homepage",
    "index.html",
    "index.htm",
    "index.php",
    "default.html",
    "default.htm",
    "default.asp",
    "default.aspx"
]);

const HOST_CANONICAL_MAP = new Map([
    ["bilibili.com", "www.bilibili.com"],
    ["m.bilibili.com", "www.bilibili.com"],
    ["www.github.com", "github.com"],
    ["m.youtube.com", "www.youtube.com"],
    ["youtube.com", "www.youtube.com"],
    ["zhihu.com", "www.zhihu.com"],
    ["www.juejin.cn", "juejin.cn"]
]);

export function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

export function normalizeSettings(candidate = {}) {
    const excludeDomains = Array.isArray(candidate.excludeDomains)
        ? candidate.excludeDomains
        : String(candidate.excludeDomains || "")
            .split(/\r?\n|,/)
            .map((item) => item.trim().toLowerCase())
            .filter(Boolean);

    return {
        lookbackDays: clamp(Number(candidate.lookbackDays) || DEFAULT_SETTINGS.lookbackDays, 1, 365),
        maxRecommendations: clamp(Number(candidate.maxRecommendations) || DEFAULT_SETTINGS.maxRecommendations, 5, 100),
        minVisitCount: clamp(Number(candidate.minVisitCount) || DEFAULT_SETTINGS.minVisitCount, 1, 50),
        bookmarkFolderName: String(candidate.bookmarkFolderName || DEFAULT_SETTINGS.bookmarkFolderName).trim() || DEFAULT_SETTINGS.bookmarkFolderName,
        excludeDomains: [...new Set(excludeDomains)],
        hideBookmarked: typeof candidate.hideBookmarked === "boolean" ? candidate.hideBookmarked : DEFAULT_SETTINGS.hideBookmarked,
        includeSubdomains: typeof candidate.includeSubdomains === "boolean" ? candidate.includeSubdomains : DEFAULT_SETTINGS.includeSubdomains
    };
}

export function normalizeUrl(rawUrl) {
    if (!rawUrl) {
        return null;
    }

    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return null;
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        return null;
    }

    parsed.hash = "";

    const nextParams = new URLSearchParams();
    [...parsed.searchParams.entries()]
        .filter(([key]) => !TRACKING_PARAMS.has(key.toLowerCase()))
        .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
        .forEach(([key, value]) => nextParams.append(key, value));

    parsed.search = nextParams.toString() ? `?${nextParams.toString()}` : "";

    if ((parsed.protocol === "https:" && parsed.port === "443") || (parsed.protocol === "http:" && parsed.port === "80")) {
        parsed.port = "";
    }

    if (parsed.pathname !== "/" && parsed.pathname.endsWith("/")) {
        parsed.pathname = parsed.pathname.replace(/\/+$/, "");
    }

    return parsed.toString();
}

export function canonicalizeRecommendationUrl(rawUrl) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
        return null;
    }

    try {
        const parsed = new URL(normalized);
        parsed.hostname = canonicalizeHost(parsed.hostname);
        parsed.pathname = canonicalizePathname(parsed.pathname);

        const segments = parsed.pathname.split("/").filter(Boolean);

        if (parsed.hostname === "space.bilibili.com" && segments[0] && /^\d+$/.test(segments[0])) {
            parsed.pathname = `/${segments[0]}`;
            parsed.search = "";
            return parsed.toString();
        }

        return parsed.toString();
    } catch {
        return normalized;
    }
}

export function getDomain(rawUrl) {
    try {
        return new URL(rawUrl).hostname.toLowerCase();
    } catch {
        return "";
    }
}

export function chooseRecommendationTitle(currentTitle, nextTitle, rawUrl) {
    const current = String(currentTitle || "").trim();
    const next = String(nextTitle || "").trim();
    if (!current) {
        return next;
    }
    if (!next) {
        return current;
    }

    const domain = getDomain(rawUrl);
    if (domain === "space.bilibili.com") {
        const homePattern = /(个人空间|个人主页)/;
        if (homePattern.test(next) && !homePattern.test(current)) {
            return next;
        }
        if (homePattern.test(current) && !homePattern.test(next)) {
            return current;
        }
    }

    return next.length > current.length ? next : current;
}

export function isExcludedDomain(domain, excludedDomains, includeSubdomains) {
    return excludedDomains.some((item) => {
        const target = item.toLowerCase();
        if (domain === target) {
            return true;
        }
        return includeSubdomains ? domain.endsWith(`.${target}`) : false;
    });
}

export function scoreHistoryEntry(entry) {
    const daysSinceLastVisit = Math.max(0, (Date.now() - entry.lastVisitTime) / 86400000);
    const recencyBoost = Math.max(0, 30 - daysSinceLastVisit) * 0.8;
    const typedBoost = entry.typedCount * 2.5;
    const visitBoost = entry.visitCount;
    return Number((visitBoost + typedBoost + recencyBoost).toFixed(2));
}

export function formatRelativeTime(timestamp) {
    if (!timestamp) {
        return "无访问记录";
    }

    const diffMs = Date.now() - timestamp;
    const minutes = Math.floor(diffMs / 60000);

    if (minutes < 1) {
        return "刚刚访问";
    }
    if (minutes < 60) {
        return `${minutes} 分钟前`;
    }

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return `${hours} 小时前`;
    }

    const days = Math.floor(hours / 24);
    if (days < 30) {
        return `${days} 天前`;
    }

    const months = Math.floor(days / 30);
    return `${months} 个月前`;
}

export function formatInteger(value) {
    return new Intl.NumberFormat("zh-CN").format(value || 0);
}

function canonicalizeHost(hostname) {
    const normalizedHost = String(hostname || "").trim().toLowerCase();
    return HOST_CANONICAL_MAP.get(normalizedHost) || normalizedHost;
}

function canonicalizePathname(pathname) {
    const rawPath = String(pathname || "/");
    const segments = rawPath.split("/").filter(Boolean);
    if (segments.length === 1 && ROOT_PATH_ALIASES.has(segments[0].toLowerCase())) {
        return "/";
    }
    return rawPath || "/";
}