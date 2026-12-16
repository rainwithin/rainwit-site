import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Grid,
  Maximize2,
  PenTool,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ContentItem } from '../types';

interface HandwrittenViewerProps {
  item: ContentItem;
  onBack: () => void;
}

export function HandwrittenViewer({ item, onBack }: HandwrittenViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [viewMode, setViewMode] = useState<'single' | 'grid'>('single');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const pages = item.pages;
  const activePage = pages[currentIndex];

  useEffect(() => {
    setCurrentIndex(0);
    setZoom(100);
    setLightboxOpen(false);
  }, [item.id]);

  useEffect(() => {
    if (pages.length <= 1 && !lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        setCurrentIndex((prev) => prev - 1);
      } else if (e.key === 'ArrowRight' && currentIndex < pages.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentIndex, pages.length, lightboxOpen]);

  return (
    <div className="page-enter handwritten-workspace">
      <button type="button" className="article-back" onClick={onBack}>
        <ArrowLeft size={16} />
        返回数学笔记
      </button>

      <header className="article-header">
        <div className="pill-row">
          <span className="subject-pill">{item.subject}</span>
          <span className="format-pill handwritten">
            <PenTool size={11} />
            手写笔记
          </span>
        </div>

        <h1 className="article-title">{item.title}</h1>

        <div className="article-meta-bar">
          <span>
            <Calendar size={14} />
            {item.date}
          </span>
          {pages.length > 0 && <span>共 {pages.length} 页手写原稿</span>}
          {item.pdfUrl && <span>附 PDF 原件</span>}
        </div>

        {item.summary && (
          <p className="page-desc" style={{ marginTop: 12 }}>
            {item.summary}
          </p>
        )}

        {item.pdfUrl && (
          <div className="article-resource-bar">
            <a className="icon-btn accent-btn" href={item.pdfUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} />
              新窗口打开 PDF
            </a>
            <a className="icon-btn" href={item.pdfUrl} download>
              <Download size={14} />
              下载 PDF
            </a>
          </div>
        )}
      </header>

      {pages.length > 0 && (
        <section>
          <div className="notebook-toolbar">
            <div className="notebook-controls">
              <button
                type="button"
                className={`icon-btn ${viewMode === 'single' ? 'accent-btn' : ''}`}
                onClick={() => setViewMode('single')}
              >
                <Square size={14} />
                单页精读
              </button>
              <button
                type="button"
                className={`icon-btn ${viewMode === 'grid' ? 'accent-btn' : ''}`}
                onClick={() => setViewMode('grid')}
              >
                <Grid size={14} />
                平铺总览
              </button>
            </div>

            {viewMode === 'single' && (
              <div className="notebook-controls">
                <button
                  type="button"
                  className="icon-btn icon-btn-square"
                  onClick={() => setZoom((z) => Math.max(60, z - 15))}
                  title="缩小"
                >
                  <ZoomOut size={15} />
                </button>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', minWidth: 44, textAlign: 'center' }}>
                  {zoom}%
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-square"
                  onClick={() => setZoom((z) => Math.min(180, z + 15))}
                  title="放大"
                >
                  <ZoomIn size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setLightboxOpen(true)}
                >
                  <Maximize2 size={14} />
                  全屏放大
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-square"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  title="上一页 (←)"
                  style={{ opacity: currentIndex === 0 ? 0.4 : 1 }}
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                  {currentIndex + 1} / {pages.length}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-square"
                  disabled={currentIndex === pages.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(pages.length - 1, i + 1))}
                  title="下一页 (→)"
                  style={{ opacity: currentIndex === pages.length - 1 ? 0.4 : 1 }}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>

          {viewMode === 'single' && activePage ? (
            <>
              <div className="notebook-stage">
                <div
                  className="notebook-sheet"
                  style={{ width: `${Math.min(100, zoom)}%`, maxWidth: zoom > 100 ? `${zoom}%` : '820px' }}
                  onClick={() => setLightboxOpen(true)}
                  title="点击全屏放大查看"
                >
                  <img src={activePage.src} alt={activePage.caption} />
                </div>
                <p className="notebook-caption">
                  第 {currentIndex + 1} 页 · {activePage.caption}（支持键盘 ← / → 翻页，点击图片全屏）
                </p>
              </div>

              {pages.length > 1 && (
                <div className="notebook-thumbs">
                  {pages.map((page, idx) => (
                    <button
                      type="button"
                      key={page.src}
                      className={`thumb-btn ${idx === currentIndex ? 'active' : ''}`}
                      onClick={() => setCurrentIndex(idx)}
                    >
                      <img src={page.src} alt={page.caption} loading="lazy" />
                      <span className="thumb-label">
                        {idx + 1}. {page.caption}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="notebook-grid-view">
              {pages.map((page, idx) => (
                <div
                  key={page.src}
                  className="notebook-grid-card"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setLightboxOpen(true);
                  }}
                >
                  <img src={page.src} alt={page.caption} loading="lazy" />
                  <p className="notebook-caption" style={{ marginTop: 8, marginBottom: 2 }}>
                    {idx + 1}. {page.caption}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {item.pdfUrl && (
        <section className="pdf-embed-box">
          <iframe src={item.pdfUrl} title={`${item.title} PDF 预览`} />
        </section>
      )}

      {lightboxOpen && activePage && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span>
              {item.title} · 第 {currentIndex + 1} / {pages.length} 页（{activePage.caption}）
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setLightboxOpen(false)}
            >
              <X size={15} />
              关闭 (Esc)
            </button>
          </div>

          {currentIndex > 0 && (
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={(e) => {
                e.stopPropagation();
                setCurrentIndex((i) => i - 1);
              }}
              aria-label="上一页"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          <img
            className="lightbox-img"
            src={activePage.src}
            alt={activePage.caption}
            onClick={(e) => e.stopPropagation()}
          />

          {currentIndex < pages.length - 1 && (
            <button
              type="button"
              className="lightbox-nav next"
              onClick={(e) => {
                e.stopPropagation();
                setCurrentIndex((i) => i + 1);
              }}
              aria-label="下一页"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
