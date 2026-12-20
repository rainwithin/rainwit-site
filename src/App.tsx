import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Compass,
  Feather,
  FileText,
  Moon,
  Music,
  PenTool,
  Search,
  Shuffle,
  Sun,
} from 'lucide-react';
import rawContent from './generated/content.json';
import type { ContentItem, ContentPayload } from './types';
import { EntryCard } from './components/EntryCard';
import { ArticleReader } from './components/ArticleReader';
import { HandwrittenViewer } from './components/HandwrittenViewer';
import { FunSection } from './components/FunSection';
import { GuidePage } from './components/GuidePage';

const content = rawContent as ContentPayload;

type RouteState =
  | { page: 'home' }
  | { page: 'notes'; subject?: string; format?: 'all' | 'latex' | 'handwritten' }
  | { page: 'essays' }
  | { page: 'fun' }
  | { page: 'guide' }
  | { page: 'read'; kind: 'notes' | 'handwritten' | 'essays'; slug: string };

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const segments = pathPart.split('/').filter(Boolean);

  if (segments.length === 0) return { page: 'home' };
  if (segments[0] === 'notes' && segments.length === 1) {
    const fmt = params.get('format');
    return {
      page: 'notes',
      subject: params.get('subject') || undefined,
      format: fmt === 'latex' || fmt === 'handwritten' ? fmt : 'all',
    };
  }
  if (segments[0] === 'essays' && segments.length === 1) {
    return { page: 'essays' };
  }
  if (segments[0] === 'fun') {
    return { page: 'fun' };
  }
  if (segments[0] === 'guide' || segments[0] === 'about') {
    return { page: 'guide' };
  }
  if (
    segments.length >= 2 &&
    (segments[0] === 'notes' || segments[0] === 'handwritten' || segments[0] === 'essays')
  ) {
    return {
      page: 'read',
      kind: segments[0],
      slug: decodeURIComponent(segments[1]),
    };
  }
  return { page: 'home' };
}

function navigateHash(hash: string) {
  window.location.hash = hash;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export default function App() {
  const { site, items } = content;
  const fun = content.fun || { songs: [], photos: [] };

  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('rainwit-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [progress, setProgress] = useState(0);

  // 笔记页本地筛选状态
  const [selectedSubject, setSelectedSubject] = useState<string>('全部');
  const [selectedFormat, setSelectedFormat] = useState<'all' | 'latex' | 'handwritten'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 同步 Hash 路由
  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setRoute(next);
      if (next.page === 'notes') {
        setSelectedSubject(next.subject || '全部');
        setSelectedFormat(next.format || 'all');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    if (route.page === 'notes') {
      if (route.subject) setSelectedSubject(route.subject);
      if (route.format) setSelectedFormat(route.format);
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 主题切换
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rainwit-theme', theme);
  }, [theme]);

  // 顶部阅读进度条
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
      } else {
        setProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [route]);

  // 柔和鼠标追踪光晕
  useEffect(() => {
    let rafId = 0;
    const onMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
        document.documentElement.style.setProperty('--my', `${e.clientY}px`);
        rafId = 0;
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const studyItems = useMemo(
    () => items.filter((it) => it.kind === 'notes' || it.kind === 'handwritten'),
    [items]
  );
  const essayItems = useMemo(() => items.filter((it) => it.kind === 'essays'), [items]);
  const handwrittenItems = useMemo(() => items.filter((it) => it.kind === 'handwritten'), [items]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studyItems.filter((item) => {
      if (selectedSubject !== '全部' && item.subject !== selectedSubject) return false;
      if (selectedFormat !== 'all' && item.format !== selectedFormat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [studyItems, selectedSubject, selectedFormat, searchQuery]);

  const activeItem: ContentItem | undefined = useMemo(() => {
    if (route.page !== 'read') return undefined;
    return items.find((it) => it.kind === route.kind && it.slug === route.slug);
  }, [route, items]);

  const openItem = (item: ContentItem) => {
    navigateHash(`#/${item.kind}/${encodeURIComponent(item.slug)}`);
  };

  const handleRandomWalk = () => {
    if (items.length === 0) return;
    const candidates = activeItem ? items.filter((i) => i.id !== activeItem.id) : items;
    const pool = candidates.length > 0 ? candidates : items;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openItem(pick);
  };

  const coreSubjects = site.subjects.slice(0, 4);

  return (
    <>
      {/* 动态水彩氛围与纸张纹理层 */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
        <div className="ambient-spotlight" />
      </div>
      <div className="paper-grain" aria-hidden="true" />

      {/* 顶部阅读进度条 */}
      <div className="reading-progress" style={{ width: `${progress}%` }} />

      <div className="app-shell">
        {/* 报头导航 Masthead */}
        <header className="masthead">
          <div className="container masthead-inner">
            <a
              href="#/"
              className="brand"
              onClick={(e) => {
                e.preventDefault();
                navigateHash('#/');
              }}
            >
              <span className="brand-name">
                {site.title}
                <span className="brand-dot" />
              </span>
            </a>

            <nav className="nav-links" aria-label="主导航">
              <a
                href="#/"
                className={`nav-link ${route.page === 'home' ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/');
                }}
              >
                首页
              </a>
              <a
                href="#/notes"
                className={`nav-link ${
                  route.page === 'notes' ||
                  (route.page === 'read' && (route.kind === 'notes' || route.kind === 'handwritten'))
                    ? 'active'
                    : ''
                }`}
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedSubject('全部');
                  setSelectedFormat('all');
                  navigateHash('#/notes');
                }}
              >
                数学笔记
              </a>
              <a
                href="#/essays"
                className={`nav-link ${
                  route.page === 'essays' || (route.page === 'read' && route.kind === 'essays')
                    ? 'active'
                    : ''
                }`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/essays');
                }}
              >
                个人感悟
              </a>
              <a
                href="#/fun"
                className={`nav-link ${route.page === 'fun' ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/fun');
                }}
              >
                生活娱乐
              </a>
              <a
                href="#/guide"
                className={`nav-link ${route.page === 'guide' ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/guide');
                }}
              >
                操作指南
              </a>
            </nav>

            <div className="nav-actions">
              <button
                type="button"
                className="icon-btn accent-btn"
                onClick={handleRandomWalk}
                title="随机打开一篇笔记或感悟"
              >
                <Shuffle size={14} />
                <span>随机漫步</span>
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-square"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                aria-label="切换明暗主题"
                title={theme === 'light' ? '切换到深夜书房模式' : '切换到日间书页模式'}
              >
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          </div>
        </header>

        <main className="main-content">
          <div className="container">
            {/* ==================== 首页 ==================== */}
            {route.page === 'home' && (
              <div className="page-enter">
                <section className="editorial-hero">
                  <div className="hero-kicker">
                    <span>{site.issueTagline}</span>
                    <span>NO. {String(items.length).padStart(2, '0')} · UPDATED {items[0]?.date || 'TODAY'}</span>
                  </div>

                  <div className="hero-grid">
                    <div>
                      <h1 className="hero-title">{site.title}</h1>
                      <p className="hero-quote">“{site.heroQuote}”</p>
                    </div>

                    <div className="hero-aside">
                      <p className="hero-aside-note">{site.heroNote}</p>
                      <div className="hero-actions">
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => navigateHash('#/notes')}
                        >
                          <BookOpen size={15} />
                          浏览数学笔记
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => navigateHash('#/fun')}
                        >
                          <Music size={15} />
                          歌单与日常照片
                        </button>
                      </div>

                      <div className="hero-stats">
                        <div className="stat-item">
                          <span className="stat-num">{studyItems.length}</span>
                          <span className="stat-label">数学 / 手写 ({handwrittenItems.length})</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-num">{essayItems.length}</span>
                          <span className="stat-label">个人感悟</span>
                        </div>
                        <div className="stat-item">
                          <span className="stat-num">{fun.songs.length + fun.photos.length}</span>
                          <span className="stat-label">歌单与照片</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 四大数学分支快选 */}
                <section className="subject-strip" aria-label="主要数学科目">
                  {coreSubjects.map((sub) => {
                    const count = studyItems.filter((it) => it.subject === sub.id).length;
                    return (
                      <button
                        type="button"
                        key={sub.id}
                        className="subject-card"
                        style={{ ['--subject-color' as string]: sub.accent }}
                        onClick={() => {
                          setSelectedSubject(sub.id);
                          setSelectedFormat('all');
                          navigateHash(`#/notes?subject=${encodeURIComponent(sub.id)}`);
                        }}
                      >
                        <div className="subject-card-en">{sub.en}</div>
                        <div className="subject-card-row">
                          <span className="subject-card-title">{sub.id}</span>
                          <span className="subject-card-count">{count} 篇</span>
                        </div>
                      </button>
                    );
                  })}
                </section>

                {/* 近期数学笔记（LaTeX + 手写） */}
                <section className="section-block">
                  <div className="section-header">
                    <div className="section-title-group">
                      <h2 className="section-title">数学笔记与手写稿</h2>
                      <span className="section-en">Mathematics &amp; Handwritten Notes</span>
                    </div>
                    <a
                      href="#/notes"
                      className="section-more"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateHash('#/notes');
                      }}
                    >
                      查看全部 <ArrowRight size={15} />
                    </a>
                  </div>

                  <div className="magazine-grid">
                    {studyItems.slice(0, 6).map((item) => (
                      <EntryCard
                        key={item.id}
                        item={item}
                        subjects={site.subjects}
                        onOpen={openItem}
                      />
                    ))}
                  </div>
                </section>

                {/* 个人感悟专栏 */}
                <section className="section-block">
                  <div className="section-header">
                    <div className="section-title-group">
                      <h2 className="section-title">个人感悟</h2>
                      <span className="section-en">Essays &amp; Reflections</span>
                    </div>
                    <a
                      href="#/essays"
                      className="section-more"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateHash('#/essays');
                      }}
                    >
                      阅读更多 <ArrowRight size={15} />
                    </a>
                  </div>

                  <div className="essay-list">
                    {essayItems.map((essay) => (
                      <a
                        key={essay.id}
                        href={`#/essays/${encodeURIComponent(essay.slug)}`}
                        className="essay-row"
                        onClick={(e) => {
                          e.preventDefault();
                          openItem(essay);
                        }}
                      >
                        <span className="essay-row-date">{essay.date}</span>
                        <div>
                          <h3 className="essay-row-title">{essay.title}</h3>
                          <p className="essay-row-summary">{essay.summary}</p>
                        </div>
                        <span className="essay-row-meta">约 {essay.readingMinutes} 分钟</span>
                      </a>
                    ))}
                  </div>
                </section>

                {/* 生活娱乐精选预览（歌单 + 日常照片） */}
                <section className="section-block">
                  <div className="section-header">
                    <div className="section-title-group">
                      <h2 className="section-title">生活与娱乐</h2>
                      <span className="section-en">Music &amp; Daily Photos</span>
                    </div>
                    <a
                      href="#/fun"
                      className="section-more"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateHash('#/fun');
                      }}
                    >
                      进入生活角落 <ArrowRight size={15} />
                    </a>
                  </div>

                  <div className="home-fun-grid">
                    <div
                      className="entry-card"
                      onClick={() => navigateHash('#/fun')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigateHash('#/fun');
                        }
                      }}
                    >
                      <div>
                        <div className="entry-meta-top">
                          <span className="subject-pill">
                            <Music size={12} /> 正在循环的歌
                          </span>
                          <span className="entry-date">{fun.songs.length} 首</span>
                        </div>
                        <ul className="home-song-mini">
                          {fun.songs.slice(0, 3).map((s) => (
                            <li key={s.id}>
                              <strong>{s.title}</strong>
                              <span>
                                {s.artist} · {s.mood}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="entry-footer">
                        <span>听歌小记与歌单唱片墙</span>
                        <span>进入 →</span>
                      </div>
                    </div>

                    <div
                      className="entry-card"
                      onClick={() => navigateHash('#/fun')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigateHash('#/fun');
                        }
                      }}
                    >
                      <div>
                        <div className="entry-meta-top">
                          <span className="subject-pill">
                            <Camera size={12} /> 胶片日常照片
                          </span>
                          <span className="entry-date">{fun.photos.length} 张</span>
                        </div>
                        <div className="home-photo-strip">
                          {fun.photos.slice(0, 3).map((p) => (
                            <div key={p.id} className="home-photo-mini">
                              <img src={p.src} alt={p.title} loading="lazy" />
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="entry-footer">
                        <span>随手拍下的光影与日常碎片</span>
                        <span>查看相册 →</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* ==================== 数学笔记列表页 ==================== */}
            {route.page === 'notes' && (
              <div className="page-enter">
                <header className="page-header">
                  <h1 className="page-title">数学学习笔记</h1>
                  <p className="page-desc">
                    按学科浏览数学分析、高等代数、实变函数与几何，支持同时检索 LaTeX 整理稿与手写扫描原稿。
                  </p>
                </header>

                <div className="filter-toolbar">
                  <div className="filter-pills">
                    {['全部', ...site.subjects.map((s) => s.id)].map((sub) => (
                      <button
                        type="button"
                        key={sub}
                        className={`filter-pill ${selectedSubject === sub ? 'active' : ''}`}
                        onClick={() => setSelectedSubject(sub)}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>

                  <div className="search-box">
                    <Search size={15} />
                    <input
                      type="search"
                      className="search-input"
                      placeholder="搜索标题、定理或标签…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="filter-pills" style={{ marginBottom: 24 }}>
                  <button
                    type="button"
                    className={`filter-pill ${selectedFormat === 'all' ? 'active' : ''}`}
                    onClick={() => setSelectedFormat('all')}
                  >
                    全部形式（{studyItems.length}）
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${selectedFormat === 'latex' ? 'active' : ''}`}
                    onClick={() => setSelectedFormat('latex')}
                  >
                    <FileText size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                    LaTeX 笔记
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${selectedFormat === 'handwritten' ? 'active' : ''}`}
                    onClick={() => setSelectedFormat('handwritten')}
                  >
                    <PenTool size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                    手写原稿 / PDF
                  </button>
                </div>

                {filteredNotes.length > 0 ? (
                  <div className="magazine-grid">
                    {filteredNotes.map((item) => (
                      <EntryCard
                        key={item.id}
                        item={item}
                        subjects={site.subjects}
                        onOpen={openItem}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <Compass size={26} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                    <p style={{ margin: 0 }}>没有找到符合条件的笔记，换个科目或关键词试试。</p>
                  </div>
                )}
              </div>
            )}

            {/* ==================== 个人感悟页 ==================== */}
            {route.page === 'essays' && (
              <div className="page-enter">
                <header className="page-header">
                  <h1 className="page-title">个人感悟</h1>
                  <p className="page-desc">
                    公式之外的慢节奏记录——学习方法、阅读片刻与一些不急着得出结论的思考。
                  </p>
                </header>

                <div className="essay-list">
                  {essayItems.map((essay) => (
                    <a
                      key={essay.id}
                      href={`#/essays/${encodeURIComponent(essay.slug)}`}
                      className="essay-row"
                      onClick={(e) => {
                        e.preventDefault();
                        openItem(essay);
                      }}
                    >
                      <span className="essay-row-date">{essay.date}</span>
                      <div>
                        <h3 className="essay-row-title">{essay.title}</h3>
                        <p className="essay-row-summary">{essay.summary}</p>
                        {essay.tags.length > 0 && (
                          <div className="tag-list" style={{ marginTop: 8 }}>
                            {essay.tags.map((t) => (
                              <span key={t} className="tag-chip">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="essay-row-meta">
                        <Feather size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                        约 {essay.readingMinutes} 分钟
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== 生活娱乐页（歌单 + 照片） ==================== */}
            {route.page === 'fun' && (
              <FunSection fun={fun} onOpenGuide={() => navigateHash('#/guide')} />
            )}

            {/* ==================== 站内操作指南 & 关于 ==================== */}
            {route.page === 'guide' && <GuidePage site={site} />}

            {/* ==================== 文章 / 手写原稿详情页 ==================== */}
            {route.page === 'read' &&
              activeItem &&
              (activeItem.format === 'handwritten' ? (
                <HandwrittenViewer item={activeItem} onBack={() => navigateHash('#/notes')} />
              ) : (
                <ArticleReader
                  item={activeItem}
                  onBack={() => navigateHash(activeItem.kind === 'essays' ? '#/essays' : '#/notes')}
                />
              ))}

            {route.page === 'read' && !activeItem && (
              <div className="empty-state">
                <p>没有找到这篇内容。</p>
                <button type="button" className="btn-ghost" onClick={() => navigateHash('#/')}>
                  回到首页
                </button>
              </div>
            )}
          </div>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <span>
              © {new Date().getFullYear()} {site.author} · {site.title}
            </span>
            <span>
              <a
                href="#/guide"
                onClick={(e) => {
                  e.preventDefault();
                  navigateHash('#/guide');
                }}
                style={{ textDecoration: 'underline', marginRight: 14 }}
              >
                站内操作指南
              </a>
              Hosted free on GitHub Pages
            </span>
          </div>
        </footer>
      </div>
    </>
  );
}
