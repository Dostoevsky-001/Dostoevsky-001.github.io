# 小说站 · Dostoevsky-001

零依赖静态站，正文写 Markdown，`node build.mjs` 直接生成到仓库根目录，GitHub Pages 当静态文件服务。
站点地址：https://dostoevsky-001.github.io/

## 目录

```
src/templates/chapter.html   章节版式（方案 A + 左侧章节树）
src/templates/toc.html       单本书的目录页
src/templates/shelf.html     书架首页
src/novels/da-ruan/book.json 书目设置（书名、简介、卷名、计划章数）
src/novels/da-ruan/01.md     正文（一章一个文件，文件名即章号）
src/novels/da-ruan/images/   本章配图

index.html                   生成物：书架（根域名首页）
<slug>/index.html            生成物：该书的目录页
<slug>/NN.html               生成物：章节页
<slug>/images/               生成物：图片副本
.nojekyll                    生成物：关掉 Jekyll，静态文件原样发出
```

生成物都在根目录，**不要手改**，每次 `node build.mjs` 会重写。

## 加一章

1. 新建 `src/novels/<slug>/02.md`，文件名就是章号。
2. 格式：

```
---
title: 天命人
date: 2026-12-20
---

第一段正文。段与段之间空一行。

![图片说明](images/02-a.jpg)
这里是图注，会显示成「图 1 这里是图注」。

> 欲知后事如何，请听下回分解。
```

- 段落之间**必须空行**，否则会连成一段。
- 图片那块：第一行 `![alt](路径)`，紧跟的行是图注；图注留空就不显示图注。
- 以 `> ` 开头的一段排成右对齐的结束句（楷体）。
- 章名写 frontmatter 的 `title`；没写就只显示「第 N 章」。

3. 把配图丢进 `src/novels/<slug>/images/`。

## 生成与发布

```bash
node build.mjs
git add -A && git commit -m "第二章 天命人" && git push
```

首次部署：仓库 Settings → Pages → Source 选 **Deploy from a branch**，Branch 选 `main`、目录选 **/(root)**。
（当前已是这个配置，推完自动重建，不用再动。）

## 加一本新书

复制 `src/novels/da-ruan` 成新目录，改 `book.json` 的 `title`/`blurb`/`total`。
新书若想换版式，复制一份 `src/templates/chapter.html` 改名，在 `build.mjs` 里按 slug 指定即可。
