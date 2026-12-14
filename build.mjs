// 零依赖静态生成器：src/novels/<slug>/*.md -> 站点根目录
// 用法：node build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const OUT = ROOT;
const NOVELS = join(SRC, "novels");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const CN = ["零","一","二","三","四","五","六","七","八","九","十"];
function cnNum(n) {
  if (n <= 10) return CN[n];
  if (n < 20) return "十" + CN[n - 10];
  if (n < 100) return CN[Math.floor(n / 10)] + "十" + (n % 10 ? CN[n % 10] : "");
  return String(n);
}
function countChars(text) {
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latin = (text.match(/[A-Za-z]+/g) || []).length;
  return cjk + latin;
}

// ---------- 解析单章 ----------
function parseChapter(file) {
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta = {};
  let body = raw;
  if (m) {
    body = m[2];
    for (const line of m[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const html = [];
  let figures = 0, plain = "";
  for (const b of blocks) {
    const fig = b.match(/^!\[([^\]]*)\]\(([^)]+)\)\n?([\s\S]*)$/);
    if (fig) {
      figures++;
      // 支持 ![alt](路径 "2") 显式指定图号，正文写「图二」而图序缺号时用
      const spec = fig[2].match(/^(\S+)(?:\s+"?(\d+)"?)?$/);
      const src = spec ? spec[1] : fig[2];
      const label = spec && spec[2] ? spec[2] : String(figures);
      const cap = fig[3].trim().replace(/\n/g, " ");
      html.push(
        `<figure>\n          <a class="zoom" href="${src}" title="点击看原图"><img src="${src}" alt="${esc(fig[1])}"></a>\n` +
        (cap ? `          <figcaption><b>图 ${label}</b>${esc(cap)}</figcaption>\n` : "") +
        `        </figure>`
      );
      continue;
    }
    if (b.startsWith(">> ")) {
      plain += b;
      html.push(`        <p class="epigraph">${esc(b.slice(3).trim())}</p>`);
      continue;
    }
    if (b.startsWith("> ")) {
      plain += b;
      html.push(`        <p class="turn">${esc(b.slice(2).trim())}</p>`);
      continue;
    }
    plain += b;
    html.push(`        <p>${esc(b.replace(/\n/g, ""))}</p>`);
  }
  return {
    meta,
    bodyHtml: html.join("\n\n"),
    chars: countChars(plain),
    figures,
    firstBlock: blocks[0] || "",
  };
}

// ---------- 模板填充 ----------
const tpl = (name) => readFileSync(join(SRC, "templates", name), "utf8");
function fill(t, vars) {
  return t.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : ""));
}

// 只清理生成物，不碰 src/ 与脚本本身
const books = readdirSync(NOVELS).filter((d) => existsSync(join(NOVELS, d, "book.json")));
for (const slug of books) rmSync(join(ROOT, slug), { recursive: true, force: true });
rmSync(join(ROOT, "index.html"), { force: true });
writeFileSync(join(ROOT, ".nojekyll"), "");

const shelf = [];

for (const slug of books) {
  const dir = join(NOVELS, slug);
  const book = JSON.parse(readFileSync(join(dir, "book.json"), "utf8"));
  const total = book.total || 20;
  const files = readdirSync(dir).filter((f) => /^\d+\.md$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
  const chapters = files.map((f) => ({ no: parseInt(f), file: join(dir, f), ...parseChapter(join(dir, f)) }));

  const outDir = join(OUT, slug);
  mkdirSync(outDir, { recursive: true });

  // 图片
  const imgSrc = join(dir, "images");
  if (existsSync(imgSrc)) {
    mkdirSync(join(outDir, "images"), { recursive: true });
    for (const f of readdirSync(imgSrc)) copyFileSync(join(imgSrc, f), join(outDir, "images", f));
  }

  // 章节目录树（按总章数占位）
  const treeFor = (currentNo) =>
    Array.from({ length: total }, (_, i) => {
      const no = i + 1;
      const ch = chapters.find((c) => c.no === no);
      const pad = String(no).padStart(2, "0");
      if (ch) {
        const on = no === currentNo ? " class=\"on\"" : "";
        return `      <li${on}><a href="${pad}.html"><span class="n">${pad}</span>${esc(ch.meta.title || "第" + cnNum(no) + "章")}</a></li>`;
      }
      return `      <li class="pending"><span class="row"><span class="n">${pad}</span><span class="dash"></span></span></li>`;
    }).join("\n");

  const written = chapters.length;
  const totalChars = chapters.reduce((s, c) => s + c.chars, 0);
  const treeFoot = `已写 ${written} / ${total} 章<br>约 ${totalChars.toLocaleString("en-US")} 字`;

  // 单章页
  const chapTpl = tpl("chapter.html");
  chapters.forEach((ch, idx) => {
    const prev = chapters[idx - 1];
    const next = chapters[idx + 1];
    const prevHtml = prev
      ? `<a href="${String(prev.no).padStart(2, "0")}.html">← 第${cnNum(prev.no)}章</a>`
      : `<a href="index.html">← 目 录</a>`;
    const nextHtml = next
      ? `<a href="${String(next.no).padStart(2, "0")}.html">第${cnNum(next.no)}章 →</a>`
      : `<span class="off">下一章 待写</span>`;
    const html = fill(chapTpl, {
      BOOK_TITLE: esc(book.title),
      VOL: esc(book.volume || "卷 一"),
      CHAPTER_LABEL: `第 ${Array.from("第" + cnNum(ch.no) + "章").slice(1, -1).join(" ")} 章`,
      CHAPTER_TITLE: esc(ch.meta.title || ""),
      META: `约 ${ch.chars} 字</span><span>${ch.figures} 图</span><span>${esc(ch.meta.date || "")}`,
      PROGRESS: Math.round((ch.no / total) * 100) + "%",
      TREE: treeFor(ch.no),
      TREE_FOOT: treeFoot,
      BODY: ch.meta.nocap ? ch.bodyHtml : ch.bodyHtml.replace(/<p>/, '<p class="opening">'),
      PREV: prevHtml,
      NEXT: nextHtml,
      TOC_HREF: "index.html",
      BOOK_HREF: "../index.html",
    });
    writeFileSync(join(outDir, String(ch.no).padStart(2, "0") + ".html"), html);
  });

  // 目录页
  const tocRows = Array.from({ length: total }, (_, i) => {
    const no = i + 1;
    const ch = chapters.find((c) => c.no === no);
    const pad = String(no).padStart(2, "0");
    if (ch) {
      return `        <li><a href="${pad}.html"><span class="n">${pad}</span><span class="t">${esc(ch.meta.title || "")}</span><span class="w">${ch.chars} 字</span></a></li>`;
    }
    return `        <li class="pending"><span class="n">${pad}</span><span class="t">待写</span></li>`;
  }).join("\n");

  writeFileSync(
    join(outDir, "index.html"),
    fill(tpl("toc.html"), {
      BOOK_TITLE: esc(book.title),
      BLURB: esc(book.blurb || ""),
      VOL: esc(book.volume || "卷 一"),
      TOC_ROWS: tocRows,
      WRITTEN: `${written} / ${total}`,
      CHARS: totalChars.toLocaleString("en-US"),
      FIRST_HREF: chapters.length ? String(chapters[0].no).padStart(2, "0") + ".html" : "#",
      SITE_HREF: "../index.html",
    })
  );

  shelf.push({
    slug,
    title: book.title,
    blurb: book.blurb || "",
    written,
    total,
    chars: totalChars,
    first: chapters.length ? `${slug}/${String(chapters[0].no).padStart(2, "0")}.html` : `${slug}/index.html`,
    toc: `${slug}/index.html`,
    cover: book.cover || "",
  });
}

writeFileSync(
  join(OUT, "index.html"),
  fill(tpl("shelf.html"), {
    BOOKS: shelf
      .map(
        (b) => `      <a class="book" href="${b.toc}">
        <div class="cover">${b.cover ? `<img src="${b.slug}/images/${b.cover}" alt="">` : `<span>${esc(b.title.slice(0, 1))}</span>`}</div>
        <div class="info">
          <h2>${esc(b.title)}</h2>
          <p>${esc(b.blurb)}</p>
          <div class="stat">已写 ${b.written} / ${b.total} 章 · 约 ${b.chars.toLocaleString("en-US")} 字</div>
        </div>
      </a>`
      )
      .join("\n")
  })
);

console.log(`built ${books.length} book(s), ${shelf.map((b) => b.written).join("+")} chapter(s) -> site root`);
