export const book = {
  bookId: 'langfuse-agent-eval',
  status: 'published',
  title: 'Langfuse：Agent 测评实战',
  subtitle: '用一套售后 Agent 走通基线、Trace 取证、门禁与灰度回流',
  date: '2026-12-06',
  tagline: '从售后 Agent 和测评方法论出发，沿真实退款 Trace 找根因，再用新流量做发布决定',
  sourceNote: '以自托管 Langfuse v4.76.0、Python SDK 5.2.0 和自测售后 Agent 的真实实验为底稿。截图、历史读数、正式彩排和教学推演分别标明。',
  sourceDescription: '售后 Agent 交互课程与 Langfuse 自托管实测',
  licenseNote: '本书为独立学习整理稿，按本仓库整体许可证分发。',
  trademarkNote: 'Langfuse 及相关商标归相应权利人所有。',
  srcDir: 'books/langfuse-agent-eval/chapters',
  chaptersDir: 'books/langfuse-agent-eval/chapters',
  assetsDir: 'books/langfuse-agent-eval/assets',
  demoGithubBase: 'https://github.com/ybak/ai-tutorial/blob/main/books/langfuse-agent-eval/demo/',
  pdfFileName: 'Langfuse-Agent测评实战.pdf',
  legacyRootChapters: false,
  EXCLUDED_SOURCES: [],
  buildLinkMap: () => new Map(),
};

const chapter = (file, number, title) => ({ file, chapter: number, title, sources: [file] });

book.PARTS = [
  { id: 'part-1', title: '第一篇 认识售后 Agent 与测评', chapters: [
    chapter('01-after-sales-agent.md', 1, '售后 Agent 的工作方式'),
    chapter('02-evaluation-method.md', 2, '设计一套 Agent 测评方法'),
  ] },
  { id: 'part-2', title: '第二篇 在 Langfuse 建立和运行测评', chapters: [
    chapter('03-langfuse-observability.md', 3, '把测评证据放进 Langfuse'),
    chapter('04-datasets-and-metrics.md', 4, '建立数据集和评分尺子'),
    chapter('05-baseline-experiments.md', 5, '跑基线实验并读分层结果'),
    chapter('06-refund-root-cause.md', 6, '从退款评分追到根因'),
  ] },
  { id: 'part-3', title: '第三篇 从回归到发布与回流', chapters: [
    chapter('07-regression-gate.md', 7, '修复后用回归门禁守住旧能力'),
    chapter('08-canary-reflux.md', 8, '用新流量做灰度决策与回流'),
  ] },
];
