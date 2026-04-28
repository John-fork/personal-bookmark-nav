# 个人书签扩展

当前仓库已经收敛为纯 Chrome/Edge 浏览器扩展，不再包含本地管理台和 Express 后端。

扩展会直接读取浏览历史，根据访问次数、最近访问时间和手动输入倾向生成“推荐加入书签”的站点列表，并支持一键加入浏览器书签。

当前前端界面已经统一改为 Vue 驱动：

- 扩展 popup 使用 Vue 单页切换推荐与设置
- 旧的独立 options 设置页已移除

## 当前能力

- 读取最近一段时间的浏览历史
- 按访问次数、最近访问、输入型访问生成推荐分数
- 自动过滤已加入书签的网址
- 支持单条加入书签
- 支持一键批量加入前 N 条推荐
- 支持忽略某条推荐
- 支持设置排除域名、回看天数、最小访问次数、推荐上限
- 推荐结果缓存，避免每次打开弹窗都全量重算

## 扩展文件

```text
personal-bookmark-nav/
├─ manifest.json
├─ background.js
├─ extension-common.js
├─ popup.html
├─ popup.js
├─ popup-render.js
├─ popup.css
├─ vendor/
│  └─ vue.runtime.esm-browser.prod.js
├─ package.json
└─ README.md
```

说明：

- 扩展 popup 现在使用项目内置的 `vendor/vue.runtime.esm-browser.prod.js`，不再直接从 `node_modules` 加载 Vue。
- 扩展本身不再依赖 `node_modules`，可以直接从项目根目录加载，或者使用最小分发包。

## 加载方式

1. 打开 Chrome 或 Edge 的扩展管理页
2. 开启“开发者模式”
3. 选择“加载已解压的扩展程序”
4. 选择当前项目目录 `personal-bookmark-nav`
5. 或者直接使用仓库内的 `personal-bookmark-nav-extension.zip`

## 需要的权限

- `history`：读取浏览历史并计算高频站点
- `bookmarks`：创建书签和书签文件夹
- `storage`：保存设置、缓存和忽略列表
- `alarms`：定时刷新推荐缓存

## 使用方式

1. 点击扩展图标打开弹窗
2. 查看“建议加入书签”的站点列表
3. 点击“加入书签”添加单条
4. 点击“加入前 5 条”批量添加
5. 点击“设置”切换到弹窗内设置视图，调整排除域名、回看天数等规则
6. 再次点击“返回推荐”回到推荐列表

## 可调设置

- 回看天数
- 推荐上限
- 最小访问次数
- 书签目标文件夹名称
- 排除域名列表
- 是否隐藏已在书签中的网址
- 排除域名时是否同时排除其子域名
- 导出当前推荐 JSON

## 下一步可继续做

- 增加按工作流分类的多文件夹策略
- 增加固定推荐和黑名单推荐标签
- 增加导出推荐报告
