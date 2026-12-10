# ops-check

星帆出海的示例仓库：一个只读健康检查函数。LoopForge 的 demo 流程会在工作区里写出同一份代码并跑断言。这里的文件给读者在本机对照，不依赖厂商模型。

```bash
python3 -c 'from opscheck.health import ready; assert ready()["status"]=="ok"'
```
