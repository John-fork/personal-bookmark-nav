import {
    canonicalizeRecommendationUrl,
    chooseRecommendationTitle,
    DEFAULT_SETTINGS,
    formatRelativeTime,
    getDomain,
    isExcludedDomain,
    normalizeSettings,
    normalizeUrl,
    scoreHistoryEntry
} from "./extension-common.js";

const SETTINGS_KEY = "settings";
const CACHE_KEY = "recommendationCache";
const DISMISSED_KEY = "dismissedUrls";
const CACHE_TTL_MS = 15 * 60 * 1000;
const REFRESH_ALARM_NAME = "refreshRecommendations";

chrome.runtime.onInstalled.addListener(async () => {
    await ensureSettings();
    await chrome.alarms.create(REFRESH_ALARM_NAME, { periodInMinutes: 180 });
    await refreshRecommendations({ forceRefresh: true });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === REFRESH_ALARM_NAME) {
        await refreshRecommendations({ forceRefresh: true });
    }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    handleMessage(message)
        .then((result) => sendResponse({ ok: true, ...result }))
        .catch((error) => sendResponse({ ok: false, message: error.message || "处理失败" }));
    return true;
});

async function handleMessage(message) {
    switch (message?.type) {
        case "GET_DASHBOARD":
            return refreshRecommendations({ forceRefresh: Boolean(message.forceRefresh) });
        case "ADD_BOOKMARK":
            return addRecommendationToBookmarks(message.payload);
        case "ADD_TOP_BOOKMARKS":
            return addTopRecommendations(message.limit);
        case "DISMISS_RECOMMENDATION":
            return dismissRecommendation(message.url);
        case "GET_SETTINGS":
            return getSettingsPayload();
        case "SAVE_SETTINGS":
            return saveSettings(message.settings);
        case "CLEAR_DISMISSED":
            return clearDismissed();
        default:
            throw new Error("未知消息类型");
    }
}

async function ensureSettings() {
    const data = await chrome.storage.sync.get(SETTINGS_KEY);
    if (!data[SETTINGS_KEY]) {
        await chrome.storage.sync.set({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
    }
}

async function getSettings() {
    await ensureSettings();
    const data = await chrome.storage.sync.get(SETTINGS_KEY);
    return normalizeSettings(data[SETTINGS_KEY] || DEFAULT_SETTINGS);
}

async function getDismissedUrls() {
    const data = await chrome.storage.local.get(DISMISSED_KEY);
    return Array.isArray(data[DISMISSED_KEY]) ? data[DISMISSED_KEY] : [];
}

async function getCachedRecommendations() {
    const data = await chrome.storage.local.get(CACHE_KEY);
    return data[CACHE_KEY] || null;
}

async function setCachedRecommendations(payload) {
    await chrome.storage.local.set({ [CACHE_KEY]: payload });
}

async function refreshRecommendations({ forceRefresh }) {
    const settings = await getSettings();
    const cached = await getCachedRecommendations();

    if (!forceRefresh && cached && Date.now() - cached.generatedAt < CACHE_TTL_MS) {
        return {
            dashboard: cached,
            settings
        };
    }

    const dashboard = await buildDashboard(settings);
    await setCachedRecommendations(dashboard);
    return {
        dashboard,
        settings
    };
}

async function buildDashboard(settings) {
    const startTime = Date.now() - settings.lookbackDays * 86400000;
    const historyItems = await chrome.history.search({
        text: "",
        startTime,
        maxResults: 5000
    });

    const bookmarkUrlSet = await getExistingBookmarkUrlSet();
    const dismissed = new Set(await getDismissedUrls());
    const aggregateMap = new Map();

    for (const item of historyItems) {
        const canonicalUrl = canonicalizeRecommendationUrl(item.url);
        if (!canonicalUrl) {
            continue;
        }

        const domain = getDomain(canonicalUrl);
        if (!domain || isExcludedDomain(domain, settings.excludeDomains, settings.includeSubdomains)) {
            continue;
        }

        const visitCount = Number(item.visitCount || 0);
        if (visitCount < settings.minVisitCount) {
            continue;
        }

        const existing = aggregateMap.get(canonicalUrl) || {
            url: canonicalUrl,
            domain,
            title: item.title || domain,
            visitCount: 0,
            typedCount: 0,
            lastVisitTime: 0
        };

        existing.visitCount += visitCount;
        existing.typedCount += Number(item.typedCount || 0);
        existing.lastVisitTime = Math.max(existing.lastVisitTime, Number(item.lastVisitTime || 0));
        if (item.title) {
            existing.title = chooseRecommendationTitle(existing.title, item.title, canonicalUrl);
        }

        aggregateMap.set(canonicalUrl, existing);
    }

    const scoredItems = [...aggregateMap.values()]
        .map((item) => {
            const isBookmarked = bookmarkUrlSet.has(item.url);
            return {
                ...item,
                isBookmarked,
                isDismissed: dismissed.has(item.url),
                score: scoreHistoryEntry(item),
                relativeLastVisit: formatRelativeTime(item.lastVisitTime)
            };
        })
        .sort((left, right) => {
            if (right.score !== left.score) {
                return right.score - left.score;
            }
            return right.lastVisitTime - left.lastVisitTime;
        });

    const recommended = scoredItems
        .filter((item) => !item.isDismissed)
        .filter((item) => (settings.hideBookmarked ? !item.isBookmarked : true))
        .slice(0, settings.maxRecommendations);

    return {
        generatedAt: Date.now(),
        items: recommended,
        stats: {
            scannedHistoryItems: historyItems.length,
            candidateItems: scoredItems.length,
            recommendedItems: recommended.length,
            bookmarkedItems: scoredItems.filter((item) => item.isBookmarked).length,
            hiddenDismissedItems: scoredItems.filter((item) => item.isDismissed).length
        }
    };
}

async function getExistingBookmarkUrlSet() {
    const tree = await chrome.bookmarks.getTree();
    const urls = new Set();

    function walk(nodes) {
        for (const node of nodes) {
            if (node.url) {
                const canonical = canonicalizeRecommendationUrl(node.url);
                if (canonical) {
                    urls.add(canonical);
                }

                const normalized = normalizeUrl(node.url);
                if (normalized) {
                    urls.add(normalized);
                }
            }
            if (node.children?.length) {
                walk(node.children);
            }
        }
    }

    walk(tree);
    return urls;
}

async function ensureBookmarkFolder(folderName) {
    const tree = await chrome.bookmarks.getTree();
    const root = tree[0];
    const preferredParent = root.children?.find((node) => node.id === "2") || root.children?.[0] || root;
    const existing = preferredParent.children?.find((node) => !node.url && node.title === folderName);

    if (existing) {
        return existing.id;
    }

    const created = await chrome.bookmarks.create({
        parentId: preferredParent.id,
        title: folderName
    });
    return created.id;
}

async function addRecommendationToBookmarks(payload) {
    const settings = await getSettings();
    const url = canonicalizeRecommendationUrl(payload?.url) || normalizeUrl(payload?.url);
    const title = String(payload?.title || "未命名站点").trim() || "未命名站点";

    if (!url) {
        throw new Error("无效的网址，无法加入书签");
    }

    const bookmarkUrlSet = await getExistingBookmarkUrlSet();
    if (bookmarkUrlSet.has(url)) {
        return {
            added: false,
            reason: "already-bookmarked"
        };
    }

    const parentId = await ensureBookmarkFolder(settings.bookmarkFolderName);
    await chrome.bookmarks.create({
        parentId,
        title,
        url
    });

    await refreshRecommendations({ forceRefresh: true });

    return {
        added: true
    };
}

async function addTopRecommendations(limit = 5) {
    const { dashboard } = await refreshRecommendations({ forceRefresh: false });
    const topItems = dashboard.items.slice(0, Math.max(1, Number(limit) || 5));
    let addedCount = 0;

    for (const item of topItems) {
        const result = await addRecommendationToBookmarks({ url: item.url, title: item.title });
        if (result.added) {
            addedCount += 1;
        }
    }

    return {
        addedCount
    };
}

async function dismissRecommendation(url) {
    const normalized = normalizeUrl(url);
    if (!normalized) {
        throw new Error("无法忽略无效网址");
    }

    const current = await getDismissedUrls();
    const next = [...new Set([...current, normalized])];
    await chrome.storage.local.set({ [DISMISSED_KEY]: next });
    await refreshRecommendations({ forceRefresh: true });

    return {
        dismissedCount: next.length
    };
}

async function getSettingsPayload() {
    const settings = await getSettings();
    const cache = await getCachedRecommendations();
    const dismissed = await getDismissedUrls();
    return {
        settings,
        cacheInfo: cache
            ? {
                generatedAt: cache.generatedAt,
                itemCount: cache.items.length
            }
            : null,
        dismissedCount: dismissed.length
    };
}

async function saveSettings(settings) {
    const normalized = normalizeSettings(settings);
    await chrome.storage.sync.set({ [SETTINGS_KEY]: normalized });
    const result = await refreshRecommendations({ forceRefresh: true });
    return {
        settings: normalized,
        dashboard: result.dashboard
    };
}

async function clearDismissed() {
    await chrome.storage.local.remove(DISMISSED_KEY);
    const result = await refreshRecommendations({ forceRefresh: true });
    return {
        dashboard: result.dashboard,
        dismissedCount: 0
    };
}