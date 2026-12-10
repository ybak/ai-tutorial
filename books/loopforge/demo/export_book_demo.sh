#!/bin/sh
# 把示例项目复制成 ybak/loopforge-book-demo 的工作树。
# 那个 GitHub 仓库由人创建。本脚本不调用 git，也不读取任何密钥。
#
#   sh export_book_demo.sh /path/to/loopforge-book-demo
#
# 复制的只有 ops-check：包、测试和仓库说明。
# 工作流 JSON、角色 JSON 和 import_demo.py 留在 ai-tutorial 的 books/loopforge/demo/。

set -eu
dest="${1:-}"
if [ -z "$dest" ]; then
  echo "用法: sh export_book_demo.sh /path/to/loopforge-book-demo" >&2
  exit 2
fi
src="$(CDPATH= cd -- "$(dirname "$0")" && pwd)/ops-check"
mkdir -p "$dest"
cp -R "$src/opscheck" "$src/tests" "$src/README.md" "$dest/"
echo "已复制 opscheck/、tests/、README.md 到 $dest"
echo "下一步在该目录自行 git init / commit / push。不要把 API Key 或 Base URL 放进这个仓库。"
