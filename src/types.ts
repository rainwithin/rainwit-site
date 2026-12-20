export interface SubjectConfig {
  id: string;
  en: string;
  accent: string;
}

export interface SiteConfig {
  title: string;
  shortTitle: string;
  subtitle: string;
  issueTagline: string;
  author: string;
  heroQuote: string;
  heroNote: string;
  aboutIntro: string;
  aboutDetail: string;
  githubUrl?: string;
  email?: string;
  subjects: SubjectConfig[];
}

export interface TocItem {
  id: string;
  title: string;
  level: number;
}

export interface HandwrittenPage {
  src: string;
  caption: string;
  filename: string;
}

export type ContentKind = 'notes' | 'handwritten' | 'essays';

export interface ContentItem {
  id: string;
  slug: string;
  kind: ContentKind;
  format: 'latex' | 'handwritten';
  title: string;
  subject: string;
  date: string;
  summary: string;
  tags: string[];
  featured: boolean;
  readingMinutes: number;
  mathFormulaCount: number;
  toc: TocItem[];
  html: string;
  pdfUrl: string;
  texSourceUrl: string;
  pages: HandwrittenPage[];
}

export interface SongItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  date: string;
  mood: string;
  note: string;
  link: string;
  audioUrl: string;
  coverUrl: string;
  accent: string;
}

export interface PhotoItem {
  id: string;
  src: string;
  title: string;
  date: string;
  location: string;
  note: string;
  filename: string;
}

export interface FunContent {
  songs: SongItem[];
  photos: PhotoItem[];
}

export interface ContentPayload {
  generatedAt: string;
  site: SiteConfig;
  items: ContentItem[];
  fun: FunContent;
}
