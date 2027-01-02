---
name: review-add
description: 只读审查 add.js，报告实现中使用的运算和发现的问题。
---

# 审查 add.js

1. 读取 `add.js`，判断 `add(a, b)` 使用的运算。
2. 如果提供了 MCP 工具 `check_add`，调用它核对判断。
3. 报告读到的实现和问题，不调用 `write_file`。
