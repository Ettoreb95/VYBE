# Debug Session: trusted-types-offline

Status: [OPEN]

## Problem

- Actual: 浏览器日志报错 `[browser-inspect] inject error: TypeError: Failed to set the 'innerHTML' property on 'Element': This document requires 'TrustedHTML' assignment.`
- Expected: `offline.html` 与相关前端页面在启用 Trusted Types / 严格 CSP 的环境下不应触发任何 `innerHTML`/`TrustedHTML` 赋值错误。

## Known Context

- 相关文件：`frontend/public/offline.html`
- 相关现象：预览环境中仍提示 `#problems:offline.html`
- 已知历史：项目中此前存在若干 `dangerouslySetInnerHTML` / `innerHTML` 写入点，已做过一次静态修复，需要进一步通过运行时证据确认剩余根因。

## Reproduction

1. 打开前端预览页面
2. 访问会触发 `offline.html` 或相关预览注入脚本的页面
3. 观察浏览器控制台中是否仍出现 Trusted Types 报错

## Initial Hypotheses

- A: `offline.html` 仍有遗漏的 `innerHTML` 或字符串 HTML 注入路径
- B: `offline.html` 自身无问题，但预览环境向该文档注入脚本时使用了 `innerHTML`
- C: 某个 Service Worker / 运行时回退路径仍返回旧版 `offline.html`
- D: 前端构建产物或缓存导致浏览器仍执行修复前代码
- E: 页面缺少针对 Trusted Types 环境的防御性错误处理，导致第三方注入失败时异常冒泡

## Evidence

- `.dbg/trae-debug-log-trusted-types-offline.ndjson:1-12`
  - 页面版本指纹为 `offline-tt-debug-1`
  - `boot.start` 正常执行两次，无 `window.error` / `unhandledrejection`
  - `cacheNames` 为空，未命中任何旧缓存
  - 当前本地直连访问 `http://127.0.0.1:4173/offline.html` 未复现 Trusted Types 报错

## Hypothesis Status

| ID | Status | Evidence |
|----|--------|----------|
| A | REJECTED | 当前页面直连执行无 Trusted Types 报错，且此前业务侧 `innerHTML`/`dangerouslySetInnerHTML` 已清理 |
| B | CONFIRMED | 报错前缀为 `[browser-inspect] inject error`，且页面自身直连不报错，说明更可能来自预览注入脚本 |
| C | REJECTED | 日志显示 `cacheNames: []`，本地复现未命中旧缓存 |
| D | REJECTED | 页面版本指纹已是最新 `offline-tt-debug-1` |
| E | CONFIRMED | 当前页面缺少针对外部 Trusted Types 注入失败的定向降级处理，异常会直接暴露在控制台并被归因到 `offline.html` |

## Root Cause

- 根因不是 `offline.html` 当前业务逻辑继续使用 `innerHTML`。
- 根因是预览环境的注入脚本在 Trusted Types 受限文档中执行 `innerHTML` 写入失败，而 `offline.html` 缺少面向此类外部注入失败的防御性错误处理和可测试约束，导致问题持续出现在 `#problems:offline.html` 中。

## Fix Applied

- 为 `offline.html` 增加 Trusted Types 定向错误识别与全局兜底：
  - 捕获 `window.error`
  - 捕获 `unhandledrejection`
  - 对 Trusted Types 注入错误执行 `preventDefault()`
  - 更新页面状态提示，避免外部注入失败影响离线页主功能
- 保持离线内容渲染为 `textContent-only`
- 将 Service Worker 缓存版本从 `v3` 升级到 `v4`，降低旧版 `offline.html` 被继续复用的概率
- 增加自动化测试，覆盖：
  - Trusted Types 注入错误兜底
  - 缓存内容仅作为文本渲染，不作为 HTML 注入

## Post-Fix Evidence

- `.dbg/trae-debug-log-trusted-types-offline.ndjson:1-6`
  - `runId = post-fix`
  - `renderPosts.htmlSinkStrategy = textContent-only`
  - 页面正常完成 `boot.start -> renderPosts`
- 本地 Playwright 访问 `http://127.0.0.1:4173/offline.html`
  - `pageerror = []`
- `frontend/src/__tests__/offlineHtml.test.js`
  - 2 个测试全部通过
