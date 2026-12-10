import { test } from "node:test";
import assert from "node:assert/strict";

import { buildSite, flattenPages, renderEnglishHome, renderIndexPage, renderNextBookFooter, renderPager, renderRedirectPage, renderSearchPage, renderShelfPage, renderShell, renderSidebar, resolveNextBook, rewriteMarkdownLinks, runSite } from "./site.mjs";
import { book } from "./books/agentscope-java.mjs";
import { BUILDABLE_BOOKS } from "./books/registry.mjs";
import { localeSwitchHrefs, localizedBook, UI } from "./i18n.mjs";

const HARD_SELL = /点\s*Star|求\s*Star|一键三连|给个\s*Star|点个\s*Star|请\s*Star|Star if this helps/i;

// 与 buildSite 内的推导一致:rewriteMarkdownLinks 的第二参数是「demo/ 目录的上级」blob 前缀
const demoBase = book.demoGithubBase.replace(/demo\/$/, "");

test("同目录章链接重写为 .html", () => {
  const out = rewriteMarkdownLinks('<a href="30-managed-agents.md">第 30 章</a>', demoBase);
  assert.equal(out, '<a href="30-managed-agents.html">第 30 章</a>');
});

test("重写保留锚点", () => {
  const out = rewriteMarkdownLinks('<a href="03-concept-map.md#core-ideas">x</a>', demoBase);
  assert.equal(out, '<a href="03-concept-map.html#core-ideas">x</a>');
});

test("../demo/ 链接降级为 GitHub 源文件地址(基址随书配置)", () => {
  const out = rewriteMarkdownLinks('<a href="../demo/cross-border-commerce/steps/step-12-sandbox.md">步骤</a>', demoBase);
  assert.equal(out, '<a href="https://github.com/ybak/ai-tutorial/blob/main/books/agentscope-java/demo/cross-border-commerce/steps/step-12-sandbox.md">步骤</a>');
});

test("其他 ../ 链接与外链、非 .md href 原样保留", () => {
  const src = '<a href="../assets/images/a.png">图</a><a href="https://example.com/x.md">外</a><a href="index.html">内</a>';
  assert.equal(rewriteMarkdownLinks(src, demoBase), src);
});

test("flattenPages 全书序列:54 项、首尾与篇导读位置正确", () => {
  const pages = flattenPages(book.PARTS);
  assert.equal(pages.length, 54); // 47 章文件(含序言/附录) + 7 个篇导读
  assert.equal(pages[0].href, "chapters/preface.html");
  assert.equal(pages[0].kind, "part-intro"); // 序言即 part-0 导读
  assert.equal(pages[1].href, "chapters/part-1-intro.html");
  assert.equal(pages[2].href, "chapters/01-overview.html");
  assert.equal(pages[2].kind, "chapter");
  assert.equal(pages.at(-1).href, "chapters/appendix-b-glossary.html");
  assert.ok(pages.at(-1).title.includes("附录 B")); // 冒号形态以 PARTS 为准,不硬写
  // 每篇导读都在其章之前
  for (let i = 1; i < pages.length; i++) {
    if (pages[i].kind === "part-intro" && pages[i - 1].kind === "chapter") {
      assert.notEqual(pages[i].part, pages[i - 1].part);
    }
  }
});

const twoParts = [
  { id: "p0", title: "序言", intro: "preface.md", chapters: [
    { file: "preface.md", chapter: null, title: "序言", sources: [] },
  ]},
  { id: "p1", title: "第一篇", intro: "part-1-intro.md", chapters: [
    { file: "part-1-intro.md", chapter: null, title: "第一篇导读", sources: [] },
    { file: "01-a.md", chapter: 1, title: "章一", sources: [] },
  ]},
];

test("renderSidebar:当前章高亮、当前篇展开、附录(无 intro)为纯文本标题", () => {
  const parts = [...twoParts, { id: "appendix", title: "附录", intro: null, chapters: [
    { file: "appendix-a.md", chapter: null, title: "附录 A", sources: [] },
  ]}];
  const nav = renderSidebar(parts, "chapters/01-a.html");
  assert.ok(nav.includes('<a href="../chapters/01-a.html" class="active">'));
  assert.ok(nav.includes("<details open>")); // 当前篇展开
  assert.ok(nav.includes("附录"));            // 无 intro 的篇仍列出
  assert.ok(nav.includes('<summary>附录</summary>')); // 无 intro 的篇:纯文本 summary
  assert.ok(!nav.match(/<summary><a[^>]*>附录</));     // 且不被链接包裹
});

test("renderPager:首项无上一篇、次项双向", () => {
  const flat = flattenPages(twoParts);
  assert.ok(!renderPager(flat, 0).includes("← 上一篇"));
  const mid = renderPager(flat, 1);
  assert.ok(mid.includes("← 上一篇") && mid.includes("下一篇 →"));
  assert.ok(mid.includes('href="../chapters/preface.html"'));
});

test("renderShell:顶栏下有仓库 Star 引导,书内导航仍在", () => {
  const html = renderShell({ title: "t", content: "<p>x</p>", rootPrefix: "" });
  assert.ok(html.includes('class="site-starbar"'));
  assert.ok(html.includes('href="https://github.com/ybak/ai-tutorial"'));
  assert.ok(html.includes("源码仓库 · 有用请 Star"));
  assert.ok(html.includes('target="_blank"'));
  const shelf = renderShelfPage([
    { bookId: "a", status: "published", title: "A", tagline: "ta" },
  ]);
  assert.ok(shelf.includes("源码仓库 · 有用请 Star"));
  assert.ok(shelf.includes('href="a/index.html"')); // 进书链接保留
  const home = renderIndexPage(book, flattenPages(twoParts));
  assert.ok(home.includes("源码仓库 · 有用请 Star"));
  assert.ok(home.includes('href="chapters/01-a.html"')); // 篇内章节导航保留
});

test("renderShell:章节页带侧边栏与 mermaid 脚本,根页面不带 ../ 前缀", () => {
  const chapter = renderShell({ title: "章一", content: "<p>x</p>", rootPrefix: "../",
    sidebar: "<nav></nav>", needMermaid: true });
  assert.ok(chapter.includes('src="../build/assets/vendor/mermaid.min.js"'));
  assert.ok(chapter.includes('action="../search.html"'));
  const home = renderShell({ title: "首页", content: "<p>x</p>", rootPrefix: "" });
  assert.ok(home.includes('action="search.html"'));
  assert.ok(!home.includes("mermaid.min.js"));
});

test("renderSearchPage:排除自身索引并引 pagefind UI", () => {
  const page = renderSearchPage();
  assert.ok(page.includes("data-pagefind-ignore"));
  assert.ok(page.includes("pagefind-ui"));
  assert.ok(page.includes("new PagefindUI"));
});

test("renderIndexPage:封面随书配置,每篇一张卡片,搜索指向站点根", () => {
  const html = renderIndexPage(book, flattenPages(twoParts));
  assert.ok(html.includes("home-card"));
  assert.ok(html.includes('href="chapters/01-a.html"'));
  assert.ok(html.includes(`action="../search.html"`)); // 书首页在 <bookId>/ 下,搜索在站点根
});

test("auditPage:相对 .md 残留被抓,GitHub 降级链接不报", async (t) => {
  const { auditPage } = await import("./site.mjs");
  const warns = [];
  const html = '<a href="30-x.md#s">a</a><a href="https://github.com/ybak/ai-tutorial/blob/main/demo/x.md">b</a>';
  auditPage(html, "/tmp/nonexistent-site", "t.html", warns);
  assert.equal(warns.length, 1);
  assert.ok(warns[0].includes('30-x.md#')); // matchAll 的 m[0] 在 # 处截断
});

test("auditPage:缺失图片告警,存在图片不报", async (t) => {
  const { auditPage } = await import("./site.mjs");
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-audit-"));
  fs.mkdirSync(path.join(tmp, "assets", "images"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "assets", "images", "ok.png"), "x");
  const warns = [];
  auditPage('<img src="../assets/images/ok.png"><img src="../assets/images/missing.png">', tmp, "t.html", warns);
  assert.equal(warns.length, 1);
  assert.ok(warns[0].includes("missing.png"));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("renderShell 支持显式 searchHref(书子站章节页指向站点根搜索)", () => {
  const html = renderShell({ title: 't', content: 'c', rootPrefix: '../', searchHref: '../../search.html' });
  assert.ok(html.includes('action="../../search.html"'));
});

test("rewriteMarkdownLinks 使用注入的 githubBase", () => {
  const out = rewriteMarkdownLinks('<a href="../demo/a.md">x</a>', 'https://github.com/o/r/blob/main/');
  assert.ok(out.includes('https://github.com/o/r/blob/main/demo/a.md'));
});

test("章节页 body 携带按书 filter 属性", () => {
  // renderShell 增加可选 pagefindFilter 参数
  const html = renderShell({ title: 't', content: 'c', rootPrefix: '../',
    searchHref: '../../search.html', pagefindFilter: '书: AgentScope Java 2.0:从入门到进阶' });
  assert.ok(html.includes('<body data-pagefind-filter="书: AgentScope Java 2.0:从入门到进阶">'));
});

test("filter 属性缺省时不输出,书架页/搜索页不带 filter", () => {
  const plain = renderShell({ title: 't', content: 'c', rootPrefix: '' });
  assert.ok(plain.includes("<body>"));
  assert.ok(!plain.includes("data-pagefind-filter"));
  assert.ok(!renderShelfPage([{ bookId: 'a', status: 'published', title: 'A' }]).includes("data-pagefind-filter"));
  assert.ok(!renderSearchPage().includes("data-pagefind-filter"));
  // 书首页:封面正文随书,整页归属该书 filter
  const home = renderIndexPage(book, flattenPages(twoParts));
  assert.ok(home.includes(`<body data-pagefind-filter="书: ${book.title}">`));
});

test("renderShelfPage:published 卡片有链接,planned 卡片无 <a>", () => {
  const html = renderShelfPage([
    { bookId: 'a', status: 'published', title: 'A', tagline: 'ta' },
    { bookId: 'p', status: 'planned', title: 'P', tagline: 'tp' },
  ]);
  assert.ok(html.includes('href="a/index.html"'));
  assert.ok(!/href="p/.test(html));
  assert.ok(html.includes('规划中'));
});

test("redirect stub:meta-refresh + pagefind ignore + 无站点 CSS", () => {
  const html = renderRedirectPage('agentscope-java/chapters/01-overview.html');
  assert.ok(html.includes('<meta http-equiv="refresh" content="0; url=agentscope-java/chapters/01-overview.html">'));
  assert.ok(html.includes('data-pagefind-ignore'));
  assert.ok(!html.includes('site-header')); // 不引站点外壳
  assert.ok(!html.includes('site-starbar')); // 重定向 stub 不带 Star 引导
});

test("runSite 产出旧路径 stub 且清场重建无残留", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  // runSite 需要每本 published 书的源目录存在;章节文件缺失仅 warn,不影响 stub
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-run-"));
  for (const { bookId: id } of BUILDABLE_BOOKS) {
    fs.mkdirSync(path.join(tmp, "books", id, "chapters"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "books", id, "assets"), { recursive: true });
  }
  const stubPath = path.join(tmp, "output", "site", "chapters", "01-overview.html");

  runSite(tmp);
  assert.ok(fs.existsSync(stubPath));
  const stub = fs.readFileSync(stubPath, "utf8");
  assert.ok(stub.includes("agentscope-java/chapters/01-overview.html")); // 内容含新路径
  assert.ok(stub.includes("http-equiv=\"refresh\""));

  // 清场重建:上次构建的残留(stub 路径上的脏内容)被整目录清掉后重新生成
  fs.writeFileSync(stubPath, "STALE-RESIDUE");
  runSite(tmp);
  const rebuilt = fs.readFileSync(stubPath, "utf8");
  assert.ok(!rebuilt.includes("STALE-RESIDUE"));
  assert.ok(rebuilt.includes('url=agentscope-java/chapters/01-overview.html'));
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ---------- 反目标回归:渲染层零硬编码本书文案(BOOK 元数据收敛) ----------
// style.css 首行注释含书名,会经 <style> 内联进每页,故按 header/title/封面分区断言。
const region = (html, re) => html.match(re)?.[0] ?? "";

const fakeBook = {
  bookId: "fake-book", status: "published",
  title: "测试书", subtitle: "测试副题", date: "2026-01-01",
  sourceNote: "测试书来源说明",
  chaptersDir: "books/fake-book/chapters", assetsDir: "books/fake-book/assets",
  pdfFileName: "fake.pdf",
  demoGithubBase: "https://github.com/o/r/blob/main/books/fake-book/demo/",
  PARTS: [{ id: "p1", title: "第一篇", intro: null, chapters: [
    { file: "01-only.md", chapter: 1, title: "唯一章", sources: [] },
  ]}],
};

test("buildSite 假书全链路:header/title/封面零 agentscope 字样", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-fake-book-"));
  fs.mkdirSync(path.join(tmp, "books", "fake-book", "chapters"), { recursive: true });
  fs.mkdirSync(path.join(tmp, "books", "fake-book", "assets"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "books", "fake-book", "chapters", "01-only.md"),
    "---\ntitle: 唯一章\n---\n\n正文。\n");
  const siteDir = buildSite(fakeBook, tmp);
  const home = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
  const chapter = fs.readFileSync(path.join(siteDir, "chapters", "01-only.html"), "utf8");
  for (const [page, html] of [["书首页", home], ["章节页", chapter]]) {
    const header = region(html, /<header class="site-header">[\s\S]*?<\/header>/);
    const title = region(html, /<title>[^<]*<\/title>/);
    const cover = region(html, /<section class="cover">[\s\S]*?<\/section>/);
    for (const [part, text] of [["header", header], ["title", title], ["封面", cover]]) {
      assert.ok(!/agentscope/i.test(text), `${page} 的 ${part} 不应含 agentscope 字样`);
    }
    assert.ok(header.includes(">测试书</a>"), `${page} header 站名应为当前书名`);
  }
  // <title>:书首页即书名(无尾缀),章节页「章名 · 书名」
  assert.ok(home.includes("<title>测试书</title>"));
  assert.ok(chapter.includes("<title>唯一章 · 测试书</title>"));
  // 封面整合说明随书 sourceNote,搜索框回指站点根,filter 按书
  assert.ok(region(home, /<section class="cover">[\s\S]*?<\/section>/).includes("测试书来源说明"));
  assert.ok(chapter.includes('action="../../search.html"'));
  assert.ok(chapter.includes('<body data-pagefind-filter="书: 测试书">'));
  assert.ok(chapter.includes("源码仓库 · 有用请 Star"));
  assert.ok(home.includes('href="https://github.com/ybak/ai-tutorial"'));
  assert.ok(chapter.includes('class="next-book"'));
  assert.ok(chapter.indexOf('class="pager"') < chapter.indexOf('class="next-book"'));
  assert.ok(chapter.includes('href="../../index.html"'));
  assert.ok(!chapter.includes('href="../../fake-book/'));
  assert.ok(!home.includes('class="next-book"'));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("renderCover/renderColophon 随 book 配置:假书零 agentscope,真书文案不变", async () => {
  const { renderCover, renderColophon } = await import("./build.mjs");
  const fake = {
    title: "测试书", subtitle: "测试副题", date: "2026-01-01",
    sourceNote: "测试书来源说明",
    sourceDescription: "某开源项目的中文文档（docs 目录）",
    licenseNote: "原项目以 MIT 许可证发布；本书遵循同一许可证分发。",
    trademarkNote: "相关商标归其权利人所有。",
  };
  const cover = renderCover(fake);
  const colophon = renderColophon(fake);
  assert.ok(cover.includes('<h1 class="cover-title">测试书</h1>'));
  assert.ok(cover.includes('<p class="cover-note">测试书来源说明</p>'));
  assert.ok(colophon.includes("本书《测试书》整理自 某开源项目的中文文档（docs 目录），整合日期 2026-01-01。"));
  assert.ok(colophon.includes("原项目以 MIT 许可证发布；本书遵循同一许可证分发。"));
  for (const [name, html] of [["封面", cover], ["出版说明", colophon]]) {
    assert.ok(!/agentscope/i.test(html), `${name} 不应含 agentscope 字样`);
  }
  // agentscope-java 单书行为兼容:封面/出版说明沿用既有文案
  assert.ok(renderCover(book).includes("基于 AgentScope Java v2 官方文档整合"));
  assert.ok(renderColophon(book).includes("整理自 AgentScope 官方仓库 agentscope-java"));
  assert.ok(renderColophon(book).includes("Apache License 2.0"));
});

test("localeSwitchHrefs:中文书架、章节与无译文的书", () => {
  assert.equal(localeSwitchHrefs({ locale: "zh", page: "shelf" }).enHref, "en/index.html");
  assert.equal(localeSwitchHrefs({ locale: "zh", page: "search" }).enHref, "en/search.html");
  assert.equal(localeSwitchHrefs({
    locale: "zh", page: "chapter", bookId: "mcp", chapterHref: "chapters/01-overview.html", hasTranslation: false,
  }).enHref, "../../en/index.html");
  assert.equal(localeSwitchHrefs({
    locale: "zh", page: "chapter", bookId: "litellm", chapterHref: "chapters/01-keys-stay-out.html", hasTranslation: true,
  }).enHref, "../../en/litellm/chapters/01-keys-stay-out.html");
  assert.equal(localeSwitchHrefs({
    locale: "en", page: "chapter", bookId: "litellm", chapterHref: "chapters/01-keys-stay-out.html",
  }).zhHref, "../../../litellm/chapters/01-keys-stay-out.html");
  assert.equal(localeSwitchHrefs({ locale: "en", page: "book", bookId: "litellm" }).zhHref, "../../litellm/index.html");
  assert.equal(localeSwitchHrefs({ locale: "en", page: "shelf" }).zhHref, "../index.html");
});

test("renderEnglishHome 链到 LiteLLM、RAGFlow 英文版和 README.en", () => {
  const html = renderEnglishHome();
  assert.ok(html.includes('lang="en"'));
  assert.ok(html.includes('href="litellm/index.html"'));
  assert.ok(html.includes('href="ragflow/index.html"'));
  assert.ok(html.includes("RAGFlow: From First Steps to Production"));
  assert.ok(html.includes("README.en.md"));
  assert.ok(html.includes('href="../index.html"'));
  assert.ok(html.includes('aria-current="page"'));
  assert.ok(html.includes(">English</span>"));
  assert.ok(html.includes('href="../index.html" hreflang="zh-CN"'));
  assert.ok(html.includes('href="fastgpt/index.html"'));
  assert.ok(html.includes("FastGPT: From First Steps to Production"));
  assert.ok(html.includes('href="mcp/index.html"'));
  assert.ok(html.includes("MCP: A Cross-Framework Tool Protocol"));
  assert.ok(html.includes('href="langfuse/index.html"'));
  assert.ok(html.includes("Langfuse: LLM Observability and Evaluation"));
  assert.ok(html.includes('href="copilotkit/index.html"'));
  assert.ok(html.includes("CopilotKit: Bringing an AI Agent into the Frontend"));
  assert.ok(html.includes('href="super-agent/index.html"'));
  assert.ok(html.includes("Super-agent Design, Explored through Grok Bot"));
  assert.ok(html.includes('href="agentscope-java/index.html"'));
  assert.ok(html.includes("AgentScope Java 2.0: From First Steps to Production"));
  assert.ok(html.includes('href="langchain/index.html"'));
  assert.ok(html.includes("LangChain and LangGraph: From One Chain to a Support Graph"));
});

test("中文渲染缺省文案不变,英文 pager 用英文", () => {
  const flat = flattenPages(twoParts);
  assert.ok(renderPager(flat, 1).includes("← 上一篇"));
  assert.ok(renderPager(flat, 1, UI.en).includes("← Previous"));
  assert.ok(!renderPager(flat, 1, UI.en).includes("上一篇"));
  const shell = renderShell({ title: "t", content: "<p>x</p>", rootPrefix: "", ui: UI.en });
  assert.ok(shell.includes('lang="en"'));
  assert.ok(shell.includes("Search…"));
  assert.ok(shell.includes("Source repository · Star if this helps"));
});

test("litellm 中英文章节文件名一一对应,命令与输出围栏保持原样", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: litellm } = await import("./books/litellm.mjs");
  const en = localizedBook(litellm, "en");
  assert.ok(en);
  assert.equal(en.bookId, "litellm");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/litellm/en/chapters");
  assert.equal(en.assetsDir, litellm.assetsDir);
  const zhFiles = litellm.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 10);

  const root = path.resolve(import.meta.dirname, "..");
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if (lang === "yaml" && /^\s*#/.test(line)) return "";
    if (lang === "java" && /^\s*\/\//.test(line)) return "";
    if (lang === "yaml") return line.replace(/\s+#.*$/, "");
    if (lang === "java") return line.replace(/\s+\/\/.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, litellm.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    for (const lang of ["bash", "json", "text"]) {
      assert.deepEqual(fences(enText, lang), fences(zh, lang), `${file} ${lang} fences`);
    }
    for (const lang of ["yaml", "java"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    assert.equal(fences(enText, "mermaid").length, fences(zh, "mermaid").length, `${file} mermaid count`);
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("litellm 英文章节引用的实拍图与中文那 13 张相同", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/litellm/chapters"));
  const en = imageRefs(path.join(root, "books/litellm/en/chapters"));
  const expected = [
    "../assets/images/01-login.png",
    "../assets/images/02-home.png",
    "../assets/images/02-home-2.png",
    "../assets/images/03-models.png",
    "../assets/images/03-models-detail.png",
    "../assets/images/04-virtual-keys.png",
    "../assets/images/05-teams.png",
    "../assets/images/06-playground.png",
    "../assets/images/07-logs.png",
    "../assets/images/08-usage.png",
    "../assets/images/08-usage-2.png",
    "../assets/images/09-router.png",
    "../assets/images/10-nav.png",
  ];
  assert.deepEqual([...zh.all].sort(), [...expected].sort());
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.equal(en.all.size, 13);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  const logs = fs.readFileSync(path.join(root, "books/litellm/en/chapters/04-budgets-and-limits.md"), "utf8");
  assert.match(logs, /07-logs\.png/);
  assert.match(logs, /only three rows/i);
  assert.match(logs, /bob's success/);
  assert.match(logs, /Playground success/);
  assert.match(logs, /Usage later showed more requests/);
});

test("ragflow 中英文章节文件名一一对应,命令与配置一致,图和注释可译", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: ragflow } = await import("./books/ragflow.mjs");
  const en = localizedBook(ragflow, "en");
  assert.ok(en);
  assert.equal(en.bookId, "ragflow");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/ragflow/en/chapters");
  assert.equal(en.assetsDir, ragflow.assetsDir);
  const zhFiles = ragflow.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 13);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  // 英文图、text 示意、以及 bash/python/yaml 注释允许翻译。命令、代码和配置去掉注释后仍须与中文一致。
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if ((lang === "yaml" || lang === "bash" || lang === "python") && /^\s*#/.test(line)) return "";
    if (lang === "java" && /^\s*\/\//.test(line)) return "";
    if (lang === "yaml" || lang === "bash" || lang === "python") return line.replace(/\s+#.*$/, "");
    if (lang === "java") return line.replace(/\s+\/\/.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, ragflow.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "json", "python", "yaml"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("ragflow 英文章节引用的实拍图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/ragflow/chapters"));
  const en = imageRefs(path.join(root, "books/ragflow/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.ok(en.all.size > 0);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    assert.ok(ref.startsWith("../assets/images/"), ref);
    const abs = path.join(root, "books/ragflow", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/ragflow/assets`);
  }
});

test("buildSite 英文子站与中文路径并存,语言切换指向对方同章", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-i18n-"));
  const bookId = "litellm";
  for (const dir of [
    path.join(tmp, "books", bookId, "chapters"),
    path.join(tmp, "books", bookId, "en", "chapters"),
    path.join(tmp, "books", bookId, "assets"),
  ]) fs.mkdirSync(dir, { recursive: true });
  const zhBody = "---\ntitle: 中文\n---\n\n中文正文。\n";
  const enBody = "---\ntitle: English\n---\n\nEnglish body.\n";
  fs.writeFileSync(path.join(tmp, "books", bookId, "chapters", "01-keys-stay-out.md"), zhBody);
  fs.writeFileSync(path.join(tmp, "books", bookId, "en", "chapters", "01-keys-stay-out.md"), enBody);
  const { book: litellm } = await import("./books/litellm.mjs");
  const zhDir = buildSite(litellm, tmp);
  const enDir = buildSite(localizedBook(litellm, "en"), tmp);
  assert.ok(zhDir.endsWith(`${path.sep}litellm`));
  assert.ok(enDir.endsWith(`${path.sep}en${path.sep}litellm`));
  const zhChapter = fs.readFileSync(path.join(zhDir, "chapters", "01-keys-stay-out.html"), "utf8");
  const enChapter = fs.readFileSync(path.join(enDir, "chapters", "01-keys-stay-out.html"), "utf8");
  assert.ok(zhChapter.includes("中文正文"));
  assert.ok(zhChapter.includes('lang="zh-CN"'));
  assert.ok(zhChapter.includes('href="../../en/litellm/chapters/01-keys-stay-out.html"'));
  assert.ok(enChapter.includes("English body"));
  assert.ok(enChapter.includes('lang="en"'));
  assert.ok(enChapter.includes("Next →"));
  assert.ok(enChapter.includes('href="../../../litellm/chapters/01-keys-stay-out.html"'));
  assert.ok(enChapter.includes('action="../../search.html"'));
  assert.ok(fs.existsSync(path.join(zhDir, "index.html")));
  assert.ok(!zhChapter.includes('href="en/litellm/'));
  const aside = (html) => html.match(/<aside class="next-book"[\s\S]*?<\/aside>/)?.[0] ?? "";
  const zhAside = aside(zhChapter);
  const enAside = aside(enChapter);
  assert.ok(zhAside.includes("下一本推荐"));
  assert.ok(zhAside.includes('href="../../agentscope-java/index.html"'));
  assert.ok(zhChapter.indexOf('class="pager"') < zhChapter.indexOf('class="next-book"'));
  assert.ok(zhChapter.includes('href="../chapters/'));
  assert.ok(!HARD_SELL.test(zhAside));
  assert.ok(enAside.includes("Next book"));
  assert.ok(enAside.includes('href="../../agentscope-java/index.html"'));
  assert.ok(enAside.includes("AgentScope Java 2.0: From First Steps to Production"));
  assert.ok(!enAside.includes('href="../../index.html"'));
  assert.ok(!enAside.includes('href="../../../index.html"'));
  assert.ok(!enAside.includes(">Chinese shelf</a>"));
  assert.ok(!enAside.includes("下一本"));
  assert.ok(!HARD_SELL.test(enAside));
  const zhHome = fs.readFileSync(path.join(zhDir, "index.html"), "utf8");
  assert.ok(!zhHome.includes('class="next-book"'));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const NEXT_BOOK = {
  "agentscope-java": "langchain",
  langchain: "mcp",
  mcp: "ragflow",
  ragflow: "fastgpt",
  fastgpt: "copilotkit",
  copilotkit: "super-agent",
  "super-agent": "langfuse",
  langfuse: "langfuse-agent-eval",
  "langfuse-agent-eval": "loopforge",
  loopforge: "litellm",
  litellm: "agentscope-java",
};

test("下一本推荐成环：中文链到另一本已发布书，不指向自己", () => {
  const ids = new Set(BUILDABLE_BOOKS.map((b) => b.bookId));
  assert.equal(ids.size, Object.keys(NEXT_BOOK).length);
  const targets = [];
  for (const [from, to] of Object.entries(NEXT_BOOK)) {
    const current = BUILDABLE_BOOKS.find((b) => b.bookId === from);
    const target = BUILDABLE_BOOKS.find((b) => b.bookId === to);
    const rec = resolveNextBook({ ...current, locale: "zh" });
    assert.equal(rec.kind, "book");
    assert.equal(rec.bookId, to);
    assert.notEqual(rec.bookId, from);
    assert.ok(ids.has(rec.bookId));
    assert.equal(target.status, "published");
    assert.equal(rec.href, `../../${to}/index.html`);
    assert.equal(rec.shelfHref, null);
    assert.ok(!rec.href.startsWith("/"));
    assert.ok(rec.blurb.length > 0);
    const html = renderNextBookFooter({ ...current, locale: "zh" });
    assert.ok(html.includes('class="next-book"'));
    assert.ok(html.includes("下一本推荐"));
    assert.ok(html.includes(`href="../../${to}/index.html"`));
    assert.ok(html.includes(target.title));
    assert.ok(html.includes('href="https://github.com/ybak/ai-tutorial"'));
    assert.ok(html.includes("ybak/ai-tutorial"));
    assert.ok(html.includes("提 Issue"));
    assert.ok(!html.includes("Next book"));
    assert.ok(!html.includes(`href="../../${from}/`));
    assert.ok(!html.includes("cli/"));
    assert.ok(!HARD_SELL.test(html));
    targets.push(to);
  }
  assert.deepEqual([...targets].sort(), [...ids].sort());
  assert.ok(!renderShelfPage(BUILDABLE_BOOKS).includes('class="next-book"'));
  assert.ok(!renderSearchPage().includes('class="next-book"'));
  assert.ok(!renderIndexPage(book, flattenPages(book.PARTS)).includes('class="next-book"'));
});

test("英文下一本：LiteLLM 的下一本 AgentScope Java 已有英文版，链到英文分册", async () => {
  const { book: litellm } = await import("./books/litellm.mjs");
  const en = localizedBook(litellm, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "agentscope-java");
  assert.equal(rec.href, "../../agentscope-java/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "AgentScope Java 2.0: From First Steps to Production");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../agentscope-java/index.html"'));
  assert.ok(html.includes("AgentScope Java 2.0: From First Steps to Production"));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes(">Chinese shelf</a>"));
  assert.ok(html.includes('href="https://github.com/ybak/ai-tutorial"'));
  assert.ok(html.includes("Open an issue"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!html.includes('href="../../litellm/'));
  assert.ok(!html.includes("/en/agentscope-java"));
  assert.ok(!HARD_SELL.test(html));

  const withoutEnglishNext = BUILDABLE_BOOKS.map((b) => b.bookId === "agentscope-java"
    ? { ...b, locales: undefined }
    : b);
  const fallback = resolveNextBook(en, withoutEnglishNext);
  assert.equal(fallback.kind, "en-home");
  assert.equal(fallback.href, "../../index.html");
  assert.equal(fallback.shelfHref, "../../../index.html");
  assert.ok(fallback.blurb.includes("AgentScope Java"));
  assert.ok(fallback.blurb.includes("LiteLLM"));
  assert.ok(fallback.blurb.includes("RAGFlow"));
  assert.ok(fallback.blurb.includes("FastGPT"));
  assert.ok(fallback.blurb.includes("MCP"));
  assert.ok(fallback.blurb.includes("Langfuse"));
  assert.ok(fallback.blurb.includes("CopilotKit"));
  assert.ok(fallback.blurb.includes("Super-agent"));
  assert.ok(fallback.blurb.includes("LangChain"));
  const fallbackHtml = renderNextBookFooter(en, withoutEnglishNext);
  assert.ok(fallbackHtml.includes("The English edition currently includes AgentScope Java"));
  assert.ok(fallbackHtml.includes('href="../../index.html"'));
  assert.ok(fallbackHtml.includes(">Chinese shelf</a>"));
  assert.ok(!fallbackHtml.includes('href="../../agentscope-java/'));
});

test("英文下一本：RAGFlow 的下一本 FastGPT 已有英文版，链到英文分册", async () => {
  const { book: ragflow } = await import("./books/ragflow.mjs");
  const en = localizedBook(ragflow, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "fastgpt");
  assert.equal(rec.href, "../../fastgpt/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "FastGPT: From First Steps to Production");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../fastgpt/index.html"'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes("/en/copilotkit"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));

  const fromMcp = resolveNextBook({ bookId: "mcp", locale: "en", title: "MCP", tagline: "tools" });
  assert.equal(fromMcp.kind, "book");
  assert.equal(fromMcp.bookId, "ragflow");
  assert.equal(fromMcp.href, "../../ragflow/index.html");
  assert.equal(fromMcp.title, "RAGFlow: From First Steps to Production");
  assert.equal(fromMcp.shelfHref, null);
});

test("fastgpt 中英文章节文件名一一对应,命令与配置一致,图和注释可译", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: fastgpt } = await import("./books/fastgpt.mjs");
  const en = localizedBook(fastgpt, "en");
  assert.ok(en);
  assert.equal(en.bookId, "fastgpt");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/fastgpt/en/chapters");
  assert.equal(en.assetsDir, fastgpt.assetsDir);
  const zhFiles = fastgpt.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 13);

  const root = path.resolve(import.meta.dirname, "..");
  const fencePairs = (text) => [...text.matchAll(/```([^\n]*)\n([\s\S]*?)```/g)].map((m) => [m[1].trim(), m[2]]);
  const hashLangs = new Set(["bash", "dotenv", "yaml", "yml", "nginx"]);
  const slashLangs = new Set(["js", "ts", "typescript", "jsonc"]);
  const skipBody = new Set(["mermaid", "text"]);
  const stripComments = (body, lang) => body.split("\n").flatMap((line) => {
    if (hashLangs.has(lang) && /^\s*#/.test(line)) return [];
    if (slashLangs.has(lang) && /^\s*\/\//.test(line)) return [];
    if (hashLangs.has(lang)) return [line.replace(/\s+#.*$/, "")];
    if (slashLangs.has(lang)) return [line.replace(/\s+\/\/.*$/, "")];
    return [line];
  }).join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, fastgpt.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    const zhFences = fencePairs(zh);
    const enFences = fencePairs(enText);
    assert.deepEqual(enFences.map(([lang]) => lang), zhFences.map(([lang]) => lang), `${file} fence tags`);
    assert.equal(enFences.length, zhFences.length, `${file} fence count`);
    for (let i = 0; i < zhFences.length; i++) {
      const [lang, zhBody] = zhFences[i];
      const [, enBody] = enFences[i];
      if (skipBody.has(lang)) continue;
      assert.equal(stripComments(enBody, lang), stripComments(zhBody, lang), `${file} fence ${i} (${lang || "unlabeled"})`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("fastgpt 英文章节引用的实拍图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/fastgpt/chapters"));
  const en = imageRefs(path.join(root, "books/fastgpt/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.equal(en.all.size, 15);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    const abs = path.join(root, "books/fastgpt", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/fastgpt/assets`);
  }
});

test("英文下一本：FastGPT 的下一本 CopilotKit 已有英文版，链到英文分册", async () => {
  const { book: fastgpt } = await import("./books/fastgpt.mjs");
  const en = localizedBook(fastgpt, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "copilotkit");
  assert.equal(rec.href, "../../copilotkit/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "CopilotKit: Bringing an AI Agent into the Frontend");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../copilotkit/index.html"'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes("/en/super-agent"));
  assert.ok(!html.includes('href="../../super-agent/'));
  assert.ok(!html.includes("/en/mcp"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("langfuse 中英文章节文件名一一对应,命令与配置一致,mermaid 与 text 只比数量", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: langfuse } = await import("./books/langfuse.mjs");
  const en = localizedBook(langfuse, "en");
  assert.ok(en);
  assert.equal(en.bookId, "langfuse");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/langfuse/en/chapters");
  assert.equal(en.assetsDir, langfuse.assetsDir);
  const zhFiles = langfuse.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 13);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if ((lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") && /^\s*#/.test(line)) return "";
    if (lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") return line.replace(/\s+#.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, langfuse.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "python", "yaml", "json"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("langfuse 英文章节引用的实拍图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/langfuse/chapters"));
  const en = imageRefs(path.join(root, "books/langfuse/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.equal(en.all.size, 30);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    assert.ok(ref.startsWith("../assets/images/"), ref);
    const abs = path.join(root, "books/langfuse", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/langfuse/assets`);
  }
});

test("英文下一本：Langfuse 的下一本 LiteLLM 已有英文版，不链 /en/mcp/", async () => {
  const { book: langfuse } = await import("./books/langfuse.mjs");
  const en = localizedBook(langfuse, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "litellm");
  assert.equal(rec.href, "../../litellm/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "LiteLLM: Multi-Model Gateway, Quotas, and Fallback");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../litellm/index.html"'));
  assert.ok(!html.includes("/en/mcp"));
  assert.ok(!html.includes('href="../../mcp/'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("mcp 中英文章节文件名一一对应,命令与配置一致,图和注释可译", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: mcp } = await import("./books/mcp.mjs");
  const en = localizedBook(mcp, "en");
  assert.ok(en);
  assert.equal(en.bookId, "mcp");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/mcp/en/chapters");
  assert.equal(en.assetsDir, mcp.assetsDir);
  const zhFiles = mcp.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 12);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const hashLangs = new Set(["bash", "python", "yaml"]);
  const stripComments = (body, lang) => body.split("\n").flatMap((line) => {
    if (hashLangs.has(lang) && /^\s*#/.test(line)) return [];
    if (lang === "json" && /^\s*\/\//.test(line)) return [];
    if (hashLangs.has(lang)) return [line.replace(/\s+#.*$/, "")];
    if (lang === "json") return [line.replace(/\s+\/\/.*$/, "")];
    return [line];
  }).join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, mcp.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "python", "yaml", "json"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
  }
});

test("mcp 英文章节引用的图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/mcp/chapters"));
  const en = imageRefs(path.join(root, "books/mcp/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    const abs = path.join(root, "books/mcp", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/mcp/assets`);
  }
});

test("英文下一本：MCP 的下一本 RAGFlow 已有英文版，链到英文分册", async () => {
  const { book: mcp } = await import("./books/mcp.mjs");
  const en = localizedBook(mcp, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "ragflow");
  assert.equal(rec.href, "../../ragflow/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "RAGFlow: From First Steps to Production");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../ragflow/index.html"'));
  assert.ok(html.includes('href="../../fastgpt/index.html"') === false);
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes("/en/copilotkit"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("copilotkit 中英文章节文件名一一对应,命令与配置一致,mermaid 与 text 只比数量", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: copilotkit } = await import("./books/copilotkit.mjs");
  const en = localizedBook(copilotkit, "en");
  assert.ok(en);
  assert.equal(en.bookId, "copilotkit");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/copilotkit/en/chapters");
  assert.equal(en.assetsDir, copilotkit.assetsDir);
  const zhFiles = copilotkit.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 8);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if ((lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") && /^\s*#/.test(line)) return "";
    if (lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") return line.replace(/\s+#.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, copilotkit.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "python", "yaml", "json"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("copilotkit 英文章节引用的实拍图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/copilotkit/chapters"));
  const en = imageRefs(path.join(root, "books/copilotkit/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.equal(en.all.size, 7);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    assert.ok(ref.startsWith("../assets/images/"), ref);
    const abs = path.join(root, "books/copilotkit", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/copilotkit/assets`);
  }
});

test("英文下一本：CopilotKit 的下一本 Super-agent 已有英文版，链到英文分册", async () => {
  const { book: copilotkit } = await import("./books/copilotkit.mjs");
  const en = localizedBook(copilotkit, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "super-agent");
  assert.equal(rec.href, "../../super-agent/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "Super-agent Design, Explored through Grok Bot");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../super-agent/index.html"'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes("/en/agentscope-java"));
  assert.ok(!html.includes('href="../../agentscope-java/'));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("super-agent 中英文章节文件名一一对应,命令与配置一致,mermaid 与 text 只比数量", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: superAgent } = await import("./books/super-agent.mjs");
  const en = localizedBook(superAgent, "en");
  assert.ok(en);
  assert.equal(en.bookId, "super-agent");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/super-agent/en/chapters");
  assert.equal(en.assetsDir, superAgent.assetsDir);
  const zhFiles = superAgent.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 3);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if ((lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") && /^\s*#/.test(line)) return "";
    if (lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") return line.replace(/\s+#.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, superAgent.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "python", "yaml", "json"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
  }
});

test("super-agent 英文章节引用的实拍图与中文相同,且都能解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (dir) => {
    const byFile = {};
    const all = new Set();
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      const refs = [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
      assert.equal(text.includes("../../assets/"), false, `${file} must not use ../../assets/`);
      assert.equal(text.includes("/en/assets/"), false, `${file} must not point at /en/assets/`);
      byFile[file] = refs;
      for (const ref of refs) all.add(ref);
    }
    return { byFile, all };
  };
  const zh = imageRefs(path.join(root, "books/super-agent/chapters"));
  const en = imageRefs(path.join(root, "books/super-agent/en/chapters"));
  assert.deepEqual([...en.all].sort(), [...zh.all].sort());
  assert.equal(en.all.size, 8);
  for (const file of Object.keys(zh.byFile)) {
    assert.deepEqual(en.byFile[file], zh.byFile[file], `${file} image order`);
  }
  for (const ref of en.all) {
    assert.ok(ref.startsWith("../assets/images/"), ref);
    const abs = path.join(root, "books/super-agent", ref.replace(/^\.\.\//, ""));
    assert.equal(fs.existsSync(abs), true, `${ref} resolves under books/super-agent/assets`);
  }
});

test("英文下一本：Super-agent 的下一本 Langfuse 已有英文版，不链 /en/agentscope-java/", async () => {
  const { book: superAgent } = await import("./books/super-agent.mjs");
  const en = localizedBook(superAgent, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "langfuse");
  assert.equal(rec.href, "../../langfuse/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "Langfuse: LLM Observability and Evaluation");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../langfuse/index.html"'));
  assert.ok(!html.includes("/en/agentscope-java"));
  assert.ok(!html.includes('href="../../agentscope-java/'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes(">Chinese shelf</a>"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("agentscope-java 英文版这一批与中文对应章节围栏一致, mermaid 只比数量", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: agentscopeJava } = await import("./books/agentscope-java.mjs");
  const en = localizedBook(agentscopeJava, "en");
  assert.ok(en);
  assert.equal(en.bookId, "agentscope-java");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/agentscope-java/en/chapters");
  assert.equal(en.assetsDir, agentscopeJava.assetsDir);
  assert.equal(en.title, "AgentScope Java 2.0: From First Steps to Production");
  const enFiles = [...new Set(en.PARTS.flatMap((p) => [p.intro, ...p.chapters.map((c) => c.file)].filter(Boolean)))];
  assert.deepEqual(enFiles, [
    "preface.md",
    "part-1-intro.md",
    "01-overview.md",
    "02-quickstart.md",
    "03-concept-map.md",
  ]);

  const root = path.resolve(import.meta.dirname, "..");
  const fenceTags = (text) => [...text.matchAll(/```([^\n]*)\n/g)].map((m) => m[1]);
  const fences = (text, lang) => [...text.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
  const stripComments = (body, lang) => body.split("\n").map((line) => {
    if ((lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") && /^\s*#/.test(line)) return "";
    if (lang === "yaml" || lang === "bash" || lang === "python" || lang === "json") return line.replace(/\s+#.*$/, "");
    return line;
  }).filter((line) => line !== "").join("\n");

  for (const file of enFiles) {
    const zh = fs.readFileSync(path.join(root, agentscopeJava.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.deepEqual(fenceTags(enText), fenceTags(zh), `${file} fence tags`);
    for (const lang of ["bash", "python", "yaml", "json"]) {
      assert.deepEqual(
        fences(enText, lang).map((body) => stripComments(body, lang)),
        fences(zh, lang).map((body) => stripComments(body, lang)),
        `${file} ${lang} code`,
      );
    }
    for (const lang of ["text", "mermaid"]) {
      assert.equal(fences(enText, lang).length, fences(zh, lang).length, `${file} ${lang} count`);
    }
    assert.equal((enText.match(/^## /gm) || []).length, (zh.match(/^## /gm) || []).length, `${file} section count`);
    assert.equal(enText.includes("「") || enText.includes("」"), false, `${file} corner quotes`);
    assert.equal(/screenshot was measured/i.test(enText), false, `${file} measured phrase`);
    assert.equal(/\bis fulfilled\b/i.test(enText), false, `${file} fulfilled`);
  }
});

test("agentscope-java 英文这一批的图与中文相同, 且解析到中文 assets", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const root = path.resolve(import.meta.dirname, "..");
  const imageRefs = (file) => {
    const text = fs.readFileSync(file, "utf8");
    assert.equal(text.includes("../../assets/"), false);
    assert.equal(text.includes("/en/assets/"), false);
    return [...text.matchAll(/\]\((\.\.\/assets\/images\/[^)\s]+)\)/g)].map((m) => m[1]);
  };
  const zhDir = path.join(root, "books/agentscope-java/chapters");
  const enDir = path.join(root, "books/agentscope-java/en/chapters");
  for (const file of ["preface.md", "part-1-intro.md", "01-overview.md", "03-concept-map.md"]) {
    assert.deepEqual(imageRefs(path.join(enDir, file)), imageRefs(path.join(zhDir, file)), file);
  }
  const shot = "../assets/images/demo/fw-02-quickstart.png";
  assert.deepEqual(imageRefs(path.join(enDir, "02-quickstart.md")), [shot]);
  assert.deepEqual(imageRefs(path.join(zhDir, "02-quickstart.md")), [shot]);
  assert.equal(fs.existsSync(path.join(root, "books/agentscope-java/assets/images/demo/fw-02-quickstart.png")), true);
});

test("英文下一本：AgentScope Java 的下一本 LangChain 已有英文版，链到英文分册", async () => {
  const { book: agentscopeJava } = await import("./books/agentscope-java.mjs");
  const en = localizedBook(agentscopeJava, "en");
  const rec = resolveNextBook(en);
  assert.equal(rec.kind, "book");
  assert.equal(rec.bookId, "langchain");
  assert.equal(rec.href, "../../langchain/index.html");
  assert.equal(rec.shelfHref, null);
  assert.equal(rec.title, "LangChain and LangGraph: From One Chain to a Support Graph");
  const html = renderNextBookFooter(en);
  assert.ok(html.includes("Next book"));
  assert.ok(html.includes('href="../../langchain/index.html"'));
  assert.ok(!html.includes('href="../../../index.html"'));
  assert.ok(!html.includes(">Chinese shelf</a>"));
  assert.ok(!html.includes("/en/cli"));
  assert.ok(!html.includes("下一本"));
  assert.ok(!HARD_SELL.test(html));
});

test("langchain 中英文章节文件名一一对应,中文稿保留 run_all 核对行", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { book: langchain } = await import("./books/langchain.mjs");
  const en = localizedBook(langchain, "en");
  assert.ok(en);
  assert.equal(en.bookId, "langchain");
  assert.equal(en.localePrefix, "en");
  assert.equal(en.chaptersDir, "books/langchain/en/chapters");
  assert.equal(en.assetsDir, langchain.assetsDir);
  const zhFiles = langchain.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  const enFiles = en.PARTS.flatMap((p) => p.chapters.map((c) => c.file));
  assert.deepEqual(enFiles, zhFiles);
  assert.equal(zhFiles.length, 8);
  assert.equal(
    langchain.PARTS.flatMap((p) => p.chapters).find((c) => c.file === "03-tools-and-agent.md").title,
    "查单工具",
  );

  // 中文正文已按可读性重写。英文稿仍是 2026-11-27 的译本，不再要求小节数和围栏逐段相同。
  const root = path.resolve(import.meta.dirname, "..");
  const mustContain = {
    "01-chain-or-graph.md": ["OD-2049", "shipping_delay", "走到哪了"],
    "02-first-chain.md": [
      "chain_label shipping_delay",
      "chain_again shipping_delay",
      "prompt_human 订单 OD-2049 物流延迟，请处理",
      "structured_error NotImplementedError",
      "init_error ImportError",
      "with_structured_output is not implemented for this model.",
    ],
    "03-tools-and-agent.md": [
      "tool_missing NOT_FOUND",
      "manual_types ['HumanMessage', 'AIMessage', 'ToolMessage', 'AIMessage']",
      "agent_nodes ['__start__', 'model', 'tools', '__end__']",
      "manual_final 订单 OD-2049 已延误。运单 YT-2049-88，已过 9 天。",
    ],
    "04-state-nodes-edges.md": [
      "linear_intent shipping_delay",
      "linear_order OD-2049",
      "linear_delayed True",
      "linear_draft 订单 OD-2049 由云途承运，运单 YT-2049-88，2026-11-18 发出，已过 9 天，超过承诺的 7 天。拟开立工单：售后升级：订单 OD-2049 客户投诉物流延迟。团队 xbd-seashore-cs-team。",
      "linear_mermaid_has_classify True",
    ],
    "05-conditional-and-cycles.md": [
      "route shipping shipping_delay delayed True mentions_ticket True",
      "route refund refund delayed None mentions_ticket False",
      "route other other delayed None mentions_ticket False",
      "cycle {'n': 3}",
      "recursion_error GraphRecursionError",
      "recursion_limit_in_message True",
    ],
    "06-checkpoints.md": [
      "saver_is_same_class True",
      "memory_first 1",
      "memory_second 2",
      "memory_history_len 6",
      "sqlite_reopen_n 1",
      "sqlite_reopen_next \n",
      "sqlite_second_step 2",
    ],
    "07-human-in-the-loop.md": [
      "pause_order OD-2049",
      "pause_ticket 售后升级：订单 OD-2049 客户投诉物流延迟",
      "approved_decision approved",
      "rejected_ticket_empty True",
      "other_interrupted False",
      "other_draft 已记下。请给出订单号，或说明是物流还是退款。",
    ],
    "08-xiaofan-graph.md": [
      "e2e_shipping_ticket 售后升级：订单 OD-2049 客户投诉物流延迟",
      "e2e_shipping_opened True",
      "e2e_refund_decision rejected",
      "e2e_refund_ticket_empty True",
      "e2e_other_intent other",
      "e2e_other_interrupted False",
    ],
  };
  for (const file of zhFiles) {
    const zh = fs.readFileSync(path.join(root, langchain.chaptersDir, file), "utf8");
    const enText = fs.readFileSync(path.join(root, en.chaptersDir, file), "utf8");
    assert.ok(enText.length > 0, `${file} english chapter`);
    assert.ok(zh.includes("走到哪了"), `${file} progress`);
    for (const line of mustContain[file]) {
      assert.ok(zh.includes(line), `${file} missing ${JSON.stringify(line)}`);
    }
  }
});

