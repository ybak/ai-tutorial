# ops-check

星帆出海的示例仓库：一个只读健康检查函数。给 LoopForge 书的流程用。

```bash
python3 -c 'from opscheck.health import ready; assert ready()["status"]=="ok"'
```

公开仓库打算放在 [ybak/loopforge-book-demo](https://github.com/ybak/loopforge-book-demo)。仓库还没建好时，在本机空目录执行教程仓库里的：

```bash
sh books/loopforge/demo/export_book_demo.sh /path/to/loopforge-book-demo
```

它只复制 `opscheck/`、`tests/` 和本说明。流程 JSON 和 `import_demo.py` 留在 [ai-tutorial 的 demo](https://github.com/ybak/ai-tutorial/tree/main/books/loopforge/demo)。

不要把 Claude Code 的密钥、火山方舟地址或 Codex 密钥写进这个仓库。那些只放在 LoopForge 的个人配置里。
