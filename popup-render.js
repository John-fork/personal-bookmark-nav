import {
    Fragment,
    createCommentVNode,
    createElementBlock,
    createElementVNode,
    normalizeClass,
    openBlock,
    renderList,
    toDisplayString,
    vModelCheckbox,
    vModelText,
    withDirectives
} from "./vendor/vue.runtime.esm-browser.prod.js";

export function render(_ctx) {
    return (openBlock(), createElementBlock("main", {
        class: normalizeClass(["popup-shell", { "is-busy": _ctx.busy }])
    }, [
        createElementVNode("section", { class: "hero-card" }, [
            createElementVNode("div", null, [
                createElementVNode("p", { class: "eyebrow" }, "History To Bookmark"),
                createElementVNode("h1", null, "个人书签推荐助手"),
                createElementVNode("p", { class: "subtle-text" }, toDisplayString(_ctx.activeView === "dashboard"
                    ? "根据最近浏览历史，给出值得加入书签的高频站点。"
                    : "在同一个弹窗里调整规则，不再跳出独立设置页。"), 1)
            ]),
            createElementVNode("div", { class: "hero-actions" }, [
                createElementVNode("button", {
                    type: "button",
                    class: "ghost-btn",
                    onClick: ($event) => (_ctx.loadDashboard(true)),
                    disabled: _ctx.busy
                }, "刷新", 8, ["onClick", "disabled"]),
                createElementVNode("button", {
                    type: "button",
                    class: "ghost-btn",
                    onClick: _ctx.toggleSettings
                }, toDisplayString(_ctx.activeView === "dashboard" ? "设置" : "返回推荐"), 9, ["onClick"])
            ])
        ]),
        _ctx.message.text
            ? (openBlock(), createElementBlock("p", {
                key: 0,
                class: normalizeClass(["message-bar", { error: _ctx.message.error }])
            }, toDisplayString(_ctx.message.text), 3))
            : createCommentVNode("v-if", true),
        _ctx.activeView === "dashboard"
            ? (openBlock(), createElementBlock("section", {
                key: 1,
                class: "view-stack"
            }, [
                createElementVNode("section", { class: "stats-grid" }, [
                    createElementVNode("article", null, [
                        createElementVNode("span", null, "扫描历史"),
                        createElementVNode("strong", null, toDisplayString(_ctx.formatInteger(_ctx.dashboard.stats.scannedHistoryItems)), 1)
                    ]),
                    createElementVNode("article", null, [
                        createElementVNode("span", null, "推荐结果"),
                        createElementVNode("strong", null, toDisplayString(_ctx.formatInteger(_ctx.dashboard.stats.recommendedItems)), 1)
                    ]),
                    createElementVNode("article", null, [
                        createElementVNode("span", null, "已在书签"),
                        createElementVNode("strong", null, toDisplayString(_ctx.formatInteger(_ctx.dashboard.stats.bookmarkedItems)), 1)
                    ])
                ]),
                createElementVNode("section", { class: "toolbar-card" }, [
                    createElementVNode("div", null, [
                        createElementVNode("p", { class: "toolbar-title" }, "建议列表"),
                        createElementVNode("p", { class: "subtle-text" }, toDisplayString(_ctx.summaryText), 1)
                    ]),
                    createElementVNode("button", {
                        type: "button",
                        class: "primary-btn",
                        onClick: _ctx.addTopBookmarks,
                        disabled: _ctx.busy || !_ctx.dashboard.items.length
                    }, "加入前 5 条", 8, ["onClick", "disabled"])
                ]),
                _ctx.dashboard.items.length
                    ? (openBlock(), createElementBlock("section", {
                        key: 0,
                        class: "recommendation-list"
                    }, [
                        (openBlock(true), createElementBlock(Fragment, null, renderList(_ctx.dashboard.items, (item) => {
                            return (openBlock(), createElementBlock("article", {
                                key: item.url,
                                class: "recommendation-card"
                            }, [
                                createElementVNode("div", { class: "card-top" }, [
                                    createElementVNode("div", null, [
                                        createElementVNode("h2", { class: "site-title" }, toDisplayString(item.title), 1),
                                        createElementVNode("a", {
                                            class: "site-link",
                                            href: item.url,
                                            target: "_blank",
                                            rel: "noreferrer noopener"
                                        }, toDisplayString(item.domain), 9, ["href"])
                                    ]),
                                    createElementVNode("span", { class: "score-chip" }, "分数 " + toDisplayString(item.score), 1)
                                ]),
                                createElementVNode("div", { class: "meta-row" }, [
                                    createElementVNode("span", { class: "meta-chip" }, "访问 " + toDisplayString(_ctx.formatInteger(item.visitCount)) + " 次", 1),
                                    createElementVNode("span", { class: "meta-chip" }, "手动输入 " + toDisplayString(_ctx.formatInteger(item.typedCount)) + " 次", 1),
                                    createElementVNode("span", { class: "meta-chip" }, toDisplayString(item.relativeLastVisit), 1)
                                ]),
                                createElementVNode("div", { class: "card-actions" }, [
                                    createElementVNode("button", {
                                        type: "button",
                                        class: "ghost-btn",
                                        onClick: ($event) => (_ctx.openSite(item))
                                    }, "打开", 8, ["onClick"]),
                                    createElementVNode("button", {
                                        type: "button",
                                        class: "ghost-btn",
                                        onClick: ($event) => (_ctx.dismissItem(item)),
                                        disabled: _ctx.busy
                                    }, "忽略", 8, ["onClick", "disabled"]),
                                    createElementVNode("button", {
                                        type: "button",
                                        class: "primary-btn",
                                        onClick: ($event) => (_ctx.addBookmark(item)),
                                        disabled: _ctx.busy
                                    }, "加入书签", 8, ["onClick", "disabled"])
                                ])
                            ]));
                        }), 128))
                    ]))
                    : (openBlock(), createElementBlock("section", {
                        key: 1,
                        class: "empty-card"
                    }, [
                        createElementVNode("h2", null, "当前没有可推荐的站点"),
                        createElementVNode("p", null, "可以扩大回看天数、降低最小访问次数，或者先多使用几次目标网站。")
                    ]))
            ]))
            : (openBlock(), createElementBlock("section", {
                key: 2,
                class: "view-stack settings-view"
            }, [
                createElementVNode("section", { class: "settings-card" }, [
                    createElementVNode("div", { class: "settings-grid" }, [
                        createElementVNode("label", { class: "field-block" }, [
                            createElementVNode("span", null, "回看天数"),
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.lookbackDays) = $event),
                                type: "number",
                                min: "1",
                                max: "365"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelText, _ctx.settings.lookbackDays, void 0, { number: true }]
                            ])
                        ]),
                        createElementVNode("label", { class: "field-block" }, [
                            createElementVNode("span", null, "推荐上限"),
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.maxRecommendations) = $event),
                                type: "number",
                                min: "5",
                                max: "100"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelText, _ctx.settings.maxRecommendations, void 0, { number: true }]
                            ])
                        ]),
                        createElementVNode("label", { class: "field-block" }, [
                            createElementVNode("span", null, "最小访问次数"),
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.minVisitCount) = $event),
                                type: "number",
                                min: "1",
                                max: "50"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelText, _ctx.settings.minVisitCount, void 0, { number: true }]
                            ])
                        ]),
                        createElementVNode("label", { class: "field-block" }, [
                            createElementVNode("span", null, "目标书签文件夹"),
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.bookmarkFolderName) = $event),
                                type: "text",
                                maxlength: "60"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelText, _ctx.settings.bookmarkFolderName]
                            ])
                        ])
                    ]),
                    createElementVNode("label", { class: "field-block field-block-full" }, [
                        createElementVNode("span", null, "排除域名，每行一个"),
                        withDirectives(createElementVNode("textarea", {
                            "onUpdate:modelValue": ($event) => ((_ctx.excludeDomainsText) = $event),
                            rows: "6"
                        }, null, 8, ["onUpdate:modelValue"]), [
                            [vModelText, _ctx.excludeDomainsText]
                        ])
                    ]),
                    createElementVNode("div", { class: "toggle-grid" }, [
                        createElementVNode("label", { class: "toggle-row" }, [
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.hideBookmarked) = $event),
                                type: "checkbox"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelCheckbox, _ctx.settings.hideBookmarked]
                            ]),
                            createElementVNode("span", null, "隐藏已经在书签中的网址")
                        ]),
                        createElementVNode("label", { class: "toggle-row" }, [
                            withDirectives(createElementVNode("input", {
                                "onUpdate:modelValue": ($event) => ((_ctx.settings.includeSubdomains) = $event),
                                type: "checkbox"
                            }, null, 8, ["onUpdate:modelValue"]), [
                                [vModelCheckbox, _ctx.settings.includeSubdomains]
                            ]),
                            createElementVNode("span", null, "排除域名时同时排除其子域名")
                        ])
                    ])
                ]),
                createElementVNode("section", { class: "toolbar-card settings-meta-card" }, [
                    createElementVNode("div", null, [
                        createElementVNode("p", { class: "toolbar-title" }, "缓存状态"),
                        createElementVNode("p", { class: "subtle-text" }, toDisplayString(_ctx.cacheText) + " · 已忽略 " + toDisplayString(_ctx.dismissedCount) + " 条", 1)
                    ])
                ]),
                createElementVNode("section", { class: "settings-actions-grid" }, [
                    createElementVNode("button", {
                        type: "button",
                        class: "primary-btn",
                        onClick: _ctx.saveSettings,
                        disabled: _ctx.busy
                    }, "保存并刷新推荐", 8, ["onClick", "disabled"]),
                    createElementVNode("button", {
                        type: "button",
                        class: "ghost-btn",
                        onClick: _ctx.exportJson
                    }, "导出推荐 JSON", 8, ["onClick"]),
                    createElementVNode("button", {
                        type: "button",
                        class: "ghost-btn",
                        onClick: _ctx.clearDismissed,
                        disabled: _ctx.busy
                    }, "清空忽略列表", 8, ["onClick", "disabled"]),
                    createElementVNode("button", {
                        type: "button",
                        class: "ghost-btn",
                        onClick: _ctx.resetSettings,
                        disabled: _ctx.busy
                    }, "恢复默认值", 8, ["onClick", "disabled"])
                ])
            ]))
    ], 2));
}