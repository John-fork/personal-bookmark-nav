import {
    computed,
    createApp,
    onMounted,
    reactive,
    ref
} from "./vendor/vue.runtime.esm-browser.prod.js";
import {
    DEFAULT_SETTINGS,
    formatInteger,
    formatRelativeTime
} from "./extension-common.js";
import { render } from "./popup-render.js";

createApp({
    setup() {
        const activeView = ref("dashboard");
        const busy = ref(false);
        const message = reactive({ text: "", error: false });
        const dashboard = ref({
            items: [],
            stats: {
                scannedHistoryItems: 0,
                recommendedItems: 0,
                bookmarkedItems: 0,
                candidateItems: 0,
                hiddenDismissedItems: 0
            },
            generatedAt: null
        });
        const settings = reactive({ ...DEFAULT_SETTINGS });
        const excludeDomainsText = ref(DEFAULT_SETTINGS.excludeDomains.join("\n"));
        const dismissedCount = ref(0);
        const cacheInfo = ref(null);

        const summaryText = computed(() => `候选 ${formatInteger(dashboard.value.stats.candidateItems)} 个，忽略 ${formatInteger(dashboard.value.stats.hiddenDismissedItems)} 个`);
        const cacheText = computed(() => cacheInfo.value ? `${formatRelativeTime(cacheInfo.value.generatedAt)}，共 ${cacheInfo.value.itemCount} 条结果` : "尚未生成缓存");

        onMounted(async () => {
            await Promise.all([loadDashboard(false), loadSettings()]);
        });

        async function loadDashboard(forceRefresh) {
            busy.value = true;
            try {
                const response = await sendMessage({ type: "GET_DASHBOARD", forceRefresh });
                dashboard.value = response.dashboard;
                if (response.settings) {
                    Object.assign(settings, response.settings);
                    excludeDomainsText.value = response.settings.excludeDomains.join("\n");
                }
                showMessage(forceRefresh ? "推荐列表已刷新" : "推荐列表已准备好");
            } catch (error) {
                showMessage(error.message || "读取推荐失败", true);
            } finally {
                busy.value = false;
            }
        }

        async function loadSettings() {
            try {
                const response = await sendMessage({ type: "GET_SETTINGS" });
                Object.assign(settings, response.settings);
                excludeDomainsText.value = response.settings.excludeDomains.join("\n");
                dismissedCount.value = response.dismissedCount || 0;
                cacheInfo.value = response.cacheInfo || null;
            } catch (error) {
                showMessage(error.message || "读取设置失败", true);
            }
        }

        async function saveSettings() {
            busy.value = true;
            try {
                const payload = {
                    ...settings,
                    excludeDomains: normalizeDomains(excludeDomainsText.value)
                };
                const response = await sendMessage({ type: "SAVE_SETTINGS", settings: payload });
                Object.assign(settings, response.settings);
                excludeDomainsText.value = response.settings.excludeDomains.join("\n");
                dashboard.value = response.dashboard;
                cacheInfo.value = {
                    generatedAt: response.dashboard.generatedAt,
                    itemCount: response.dashboard.items.length
                };
                showMessage("设置已保存，并已重新计算推荐");
                activeView.value = "dashboard";
            } catch (error) {
                showMessage(error.message || "保存设置失败", true);
            } finally {
                busy.value = false;
            }
        }

        async function resetSettings() {
            Object.assign(settings, DEFAULT_SETTINGS);
            await saveSettings();
        }

        async function clearDismissed() {
            busy.value = true;
            try {
                const response = await sendMessage({ type: "CLEAR_DISMISSED" });
                dashboard.value = response.dashboard;
                dismissedCount.value = 0;
                cacheInfo.value = {
                    generatedAt: response.dashboard.generatedAt,
                    itemCount: response.dashboard.items.length
                };
                showMessage("忽略列表已清空");
            } catch (error) {
                showMessage(error.message || "清空忽略失败", true);
            } finally {
                busy.value = false;
            }
        }

        async function exportJson() {
            try {
                const payload = {
                    source: "extension",
                    label: `推荐导出 ${new Date().toLocaleString("zh-CN")}`,
                    settings: {
                        ...settings,
                        excludeDomains: normalizeDomains(excludeDomainsText.value)
                    },
                    dashboard: dashboard.value
                };
                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `bookmark-recommendations-${Date.now()}.json`;
                link.click();
                URL.revokeObjectURL(url);
                showMessage("推荐 JSON 已导出");
            } catch (error) {
                showMessage(error.message || "导出失败", true);
            }
        }

        async function addTopBookmarks() {
            busy.value = true;
            try {
                const response = await sendMessage({ type: "ADD_TOP_BOOKMARKS", limit: 5 });
                showMessage(`已新增 ${response.addedCount} 条书签`);
                await loadDashboard(true);
            } catch (error) {
                showMessage(error.message || "批量加入失败", true);
            } finally {
                busy.value = false;
            }
        }

        async function addBookmark(item) {
            busy.value = true;
            try {
                const response = await sendMessage({
                    type: "ADD_BOOKMARK",
                    payload: {
                        url: item.url,
                        title: item.title
                    }
                });
                showMessage(response.added ? "已加入书签" : "该网址已经在书签里");
                await loadDashboard(true);
            } catch (error) {
                showMessage(error.message || "加入书签失败", true);
            } finally {
                busy.value = false;
            }
        }

        async function dismissItem(item) {
            busy.value = true;
            try {
                await sendMessage({ type: "DISMISS_RECOMMENDATION", url: item.url });
                dismissedCount.value += 1;
                showMessage("已忽略该推荐");
                await loadDashboard(true);
            } catch (error) {
                showMessage(error.message || "忽略失败", true);
            } finally {
                busy.value = false;
            }
        }

        function openSite(item) {
            chrome.tabs.create({ url: item.url });
        }

        function toggleSettings() {
            activeView.value = activeView.value === "dashboard" ? "settings" : "dashboard";
        }

        function showMessage(text, error = false) {
            message.text = text;
            message.error = error;
        }

        return {
            activeView,
            busy,
            message,
            dashboard,
            settings,
            excludeDomainsText,
            dismissedCount,
            cacheText,
            summaryText,
            formatInteger,
            loadDashboard,
            saveSettings,
            resetSettings,
            clearDismissed,
            exportJson,
            addTopBookmarks,
            addBookmark,
            dismissItem,
            openSite,
            toggleSettings
        };
    },
    render
}).mount("#app");

function normalizeDomains(value) {
    if (Array.isArray(value)) {
        return value.map((item) => String(item).trim()).filter(Boolean);
    }
    return String(value || "")
        .split(/\r?\n|,/)
        .map((item) => item.trim())
        .filter(Boolean);
}

async function sendMessage(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) {
        throw new Error(response?.message || "请求失败");
    }
    return response;
}