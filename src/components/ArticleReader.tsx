import { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Clock, Download, FileCode, FileText, Sigma } from 'lucide-react';
import type { ContentItem } from '../types';

interface ArticleReaderProps {
  item: ContentItem;
  onBack: () => void;
}

export function ArticleReader({ item, onBack }: ArticleReaderProps) {
  const [activeId, setActiveId] = useState<string>(item.toc[0]?.id || '');

  useEffect(() => {
    if (item.toc.length === 0) return;
    const headings = item.toc
      .map((t) => document.getElementById(t.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-88px 0px -65% 0px', threshold: 0.1 }
    );

    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [item]);

  const hasToc = item.toc.length > 0;

  return (
    <div className="page-enter">
      <button type="button" className="article-back" onClick={onBack}>
        <ArrowLeft size={16} />
        返回{item.kind === 'essays' ? '个人感悟' : '数学笔记'}
      </button>

      <div className={`article-layout ${hasToc ? '' : 'no-toc'}`}>
        <article>
          <header className="article-header">
            <div className="pill-row">
              <span className="subject-pill">{item.subject}</span>
              <span className="format-pill">
                <FileText size={11} />
                LaTeX 编译
              </span>
            </div>

            <h1 className="article-title">{item.title}</h1>

            <div className="article-meta-bar">
              <span>
                <Calendar size={14} />
                {item.date}
              </span>
              <span>
                <Clock size={14} />
                约 {item.readingMinutes} 分钟阅读
              </span>
              {item.mathFormulaCount > 0 && (
                <span>
                  <Sigma size={14} />
                  {item.mathFormulaCount} 处数学公式
                </span>
              )}
            </div>

            {item.tags.length > 0 && (
              <div className="tag-list" style={{ marginTop: 12 }}>
                {item.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {(item.texSourceUrl || item.pdfUrl) && (
              <div className="article-resource-bar">
                {item.texSourceUrl && (
                  <a className="icon-btn" href={item.texSourceUrl} download>
                    <FileCode size={14} />
                    下载 .tex 源码
                  </a>
                )}
                {item.pdfUrl && (
                  <a className="icon-btn accent-btn" href={item.pdfUrl} target="_blank" rel="noopener noreferrer">
                    <Download size={14} />
                    查看 / 下载 PDF 原件
                  </a>
                )}
              </div>
            )}
          </header>

          <div
            className="editorial-prose"
            dangerouslySetInnerHTML={{ __html: item.html }}
          />
        </article>

        {hasToc && (
          <aside className="toc-aside" aria-label="文章目录">
            <p className="toc-heading">目录 · Contents</p>
            <ul className="toc-list">
              {item.toc.map((entry) => (
                <li key={entry.id}>
                  <a
                    href={`#${entry.id}`}
                    className={`toc-link level-${entry.level} ${activeId === entry.id ? 'active' : ''}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById(entry.id);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      setActiveId(entry.id);
                    }}
                  >
                    {entry.title}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
