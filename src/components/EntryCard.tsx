import { BookOpen, FileText, Image as ImageIcon, PenTool } from 'lucide-react';
import type { ContentItem, SubjectConfig } from '../types';

interface EntryCardProps {
  item: ContentItem;
  subjects: SubjectConfig[];
  onOpen: (item: ContentItem) => void;
}

export function EntryCard({ item, subjects, onOpen }: EntryCardProps) {
  const subjectInfo = subjects.find((s) => s.id === item.subject);
  const dotColor = subjectInfo?.accent || 'var(--accent)';
  const firstPreview = item.pages[0]?.src;

  return (
    <article
      className="entry-card"
      onClick={() => onOpen(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
    >
      <div>
        <div className="entry-meta-top">
          <div className="pill-row">
            <span className="subject-pill">
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  backgroundColor: dotColor,
                  display: 'inline-block',
                }}
              />
              {item.subject}
            </span>
            {item.format === 'handwritten' ? (
              <span className="format-pill handwritten">
                <PenTool size={11} />
                手写笔记{item.pages.length > 0 ? ` · ${item.pages.length}页` : ' · PDF'}
              </span>
            ) : (
              <span className="format-pill">
                <FileText size={11} />
                LaTeX
              </span>
            )}
          </div>
          <span className="entry-date">{item.date}</span>
        </div>

        <h3 className="entry-title">{item.title}</h3>
        <p className="entry-summary">{item.summary}</p>

        {firstPreview && (
          <div className="entry-thumb">
            <img src={firstPreview} alt={`${item.title} 预览`} loading="lazy" />
          </div>
        )}
      </div>

      <div className="entry-footer">
        <div className="tag-list">
          {item.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="tag-chip">
              #{tag}
            </span>
          ))}
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
          {item.format === 'handwritten' ? (
            <>
              <ImageIcon size={13} />
              翻阅原稿
            </>
          ) : (
            <>
              <BookOpen size={13} />
              约 {item.readingMinutes} 分钟
            </>
          )}
        </span>
      </div>
    </article>
  );
}
