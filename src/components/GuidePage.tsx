import { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Feather,
  FileText,
  FolderTree,
  Music,
  PenTool,
  Rocket,
  Settings,
} from 'lucide-react';
import type { SiteConfig } from '../types';

interface GuidePageProps {
  site: SiteConfig;
}

function CopyBlock({ code, label = '复制模板' }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="copy-code-wrap">
      <button type="button" className="copy-code-btn" onClick={handleCopy}>
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? '已复制' : label}
      </button>
      <pre className="editorial-code" style={{ margin: 0 }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const FOLDER_TREE = `d:\\systemDir\\Desktop\\rainwit-site\\
├── site.config.json              ← 改网站名称、简介、数学科目
└── content/                      ← 平时只需要往这里放文件！
    ├── notes/                    ← ① LaTeX 数学笔记 (.tex，可附同名 .pdf)
    ├── handwritten/              ← ② 手写笔记（图片文件夹 或 单个 科目-标题.pdf）
    ├── essays/                   ← ③ 个人感悟随笔 (.tex)
    └── fun/
        ├── songs.json            ← ④ 喜欢的歌曲清单
        └── photos/               ← ⑤ 日常照片（直接拖图片进来，meta.json 可选）`;

const LATEX_NOTE_TEMPLATE = `% subject: 数学分析
% date: 2026-12-20
% tags: 一致收敛, 级数
% summary: 一句话简介（不写也会自动从正文提取）

\\documentclass[11pt]{article}
\\usepackage{amsmath, amssymb, amsthm}

\\title{你的笔记标题}
\\begin{document}
\\section{核心定理}
\\begin{theorem}[定理名称]
这里写定理内容与公式 $f_n \\rightrightarrows f$。
\\end{theorem}
\\begin{proof}
这里写证明过程。
\\end{proof}
\\end{document}`;

const HANDWRITTEN_META_TEMPLATE = `{
  "title": "高等代数：特征值与对角化手写整理",
  "subject": "高等代数",
  "date": "2026-12-20",
  "summary": "课堂板书与例题手写扫描。",
  "tags": ["手写笔记", "特征值"]
}`;

const ESSAY_TEMPLATE = `% date: 2026-12-20
% tags: 随笔, 日常
% summary: 写一句简短摘要

\\documentclass[11pt]{article}
\\title{你的随笔标题}
\\begin{document}
在这里写正文段落，空一行即可分段。
\\end{document}`;

const SONG_TEMPLATE = `{
  "title": "晴天",
  "artist": "周杰伦",
  "album": "叶惠美",
  "date": "2026-12-20",
  "mood": "晚自习循环",
  "note": "写完实变函数作业后戴上耳机听，特别放松。",
  "link": "https://music.163.com/"
}`;

const PHOTO_META_TEMPLATE = `{
  "我的照片.jpg": {
    "title": "傍晚图书馆窗外",
    "date": "2026-12-20",
    "location": "图书馆四楼",
    "note": "今天的晚霞很好看。"
  }
}`;

const PUBLISH_CMD = `cd "d:\\systemDir\\Desktop\\rainwit-site"
git add .
git commit -m "update: 新增笔记与日常"
git push`;

export function GuidePage({ site }: GuidePageProps) {
  return (
    <div className="page-enter guide-workspace">
      <header className="page-header">
        <p className="toc-heading" style={{ marginBottom: 8 }}>
          HANDBOOK · 站内操作指南
        </p>
        <h1 className="page-title">如何给网站添加文件与发布更新</h1>
        <p className="page-desc">
          所有内容都存放在你桌面的 <code>d:\systemDir\Desktop\rainwit-site\content\</code>{' '}
          文件夹里。平时只要把文件放进对应目录，再执行一次推送，约 1 分钟就会自动更新到线上！
        </p>
      </header>

      {/* 目录总览 */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <FolderTree size={18} />
          </span>
          <div>
            <h2>先认一下文件夹位置</h2>
            <p>平时写笔记、传手写稿、加照片和歌单，全都在这几个文件夹里操作：</p>
          </div>
        </div>
        <CopyBlock code={FOLDER_TREE} label="复制目录说明" />
      </section>

      {/* 1. 添加 LaTeX 数学笔记 */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <FileText size={18} />
          </span>
          <div>
            <h2>1. 添加 LaTeX 数学笔记（.tex）</h2>
            <p>
              直接把 <code>.tex</code> 文件放进 <code>content/notes/</code>。顶部用 <code>%</code>{' '}
              注释写上科目（可选：<code>数学分析</code>、<code>高等代数</code>、<code>实变函数</code>、<code>几何</code>、<code>其他</code>），
              <strong>不影响原文件在 Overleaf / XeLaTeX 中正常编译</strong>。若旁边放一个同名 <code>.pdf</code>，网页顶部还会自动出现「查看/下载 PDF」按钮。
            </p>
          </div>
        </div>
        <CopyBlock code={LATEX_NOTE_TEMPLATE} label="复制 .tex 模板" />
      </section>

      {/* 2. 上传手写笔记 */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <PenTool size={18} />
          </span>
          <div>
            <h2>2. 上传手写笔记（图片集 或 PDF）</h2>
            <p>支持两种最顺手的方式，任选其一：</p>
          </div>
        </div>
        <ul className="editorial-list" style={{ marginTop: 4 }}>
          <li>
            <strong>最懒方式（单个 PDF）</strong>：直接把 iPad 导出的 PDF 拖进 <code>content/handwritten/</code>，把文件名改成{' '}
            <code>科目-标题.pdf</code>（例如 <code>实变函数-测度论草稿.pdf</code>），网站会自动识别科目并生成在线预览页。
          </li>
          <li>
            <strong>多张图片方式</strong>：在 <code>content/handwritten/</code> 里新建一个文件夹（如 <code>algebra-ch3</code>），把图片（<code>01.jpg</code>、<code>02.png</code>…）丢进去；再按需放一个 <code>meta.json</code> 写上标题和科目（不写也能正常显示）：
          </li>
        </ul>
        <CopyBlock code={HANDWRITTEN_META_TEMPLATE} label="复制 meta.json" />
      </section>

      {/* 3. 添加个人感悟 */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <Feather size={18} />
          </span>
          <div>
            <h2>3. 发布个人感悟 / 随笔</h2>
            <p>
              把 <code>.tex</code> 文件放进 <code>content/essays/</code>，写上标题和正文即可自动以随笔杂志排版展示：
            </p>
          </div>
        </div>
        <CopyBlock code={ESSAY_TEMPLATE} label="复制随笔模板" />
      </section>

      {/* 4. 更新生活娱乐（歌曲 & 照片） */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <Music size={18} />
          </span>
          <div>
            <h2>4. 给「生活娱乐」加歌曲和日常照片</h2>
            <p>想记录喜欢的歌和日常照片，按下面两步来就行：</p>
          </div>
        </div>

        <h3 className="guide-subhead">
          <Music size={15} /> 添加喜欢的歌曲
        </h3>
        <p className="guide-text">
          打开 <code>content/fun/songs.json</code>，在方括号 <code>[ ... ]</code> 里照样子加一段（如果把本地 <code>.mp3</code> 放进 <code>content/fun/music/</code> 并填 <code>"audio": "music/歌名.mp3"</code>，还能在网页直接点播放！）：
        </p>
        <CopyBlock code={SONG_TEMPLATE} label="复制歌曲模板" />

        <h3 className="guide-subhead" style={{ marginTop: 22 }}>
          <Camera size={15} /> 上传日常照片
        </h3>
        <p className="guide-text">
          <strong>最简单：</strong>直接把 <code>.jpg / .png / .webp</code> 照片拖进 <code>content/fun/photos/</code> 文件夹就行，不用改任何配置文件就会自动出现在照片墙！如果想给某张照片加上文字说明和地点，再顺手编辑 <code>content/fun/photos/meta.json</code>：
        </p>
        <CopyBlock code={PHOTO_META_TEMPLATE} label="复制照片说明模板" />
      </section>

      {/* 5. 一键发布上线 */}
      <section className="guide-card guide-card-accent">
        <div className="guide-card-head">
          <span className="guide-icon">
            <Rocket size={18} />
          </span>
          <div>
            <h2>5. 保存好文件后，怎么发布到线上网站？</h2>
            <p>
              按 <code>Win + R</code> 输入 <code>powershell</code> 回车，粘贴下面 4 行命令回车即可。推完等约 1 分钟，刷新{' '}
              <a href="https://rainwithin.github.io/rainwit-site/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>
                rainwithin.github.io/rainwit-site
              </a>{' '}
              就能看到新内容！
            </p>
          </div>
        </div>
        <CopyBlock code={PUBLISH_CMD} label="复制发布命令" />
      </section>

      {/* 关于本站 */}
      <section className="guide-card">
        <div className="guide-card-head">
          <span className="guide-icon">
            <Settings size={18} />
          </span>
          <div>
            <h2>关于 {site.title}</h2>
            <p>修改站点名称、卷首语或学科列表，直接编辑根目录的 <code>site.config.json</code> 即可。</p>
          </div>
        </div>
        <div className="editorial-prose" style={{ marginTop: 10 }}>
          <p>{site.aboutIntro}</p>
          <p style={{ marginBottom: 0 }}>{site.aboutDetail}</p>
        </div>
      </section>
    </div>
  );
}
