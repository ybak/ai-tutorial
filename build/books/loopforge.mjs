/**
 * loopforge.mjs — 《LoopForge：把一次交付收成可重跑的 LOOP》
 *
 * 2026-12-10：镜像 ghcr.io/tencent/loopforge:0.4.5 上跑通脚本版。
 * 源码核对 Tencent/LoopForge d648d89。没有厂商密钥，没有英文分册。
 * legacyRootChapters: false
 */

export const book = {
  bookId: 'loopforge',
  status: 'published',
  title: 'LoopForge：把一次交付收成可重跑的 LOOP',
  subtitle: '脚本版已在 0.4.5 跑通；Codex 版留待真模型实跑再补',
  date: '2026-12-10',
  tagline: '用角色、人工关口和可重试的运行，把运维检查从一次对话收成同一条 LOOP',
  sourceNote: '依据 Tencent/LoopForge 提交 d648d89 与 2026-12-10 镜像 ghcr.io/tencent/loopforge:0.4.5 的脚本版运行。没有厂商密钥。Codex 版尚未实跑',
  sourceDescription: 'Tencent/LoopForge 源码与 README（2026-12-10，d648d89），以及本机 Docker 上的 0.4.5 运行',
  licenseNote: 'LoopForge 以 MIT 许可发布。本书为学习整理稿，不随仓库分发其源码，遵循本仓库整体许可证。',
  trademarkNote: 'LoopForge 及相关商标归其权利人所有。本书与腾讯及 LoopForge 项目方无隶属关系。',
  chaptersDir: 'books/loopforge/chapters',
  assetsDir: 'books/loopforge/assets',
  demoGithubBase: 'https://github.com/ybak/ai-tutorial/blob/main/books/loopforge/demo/',
  pdfFileName: 'LoopForge-可重跑的LOOP.pdf',
  legacyRootChapters: false,
};

const PARTS = [
  { id: 'part-1', title: '第一篇 认识并跑起来', chapters: [
    { file: '01-what-loopforge-runs.md', chapter: 1, title: 'LoopForge 跑的是交付，不是一次对话', sources: ['README.zh-CN.md'] },
    { file: '02-stand-up.md', chapter: 2, title: '把平台和执行器立起来', sources: ['docs/deployment.md'] },
  ]},
  { id: 'part-2', title: '第二篇 角色、节点与平台边界', chapters: [
    { file: '03-roles.md', chapter: 3, title: '角色上挂技能、MCP 和门禁', sources: ['internal/domain/agent.go'] },
    { file: '04-nine-nodes.md', chapter: 4, title: '九个节点怎么接', sources: ['internal/domain/workflow.go'] },
    { file: '05-credentials-and-edges.md', chapter: 5, title: '凭据、重试、跟踪器与对话里的图', sources: ['internal/repo/project_credentials.go'] },
  ]},
  { id: 'part-3', title: '第三篇 引进团队', chapters: [
    { file: '06-rollout.md', chapter: 6, title: '把 LoopForge 引进团队', sources: ['原创'] },
    { file: '07-practice.md', chapter: 7, title: '门禁、规格、度量与反模式', sources: ['原创'] },
  ]},
  { id: 'part-4', title: '第四篇 落地笔记', chapters: [
    { file: '08-field-notes.md', chapter: 8, title: '一次只回写的交付，和一次 Codex 超时', sources: ['原创（作者运行，已脱敏）'] },
  ]},
];

Object.assign(book, {
  PARTS,
  EXCLUDED_SOURCES: [],
  buildLinkMap: () => new Map(),
});
