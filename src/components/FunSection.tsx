import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  HelpCircle,
  MapPin,
  Music,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { FunContent } from '../types';

interface FunSectionProps {
  fun: FunContent;
  onOpenGuide: () => void;
}

export function FunSection({ fun, onOpenGuide }: FunSectionProps) {
  const [tab, setTab] = useState<'all' | 'songs' | 'photos'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { songs, photos } = fun;
  const activePhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowLeft' && lightboxIdx > 0) setLightboxIdx(lightboxIdx - 1);
      else if (e.key === 'ArrowRight' && lightboxIdx < photos.length - 1) setLightboxIdx(lightboxIdx + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, photos.length]);

  const togglePlay = (songId: string, audioUrl: string) => {
    if (!audioUrl) return;
    if (playingId === songId && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    setPlayingId(songId);
  };

  return (
    <div className="page-enter">
      <header className="page-header">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <h1 className="page-title">生活与娱乐</h1>
            <p className="page-desc">
              公式和草稿纸之外的小角落——安放循环播放的歌、随手拍下的日常光影与片刻心情。
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onOpenGuide}>
            <HelpCircle size={14} />
            如何添加歌曲 / 照片？
          </button>
        </div>
      </header>

      <div className="filter-pills" style={{ marginBottom: 32 }}>
        <button
          type="button"
          className={`filter-pill ${tab === 'all' ? 'active' : ''}`}
          onClick={() => setTab('all')}
        >
          <Sparkles size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          全部展示
        </button>
        <button
          type="button"
          className={`filter-pill ${tab === 'songs' ? 'active' : ''}`}
          onClick={() => setTab('songs')}
        >
          <Music size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          喜欢的歌曲（{songs.length}）
        </button>
        <button
          type="button"
          className={`filter-pill ${tab === 'photos' ? 'active' : ''}`}
          onClick={() => setTab('photos')}
        >
          <Camera size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          日常照片（{photos.length}）
        </button>
      </div>

      {/* ==================== 喜欢的歌曲 ==================== */}
      {(tab === 'all' || tab === 'songs') && (
        <section className="section-block">
          <div className="section-header">
            <div className="section-title-group">
              <h2 className="section-title">私藏歌单</h2>
              <span className="section-en">On Repeat · Vinyl Shelf</span>
            </div>
            <span className="entry-date">{songs.length} 首收藏</span>
          </div>

          {songs.length > 0 ? (
            <div className="song-grid">
              {songs.map((song) => {
                const isPlaying = playingId === song.id;
                return (
                  <article
                    key={song.id}
                    className={`vinyl-card ${isPlaying ? 'is-playing' : ''}`}
                    style={{ ['--vinyl-accent' as string]: song.accent }}
                  >
                    <div className="vinyl-top">
                      <div className="vinyl-disc-wrap" aria-hidden="true">
                        <div className="vinyl-disc">
                          {song.coverUrl ? (
                            <img src={song.coverUrl} alt={song.title} className="vinyl-cover" />
                          ) : (
                            <div className="vinyl-label">
                              <Disc3 size={18} />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="vinyl-info">
                        <div className="pill-row" style={{ marginBottom: 6 }}>
                          <span className="subject-pill">{song.mood}</span>
                          {song.date && <span className="entry-date">{song.date}</span>}
                        </div>
                        <h3 className="vinyl-title">{song.title}</h3>
                        <p className="vinyl-artist">
                          {song.artist}
                          {song.album ? ` · 《${song.album}》` : ''}
                        </p>
                      </div>
                    </div>

                    {song.note && <p className="vinyl-note">“{song.note}”</p>}

                    <div className="vinyl-actions">
                      {song.audioUrl && (
                        <button
                          type="button"
                          className="icon-btn accent-btn"
                          onClick={() => togglePlay(song.id, song.audioUrl)}
                        >
                          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                          {isPlaying ? '暂停播放' : '站内试听'}
                        </button>
                      )}
                      {song.link && (
                        <a
                          href={song.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="icon-btn"
                        >
                          <ExternalLink size={13} />
                          去听这首歌
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <p>还没有添加歌曲，在 <code>content/fun/songs.json</code> 里加上你喜欢的歌吧。</p>
            </div>
          )}
        </section>
      )}

      {/* ==================== 日常照片墙 ==================== */}
      {(tab === 'all' || tab === 'photos') && (
        <section className="section-block">
          <div className="section-header">
            <div className="section-title-group">
              <h2 className="section-title">日常相册</h2>
              <span className="section-en">Daily Snapshots · Film Roll</span>
            </div>
            <span className="entry-date">{photos.length} 张光影</span>
          </div>

          {photos.length > 0 ? (
            <div className="photo-wall">
              {photos.map((photo, idx) => (
                <figure
                  key={photo.id}
                  className="polaroid-card"
                  onClick={() => setLightboxIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLightboxIdx(idx);
                    }
                  }}
                >
                  <div className="polaroid-frame">
                    <img src={photo.src} alt={photo.title} loading="lazy" />
                  </div>
                  <figcaption className="polaroid-meta">
                    <div className="polaroid-head">
                      <span className="polaroid-title">{photo.title}</span>
                      <span className="entry-date">{photo.date}</span>
                    </div>
                    {photo.location && (
                      <div className="polaroid-loc">
                        <MapPin size={12} />
                        {photo.location}
                      </div>
                    )}
                    {photo.note && <p className="polaroid-note">{photo.note}</p>}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>把照片直接拖进 <code>content/fun/photos/</code> 文件夹，推送后就会自动出现在这里。</p>
            </div>
          )}
        </section>
      )}

      {/* ==================== 照片全屏灯箱 ==================== */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span>
              {activePhoto.title}
              {activePhoto.location ? ` · ${activePhoto.location}` : ''} · {activePhoto.date}（{lightboxIdx + 1} /{' '}
              {photos.length}）
            </span>
            <button type="button" className="icon-btn" onClick={() => setLightboxIdx(null)}>
              <X size={15} />
              关闭 (Esc)
            </button>
          </div>

          {lightboxIdx > 0 && (
            <button
              type="button"
              className="lightbox-nav prev"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx(lightboxIdx - 1);
              }}
              aria-label="上一张"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          <img
            className="lightbox-img"
            src={activePhoto.src}
            alt={activePhoto.title}
            onClick={(e) => e.stopPropagation()}
          />

          {activePhoto.note && (
            <p className="lightbox-caption" onClick={(e) => e.stopPropagation()}>
              {activePhoto.note}
            </p>
          )}

          {lightboxIdx < photos.length - 1 && (
            <button
              type="button"
              className="lightbox-nav next"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx(lightboxIdx + 1);
              }}
              aria-label="下一张"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
