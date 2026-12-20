# rainwit的个人网站

一个为数学学习与随笔记录设计的**随笔杂志风**个人网站，完全免费部署在 **GitHub Pages** 上：

- **直接写 LaTeX（`.tex`）**：把 `.tex` 放进文件夹即可自动编译为带 KaTeX 公式、定理/证明框与悬浮目录的网页，且**不破坏原文件在 Overleaf / XeLaTeX 中的正常编译**。
- **原生支持手写笔记**：支持直接上传 iPad（GoodNotes / Notability 等）导出的**图片集**或 **PDF 原件**，提供单页精读、缩放、键盘翻页、平铺总览与全屏灯箱。
- **随笔杂志风视觉动态**：日间书页 / 深夜书房双主题、柔和流动光晕氛围、顶部阅读进度条与「随机漫步」功能。

---

## 日常怎么更新内容？

### 1. 新增 LaTeX 数学笔记
把 `.tex` 文件放入 `content/notes/`，在文件最顶部用 `%` 注释写上科目与标签（标准 LaTeX 注释，不会影响本地编译）：

```latex
% subject: 数学分析
% date: 2026-12-20
% tags: 一致收敛, 函数项级数
% summary: 一句话简介（不写也会自动截取正文前 120 字）

\documentclass[11pt]{article}
\usepackage{amsmath, amssymb, amsthm}

\title{函数项级数的一致收敛判别法}
\begin{document}
...
\end{document}
```

- 可选科目见 `site.config.json`（默认：`数学分析`、`高等代数`、`实变函数`、`几何`、`其他`）。
- 支持 `\newcommand` / `\DeclareMathOperator` 自定义宏，支持 `definition`、`theorem`、`lemma`、`proposition`、`corollary`、`example`、`remark`、`proof` 等环境。
- 如果同目录下有**同名的 `.pdf`** 文件（如 `my-note.tex` 和 `my-note.pdf`），文章顶部会自动出现「查看 / 下载 PDF 原件」按钮。

### 2. 上传手写笔记（两种最简单的方式）

- **方式 A（多张手写图片 / 图片 + PDF）**：在 `content/handwritten/` 下新建一个文件夹，例如 `content/handwritten/algebra-eigenvalue/`，把图片（`01.jpg`, `02.jpg`, ...）和可选的 `.pdf` 放进去；再按需放一个简短的 `meta.json`：
  ```json
  {
    "title": "特征值与对角化手写整理",
    "subject": "高等代数",
    "date": "2026-12-18",
    "summary": "课堂手写板书与例题整理。",
    "tags": ["手写笔记", "特征值"]
  }
  ```
- **方式 B（极简单个 PDF）**：直接把 PDF 放到 `content/handwritten/` 下，按 `科目-标题.pdf` 命名（例如 `几何-测地线草稿.pdf`），会自动识别科目并生成在线预览页。

### 3. 写个人感悟
把 `.tex` 文件放进 `content/essays/` 即可，只需写上 `\title{...}`、`% date: ...` 和正文段落。

### 4. 添加喜欢的歌曲和日常照片（「生活娱乐」版面）
- **喜欢的歌曲**：编辑 `content/fun/songs.json`，照模板增加歌曲对象（支持外链或把本地 `.mp3` 放进 `content/fun/music/` 站内播放）。
- **日常照片**：直接把 `.jpg / .png / .webp` 照片拖进 `content/fun/photos/` 就会自动显示在相册墙！可选编辑 `content/fun/photos/meta.json` 补充标题、地点和配文。

### 5. 修改站点名称、简介或学科
编辑根目录的 [`site.config.json`](./site.config.json) 即可。网站内也自带了详细的「操作指南」页面，随时可直接在线查看和一键复制模板。

---

## 本地预览

```bash
npm install
npm run dev
```

---

## 免费部署到 GitHub Pages（3 步）

1. 在 GitHub 新建一个公开仓库（例如 `rainwit-site`，或直接命名为 `<你的GitHub用户名>.github.io`）。
2. 把本项目推送到该仓库的 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "init: rainwit personal website"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 打开仓库的 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。

等待约 1 分钟，你的网站就会自动上线。以后每次新增 `.tex` 或手写图片并 `git push`，网站会自动重新构建发布！
