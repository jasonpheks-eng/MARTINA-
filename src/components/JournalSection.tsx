import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Share2,
  X,
} from 'lucide-react';
import {
  calculateReadTime,
  getImageStyleProps,
  isLightHexColor,
  type BlogPost,
  type ImageStyleConfig,
  type SectionCopyConfig,
  type ThemeColors,
} from '../studioFormat';
import { resolvePostPillar } from './PillarIcons';
import { JournalSectionSkeleton, SkeletonImage } from './Skeleton';

interface ArticleBodyRendererProps {
  content: string;
  themeColors: ThemeColors;
}

export function ArticleBodyRenderer({ content, themeColors }: ArticleBodyRendererProps) {
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const parsed: Array<
      | { type: 'heading'; text: string }
      | { type: 'quote'; text: string }
      | { type: 'divider' }
      | { type: 'list'; items: string[] }
      | { type: 'paragraph'; text: string }
    > = [];

    let currentList: string[] = [];
    const flushList = () => {
      if (currentList.length > 0) {
        parsed.push({ type: 'list', items: currentList });
        currentList = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }
      if (line === '---' || line === '***') {
        flushList();
        parsed.push({ type: 'divider' });
      } else if (line.startsWith('## ')) {
        flushList();
        parsed.push({ type: 'heading', text: line.slice(3).trim() });
      } else if (line.startsWith('> ')) {
        flushList();
        parsed.push({ type: 'quote', text: line.slice(2).trim().replace(/^"|"$/g, '') });
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        currentList.push(line.slice(2).trim());
      } else {
        flushList();
        parsed.push({ type: 'paragraph', text: line });
      }
    }
    flushList();
    return parsed;
  }, [content]);

  return (
    <div className="space-y-3.5 max-w-[64ch]">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <h3
              key={index}
              className="pt-2 text-base sm:text-xl font-semibold tracking-[-0.015em] leading-snug"
              style={{ color: themeColors.cream }}
            >
              {block.text}
            </h3>
          );
        }
        if (block.type === 'quote') {
          return (
            <blockquote
              key={index}
              className="my-4 py-3 px-4 rounded-xl border-l-2 bg-white/[0.04] italic text-sm sm:text-base leading-relaxed"
              style={{
                borderColor: themeColors.blush,
                color: themeColors.blush,
              }}
            >
              &ldquo;{block.text}&rdquo;
            </blockquote>
          );
        }
        if (block.type === 'divider') {
          return (
            <hr
              key={index}
              className="my-4 border-0 h-px"
              style={{ backgroundColor: `${themeColors.cream}18` }}
            />
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={index} className="space-y-2 pl-1">
              {block.items.map((item, itemIdx) => (
                <li
                  key={itemIdx}
                  className="flex items-start gap-2.5 text-[13.5px] sm:text-[15px] leading-relaxed"
                  style={{ color: `${themeColors.cream}eb` }}
                >
                  <span
                    className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: themeColors.blush }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p
            key={index}
            className="text-[13.5px] sm:text-[15px] leading-[1.68] font-hn"
            style={{ color: `${themeColors.cream}eb` }}
          >
            {block.text}
          </p>
        );
      })}
    </div>
  );
}

interface CoverImageProps {
  src?: string;
  alt: string;
  themeColors: ThemeColors;
  imageStyle?: ImageStyleConfig;
  className?: string;
  parallaxY?: number;
}

function ArticleCoverImage({
  src,
  alt,
  themeColors,
  imageStyle,
  className = '',
  parallaxY = 0,
}: CoverImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src?.trim() || hasError) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-6 text-center ${className}`}
        style={{
          background: `radial-gradient(circle at top right, ${themeColors.cardBg}, ${themeColors.wine})`,
        }}
      >
        <span
          className="text-[10px] uppercase tracking-[0.25em] font-semibold mb-2"
          style={{ color: themeColors.blush }}
        >
          Hot Core Journal
        </span>
        <span
          className="font-serif italic text-base sm:text-xl max-w-xs leading-snug opacity-80"
          style={{ color: themeColors.cream }}
        >
          {alt}
        </span>
      </div>
    );
  }

  const styled = getImageStyleProps(imageStyle, themeColors);
  const existingTransform =
    typeof styled.imgStyle.transform === 'string' ? styled.imgStyle.transform : undefined;
  const combinedTransform =
    parallaxY !== 0
      ? `${existingTransform ? `${existingTransform} ` : ''}translateY(${parallaxY}px) scale(1.06)`
      : existingTransform;

  return (
    <div
      className="w-full h-full overflow-hidden"
      style={{ backgroundColor: styled.containerBg }}
    >
      <SkeletonImage
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onImageError={() => setHasError(true)}
        className={`${className} ${styled.fitClass} ${styled.roundedClass}`}
        style={{
          ...(styled.imgStyle as React.CSSProperties),
          transform: combinedTransform,
          willChange: parallaxY !== 0 ? 'transform' : undefined,
        }}
      />
    </div>
  );
}

interface JournalCardMediaProps {
  photos: string[];
  title: string;
  themeColors: ThemeColors;
  imageStyle?: ImageStyleConfig;
  isHovered: boolean;
}

function JournalCardMedia({
  photos,
  title,
  themeColors,
  imageStyle,
  isHovered,
}: JournalCardMediaProps) {
  const [hoverSlideIdx, setHoverSlideIdx] = useState(0);

  useEffect(() => {
    if (!isHovered || photos.length <= 1) {
      setHoverSlideIdx(0);
      return;
    }

    setHoverSlideIdx(1);
    if (photos.length <= 2) return;

    const timer = window.setInterval(() => {
      setHoverSlideIdx((prev) => (prev + 1) % photos.length);
    }, 2200);

    return () => window.clearInterval(timer);
  }, [isHovered, photos.length]);

  if (photos.length <= 1) {
    const singleSrc = photos[0];
    const isUltraPortrait = singleSrc?.includes('1_9a57f70a');
    const isMatchaLetterbox = singleSrc?.includes('2_64ef2d00');
    return (
      <ArticleCoverImage
        src={singleSrc}
        alt={title}
        themeColors={themeColors}
        imageStyle={imageStyle}
        className={`w-full h-full filter brightness-95 transition-transform duration-700 ease-out ${
          isUltraPortrait ? 'object-[center_28%]' : 'object-center'
        } ${isMatchaLetterbox ? 'scale-[1.16] group-hover:scale-[1.2]' : 'group-hover:scale-105'}`}
      />
    );
  }

  return (
    <div
      className="flex h-full w-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
      style={{ transform: `translateX(-${hoverSlideIdx * 100}%)` }}
    >
      {photos.map((photoSrc, photoIdx) => {
        const isUltraPortrait = photoSrc?.includes('1_9a57f70a');
        const isMatchaLetterbox = photoSrc?.includes('2_64ef2d00');
        return (
          <div key={`${photoSrc}-${photoIdx}`} className="w-full h-full shrink-0 overflow-hidden">
            <ArticleCoverImage
              src={photoSrc}
              alt={`${title}${photoIdx > 0 ? ` (${photoIdx + 1})` : ''}`}
              themeColors={themeColors}
              imageStyle={imageStyle}
              className={`w-full h-full filter brightness-95 transition-transform duration-700 ease-out ${
                isUltraPortrait ? 'object-[center_28%]' : 'object-center'
              } ${isMatchaLetterbox ? 'scale-[1.16]' : ''}`}
            />
          </div>
        );
      })}
    </div>
  );
}

interface JournalSectionProps {
  blogPosts: BlogPost[];
  sectionCopy: SectionCopyConfig;
  themeColors: ThemeColors;
  selectedPost: BlogPost | null;
  onSelectPost: (post: BlogPost | null) => void;
  isLoading?: boolean;
}

export function JournalSection({
  blogPosts,
  sectionCopy,
  themeColors,
  selectedPost,
  onSelectPost,
  isLoading = false,
}: JournalSectionProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [readProgress, setReadProgress] = useState(0);
  const [copiedArticleId, setCopiedArticleId] = useState<number | null>(null);
  const [sectionInView, setSectionInView] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isDraggingRail, setIsDraggingRail] = useState(false);
  const [hoveredPostId, setHoveredPostId] = useState<number | null>(null);
  const [activeReaderGalleryIdx, setActiveReaderGalleryIdx] = useState(0);

  const sectionRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const journalProgressBarRef = useRef<HTMLDivElement | null>(null);
  const railRafRef = useRef<number | null>(null);
  const readerScrollRafRef = useRef<number | null>(null);
  const readerHeroRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    scrollLeft: number;
    lastX: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const readerGalleryRailRef = useRef<HTMLDivElement | null>(null);

  const publishedPosts = useMemo(
    () => blogPosts.filter((post) => (post.status ?? 'published') === 'published'),
    [blogPosts]
  );

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const post of publishedPosts) {
      if (post.category?.trim()) unique.add(post.category.trim());
    }
    return ['All', ...Array.from(unique)];
  }, [publishedPosts]);

  useEffect(() => {
    if (activeCategory !== 'All' && !categories.includes(activeCategory)) {
      setActiveCategory('All');
    }
  }, [categories, activeCategory]);

  const filteredPosts = useMemo(() => {
    if (activeCategory === 'All') return publishedPosts;
    return publishedPosts.filter((post) => post.category?.trim() === activeCategory);
  }, [publishedPosts, activeCategory]);

  const railPosts = useMemo(() => {
    const featured = filteredPosts.filter((p) => p.featured);
    const others = filteredPosts.filter((p) => !p.featured);
    return [...featured, ...others];
  }, [filteredPosts]);

  const selectedIndex = useMemo(() => {
    if (!selectedPost) return -1;
    return publishedPosts.findIndex((p) => p.id === selectedPost.id);
  }, [publishedPosts, selectedPost]);

  const prevPost = selectedIndex > 0 ? publishedPosts[selectedIndex - 1] : null;
  const nextPost =
    selectedIndex >= 0 && selectedIndex < publishedPosts.length - 1
      ? publishedPosts[selectedIndex + 1]
      : null;

  // Scroll-reveal for #blog
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setSectionInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSectionInView(true);
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, []);

  // Reset horizontal rail progress when filter changes
  useEffect(() => {
    setActiveSlideIdx(0);
    if (journalProgressBarRef.current) {
      journalProgressBarRef.current.style.width = `${100 / Math.max(1, railPosts.length)}%`;
    }
    if (railRef.current) {
      railRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [activeCategory, railPosts.length]);

  const handleRailScroll = () => {
    if (railRafRef.current !== null) return;
    railRafRef.current = window.requestAnimationFrame(() => {
      railRafRef.current = null;
      const el = railRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      const minWidthPct = 100 / Math.max(1, railPosts.length);
      if (maxScroll <= 0) {
        if (journalProgressBarRef.current) {
          journalProgressBarRef.current.style.width = `${minWidthPct}%`;
        }
        setActiveSlideIdx((prev) => (prev === 0 ? prev : 0));
        return;
      }
      const pct = Math.max(0, Math.min(100, (el.scrollLeft / maxScroll) * 100));
      if (journalProgressBarRef.current) {
        journalProgressBarRef.current.style.width = `${Math.max(minWidthPct, pct)}%`;
      }

      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
        const lastIdx = Math.max(0, railPosts.length - 1);
        setActiveSlideIdx((prev) => (prev === lastIdx ? prev : lastIdx));
        return;
      }

      const firstChild = el.children[0] as HTMLElement | undefined;
      const baseOffset = firstChild ? firstChild.offsetLeft : 0;
      const targetLeft = el.scrollLeft + baseOffset;
      let closestIdx = 0;
      let minDistance = Number.POSITIVE_INFINITY;
      for (let idx = 0; idx < el.children.length; idx++) {
        const child = el.children[idx] as HTMLElement;
        const dist = Math.abs(child.offsetLeft - targetLeft);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = idx;
        }
      }
      setActiveSlideIdx((prev) => (prev === closestIdx ? prev : closestIdx));
    });
  };

  const scrollToSlide = (targetIdx: number) => {
    const el = railRef.current;
    if (!el) return;
    const clampedIdx = Math.max(0, Math.min(railPosts.length - 1, targetIdx));
    const firstChild = el.children[0] as HTMLElement | undefined;
    const child = el.children[clampedIdx] as HTMLElement | undefined;
    if (child) {
      const baseOffset = firstChild ? firstChild.offsetLeft : 0;
      const targetLeft = clampedIdx === 0 ? 0 : Math.max(0, child.offsetLeft - baseOffset);
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      setActiveSlideIdx(clampedIdx);
    }
  };

  const scrollRailByDirection = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const nextIdx = activeSlideIdx + direction;
    if (nextIdx >= 0 && nextIdx < railPosts.length) {
      scrollToSlide(nextIdx);
      return;
    }
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleRailMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !railRef.current) return;
    const now = performance.now();
    dragStateRef.current = {
      active: true,
      startX: e.pageX - railRef.current.offsetLeft,
      scrollLeft: railRef.current.scrollLeft,
      lastX: e.pageX,
      lastTime: now,
      velocity: 0,
      moved: false,
    };
    setIsDraggingRail(true);
  };

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!dragStateRef.current.active || !railRef.current) return;
      const now = performance.now();
      const dt = Math.max(8, now - dragStateRef.current.lastTime);
      const dx = e.pageX - dragStateRef.current.lastX;
      dragStateRef.current.velocity = dx / dt;
      dragStateRef.current.lastX = e.pageX;
      dragStateRef.current.lastTime = now;

      const x = e.pageX - railRef.current.offsetLeft;
      const delta = x - dragStateRef.current.startX;
      if (Math.abs(delta) > 6) {
        dragStateRef.current.moved = true;
      }
      railRef.current.scrollLeft = dragStateRef.current.scrollLeft - delta;
    };

    const handleWindowMouseUp = () => {
      if (!dragStateRef.current.active) return;
      const { velocity, moved } = dragStateRef.current;
      dragStateRef.current.active = false;
      setIsDraggingRail(false);
      if (moved && railRef.current && Math.abs(velocity) > 0.15) {
        const momentumDistance = Math.max(-420, Math.min(420, -velocity * 240));
        railRef.current.scrollBy({ left: momentumDistance, behavior: 'smooth' });
      }
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 60);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      if (railRafRef.current !== null) {
        window.cancelAnimationFrame(railRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedPost) return;
    setReadProgress(0);
    setActiveReaderGalleryIdx(0);
    if (readerHeroRef.current) {
      readerHeroRef.current.style.transform = '';
    }
    if (readerScrollRef.current) {
      readerScrollRef.current.scrollTop = 0;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSelectPost(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (readerScrollRafRef.current !== null) {
        window.cancelAnimationFrame(readerScrollRafRef.current);
        readerScrollRafRef.current = null;
      }
    };
  }, [selectedPost, onSelectPost]);

  const handleReaderScroll = () => {
    if (readerScrollRafRef.current !== null) return;
    readerScrollRafRef.current = window.requestAnimationFrame(() => {
      readerScrollRafRef.current = null;
      const el = readerScrollRef.current;
      if (!el) return;
      if (readerHeroRef.current) {
        const parallax = Math.min(44, Math.round(el.scrollTop * 0.2));
        readerHeroRef.current.style.transform =
          parallax > 0 ? `translate3d(0, ${parallax}px, 0) scale(1.06)` : '';
      }
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) {
        setReadProgress((prev) => (prev === 100 ? prev : 100));
        return;
      }
      const nextPct = Math.min(100, Math.round((el.scrollTop / maxScroll) * 100));
      setReadProgress((prev) => (prev === nextPct ? prev : nextPct));
    });
  };

  const handleCopyShareLink = async (post: BlogPost) => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}#blog`;
      await navigator.clipboard.writeText(`${post.title} — ${shareUrl}`);
      setCopiedArticleId(post.id);
      setTimeout(() => setCopiedArticleId(null), 2000);
    } catch {
      // Clipboard access unavailable
    }
  };

  return (
    <>
      <section
        ref={sectionRef}
        id="blog"
        className="px-4 sm:px-6 lg:px-16 py-14 sm:py-28 border-t overflow-x-clip"
        style={{
          backgroundColor: themeColors.wine,
          backgroundImage: isLightHexColor(themeColors.wine)
            ? 'radial-gradient(ellipse 82% 62% at 24% 24%, rgba(255, 250, 245, 0.14) 0%, transparent 62%), linear-gradient(rgba(46, 32, 24, 0.14), rgba(46, 32, 24, 0.16))'
            : 'radial-gradient(ellipse 82% 62% at 24% 24%, rgba(238, 216, 201, 0.06) 0%, transparent 62%), linear-gradient(to bottom, rgba(28, 18, 13, 0.22) 0%, rgba(28, 18, 13, 0.18) 50%, rgba(28, 18, 13, 0.24) 100%)',
          color: themeColors.cream,
          borderColor: `${themeColors.cream}0d`,
        }}
      >
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <JournalSectionSkeleton themeColors={themeColors} />
          ) : (
            <>
          {/* Header + Category Filter Controls */}
          <div
            className={`mb-8 sm:mb-14 space-y-6 transition-all duration-700 ease-out ${
              sectionInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-6">
              <div>
                <h2
                  className="text-3xl sm:text-6xl font-extrabold uppercase tracking-tight leading-none text-balance"
                  style={{ color: themeColors.cream }}
                >
                  {sectionCopy.blogTitle}
                </h2>
              </div>
            </div>

            {categories.length > 2 && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b"
                style={{ borderColor: `${themeColors.cream}15` }}
                role="tablist"
                aria-label="Filter journal articles by category"
              >
                {categories.map((cat) => {
                  const isActive = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(cat)}
                      className="px-3.5 py-2.5 text-[11px] sm:text-xs uppercase tracking-widest font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px"
                      style={{
                        borderColor: isActive ? themeColors.blush : 'transparent',
                        color: isActive ? themeColors.blush : `${themeColors.cream}99`,
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {publishedPosts.length === 0 ? (
            <div
              className="border p-8 sm:p-12 text-center"
              style={{
                backgroundColor: `${themeColors.cardBg}40`,
                borderColor: `${themeColors.cream}15`,
              }}
            >
              <span
                className="text-xs uppercase tracking-[0.25em] font-semibold block mb-2"
                style={{ color: themeColors.blush }}
              >
                Journal Archive
              </span>
              <p className="text-sm sm:text-base" style={{ color: `${themeColors.cream}cc` }}>
                New studio articles are currently being prepared. Check back shortly.
              </p>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">
              {/* Top Horizontal Scroll Controls & Progress Indicator */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="text-[10px] sm:text-xs uppercase tracking-[0.22em] font-bold shrink-0"
                    style={{ color: themeColors.blush }}
                  >
                    {String(activeSlideIdx + 1).padStart(2, '0')} /{' '}
                    {String(railPosts.length).padStart(2, '0')} &bull; Swipe or Scroll Stories
                  </span>
                  <div
                    className="h-[2px] flex-1 max-w-xs overflow-hidden"
                    style={{ backgroundColor: `${themeColors.cream}18` }}
                  >
                    <div
                      ref={journalProgressBarRef}
                      className="h-full transition-[width] duration-150 ease-out"
                      style={{
                        width: `${100 / Math.max(1, railPosts.length)}%`,
                        backgroundColor: themeColors.blush,
                      }}
                    />
                  </div>
                </div>

                {railPosts.length > 1 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => scrollRailByDirection(-1)}
                      disabled={activeSlideIdx === 0}
                      aria-label="Scroll articles left"
                      className="p-2 sm:p-2.5 border transition-opacity hover:opacity-80 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                      style={{
                        backgroundColor: `${themeColors.cardBg}70`,
                        borderColor: `${themeColors.cream}20`,
                        color: themeColors.cream,
                      }}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollRailByDirection(1)}
                      disabled={activeSlideIdx >= railPosts.length - 1}
                      aria-label="Scroll articles right"
                      className="p-2 sm:p-2.5 border transition-opacity hover:opacity-80 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                      style={{
                        backgroundColor: `${themeColors.cardBg}70`,
                        borderColor: `${themeColors.cream}20`,
                        color: themeColors.cream,
                      }}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Unified Cross-Device Horizontal Journal Rail */}
              <div
                ref={railRef}
                onScroll={handleRailScroll}
                onMouseDown={handleRailMouseDown}
                onDragStart={(e) => e.preventDefault()}
                className={`-mx-4 px-4 sm:mx-0 sm:px-0 flex overflow-x-auto gap-4 sm:gap-6 lg:gap-7 pb-4 scrollbar-none touch-pan-x overscroll-x-contain overscroll-y-auto select-none ${
                  isDraggingRail ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {railPosts.map((post, idx) => {
                  const postPillar = resolvePostPillar(post);
                  const PostPillarIcon = postPillar.IconComponent;
                  const allPostPhotos = Array.from(
                    new Set([post.image, ...(post.additionalImages || [])].filter(Boolean))
                  );

                  return (
                    <article
                      key={post.id}
                      onMouseEnter={() => {
                        if (allPostPhotos.length > 1) {
                          setHoveredPostId(post.id);
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredPostId((curr) => (curr === post.id ? null : curr));
                      }}
                      onClick={() => {
                        if (dragStateRef.current.moved) return;
                        onSelectPost(post);
                      }}
                      className={`group shrink-0 snap-start flex flex-col justify-between rounded-[26px] border overflow-hidden p-3.5 sm:p-4 transition-[transform,opacity,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-white/55 cursor-pointer w-[82vw] sm:w-[390px] lg:w-[425px] ${
                        sectionInView
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-8'
                      }`}
                      style={{
                        backgroundColor: 'rgba(148, 112, 91, 0.72)',
                        backgroundImage: [
                          'linear-gradient(135deg, rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.08) 26%, transparent 52%)',
                          'linear-gradient(165deg, rgba(168, 130, 107, 0.72) 0%, rgba(139, 104, 83, 0.78) 55%, rgba(118, 86, 68, 0.84) 100%)',
                        ].join(', '),
                        backdropFilter: 'blur(26px) saturate(145%)',
                        WebkitBackdropFilter: 'blur(26px) saturate(145%)',
                        borderColor: post.featured
                          ? 'rgba(255, 255, 255, 0.42)'
                          : 'rgba(255, 255, 255, 0.28)',
                        boxShadow: [
                          '0 20px 46px -14px rgba(32, 20, 14, 0.38)',
                          '0 4px 14px -4px rgba(32, 20, 14, 0.20)',
                          'inset 0 1.5px 0 rgba(255, 255, 255, 0.55)',
                          'inset 1px 0 0 rgba(255, 255, 255, 0.24)',
                          'inset 0 -1px 0 rgba(48, 32, 24, 0.18)',
                        ].join(', '),
                        color: '#ffffff',
                        transitionDelay: `${Math.min(idx * 80, 320)}ms`,
                      }}
                    >
                      <div>
                        <div className="relative h-56 sm:h-68 rounded-[18px] overflow-hidden ring-1 ring-inset ring-white/30 bg-[#7a5b49]">
                          <JournalCardMedia
                            photos={allPostPhotos}
                            title={post.title}
                            themeColors={themeColors}
                            imageStyle={post.imageStyle}
                            isHovered={hoveredPostId === post.id}
                          />
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                'linear-gradient(to bottom, rgba(255, 255, 255, 0.16) 0%, transparent 22%), linear-gradient(to top, rgba(48, 32, 24, 0.34) 0%, transparent 48%)',
                            }}
                          />
                          {postPillar.hasPillarOrIcon && (
                            <div
                              className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full backdrop-blur-xl border"
                              style={{
                                backgroundColor: 'rgba(74, 52, 40, 0.48)',
                                borderColor: 'rgba(255, 255, 255, 0.35)',
                                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.38), 0 4px 12px rgba(30, 20, 15, 0.16)',
                              }}
                            >
                              <PostPillarIcon
                                size={12}
                                style={{ color: '#ffffff' }}
                              />
                              <span className="text-[10px] uppercase tracking-[0.14em] font-semibold text-white">
                                {post.featured ? `Featured · ${postPillar.pillarBadgeLabel}` : postPillar.pillarBadgeLabel}
                              </span>
                            </div>
                          )}
                          {allPostPhotos.length > 1 && (
                            <div
                              className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-xl border text-white"
                              style={{
                                backgroundColor: 'rgba(74, 52, 40, 0.48)',
                                borderColor: 'rgba(255, 255, 255, 0.35)',
                                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.38), 0 4px 12px rgba(30, 20, 15, 0.16)',
                              }}
                            >
                              <ImageIcon size={11} className="text-white" />
                              <span className="text-[10px] tracking-wide font-semibold">
                                {allPostPhotos.length}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="px-2 sm:px-2.5 pt-4">
                          {postPillar.hasPillarOrIcon ? (
                            <div className="flex items-center gap-2 text-[11px] font-medium text-white/85 mb-2 min-w-0">
                              <span className="w-5 h-5 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                                <PostPillarIcon size={11} style={{ color: '#ffffff' }} />
                              </span>
                              <span className="truncate tracking-wide">
                                {postPillar.pillarBadgeLabel} &middot; {postPillar.meaningText}
                              </span>
                            </div>
                          ) : (
                            <div className="text-[11px] font-medium tracking-wide text-white/80 mb-2">
                              {post.category}
                            </div>
                          )}

                          <h3 className="text-lg sm:text-[21px] font-semibold tracking-[-0.02em] mb-1.5 leading-[1.25] text-balance text-white">
                            {post.title}
                          </h3>

                          {post.subtitle && (
                            <p className="text-[12.5px] sm:text-[13px] mb-2 text-white/88 font-normal leading-snug">
                              {post.subtitle}
                            </p>
                          )}

                          <p className="text-[13px] sm:text-[13.5px] leading-[1.58] text-white/90 line-clamp-3 font-normal">
                            {post.excerpt}
                          </p>
                        </div>
                      </div>

                      <div className="mx-2 sm:mx-2.5 mt-5 pt-3.5 pb-1 border-t border-white/18 flex items-center justify-between gap-3">
                        <span className="text-[11.5px] font-medium truncate text-white/75">
                          {post.author?.trim() || 'ULTRA'}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-white border border-white/35 backdrop-blur-md transition-all duration-300 group-hover:bg-white/25 group-hover:border-white/55 whitespace-nowrap shrink-0"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0.12) 100%)',
                            boxShadow:
                              'inset 0 1px 0 rgba(255, 255, 255, 0.48), 0 4px 12px rgba(48, 32, 24, 0.16)',
                          }}
                        >
                          <BookOpen size={12} />
                          <span>Read Story</span>
                          <ArrowUpRight size={13} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Clickable Horizontal Slide Dots */}
              {railPosts.length > 1 && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  {railPosts.map((p, dotIdx) => {
                    const isActive = dotIdx === activeSlideIdx;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => scrollToSlide(dotIdx)}
                        aria-label={`Jump to story ${dotIdx + 1}: ${p.title}`}
                        className="h-2 transition-all cursor-pointer rounded-full"
                        style={{
                          width: isActive ? '24px' : '8px',
                          backgroundColor: isActive ? themeColors.blush : `${themeColors.cream}35`,
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </section>

      {/* CUSTOMER JOURNAL ARTICLE READER MODAL (with Scroll-Linked Parallax & Photo Story Strip) */}
      {selectedPost && (() => {
        const readerPhotos = Array.from(
          new Set([selectedPost.image, ...(selectedPost.additionalImages || [])].filter(Boolean))
        );
        const safeGalleryIdx = Math.min(
          activeReaderGalleryIdx,
          Math.max(0, readerPhotos.length - 1)
        );

        const scrollGalleryPhoto = (dir: -1 | 1) => {
          const nextIdx = (safeGalleryIdx + dir + readerPhotos.length) % readerPhotos.length;
          setActiveReaderGalleryIdx(nextIdx);
          if (readerGalleryRailRef.current) {
            const child = readerGalleryRailRef.current.children[nextIdx] as HTMLElement | undefined;
            child?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          }
        };

        return (
          <div
            onClick={() => onSelectPost(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/80 backdrop-blur-md"
          >
            <article
              ref={readerScrollRef}
              onScroll={handleReaderScroll}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-none sm:rounded-2xl shadow-2xl border"
              style={{
                backgroundColor: themeColors.wine,
                color: themeColors.cream,
                borderColor: `${themeColors.cream}20`,
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {/* Sticky Reading Progress & Top Action Bar */}
              <div
                className="sticky top-0 z-30 backdrop-blur-md border-b"
                style={{
                  backgroundColor: `${themeColors.wine}ee`,
                  borderColor: `${themeColors.cream}15`,
                }}
              >
                <div className="h-1 w-full bg-black/25">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${readProgress}%`,
                      backgroundColor: themeColors.blush,
                    }}
                  />
                </div>
                <div className="px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-semibold truncate"
                      style={{ color: themeColors.blush }}
                    >
                      {selectedPost.category} &middot;{' '}
                      {selectedPost.readTime?.trim() ||
                        calculateReadTime(selectedPost.content, selectedPost.excerpt)}
                    </span>
                    <span
                      className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 border shrink-0"
                      style={{
                        borderColor: `${themeColors.blush}35`,
                        color: themeColors.cream,
                      }}
                    >
                      {readProgress}% Read
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(selectedPost)}
                      className="px-3 py-1.5 rounded-full border text-[10px] sm:text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
                      style={{
                        borderColor: `${themeColors.cream}25`,
                        color: themeColors.cream,
                      }}
                    >
                      {copiedArticleId === selectedPost.id ? (
                        <>
                          <Check size={13} className="text-[#25D366]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 size={13} />
                          <span>Share</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPost(null)}
                      aria-label="Close article"
                      className="p-2 rounded-full bg-black/40 text-white hover:bg-black/65 cursor-pointer border border-white/15"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              </div>

              {selectedPost.image?.trim() && (
                <div
                  className="relative h-60 sm:h-88 w-full bg-black overflow-hidden border-b"
                  style={{ borderColor: `${themeColors.cream}15` }}
                >
                  <div ref={readerHeroRef} className="w-full h-full will-change-transform">
                    <ArticleCoverImage
                      src={readerPhotos[safeGalleryIdx] || selectedPost.image}
                      alt={selectedPost.title}
                      themeColors={themeColors}
                      imageStyle={selectedPost.imageStyle}
                      className="w-full h-full object-[center_22%]"
                    />
                  </div>
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `linear-gradient(to top, ${themeColors.wine}ee, transparent 60%)`,
                    }}
                  />
                </div>
              )}

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5">
                {/* Tight Header: Metadata + Pillar Tag + Title + Subtitle */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium tracking-wide"
                      style={{ color: `${themeColors.cream}b8` }}
                    >
                      <span className="font-semibold" style={{ color: themeColors.blush }}>
                        {selectedPost.category}
                      </span>
                      {selectedPost.date && (
                        <>
                          <span aria-hidden="true">&middot;</span>
                          <span>{selectedPost.date}</span>
                        </>
                      )}
                      <span aria-hidden="true">&middot;</span>
                      <span>By {selectedPost.author?.trim() || 'ULTRA'}</span>
                    </div>

                    {(() => {
                      const readerPillar = resolvePostPillar(selectedPost);
                      if (!readerPillar.hasPillarOrIcon) return null;
                      const ReaderPillarIcon = readerPillar.IconComponent;
                      return (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold tracking-wide"
                          style={{
                            backgroundColor: `${themeColors.wellnessBg}70`,
                            borderColor: `${themeColors.wellnessIcon}35`,
                            color: themeColors.wellnessIcon,
                          }}
                          title={readerPillar.meaningText}
                        >
                          <ReaderPillarIcon size={12} />
                          <span>
                            {readerPillar.pillarBadgeLabel} &middot; {readerPillar.meaningText}
                          </span>
                        </span>
                      );
                    })()}
                  </div>

                  <h2 className="text-xl sm:text-3xl font-semibold tracking-[-0.02em] leading-[1.2] text-balance">
                    {selectedPost.title}
                  </h2>

                  {selectedPost.subtitle && (
                    <p
                      className="text-sm sm:text-[15px] leading-snug font-normal"
                      style={{ color: `${themeColors.cream}cc` }}
                    >
                      {selectedPost.subtitle}
                    </p>
                  )}
                </div>

                {/* Compact Photo Strip for multi-image stories */}
                {readerPhotos.length > 1 && (
                  <div
                    className="rounded-2xl p-2.5 sm:p-3 border space-y-2"
                    style={{
                      backgroundColor: `${themeColors.cardBg}30`,
                      borderColor: `${themeColors.cream}16`,
                    }}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className="text-[10.5px] uppercase tracking-[0.16em] font-semibold flex items-center gap-1.5"
                        style={{ color: themeColors.blush }}
                      >
                        <ImageIcon size={12} />
                        <span>
                          Story Gallery ({safeGalleryIdx + 1}/{readerPhotos.length})
                        </span>
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => scrollGalleryPhoto(-1)}
                          aria-label="Previous essay photo"
                          className="w-7 h-7 rounded-full border flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
                          style={{
                            borderColor: `${themeColors.cream}20`,
                            color: themeColors.cream,
                          }}
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollGalleryPhoto(1)}
                          aria-label="Next essay photo"
                          className="w-7 h-7 rounded-full border flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
                          style={{
                            borderColor: `${themeColors.cream}20`,
                            color: themeColors.cream,
                          }}
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={readerGalleryRailRef}
                      className="flex overflow-x-auto gap-2 pb-0.5 scrollbar-none snap-x snap-proximity smooth-scroll-x"
                      style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                      {readerPhotos.map((imgUrl, pIdx) => {
                        const isSelected = pIdx === safeGalleryIdx;
                        return (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setActiveReaderGalleryIdx(pIdx)}
                            className={`relative w-24 sm:w-28 h-20 sm:h-24 shrink-0 snap-center rounded-xl overflow-hidden border bg-black/40 transition-all cursor-pointer ${
                              isSelected
                                ? 'ring-2 ring-white/80 opacity-100'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                            style={{
                              borderColor: isSelected
                                ? themeColors.blush
                                : `${themeColors.cream}18`,
                            }}
                          >
                            <SkeletonImage
                              src={imgUrl}
                              alt={`${selectedPost.title} plate ${pIdx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 backdrop-blur-sm text-[9px] font-semibold text-white">
                              {String(pIdx + 1).padStart(2, '0')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Compact Studio Key Takeaways */}
                {selectedPost.takeaways && selectedPost.takeaways.length > 0 && (
                  <div
                    className="rounded-2xl px-4 py-3.5 border space-y-2"
                    style={{
                      backgroundColor: `${themeColors.cardBg}38`,
                      borderColor: `${themeColors.cream}16`,
                    }}
                  >
                    <span
                      className="block text-[10.5px] uppercase tracking-[0.18em] font-semibold"
                      style={{ color: themeColors.blush }}
                    >
                      Key Takeaways
                    </span>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                      {selectedPost.takeaways.map((point, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs leading-snug"
                          style={{ color: `${themeColors.cream}eb` }}
                        >
                          <CheckCircle2
                            size={13}
                            className="shrink-0 mt-0.5"
                            style={{ color: themeColors.blush }}
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Clean Article Body */}
                <div
                  className="border-t pt-4"
                  style={{ borderColor: `${themeColors.cream}14` }}
                >
                  <ArticleBodyRenderer
                    content={selectedPost.content || selectedPost.excerpt}
                    themeColors={themeColors}
                  />
                </div>

                {/* Compact Article Footer & Next/Prev Navigation */}
                <div
                  className="pt-4 border-t space-y-3"
                  style={{ borderColor: `${themeColors.cream}14` }}
                >
                  {(prevPost || nextPost) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {prevPost ? (
                        <button
                          type="button"
                          onClick={() => onSelectPost(prevPost)}
                          className="rounded-xl px-3.5 py-2.5 border text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
                          style={{
                            backgroundColor: `${themeColors.cardBg}28`,
                            borderColor: `${themeColors.cream}14`,
                          }}
                        >
                          <span
                            className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold mb-0.5"
                            style={{ color: themeColors.blush }}
                          >
                            <ArrowLeft size={11} />
                            Previous
                          </span>
                          <span className="text-xs font-semibold line-clamp-1 block">
                            {prevPost.title}
                          </span>
                        </button>
                      ) : (
                        <div className="hidden sm:block" />
                      )}

                      {nextPost && (
                        <button
                          type="button"
                          onClick={() => onSelectPost(nextPost)}
                          className="rounded-xl px-3.5 py-2.5 border text-left sm:text-right hover:bg-white/[0.06] transition-colors cursor-pointer"
                          style={{
                            backgroundColor: `${themeColors.cardBg}28`,
                            borderColor: `${themeColors.cream}14`,
                          }}
                        >
                          <span
                            className="flex items-center sm:justify-end gap-1 text-[10px] uppercase tracking-wider font-semibold mb-0.5"
                            style={{ color: themeColors.blush }}
                          >
                            Next
                            <ArrowRight size={11} />
                          </span>
                          <span className="text-xs font-semibold line-clamp-1 block">
                            {nextPost.title}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onSelectPost(null)}
                      className="w-full sm:w-auto px-5 py-2 rounded-full border text-[11px] font-semibold uppercase tracking-wider hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      style={{ borderColor: `${themeColors.cream}28`, color: themeColors.cream }}
                    >
                      Close Article
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </div>
        );
      })()}
    </>
  );
}
