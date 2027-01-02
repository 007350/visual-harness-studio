---
name: fix-and-verify
description: 修复 add.js，并重新检查写入后的实现。
---

# 修复并复核 add.js

1. 读取 `add.js`，检查 `add(a, b)` 是否返回 `a + b`。
2. 如果实现有误，调用 `write_file` 修正。
3. 写入成功后，使用 MCP 工具 `check_add` 复核。如果该工具不可用，重新调用 `read_file`。
4. 根据复核结果报告成功、失败或无法确认。
