#!/bin/sh
# 示例回写。不访问网络。
# 用法: sh scripts/ship.sh start|handoff|deliver|merged
event="${1:-deliver}"
case "$event" in
  start) label="开发中" ;;
  handoff) label="测试中" ;;
  deliver) label="产品/UI验收中" ;;
  merged) label="验证通过待发版" ;;
  *) echo "unknown event: $event" >&2; exit 2 ;;
esac
if [ "${JIRA_WRITEBACK_DRY_RUN:-1}" = "0" ] && [ ! -f "${AGENTFLOW_WORKSPACE:-.}/ALLOW_WRITEBACK" ]; then
  echo "refused: environment variable alone cannot enable writeback" >&2
  exit 1
fi
marker="loopforge-ship:PROJ-123:${event}"
echo "mode=dry-run"
echo "event=${event}"
echo "label=${label}"
echo "marker=${marker}"
