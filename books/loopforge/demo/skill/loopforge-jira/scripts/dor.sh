#!/bin/sh
# 示例就绪检查。不访问网络。
echo "dor PROJ-123"
echo "design.md exists?"
test -s design.md && echo yes || echo no
