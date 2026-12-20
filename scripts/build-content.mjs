import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const PUBLIC_ASSETS_DIR = path.join(ROOT, 'public', 'assets', 'content');
const GENERATED_DIR = path.join(ROOT, 'src', 'generated');
const SITE_CONFIG_PATH = path.join(ROOT, 'site.config.json');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.ogg', '.wav', '.flac']);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripLatexComments(src) {
  return src
    .split(/\r?\n/)
    .map((line) => {
      let out = '';
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%' && (i === 0 || line[i - 1] !== '\\')) {
          break;
        }
        out += line[i];
      }
      return out;
    })
    .join('\n');
}

function extractMetaFromComments(raw) {
  const meta = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('\\begin{document}')) break;
    const match = trimmed.match(/^%\s*([a-zA-Z_-]+)\s*:\s*(.+)$/);
    if (match) {
      const key = match[1].toLowerCase().trim();
      const value = match[2].trim();
      meta[key] = value;
    }
  }
  return meta;
}

/**
 * 找到从 startIndex（指向 '{' 或 '['）开始匹配的闭合括号位置
 */
function findMatchingBracket(str, startIndex, openChar = '{', closeChar = '}') {
  if (str[startIndex] !== openChar) return -1;
  let depth = 0;
  for (let i = startIndex; i < str.length; i++) {
    if (str[i] === '\\') {
      i++;
      continue;
    }
    if (str[i] === openChar) depth++;
    else if (str[i] === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function extractCommandArg(str, commandName) {
  const regex = new RegExp(`\\\\${commandName}\\s*\\{`);
  const match = regex.exec(str);
  if (!match) return null;
  const openIdx = match.index + match[0].length - 1;
  const closeIdx = findMatchingBracket(str, openIdx, '{', '}');
  if (closeIdx === -1) return null;
  return str.slice(openIdx + 1, closeIdx).trim();
}

/**
 * 提取导言区中的 \newcommand / \renewcommand / \DeclareMathOperator
 */
function extractMacros(preamble) {
  const macros = {
    '\\R': '\\mathbb{R}',
    '\\C': '\\mathbb{C}',
    '\\N': '\\mathbb{N}',
    '\\Z': '\\mathbb{Z}',
    '\\Q': '\\mathbb{Q}',
    '\\F': '\\mathbb{F}',
    '\\eps': '\\varepsilon',
    '\\dd': '\\,\\mathrm{d}',
    '\\norm': '\\left\\|#1\\right\\|',
    '\\abs': '\\left|#1\\right|',
    '\\inner': '\\left\\langle #1, #2 \\right\\rangle',
  };

  // \newcommand{\foo}[n]{body} 或 \renewcommand{\foo}{body}
  const cmdRegex = /\\(?:re)?newcommand\*?\s*\{?(\\[a-zA-Z]+)\}?\s*(?:\[(\d+)\])?\s*\{/g;
  let m;
  while ((m = cmdRegex.exec(preamble)) !== null) {
    const name = m[1];
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = findMatchingBracket(preamble, openIdx, '{', '}');
    if (closeIdx !== -1) {
      macros[name] = preamble.slice(openIdx + 1, closeIdx).trim();
    }
  }

  // \DeclareMathOperator{\Ker}{Ker}
  const opRegex = /\\DeclareMathOperator(\*?)\s*\{(\\[a-zA-Z]+)\}\s*\{([^}]+)\}/g;
  while ((m = opRegex.exec(preamble)) !== null) {
    const star = m[1] === '*';
    const name = m[2];
    const text = m[3];
    macros[name] = star ? `\\operatorname*{${text}}` : `\\operatorname{${text}}`;
  }

  return macros;
}

/**
 * 替换带单个必选参数（及可选方括号参数）的命令，支持嵌套花括号
 */
function replaceUnaryCommand(text, cmdName, replacer) {
  const needle = `\\${cmdName}`;
  let result = '';
  let i = 0;

  while (i < text.length) {
    const idx = text.indexOf(needle, i);
    if (idx === -1) {
      result += text.slice(i);
      break;
    }

    const afterCmd = idx + needle.length;
    // 确保不是更长命令的前缀，例如 \text vs \textbf
    if (afterCmd < text.length && /[a-zA-Z*]/.test(text[afterCmd])) {
      result += text.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }

    let cursor = afterCmd;
    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;

    let optArg = null;
    if (text[cursor] === '[') {
      const closeOpt = findMatchingBracket(text, cursor, '[', ']');
      if (closeOpt !== -1) {
        optArg = text.slice(cursor + 1, closeOpt);
        cursor = closeOpt + 1;
        while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
      }
    }

    if (text[cursor] === '{') {
      const closeBrace = findMatchingBracket(text, cursor, '{', '}');
      if (closeBrace !== -1) {
        result += text.slice(i, idx);
        const content = text.slice(cursor + 1, closeBrace);
        result += replacer(content, optArg);
        i = closeBrace + 1;
        continue;
      }
    }

    result += text.slice(i, afterCmd);
    i = afterCmd;
  }

  return result;
}

function replaceBinaryCommand(text, cmdName, replacer) {
  const needle = `\\${cmdName}`;
  let result = '';
  let i = 0;

  while (i < text.length) {
    const idx = text.indexOf(needle, i);
    if (idx === -1) {
      result += text.slice(i);
      break;
    }

    const afterCmd = idx + needle.length;
    if (afterCmd < text.length && /[a-zA-Z*]/.test(text[afterCmd])) {
      result += text.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }

    let cursor = afterCmd;
    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;

    if (text[cursor] === '{') {
      const close1 = findMatchingBracket(text, cursor, '{', '}');
      if (close1 !== -1) {
        let cursor2 = close1 + 1;
        while (cursor2 < text.length && /\s/.test(text[cursor2])) cursor2++;
        if (text[cursor2] === '{') {
          const close2 = findMatchingBracket(text, cursor2, '{', '}');
          if (close2 !== -1) {
            result += text.slice(i, idx);
            const arg1 = text.slice(cursor + 1, close1);
            const arg2 = text.slice(cursor2 + 1, close2);
            result += replacer(arg1, arg2);
            i = close2 + 1;
            continue;
          }
        }
      }
    }

    result += text.slice(i, afterCmd);
    i = afterCmd;
  }

  return result;
}

const THEOREM_ENVS = {
  definition: { label: '定义', kind: 'definition' },
  theorem: { label: '定理', kind: 'theorem' },
  lemma: { label: '引理', kind: 'lemma' },
  proposition: { label: '命题', kind: 'proposition' },
  corollary: { label: '推论', kind: 'corollary' },
  example: { label: '例', kind: 'example' },
  remark: { label: '注', kind: 'remark' },
  exercise: { label: '练习', kind: 'exercise' },
  axiom: { label: '公理', kind: 'definition' },
};

function renderKaTeX(tex, displayMode, macros) {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      macros: { ...macros },
    });
  } catch {
    return `<code class="math-error">${escapeHtml(tex)}</code>`;
  }
}

function parseTabular(body) {
  const rows = body
    .replace(/\\hline/g, '')
    .replace(/\\toprule|\\midrule|\\bottomrule/g, '')
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (rows.length === 0) return '';

  const htmlRows = rows
    .map((row, idx) => {
      const cells = row.split('&').map((c) => c.trim());
      const tag = idx === 0 ? 'th' : 'td';
      return `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
    })
    .join('\n');

  return `<div class="table-wrap"><table class="editorial-table"><tbody>${htmlRows}</tbody></table></div>`;
}

function parseList(body, tagName) {
  // 拆分顶层 \item
  const parts = body.split(/\\item(?:\[([^\]]*)\])?\s*/);
  const items = [];
  for (let i = 1; i < parts.length; i += 2) {
    const customLabel = parts[i];
    const content = (parts[i + 1] || '').trim();
    if (!content) continue;
    if (customLabel) {
      items.push(`<li><strong>${customLabel}</strong> ${content}</li>`);
    } else {
      items.push(`<li>${content}</li>`);
    }
  }
  return `<${tagName} class="editorial-list">${items.join('\n')}</${tagName}>`;
}

function compileLatex(rawSource, options = {}) {
  const { sourceDir = CONTENT_DIR, assetRelPrefix = './assets/content', assetOutputDir = PUBLIC_ASSETS_DIR } = options;

  const metaComments = extractMetaFromComments(rawSource);

  // 分离导言区与正文
  let preamble = '';
  let body = rawSource;
  const docStart = rawSource.indexOf('\\begin{document}');
  const docEnd = rawSource.indexOf('\\end{document}');
  if (docStart !== -1) {
    preamble = rawSource.slice(0, docStart);
    body = docEnd !== -1 ? rawSource.slice(docStart + '\\begin{document}'.length, docEnd) : rawSource.slice(docStart + '\\begin{document}'.length);
  }

  const macros = extractMacros(preamble);
  const titleFromTex = extractCommandArg(preamble, 'title') || extractCommandArg(body, 'title');
  const authorFromTex = extractCommandArg(preamble, 'author') || extractCommandArg(body, 'author');
  const dateFromTex = extractCommandArg(preamble, 'date') || extractCommandArg(body, 'date');

  // 清除注释
  let text = stripLatexComments(body);

  // 移除不影响网页展示的排版指令
  text = text
    .replace(/\\maketitle\b/g, '')
    .replace(/\\tableofcontents\b/g, '')
    .replace(/\\noindent\b/g, '')
    .replace(/\\(newpage|clearpage|pagebreak)\b/g, '')
    .replace(/\\(bigskip|medskip|smallskip)\b/g, '\n\n')
    .replace(/\\label\{[^}]*\}/g, '');

  // 1. 保护代码块
  const codeTokens = [];
  text = text.replace(
    /\\begin\{(verbatim|lstlisting|minted)(?:\*?)\}(?:\[[^\]]*\])?(?:\{[^}]*\})?([\s\S]*?)\\end\{\1\*?\}/g,
    (_, _env, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<pre class="editorial-code"><code>${escapeHtml(code.replace(/^\r?\n/, '').replace(/\r?\n$/, ''))}</code></pre>`);
      return `\n\n@@CODE_${idx}@@\n\n`;
    }
  );

  // 2. 保护并渲染数学环境与公式
  const mathTokens = [];
  let mathFormulaCount = 0;

  const pushDisplayMath = (tex) => {
    const idx = mathTokens.length;
    mathFormulaCount++;
    const rendered = renderKaTeX(tex, true, macros);
    mathTokens.push(`<div class="math-display">${rendered}</div>`);
    return `\n\n@@MATH_${idx}@@\n\n`;
  };

  const pushInlineMath = (tex) => {
    const idx = mathTokens.length;
    mathFormulaCount++;
    const rendered = renderKaTeX(tex, false, macros);
    mathTokens.push(`<span class="math-inline">${rendered}</span>`);
    return `@@MATH_${idx}@@`;
  };

  // 数学环境: equation, align, gather, multline, flalign, CD
  text = text.replace(
    /\\begin\{(equation\*?|align\*?|gather\*?|multline\*?|CD)\}([\s\S]*?)\\end\{\1\}/g,
    (fullMatch, envName, inner) => {
      if (envName === 'equation' || envName === 'equation*') {
        return pushDisplayMath(inner);
      }
      return pushDisplayMath(fullMatch);
    }
  );

  // \[ ... \]
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => pushDisplayMath(inner));

  // $$ ... $$
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) => pushDisplayMath(inner));

  // \( ... \)
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => pushInlineMath(inner));

  // $ ... $ (跳过转义的 \$)
  let inlineResult = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '$' && (i === 0 || text[i - 1] !== '\\')) {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === '$' && text[j - 1] !== '\\') break;
        j++;
      }
      if (j < text.length && text[j] === '$') {
        const inner = text.slice(i + 1, j);
        if (inner.trim().length > 0 && !inner.includes('\n\n')) {
          inlineResult += pushInlineMath(inner);
          i = j + 1;
          continue;
        }
      }
    }
    inlineResult += text[i];
    i++;
  }
  text = inlineResult;

  // 3. 转义正文中原始 HTML 字符
  text = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // 还原 tabular 里的 & 会在解析 tabular 时处理；因此把 &amp; 留给后面

  // 4. 提取章节标题并构建 TOC
  const toc = [];
  let secCounter = 0;
  let subCounter = 0;

  const formatInlineBasic = (s) => formatInlineText(s, footnotes);
  const footnotes = [];

  text = replaceUnaryCommand(text, 'section*', (content) => {
    const id = `sec-${toc.length + 1}`;
    const clean = stripTags(formatInlineBasic(content));
    toc.push({ id, title: clean, level: 2 });
    return `\n\n<h2 id="${id}" class="editorial-h2">${formatInlineBasic(content)}</h2>\n\n`;
  });

  text = replaceUnaryCommand(text, 'section', (content) => {
    secCounter++;
    subCounter = 0;
    const id = `sec-${secCounter}`;
    const clean = stripTags(formatInlineBasic(content));
    toc.push({ id, title: `${secCounter}. ${clean}`, level: 2 });
    return `\n\n<h2 id="${id}" class="editorial-h2"><span class="sec-num">${secCounter}.</span> ${formatInlineBasic(content)}</h2>\n\n`;
  });

  text = replaceUnaryCommand(text, 'subsection*', (content) => {
    const id = `sub-${toc.length + 1}`;
    const clean = stripTags(formatInlineBasic(content));
    toc.push({ id, title: clean, level: 3 });
    return `\n\n<h3 id="${id}" class="editorial-h3">${formatInlineBasic(content)}</h3>\n\n`;
  });

  text = replaceUnaryCommand(text, 'subsection', (content) => {
    subCounter++;
    const id = `sec-${secCounter}-${subCounter}`;
    const clean = stripTags(formatInlineBasic(content));
    toc.push({ id, title: `${secCounter}.${subCounter} ${clean}`, level: 3 });
    return `\n\n<h3 id="${id}" class="editorial-h3"><span class="sec-num">${secCounter}.${subCounter}</span> ${formatInlineBasic(content)}</h3>\n\n`;
  });

  text = replaceUnaryCommand(text, 'subsubsection*', (content) => `\n\n<h4 class="editorial-h4">${formatInlineBasic(content)}</h4>\n\n`);
  text = replaceUnaryCommand(text, 'subsubsection', (content) => `\n\n<h4 class="editorial-h4">${formatInlineBasic(content)}</h4>\n\n`);

  // 5. 图片 figure & \includegraphics
  const copyLocalImage = (imgPathRaw) => {
    const cleaned = imgPathRaw.trim();
    if (/^https?:\/\//.test(cleaned)) return cleaned;
    const candidates = [
      path.resolve(sourceDir, cleaned),
      path.resolve(sourceDir, `${cleaned}.png`),
      path.resolve(sourceDir, `${cleaned}.jpg`),
      path.resolve(sourceDir, `${cleaned}.svg`),
      path.resolve(sourceDir, `${cleaned}.webp`),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        ensureDir(assetOutputDir);
        const baseName = path.basename(candidate);
        fs.copyFileSync(candidate, path.join(assetOutputDir, baseName));
        return `${assetRelPrefix}/${encodeURIComponent(baseName)}`;
      }
    }
    return cleaned;
  };

  text = text.replace(/\\begin\{figure\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{figure\}/g, (_, inner) => {
    const caption = extractCommandArg(inner, 'caption');
    const imgMatch = inner.match(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/);
    const src = imgMatch ? copyLocalImage(imgMatch[1]) : '';
    const imgHtml = src ? `<img src="${src}" alt="${escapeHtml(caption || '')}" loading="lazy" />` : '';
    const capHtml = caption ? `<figcaption>${formatInlineBasic(caption)}</figcaption>` : '';
    return `\n\n<figure class="editorial-figure">${imgHtml}${capHtml}</figure>\n\n`;
  });

  text = replaceUnaryCommand(text, 'includegraphics', (imgPath) => {
    const src = copyLocalImage(imgPath);
    return `\n\n<figure class="editorial-figure"><img src="${src}" alt="" loading="lazy" /></figure>\n\n`;
  });

  // 6. 表格 tabular
  text = text.replace(/\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/g, (_, inner) => {
    const unescapedAmp = inner.replace(/&amp;/g, '&');
    return `\n\n${parseTabular(formatInlineBasic(unescapedAmp))}\n\n`;
  });

  // 7. 数学定理/定义/引理/命题/例/注环境
  const envCounters = {};
  const envNames = Object.keys(THEOREM_ENVS).join('|');
  const theoremRegex = new RegExp(`\\\\begin\\{(${envNames})\\}(?:\\[([^\\]]+)\\])?([\\s\\S]*?)\\\\end\\{\\1\\}`, 'g');
  text = text.replace(theoremRegex, (_, env, optTitle, inner) => {
    const cfg = THEOREM_ENVS[env];
    envCounters[cfg.label] = (envCounters[cfg.label] || 0) + 1;
    const num = envCounters[cfg.label];
    const titleExtra = optTitle ? `<span class="env-subtitle">（${formatInlineBasic(optTitle)}）</span>` : '';
    const innerHtml = convertBlocks(inner.trim(), formatInlineBasic);
    return `\n\n<div class="math-env math-env-${cfg.kind}"><div class="math-env-header"><span class="env-badge">${cfg.label} ${num}</span>${titleExtra}</div><div class="math-env-body">${innerHtml}</div></div>\n\n`;
  });

  // 证明环境
  text = text.replace(/\\begin\{proof\}(?:\[([^\]]+)\])?([\s\S]*?)\\end\{proof\}/g, (_, optTitle, inner) => {
    const header = optTitle ? formatInlineBasic(optTitle) : '证明';
    const innerHtml = convertBlocks(inner.trim(), formatInlineBasic);
    return `\n\n<div class="math-proof"><div class="math-proof-header">${header}</div><div class="math-proof-body">${innerHtml}</div><div class="math-proof-qed" aria-label="证毕">□</div></div>\n\n`;
  });

  // 引用环境 quote / quotation
  text = text.replace(/\\begin\{(?:quote|quotation)\}([\s\S]*?)\\end\{(?:quote|quotation)\}/g, (_, inner) => {
    const innerHtml = convertBlocks(inner.trim(), formatInlineBasic);
    return `\n\n<blockquote class="editorial-quote">${innerHtml}</blockquote>\n\n`;
  });

  // 居中环境
  text = text.replace(/\\begin\{center\}([\s\S]*?)\\end\{center\}/g, (_, inner) => {
    const innerHtml = convertBlocks(inner.trim(), formatInlineBasic);
    return `\n\n<div class="tex-center">${innerHtml}</div>\n\n`;
  });

  // 8. 块级转换（列表 + 段落 + 行内格式）
  let html = convertBlocks(text, formatInlineBasic);

  // 9. 附加脚注
  if (footnotes.length > 0) {
    const notesList = footnotes
      .map((fn, idx) => `<li id="fn-${idx + 1}"><span class="fn-idx">${idx + 1}.</span> ${fn}</li>`)
      .join('\n');
    html += `\n<section class="editorial-footnotes"><h4>注释</h4><ol>${notesList}</ol></section>`;
  }

  // 10. 恢复代码块与数学公式
  html = html.replace(/@@CODE_(\d+)@@/g, (_, idx) => codeTokens[Number(idx)] || '');
  html = html.replace(/@@MATH_(\d+)@@/g, (_, idx) => mathTokens[Number(idx)] || '');

  // 生成纯文本摘要与阅读时长估算
  const plainText = stripTags(html).replace(/\s+/g, ' ').trim();
  const cjkCount = (plainText.match(/[\u4e00-\u9fff]/g) || []).length;
  const wordCount = cjkCount + (plainText.replace(/[\u4e00-\u9fff]/g, ' ').match(/[a-zA-Z0-9]+/g) || []).length;
  const readingMinutes = Math.max(1, Math.round((wordCount + mathFormulaCount * 8) / 260));

  return {
    title:
      metaComments.title ||
      (titleFromTex
        ? stripTags(
            formatInlineBasic(
              titleFromTex.replace(/\\LaTeX(?:\{\}|\b)/g, 'LaTeX').replace(/\\TeX(?:\{\}|\b)/g, 'TeX')
            )
          )
        : ''),
    author: metaComments.author || (authorFromTex ? stripTags(formatInlineBasic(authorFromTex)) : ''),
    date: metaComments.date || (dateFromTex && dateFromTex !== '\\today' ? dateFromTex : ''),
    subject: metaComments.subject || metaComments.category || '',
    summary: metaComments.summary || (plainText.slice(0, 120) + (plainText.length > 120 ? '…' : '')),
    tags: metaComments.tags
      ? metaComments.tags
          .split(/[,，、]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    featured: metaComments.featured === 'true',
    pdf: metaComments.pdf || '',
    html,
    toc,
    readingMinutes,
    mathFormulaCount,
  };
}

function formatInlineText(input, footnotes) {
  let s = input;

  // 行内命令（重复多轮处理简单嵌套，例如 \textbf{关于 \emph{...}}）
  for (let pass = 0; pass < 3; pass++) {
    s = replaceUnaryCommand(s, 'textbf', (c) => `<strong>${c}</strong>`);
    s = replaceUnaryCommand(s, 'textit', (c) => `<em>${c}</em>`);
    s = replaceUnaryCommand(s, 'emph', (c) => `<em>${c}</em>`);
    s = replaceUnaryCommand(s, 'texttt', (c) => `<code class="inline-code">${c}</code>`);
    s = replaceUnaryCommand(s, 'underline', (c) => `<u>${c}</u>`);
    s = replaceUnaryCommand(s, 'textsc', (c) => `<span class="small-caps">${c}</span>`);
    s = replaceBinaryCommand(s, 'href', (url, label) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    s = replaceUnaryCommand(s, 'url', (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
    s = replaceUnaryCommand(s, 'footnote', (note) => {
      const idx = footnotes.length + 1;
      footnotes.push(note);
      return `<sup class="fn-ref"><a href="#fn-${idx}">[${idx}]</a></sup>`;
    });
  }

  // 常见 LaTeX 标点与转义字符
  s = s
    .replace(/\\LaTeX(?:\{\}|\b)/g, '<span class="latex-logo">L<sup>A</sup>T<sub>E</sub>X</span>')
    .replace(/\\TeX(?:\{\}|\b)/g, '<span class="latex-logo">T<sub>E</sub>X</span>')
    .replace(/\\\\/g, '<br />')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/~/g, '&nbsp;')
    .replace(/\\%/g, '%')
    .replace(/\\&amp;/g, '&amp;')
    .replace(/\\_/g, '_')
    .replace(/\\\$/g, '$')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}');

  return s;
}

function convertBlocks(raw, formatInline) {
  let s = raw;

  // 列表环境（支持嵌套从内到外替换）
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g, (_, inner) => {
      if (inner.includes('\\begin{itemize}') || inner.includes('\\begin{enumerate}')) return _;
      return `\n\n${parseList(formatInline(inner), 'ul')}\n\n`;
    });
    s = s.replace(/\\begin\{enumerate\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{enumerate\}/g, (_, inner) => {
      if (inner.includes('\\begin{itemize}') || inner.includes('\\begin{enumerate}')) return _;
      return `\n\n${parseList(formatInline(inner), 'ol')}\n\n`;
    });
  }

  // 分隔线
  s = s.replace(/\\hrule\b/g, '\n\n<hr class="editorial-hr" />\n\n');

  const blocks = s
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      if (
        /^<(h[1-6]|div|ul|ol|blockquote|figure|pre|table|hr|section)\b/i.test(block) ||
        /^@@(CODE|MATH)_\d+@@$/.test(block)
      ) {
        return block;
      }
      return `<p>${formatInline(block.replace(/\r?\n/g, ' '))}</p>`;
    })
    .join('\n');
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, '');
}

function slugify(name) {
  return name
    .replace(/\.[^.]+$/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fff_-]/g, '');
}

function formatDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function naturalCompare(a, b) {
  return a.localeCompare(b, 'zh-CN', { numeric: true, sensitivity: 'base' });
}

function scanTexFolder(kind) {
  const dir = path.join(CONTENT_DIR, kind);
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.tex')) continue;

    const fullPath = path.join(dir, entry.name);
    const stat = fs.statSync(fullPath);
    const raw = fs.readFileSync(fullPath, 'utf-8');
    const slug = slugify(entry.name);
    const assetOutputDir = path.join(PUBLIC_ASSETS_DIR, kind, slug);
    const assetRelPrefix = `./assets/content/${kind}/${encodeURIComponent(slug)}`;

    const compiled = compileLatex(raw, {
      sourceDir: dir,
      assetRelPrefix,
      assetOutputDir,
    });

    // 检查是否有同名 PDF 或显式指定的 PDF
    let pdfUrl = '';
    const candidatePdfNames = [];
    if (compiled.pdf) candidatePdfNames.push(compiled.pdf);
    candidatePdfNames.push(entry.name.replace(/\.tex$/i, '.pdf'));

    for (const pdfName of candidatePdfNames) {
      const pdfPath = path.resolve(dir, pdfName);
      if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).isFile()) {
        ensureDir(assetOutputDir);
        const base = path.basename(pdfPath);
        fs.copyFileSync(pdfPath, path.join(assetOutputDir, base));
        pdfUrl = `${assetRelPrefix}/${encodeURIComponent(base)}`;
        break;
      }
    }

    // 也把原始 .tex 复制一份，方便读者查看或下载 LaTeX 源码
    ensureDir(assetOutputDir);
    fs.copyFileSync(fullPath, path.join(assetOutputDir, entry.name));
    const texSourceUrl = `${assetRelPrefix}/${encodeURIComponent(entry.name)}`;

    results.push({
      id: `${kind}:${slug}`,
      slug,
      kind, // 'notes' | 'essays'
      format: 'latex',
      title: compiled.title || entry.name.replace(/\.tex$/i, ''),
      subject: compiled.subject || (kind === 'notes' ? '其他' : '随笔'),
      date: compiled.date || formatDate(stat.mtime),
      summary: compiled.summary,
      tags: compiled.tags,
      featured: compiled.featured,
      readingMinutes: compiled.readingMinutes,
      mathFormulaCount: compiled.mathFormulaCount,
      toc: compiled.toc,
      html: compiled.html,
      pdfUrl,
      texSourceUrl,
      pages: [],
    });
  }

  return results;
}

function scanHandwrittenFolder(validSubjects) {
  const dir = path.join(CONTENT_DIR, 'handwritten');
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    // 情况 1：直接放在 handwritten/ 下的单个 PDF 文件
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.pdf')) {
      const stat = fs.statSync(fullPath);
      const slug = slugify(entry.name);
      const baseTitle = entry.name.replace(/\.pdf$/i, '');

      // 如果文件名像 "数学分析-一致连续性.pdf"，自动识别科目
      let subject = '其他';
      let title = baseTitle;
      const dashIdx = baseTitle.indexOf('-');
      if (dashIdx !== -1) {
        const prefix = baseTitle.slice(0, dashIdx).trim();
        if (validSubjects.includes(prefix)) {
          subject = prefix;
          title = baseTitle.slice(dashIdx + 1).trim() || baseTitle;
        }
      }

      const assetOutputDir = path.join(PUBLIC_ASSETS_DIR, 'handwritten', slug);
      ensureDir(assetOutputDir);
      fs.copyFileSync(fullPath, path.join(assetOutputDir, entry.name));
      const pdfUrl = `./assets/content/handwritten/${encodeURIComponent(slug)}/${encodeURIComponent(entry.name)}`;

      results.push({
        id: `handwritten:${slug}`,
        slug,
        kind: 'handwritten',
        format: 'handwritten',
        title,
        subject,
        date: formatDate(stat.mtime),
        summary: '手写笔记 PDF 原件，支持在线预览与下载。',
        tags: ['手写笔记', 'PDF'],
        featured: false,
        readingMinutes: 5,
        mathFormulaCount: 0,
        toc: [],
        html: '',
        pdfUrl,
        texSourceUrl: '',
        pages: [],
      });
      continue;
    }

    // 情况 2：子文件夹（图片集 + 可选 PDF + 可选 meta.json）
    if (entry.isDirectory()) {
      const slug = slugify(entry.name);
      const stat = fs.statSync(fullPath);
      const metaPath = path.join(fullPath, 'meta.json');
      let meta = {};
      if (fs.existsSync(metaPath)) {
        try {
          meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        } catch (err) {
          console.warn(`[warn] 无法解析 ${metaPath}:`, err.message);
        }
      }

      const files = fs.readdirSync(fullPath).sort(naturalCompare);
      const assetOutputDir = path.join(PUBLIC_ASSETS_DIR, 'handwritten', slug);
      const assetRelPrefix = `./assets/content/handwritten/${encodeURIComponent(slug)}`;

      const pages = [];
      let pdfUrl = '';

      for (const file of files) {
        if (file === 'meta.json') continue;
        const filePath = path.join(fullPath, file);
        if (!fs.statSync(filePath).isFile()) continue;

        const ext = path.extname(file).toLowerCase();
        if (IMAGE_EXTS.has(ext)) {
          ensureDir(assetOutputDir);
          fs.copyFileSync(filePath, path.join(assetOutputDir, file));
          const pageLabel =
            (meta.captions && meta.captions[file]) ||
            file.replace(/\.[^.]+$/, '').replace(/^\d+[-_.\s]*/, '') ||
            `第 ${pages.length + 1} 页`;
          pages.push({
            src: `${assetRelPrefix}/${encodeURIComponent(file)}`,
            caption: pageLabel,
            filename: file,
          });
        } else if (ext === '.pdf' && !pdfUrl) {
          ensureDir(assetOutputDir);
          fs.copyFileSync(filePath, path.join(assetOutputDir, file));
          pdfUrl = `${assetRelPrefix}/${encodeURIComponent(file)}`;
        }
      }

      if (pages.length === 0 && !pdfUrl) continue;

      results.push({
        id: `handwritten:${slug}`,
        slug,
        kind: 'handwritten',
        format: 'handwritten',
        title: meta.title || entry.name,
        subject: meta.subject || '其他',
        date: meta.date || formatDate(stat.mtime),
        summary: meta.summary || `手写扫描笔记，共 ${pages.length} 页${pdfUrl ? '（附 PDF 原件）' : ''}。`,
        tags: Array.isArray(meta.tags) && meta.tags.length > 0 ? meta.tags : ['手写笔记'],
        featured: Boolean(meta.featured),
        readingMinutes: Math.max(2, pages.length * 2),
        mathFormulaCount: 0,
        toc: [],
        html: meta.note ? `<p>${escapeHtml(meta.note)}</p>` : '',
        pdfUrl,
        texSourceUrl: '',
        pages,
      });
    }
  }

  return results;
}

const SONG_ACCENTS = ['#b85c38', '#3f6a70', '#6c5b7b', '#5b7553', '#9d6b53'];

function scanFunFolder() {
  const funDir = path.join(CONTENT_DIR, 'fun');
  const songs = [];
  const photos = [];

  if (!fs.existsSync(funDir)) {
    return { songs, photos };
  }

  // 1. 扫描喜欢的歌曲 (content/fun/songs.json)
  const songsPath = path.join(funDir, 'songs.json');
  if (fs.existsSync(songsPath)) {
    try {
      const rawSongs = JSON.parse(fs.readFileSync(songsPath, 'utf-8'));
      if (Array.isArray(rawSongs)) {
        const musicOutDir = path.join(PUBLIC_ASSETS_DIR, 'fun', 'music');

        rawSongs.forEach((entry, idx) => {
          if (!entry || !entry.title) return;

          let audioUrl = '';
          if (entry.audio) {
            if (/^https?:\/\//.test(entry.audio)) {
              audioUrl = entry.audio;
            } else {
              const srcAudio = path.resolve(funDir, entry.audio);
              if (fs.existsSync(srcAudio) && fs.statSync(srcAudio).isFile() && AUDIO_EXTS.has(path.extname(srcAudio).toLowerCase())) {
                ensureDir(musicOutDir);
                const base = path.basename(srcAudio);
                fs.copyFileSync(srcAudio, path.join(musicOutDir, base));
                audioUrl = `./assets/content/fun/music/${encodeURIComponent(base)}`;
              }
            }
          }

          let coverUrl = '';
          if (entry.cover) {
            if (/^https?:\/\//.test(entry.cover)) {
              coverUrl = entry.cover;
            } else {
              const srcCover = path.resolve(funDir, entry.cover);
              if (fs.existsSync(srcCover) && fs.statSync(srcCover).isFile() && IMAGE_EXTS.has(path.extname(srcCover).toLowerCase())) {
                ensureDir(musicOutDir);
                const base = path.basename(srcCover);
                fs.copyFileSync(srcCover, path.join(musicOutDir, base));
                coverUrl = `./assets/content/fun/music/${encodeURIComponent(base)}`;
              }
            }
          }

          songs.push({
            id: `song-${idx + 1}`,
            title: String(entry.title).trim(),
            artist: String(entry.artist || '未知歌手').trim(),
            album: String(entry.album || '').trim(),
            date: String(entry.date || '').trim(),
            mood: String(entry.mood || '循环播放').trim(),
            note: String(entry.note || '').trim(),
            link: String(entry.link || '').trim(),
            audioUrl,
            coverUrl,
            accent: entry.accent || SONG_ACCENTS[idx % SONG_ACCENTS.length],
          });
        });
      }
    } catch (err) {
      console.warn(`[warn] 无法解析 ${songsPath}:`, err.message);
    }
  }

  // 2. 扫描日常照片 (content/fun/photos/)
  const photosDir = path.join(funDir, 'photos');
  if (fs.existsSync(photosDir)) {
    const metaPath = path.join(photosDir, 'meta.json');
    let metaMap = {};
    if (fs.existsSync(metaPath)) {
      try {
        metaMap = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      } catch (err) {
        console.warn(`[warn] 无法解析 ${metaPath}:`, err.message);
      }
    }

    const photoOutDir = path.join(PUBLIC_ASSETS_DIR, 'fun', 'photos');
    const files = fs.readdirSync(photosDir).sort(naturalCompare);

    files.forEach((file, idx) => {
      if (file === 'meta.json') return;
      const fullPath = path.join(photosDir, file);
      if (!fs.statSync(fullPath).isFile()) return;
      const ext = path.extname(file).toLowerCase();
      if (!IMAGE_EXTS.has(ext)) return;

      ensureDir(photoOutDir);
      fs.copyFileSync(fullPath, path.join(photoOutDir, file));

      const stat = fs.statSync(fullPath);
      const info = metaMap[file] || {};
      const fallbackTitle = file.replace(/\.[^.]+$/, '').replace(/^\d+[-_.\s]*/, '') || `日常碎片 #${idx + 1}`;

      photos.push({
        id: `photo-${idx + 1}`,
        src: `./assets/content/fun/photos/${encodeURIComponent(file)}`,
        title: info.title || fallbackTitle,
        date: info.date || formatDate(stat.mtime),
        location: info.location || '',
        note: info.note || '',
        filename: file,
      });
    });

    photos.sort((a, b) => b.date.localeCompare(a.date));
  }

  return { songs, photos };
}

function main() {
  const siteConfig = JSON.parse(fs.readFileSync(SITE_CONFIG_PATH, 'utf-8'));
  const validSubjects = (siteConfig.subjects || []).map((s) => s.id);

  cleanDir(PUBLIC_ASSETS_DIR);
  ensureDir(GENERATED_DIR);

  const notes = scanTexFolder('notes');
  const essays = scanTexFolder('essays');
  const handwritten = scanHandwrittenFolder(validSubjects);
  const fun = scanFunFolder();

  const allItems = [...notes, ...handwritten, ...essays].sort((a, b) => {
    return b.date.localeCompare(a.date);
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    site: siteConfig,
    items: allItems,
    fun,
  };

  fs.writeFileSync(path.join(GENERATED_DIR, 'content.json'), JSON.stringify(payload, null, 2), 'utf-8');
  console.log(
    `[build-content] 完成：LaTeX 笔记 ${notes.length} 篇，手写笔记 ${handwritten.length} 份，个人感悟 ${essays.length} 篇，歌曲 ${fun.songs.length} 首，照片 ${fun.photos.length} 张。`
  );
}

main();
