import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  Mail,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Sparkles,
  MapPin,
  Settings,
  Image as ImageIcon,
  FileText,
  Palette,
  Plus,
  Minus,
  Trash2,
  Sliders,
  BookOpen,
  RotateCcw,
  CheckCircle2,
  Upload,
  ShoppingBag,
  Save,
  Eraser,
  Cloud,
  LogIn,
  LogOut,
  AlertCircle,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { doc, collection, onSnapshot } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  db,
  ADMIN_EMAIL,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAdminAuth,
  resolveHeroMediaFromMap,
  resolveProductsMediaFromMap,
  resolveBlogMediaFromMap,
  resolveGalleryMediaFromMap,
  processImageFileForUpload,
  saveStudioConfigToFirebase,
  saveBlogPostsToFirebase,
  saveGalleryItemsToFirebase,
  saveUltraProductsToFirebase,
  saveBookingToFirebase,
  formatFirebaseError,
  type FormattedFirebaseError,
} from './AppletFirebase';
import {
  DEFAULT_SECTION_COPY,
  DEFAULT_STUDIO_FORMAT,
  WELLNESS_PILLARS,
  buildUltraWhatsAppOrderUrl,
  formatUltraPrice,
  getImageStyleProps,
  getThemeGlassStyle,
  hexToRgba,
  isLightHexColor,
  migrateHeroConfig,
  migrateLegacyBlogPosts,
  migrateLegacyGalleryItems,
  migrateSectionCopy,
  migrateThemeColors,
  migrateUltraProducts,
  normalizeUltraProductPrice,
  resolveImageBgColor,
  STUDIO_CLAY_PALETTE_VERSION,
  BG_IMAGE_URL,
  REFERENCE_IMAGE_PATH,
  type BlogPost,
  type GalleryFilterMode,
  type GalleryItem,
  type HeroConfig,
  type SectionCopyConfig,
  type StudioFormatSnapshot,
  type TextAnimStyle,
  type ThemeColors,
  type UltraProduct,
  type WellnessPillarMeta,
} from './studioFormat';
import { JournalSection } from './components/JournalSection';
import { BlogAdminEditor } from './components/BlogAdminEditor';
import {
  findLinkedPostForPillar,
  getPillarIconComponent,
  resolvePostPillar,
} from './components/PillarIcons';
import { BackgroundRemoverModal } from './components/BackgroundRemoverModal';
import { ImageStyleControls } from './components/ImageStyleControls';
import {
  GallerySectionSkeleton,
  SkeletonBox,
  SkeletonImage,
  UltraCollectionSkeleton,
  WellnessSectionSkeleton,
} from './components/Skeleton';

const LOCAL_FORMAT_STORAGE_KEY = 'hot_core_studio_format_v1';

function readStoredFormat(): Partial<StudioFormatSnapshot> {
  try {
    const raw = localStorage.getItem(LOCAL_FORMAT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<StudioFormatSnapshot>) : {};
  } catch {
    return {};
  }
}

function writeStoredFormat(patch: Partial<StudioFormatSnapshot>) {
  try {
    const existing = readStoredFormat();
    localStorage.setItem(LOCAL_FORMAT_STORAGE_KEY, JSON.stringify({ ...existing, ...patch }));
  } catch {
    try {
      localStorage.removeItem(LOCAL_FORMAT_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
}

const NAV_LINKS = [
  { label: 'Wellness', href: '#transformations' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Journal', href: '#blog' },
  { label: 'Collection', href: '#ultra-collection' },
] as const;
const SOCIAL_LINKS = ['Instagram', 'TikTok', 'YouTube'] as const;

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.29-1.65a11.87 11.87 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.84 9.84 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.89-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88Zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

export default function App() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState('Reformer 1:1 Elite Container');
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(1);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    date: '2026-11-18',
    time: '10:00 AM',
    goals: '',
  });
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Wellness Journey Node Detail Modal State
  const [selectedNode, setSelectedNode] = useState<WellnessPillarMeta | null>(null);

  // Active App Configuration (Hydrated from localStorage fallback / DEFAULT_STUDIO_FORMAT, then synced from Firebase)
  const [initialCache] = useState<Partial<StudioFormatSnapshot>>(() => readStoredFormat());
  const [isCloudHydrating, setIsCloudHydrating] = useState<boolean>(
    () => Object.keys(initialCache).length === 0
  );
  const [heroConfig, setHeroConfig] = useState<HeroConfig>(
    () => migrateHeroConfig(initialCache.heroConfig)
  );
  const [sectionCopy, setSectionCopy] = useState<SectionCopyConfig>(
    () => migrateSectionCopy(initialCache.sectionCopy)
  );
  const [qualifierBullets, setQualifierBullets] = useState<string[]>(
    initialCache.qualifierBullets || DEFAULT_STUDIO_FORMAT.qualifierBullets
  );
  const [themeColors, setThemeColors] = useState<ThemeColors>(
    () => migrateThemeColors(initialCache.themeColors)
  );

  const [ultraProducts, setUltraProducts] = useState<UltraProduct[]>(
    () => migrateUltraProducts(initialCache.ultraProducts)
  );
  const [selectedProduct, setSelectedProduct] = useState<UltraProduct | null>(null);
  const [activeProductImageIdx, setActiveProductImageIdx] = useState(0);
  const [productQty, setProductQty] = useState(1);
  const [isProductCheckoutStep, setIsProductCheckoutStep] = useState(false);
  const [checkoutCustomer, setCheckoutCustomer] = useState({ name: '', contact: '', note: '' });
  const [isProductOrderConfirmed, setIsProductOrderConfirmed] = useState(false);
  const handledInitialProductParamRef = useRef(false);

  const closeProductModal = () => {
    setSelectedProduct(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('product')) {
        url.searchParams.delete('product');
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }
  };

  // Ultra Collection Horizontal Rail State & Handlers
  const ultraSectionRef = useRef<HTMLElement | null>(null);
  const [ultraSectionInView, setUltraSectionInView] = useState(true);
  const ultraRailRef = useRef<HTMLDivElement | null>(null);
  const ultraProgressBarRef = useRef<HTMLDivElement | null>(null);
  const ultraRailRafRef = useRef<number | null>(null);
  const [activeUltraSlideIdx, setActiveUltraSlideIdx] = useState(0);
  const [isDraggingUltraRail, setIsDraggingUltraRail] = useState(false);
  const ultraDragStateRef = useRef<{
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

  const handleUltraRailScroll = () => {
    if (ultraRailRafRef.current !== null) return;
    ultraRailRafRef.current = window.requestAnimationFrame(() => {
      ultraRailRafRef.current = null;
      const el = ultraRailRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      const minWidthPct = 100 / Math.max(1, ultraProducts.length);
      if (maxScroll <= 0) {
        if (ultraProgressBarRef.current) {
          ultraProgressBarRef.current.style.width = `${minWidthPct}%`;
        }
        setActiveUltraSlideIdx((prev) => (prev === 0 ? prev : 0));
        return;
      }
      const pct = Math.max(0, Math.min(100, (el.scrollLeft / maxScroll) * 100));
      if (ultraProgressBarRef.current) {
        ultraProgressBarRef.current.style.width = `${Math.max(minWidthPct, pct)}%`;
      }

      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
        const lastIdx = Math.max(0, ultraProducts.length - 1);
        setActiveUltraSlideIdx((prev) => (prev === lastIdx ? prev : lastIdx));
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
      setActiveUltraSlideIdx((prev) => (prev === closestIdx ? prev : closestIdx));
    });
  };

  const scrollToUltraSlide = (targetIdx: number) => {
    const el = ultraRailRef.current;
    if (!el) return;
    const clampedIdx = Math.max(0, Math.min(ultraProducts.length - 1, targetIdx));
    const firstChild = el.children[0] as HTMLElement | undefined;
    const child = el.children[clampedIdx] as HTMLElement | undefined;
    if (child) {
      const baseOffset = firstChild ? firstChild.offsetLeft : 0;
      const targetLeft = clampedIdx === 0 ? 0 : Math.max(0, child.offsetLeft - baseOffset);
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      setActiveUltraSlideIdx(clampedIdx);
    }
  };

  const scrollUltraRailByDirection = (direction: -1 | 1) => {
    const el = ultraRailRef.current;
    if (!el) return;
    const nextIdx = activeUltraSlideIdx + direction;
    if (nextIdx >= 0 && nextIdx < ultraProducts.length) {
      scrollToUltraSlide(nextIdx);
      return;
    }
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleUltraRailMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !ultraRailRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) return;
    const now = performance.now();
    ultraDragStateRef.current = {
      active: true,
      startX: e.pageX - ultraRailRef.current.offsetLeft,
      scrollLeft: ultraRailRef.current.scrollLeft,
      lastX: e.pageX,
      lastTime: now,
      velocity: 0,
      moved: false,
    };
    setIsDraggingUltraRail(true);
  };

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!ultraDragStateRef.current.active || !ultraRailRef.current) return;
      const now = performance.now();
      const dt = Math.max(8, now - ultraDragStateRef.current.lastTime);
      const dx = e.pageX - ultraDragStateRef.current.lastX;
      ultraDragStateRef.current.velocity = dx / dt;
      ultraDragStateRef.current.lastX = e.pageX;
      ultraDragStateRef.current.lastTime = now;

      const x = e.pageX - ultraRailRef.current.offsetLeft;
      const delta = x - ultraDragStateRef.current.startX;
      if (Math.abs(delta) > 6) {
        ultraDragStateRef.current.moved = true;
      }
      ultraRailRef.current.scrollLeft = ultraDragStateRef.current.scrollLeft - delta;
    };

    const handleWindowMouseUp = () => {
      if (!ultraDragStateRef.current.active) return;
      const { velocity, moved } = ultraDragStateRef.current;
      ultraDragStateRef.current.active = false;
      setIsDraggingUltraRail(false);
      if (moved && ultraRailRef.current && Math.abs(velocity) > 0.15) {
        const momentumDistance = Math.max(-420, Math.min(420, -velocity * 240));
        ultraRailRef.current.scrollBy({ left: momentumDistance, behavior: 'smooth' });
      }
      window.setTimeout(() => {
        ultraDragStateRef.current.moved = false;
      }, 60);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      if (ultraRailRafRef.current !== null) {
        window.cancelAnimationFrame(ultraRailRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const node = ultraSectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setUltraSectionInView(true);
      return;
    }
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      setUltraSectionInView(true);
      return;
    }
    setUltraSectionInView(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setUltraSectionInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06 }
    );
    observer.observe(node);
    const safetyTimer = window.setTimeout(() => setUltraSectionInView(true), 1200);
    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [isCloudHydrating]);

  const [galleryFilter, setGalleryFilter] = useState<GalleryFilterMode>(
    initialCache.galleryFilter || DEFAULT_STUDIO_FORMAT.galleryFilter
  );
  const [textAnimStyle, setTextAnimStyle] = useState<TextAnimStyle>(
    initialCache.textAnimStyle || DEFAULT_STUDIO_FORMAT.textAnimStyle
  );

  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(
    () => migrateLegacyGalleryItems(initialCache.galleryItems)
  );

  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(
    () => migrateLegacyBlogPosts(initialCache.blogPosts)
  );
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);

  // Admin Auth & Cloud Sync States
  const [adminUser, setAdminUser] = useState<FirebaseUser | null>(null);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);

  // Admin Modal & Staging Draft States
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'hero' | 'copy' | 'blog' | 'gallery' | 'products' | 'colors'>('hero');
  const [saveToast, setSaveToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [authErrorDetail, setAuthErrorDetail] = useState<FormattedFirebaseError | null>(null);
  const [showHeroAdvanced, setShowHeroAdvanced] = useState(false);
  const [expandedGalleryId, setExpandedGalleryId] = useState<number | null>(null);
  const [expandedProductId, setExpandedProductId] = useState<number | null>(null);
  const [adminViewport, setAdminViewport] = useState<{
    height: number;
    offsetTop: number;
    keyboardOpen: boolean;
  } | null>(null);
  const adminBodyRef = useRef<HTMLDivElement | null>(null);
  const [bgRemoverTarget, setBgRemoverTarget] = useState<{
    image: string;
    label: string;
    onApply: (url: string) => void;
  } | null>(null);

  // Refs to keep raw media references & loaded /studioMedia slots synchronized regardless of snapshot order
  const rawHeroConfigRef = useRef<HeroConfig>(heroConfig);
  const rawConfigSettingsRef = useRef<Record<string, unknown> | null>(null);
  const rawProductsRef = useRef<UltraProduct[]>(ultraProducts);
  const rawBlogPostsRef = useRef<BlogPost[]>(blogPosts);
  const rawGalleryItemsRef = useRef<GalleryItem[]>(galleryItems);
  const studioMediaMapRef = useRef<Record<string, string>>({});

  // Draft States (modified locally inside Admin Studio prior to pressing SAVE)
  const [draftHeroConfig, setDraftHeroConfig] = useState(heroConfig);
  const [draftSectionCopy, setDraftSectionCopy] = useState(sectionCopy);
  const [draftQualifierBullets, setDraftQualifierBullets] = useState(qualifierBullets);
  const [draftThemeColors, setDraftThemeColors] = useState(themeColors);
  const [draftBlogPosts, setDraftBlogPosts] = useState(blogPosts);
  const [draftGalleryItems, setDraftGalleryItems] = useState(galleryItems);
  const [draftUltraProducts, setDraftUltraProducts] = useState(ultraProducts);
  const [draftGalleryFilter, setDraftGalleryFilter] = useState(galleryFilter);
  const [draftTextAnimStyle, setDraftTextAnimStyle] = useState(textAnimStyle);

  const showToast = (type: 'success' | 'error', message: string, durationMs = 3600) => {
    setSaveToast({ type, message });
    window.setTimeout(() => {
      setSaveToast((curr) => (curr?.message === message ? null : curr));
    }, durationMs);
  };

  // Admin Password Protection State ('ultra1234')
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Sync draft states when opening Admin Studio
  const handleOpenAdmin = () => {
    setDraftHeroConfig({ ...DEFAULT_STUDIO_FORMAT.heroConfig, ...heroConfig });
    setDraftSectionCopy({ ...DEFAULT_SECTION_COPY, ...sectionCopy });
    setDraftQualifierBullets([...qualifierBullets]);
    setDraftThemeColors({ ...themeColors });
    setDraftBlogPosts(JSON.parse(JSON.stringify(blogPosts)));
    setDraftGalleryItems(JSON.parse(JSON.stringify(galleryItems)));
    setDraftUltraProducts(JSON.parse(JSON.stringify(ultraProducts)));
    setDraftGalleryFilter(galleryFilter);
    setDraftTextAnimStyle(textAnimStyle);
    setIsAdminOpen(true);
  };

  const handleAdminAccessClick = () => {
    if (isAdminUnlocked) {
      handleOpenAdmin();
    } else {
      setAdminPasswordInput('');
      setPasswordError('');
      setIsPasswordModalOpen(true);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPasswordInput === 'ultra1234') {
      setIsAdminUnlocked(true);
      setIsPasswordModalOpen(false);
      setPasswordError('');
      handleOpenAdmin();
      showToast('success', 'Admin Studio unlocked');
    } else {
      setPasswordError('Incorrect password. Please try again.');
    }
  };

  // Subscribe to Firebase Admin Authentication State
  useEffect(() => {
    return subscribeAdminAuth(({ user, isAdmin }) => {
      setAdminUser(user);
      setIsAdminVerified(isAdmin);
    });
  }, []);

  // Firebase Real-time Synchronization Listeners (live across all devices, falling back cleanly to code defaults if DB is empty)
  useEffect(() => {
    const settledStreams = new Set<string>();
    const markStreamSettled = (streamName: string) => {
      settledStreams.add(streamName);
      if (settledStreams.size >= 4 || (settledStreams.has('config') && settledStreams.size >= 3)) {
        setIsCloudHydrating(false);
      }
    };
    const hydrationTimeout = window.setTimeout(() => {
      setIsCloudHydrating(false);
    }, 250);

    // 1. Studio Media Slots Listener (/studioMedia/{slotId})
    const unsubMedia = onSnapshot(
      collection(db, 'studioMedia'),
      (snapshot) => {
        const nextMediaMap: Record<string, string> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as { id?: string; dataUrl?: string };
          if (typeof data?.dataUrl === 'string') {
            nextMediaMap[docSnap.id] = data.dataUrl;
          }
        });
        studioMediaMapRef.current = nextMediaMap;

        const resolvedHero = resolveHeroMediaFromMap(rawHeroConfigRef.current, nextMediaMap);
        setHeroConfig(resolvedHero);

        const resolvedProducts = migrateUltraProducts(
          resolveProductsMediaFromMap(rawProductsRef.current, nextMediaMap)
        );
        setUltraProducts(resolvedProducts);

        const resolvedBlog = migrateLegacyBlogPosts(
          resolveBlogMediaFromMap(rawBlogPostsRef.current, nextMediaMap)
        );
        setBlogPosts(resolvedBlog);

        const resolvedGallery = migrateLegacyGalleryItems(
          resolveGalleryMediaFromMap(rawGalleryItemsRef.current, nextMediaMap)
        );
        setGalleryItems(resolvedGallery);

        writeStoredFormat({
          heroConfig: resolvedHero,
          ultraProducts: resolvedProducts,
          blogPosts: resolvedBlog,
          galleryItems: resolvedGallery,
        });
        markStreamSettled('media');
      },
      (err) => {
        console.warn('Firebase studioMedia subscription notice:', err);
        markStreamSettled('media');
      }
    );

    // 2. Config Settings Listener (/config/settings)
    const unsubConfig = onSnapshot(
      doc(db, 'config', 'settings'),
      (snapshot) => {
        markStreamSettled('config');
        if (!snapshot.exists()) return;
        const data = snapshot.data();
        rawConfigSettingsRef.current = data as Record<string, unknown>;
        const cachePatch: Partial<StudioFormatSnapshot> = {};

        if (data.heroConfig) {
          const mergedRawHero = migrateHeroConfig(data.heroConfig);
          rawHeroConfigRef.current = mergedRawHero;
          const resolvedHero = resolveHeroMediaFromMap(mergedRawHero, studioMediaMapRef.current);
          setHeroConfig(resolvedHero);
          cachePatch.heroConfig = resolvedHero;
        }
        if (data.sectionCopy) {
          const mergedCopy = migrateSectionCopy(data.sectionCopy);
          setSectionCopy(mergedCopy);
          cachePatch.sectionCopy = mergedCopy;
        }
        if (Array.isArray(data.qualifierBullets)) {
          setQualifierBullets(data.qualifierBullets);
          cachePatch.qualifierBullets = data.qualifierBullets;
        }
        if (data.themeColors) {
          const migratedColors = migrateThemeColors(data.themeColors);
          setThemeColors(migratedColors);
          cachePatch.themeColors = migratedColors;
        }
        if (data.galleryFilter) {
          setGalleryFilter(data.galleryFilter);
          cachePatch.galleryFilter = data.galleryFilter;
        }
        if (data.textAnimStyle) {
          setTextAnimStyle(data.textAnimStyle);
          cachePatch.textAnimStyle = data.textAnimStyle;
        }

        if (Object.keys(cachePatch).length > 0) {
          writeStoredFormat(cachePatch);
        }
      },
      (err) => {
        console.warn('Firebase config subscription notice:', err);
        markStreamSettled('config');
      }
    );

    // 3. Blog Posts Listener (/blogPosts)
    const unsubBlog = onSnapshot(
      collection(db, 'blogPosts'),
      (snapshot) => {
        markStreamSettled('blog');
        if (snapshot.empty) return;
        const rawItems = snapshot.docs.map((docItem) => docItem.data() as BlogPost);
        rawItems.sort((a, b) => a.id - b.id);
        rawBlogPostsRef.current = rawItems;
        const resolvedPosts = migrateLegacyBlogPosts(
          resolveBlogMediaFromMap(rawItems, studioMediaMapRef.current)
        );
        setBlogPosts(resolvedPosts);
        writeStoredFormat({ blogPosts: resolvedPosts });
      },
      (err) => {
        console.warn('Firebase blogPosts subscription notice:', err);
        markStreamSettled('blog');
      }
    );

    // 4. Gallery Items Listener (/galleryItems)
    const unsubGallery = onSnapshot(
      collection(db, 'galleryItems'),
      (snapshot) => {
        markStreamSettled('gallery');
        if (snapshot.empty) return;
        const rawItems = snapshot.docs.map((docItem) => docItem.data() as GalleryItem);
        rawItems.sort((a, b) => a.id - b.id);
        rawGalleryItemsRef.current = rawItems;
        const resolvedItems = migrateLegacyGalleryItems(
          resolveGalleryMediaFromMap(rawItems, studioMediaMapRef.current)
        );
        setGalleryItems(resolvedItems);
        writeStoredFormat({ galleryItems: resolvedItems });
      },
      (err) => {
        console.warn('Firebase galleryItems subscription notice:', err);
        markStreamSettled('gallery');
      }
    );

    // 5. Ultra Products Listener (/ultraProducts)
    const unsubProducts = onSnapshot(
      collection(db, 'ultraProducts'),
      (snapshot) => {
        markStreamSettled('products');
        if (snapshot.empty) return;
        const rawItems = snapshot.docs.map((docItem) => docItem.data() as UltraProduct);
        rawItems.sort((a, b) => a.id - b.id);
        rawProductsRef.current = rawItems;
        const items = migrateUltraProducts(
          resolveProductsMediaFromMap(rawItems, studioMediaMapRef.current)
        );
        setUltraProducts(items);
        writeStoredFormat({ ultraProducts: items });
      },
      (err) => {
        console.warn('Firebase ultraProducts subscription notice:', err);
        markStreamSettled('products');
      }
    );

    return () => {
      window.clearTimeout(hydrationTimeout);
      unsubMedia();
      unsubConfig();
      unsubBlog();
      unsubGallery();
      unsubProducts();
    };
  }, []);


  const handleAdminSignIn = async () => {
    try {
      setAuthErrorDetail(null);
      const res = await signInAdminWithGoogle();
      setAdminUser(res.user);
      setIsAdminVerified(res.isAdmin);
      if (res.isAdmin) {
        showToast('success', `Connected as Studio Admin (${res.user.email})`);
      } else {
        showToast(
          'error',
          `Signed in as ${res.user.email || 'user'}, but only ${ADMIN_EMAIL} can write to Firestore.`,
          5000
        );
      }
      return res.isAdmin;
    } catch (err) {
      const formatted = formatFirebaseError(err);
      setAuthErrorDetail(formatted);
      showToast('error', `Admin Sign-In: ${formatted.actionableStep}`, 7000);
      return false;
    }
  };

  // Commit draft changes to Firestore & active app state when SAVE is pressed
  const handleSaveAndApply = async (specificTabName?: string): Promise<boolean> => {
    if (isSavingCloud) return false;
    setIsSavingCloud(true);

    try {
      // Require verified admin sign-in (triggered directly from user click so popup opens reliably)
      if (!adminUser || !isAdminVerified) {
        try {
          const authRes = await signInAdminWithGoogle();
          setAdminUser(authRes.user);
          setIsAdminVerified(authRes.isAdmin);
          if (!authRes.isAdmin) {
            showToast(
              'error',
              `Signed in as ${authRes.user.email || 'user'}, but cloud saves require studio admin (${ADMIN_EMAIL}).`,
              5500
            );
            return false;
          }
        } catch (authErr) {
          const formatted = formatFirebaseError(authErr);
          setAuthErrorDetail(formatted);
          showToast('error', `Sign-In Required: ${formatted.actionableStep}`, 7000);
          return false;
        }
      }

      // Persist changes sequentially, skipping unchanged images & documents to conserve Firestore write bandwidth
      const existingMediaMap = studioMediaMapRef.current;
      const configRes = await saveStudioConfigToFirebase(
        {
          heroConfig: draftHeroConfig,
          sectionCopy: draftSectionCopy,
          themeColors: draftThemeColors,
          qualifierBullets: draftQualifierBullets,
          galleryFilter: draftGalleryFilter,
          textAnimStyle: draftTextAnimStyle,
        },
        existingMediaMap,
        rawConfigSettingsRef.current
      );
      const blogRes = await saveBlogPostsToFirebase(draftBlogPosts, existingMediaMap);
      const galleryRes = await saveGalleryItemsToFirebase(draftGalleryItems, existingMediaMap);
      const productsRes = await saveUltraProductsToFirebase(draftUltraProducts, existingMediaMap);

      // Keep local studioMedia map & raw refs synchronized immediately so snapshots never flash or drop images
      studioMediaMapRef.current = {
        ...studioMediaMapRef.current,
        ...configRes.writtenMediaSlots,
        ...blogRes.writtenMediaSlots,
        ...galleryRes.writtenMediaSlots,
        ...productsRes.writtenMediaSlots,
      };
      rawHeroConfigRef.current = configRes.persistedHeroConfig;
      rawConfigSettingsRef.current = configRes.persistedConfigBody;
      rawBlogPostsRef.current = blogRes.persistedPosts;
      rawGalleryItemsRef.current = galleryRes.persistedItems;
      rawProductsRef.current = productsRes.persistedProducts;

      const resolvedSavedHero = resolveHeroMediaFromMap(configRes.persistedHeroConfig, studioMediaMapRef.current);
      const resolvedSavedBlog = resolveBlogMediaFromMap(blogRes.persistedPosts, studioMediaMapRef.current);
      const resolvedSavedGallery = resolveGalleryMediaFromMap(galleryRes.persistedItems, studioMediaMapRef.current);
      const resolvedSavedProducts = resolveProductsMediaFromMap(productsRes.persistedProducts, studioMediaMapRef.current);

      // Update active React state, drafts & localStorage cache after confirmed Firestore write
      setDraftHeroConfig(resolvedSavedHero);
      setDraftBlogPosts(resolvedSavedBlog);
      setDraftGalleryItems(resolvedSavedGallery);
      setDraftUltraProducts(resolvedSavedProducts);

      setHeroConfig(resolvedSavedHero);
      setSectionCopy(draftSectionCopy);
      setQualifierBullets(draftQualifierBullets);
      setThemeColors(draftThemeColors);
      setBlogPosts(resolvedSavedBlog);
      setGalleryItems(resolvedSavedGallery);
      setUltraProducts(resolvedSavedProducts);
      setGalleryFilter(draftGalleryFilter);
      setTextAnimStyle(draftTextAnimStyle);

      writeStoredFormat({
        heroConfig: resolvedSavedHero,
        sectionCopy: draftSectionCopy,
        qualifierBullets: draftQualifierBullets,
        themeColors: draftThemeColors,
        galleryFilter: draftGalleryFilter,
        textAnimStyle: draftTextAnimStyle,
        galleryItems: resolvedSavedGallery,
        blogPosts: resolvedSavedBlog,
        ultraProducts: resolvedSavedProducts,
      });

      const uploadedCount =
        Object.keys(configRes.writtenMediaSlots).length +
        Object.keys(blogRes.writtenMediaSlots).length +
        Object.keys(galleryRes.writtenMediaSlots).length +
        Object.keys(productsRes.writtenMediaSlots).length;

      const message = specificTabName
        ? `Saved & synced ${specificTabName} (${uploadedCount} new images stored in Firebase)!`
        : uploadedCount > 0
        ? `Saved to Firebase & stored ${uploadedCount} images in cloud media!`
        : 'All Admin Studio changes & images synced to Firebase!';
      showToast('success', message);
      setAuthErrorDetail(null);
      return true;
    } catch (err) {
      const formatted = formatFirebaseError(err);
      setAuthErrorDetail(formatted);
      showToast('error', `Firestore Save Failed: ${formatted.actionableStep}`, 7000);
      return false;
    } finally {
      setIsSavingCloud(false);
    }
  };

  useEffect(() => {
    const isOverlayOpen =
      isDrawerOpen ||
      isBookingOpen ||
      isAdminOpen ||
      isPasswordModalOpen ||
      Boolean(bgRemoverTarget) ||
      Boolean(selectedNode) ||
      Boolean(selectedPost) ||
      Boolean(selectedProduct);
    if (isOverlayOpen) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [isDrawerOpen, isBookingOpen, isAdminOpen, isPasswordModalOpen, bgRemoverTarget, selectedNode, selectedPost, selectedProduct]);

  useEffect(() => {
    document.title = heroConfig.logoText?.trim() || 'ULTRA';
  }, [heroConfig.logoText]);

  useEffect(() => {
    if (!isAdminOpen && !isPasswordModalOpen) {
      setAdminViewport(null);
      return;
    }
    const updateViewport = () => {
      if (typeof window === 'undefined') return;
      const vv = window.visualViewport;
      if (!vv) {
        setAdminViewport(null);
        return;
      }
      const isMobile = window.innerWidth < 640;
      const keyboardOpen = isMobile && window.innerHeight - vv.height > 120;
      setAdminViewport({
        height: Math.round(vv.height),
        offsetTop: Math.round(vv.offsetTop),
        keyboardOpen,
      });
    };
    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateViewport);
    vv?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      vv?.removeEventListener('resize', updateViewport);
      vv?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [isAdminOpen, isPasswordModalOpen]);

  useEffect(() => {
    if (handledInitialProductParamRef.current || typeof window === 'undefined') return;
    const productParam = new URLSearchParams(window.location.search).get('product');
    if (!productParam) return;
    const matched = ultraProducts.find((p) => String(p.id) === productParam);
    if (!matched) return;
    handledInitialProductParamRef.current = true;
    setSelectedProduct(matched);
    setActiveProductImageIdx(0);
    setProductQty(1);
    setIsProductCheckoutStep(false);
    setIsProductOrderConfirmed(false);
    document.getElementById('ultra-collection')?.scrollIntoView({ behavior: 'smooth' });
  }, [ultraProducts]);

  const handleSmoothAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('#')) return;
    const id = href.slice(1);
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    if (!id) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      e.preventDefault();
      window.requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const handleOpenBooking = (sessionName?: string) => {
    if (sessionName) {
      setSelectedSession(sessionName);
    }
    setBookingStep(1);
    setIsSubmitted(false);
    setIsBookingOpen(true);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveBookingToFirebase({
        name: formData.name,
        email: formData.email,
        session: selectedSession,
        date: formData.date,
        time: formData.time,
      });
      setIsSubmitted(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit booking.';
      showToast('error', `Booking sync notice: ${msg}`, 5000);
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    callback: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const processedUrl = await processImageFileForUpload(file, 320000);
      callback(processedUrl);
      showToast('success', 'Image added to draft! Click "Save & Apply Live" to publish.', 3200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process image upload.';
      showToast('error', msg, 5500);
    }
  };

  const handleMultiFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    callback: (urls: string[]) => void
  ) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const processedUrls: string[] = [];
      for (const file of files) {
        const processed = await processImageFileForUpload(file, 320000);
        processedUrls.push(processed);
      }
      if (processedUrls.length > 0) {
        callback(processedUrls);
        showToast(
          'success',
          `${processedUrls.length} ${processedUrls.length === 1 ? 'image' : 'images'} added to draft! Click "Save & Apply Live" to publish.`,
          3400
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to upload selected image(s).';
      showToast('error', msg, 5500);
    }
  };

  return (
    <div
      className="min-h-screen w-full font-hn selection:bg-[#eed8c9] selection:text-[#3a261c] overflow-x-clip relative"
      style={{ backgroundColor: themeColors.wine, color: themeColors.cream }}
    >
      {/* Toast Notification on Save / Sync */}
      {saveToast && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-[70] max-w-[92vw] px-5 py-3.5 rounded-full font-extrabold text-xs uppercase tracking-wider shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-top-4 duration-300 ${
            saveToast.type === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-[#25D366] text-black'
          }`}
        >
          {saveToast.type === 'error' ? <AlertCircle size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
          <span className="truncate">{saveToast.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 1: ULTRA PORTFOLIO HERO                                          */}
      {/* ========================================================================= */}
      <section
        className="relative h-[100svh] w-full overflow-hidden font-hn text-cream select-none"
        style={{ backgroundColor: themeColors.wellnessBg }}
      >
        {/* Background image */}
        {heroConfig.bgImage?.trim() && (() => {
          const bgStyled = getImageStyleProps(heroConfig.bgImageStyle, themeColors);
          return (
            <div
              className="absolute inset-0 h-full w-full overflow-hidden"
              style={{ backgroundColor: bgStyled.containerBg }}
            >
              <SkeletonImage
                src={heroConfig.bgImage}
                alt=""
                fetchPriority="high"
                decoding="sync"
                wrapperClassName="relative h-full w-full overflow-hidden"
                className={`anim-fade-in h-full w-full ${bgStyled.fitClass} ${bgStyled.roundedClass}`}
                style={bgStyled.imgStyle as React.CSSProperties}
              />
            </div>
          );
        })()}

        {/* Seamless Hero Bottom Transition into Lower Sections */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-32 sm:h-44"
          style={{
            background: `linear-gradient(to top, ${themeColors.wellnessBg} 0%, ${hexToRgba(themeColors.wellnessBg, 0.72)} 34%, ${hexToRgba(themeColors.wellnessBg, 0.28)} 68%, transparent 100%)`,
          }}
        />

        {/* Marquee layer */}
        <div
          className="anim-fade-up absolute inset-x-0 top-[18vh] sm:top-[14vh] z-25 overflow-hidden pointer-events-none"
          style={{ animationDelay: '80ms' }}
        >
          <div className="marquee flex w-max whitespace-nowrap font-hn text-[11vh] sm:text-[26vh] leading-none text-cream">
            <span className="shrink-0 pr-[6vw]">{heroConfig.marqueeText}&nbsp;</span>
            <span className="shrink-0 pr-[6vw]">{heroConfig.marqueeText}&nbsp;</span>
          </div>
        </div>

        {/* Horizontal cream rule */}
        <div
          className="anim-line absolute inset-x-4 sm:inset-x-10 bottom-[4.5rem] sm:bottom-28 z-10 h-0.5 bg-cream"
          style={{ animationDelay: '180ms' }}
        />

        {/* Front portrait */}
        {heroConfig.portraitImage?.trim() && (() => {
          const pStyled = getImageStyleProps(heroConfig.portraitImageStyle, themeColors);
          return (
            <SkeletonImage
              src={heroConfig.portraitImage}
              alt="Portrait"
              fetchPriority="high"
              decoding="sync"
              wrapperClassName="pointer-events-none absolute inset-0 z-20 h-full w-full"
              className={`anim-rise-in h-full w-full object-top sm:object-center ${pStyled.fitClass}`}
              style={{ animationDelay: '40ms', ...(pStyled.imgStyle as React.CSSProperties) }}
            />
          );
        })()}

        {/* Header chrome */}
        <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-4 pt-4 sm:px-10 sm:pt-7 text-cream">
          <a
            href="#"
            className="anim-fade-up font-hn text-base sm:text-lg tracking-wide text-cream hover:opacity-75 transition-opacity duration-300 flex items-center shrink-0"
            style={{ animationDelay: '100ms' }}
          >
            {heroConfig.logoImage?.trim() ? (
              <img
                src={heroConfig.logoImage}
                alt={heroConfig.logoText?.trim() || 'Studio Logo'}
                className={`w-auto max-w-[180px] sm:max-w-[210px] object-contain transition-all ${
                  heroConfig.logoRounded === 'full'
                    ? 'rounded-full'
                    : heroConfig.logoRounded === 'md'
                    ? 'rounded-xl'
                    : 'rounded-none'
                }`}
                style={{
                  height: `${Math.max(20, Math.round((heroConfig.logoSize ?? 40) * 0.78))}px`,
                  transform: `translate(${heroConfig.logoOffsetX ?? 0}px, ${heroConfig.logoOffsetY ?? 0}px) scale(${heroConfig.logoFlipX ? -1 : 1}, ${heroConfig.logoFlipY ? -1 : 1})`,
                  mixBlendMode: heroConfig.logoBlendMode || 'normal',
                  opacity: (heroConfig.logoOpacity ?? 100) / 100,
                  backgroundColor: resolveImageBgColor(heroConfig.logoBgColor, themeColors),
                  filter: heroConfig.logoMatchTheme ? 'contrast(1.06) saturate(0.88) sepia(0.14)' : undefined,
                }}
              />
            ) : (
              <span>{heroConfig.logoText?.trim() || 'ULTRA'}</span>
            )}
          </a>

          {/* Desktop Header Buttons */}
          <div
            className="anim-fade-up hidden sm:flex items-center gap-2 lg:gap-3"
            style={{ animationDelay: '120ms' }}
          >
            <nav
              aria-label="Hero navigation"
              className="flex items-center gap-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15 px-2 py-1"
            >
              <a
                href="#transformations"
                onClick={(e) => handleSmoothAnchorClick(e, '#transformations')}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium uppercase tracking-[0.16em] text-cream/90 hover:text-cream hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                Wellness
              </a>
              <a
                href="#gallery"
                onClick={(e) => handleSmoothAnchorClick(e, '#gallery')}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium uppercase tracking-[0.16em] text-cream/90 hover:text-cream hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                Gallery
              </a>
              <a
                href="#blog"
                onClick={(e) => handleSmoothAnchorClick(e, '#blog')}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium uppercase tracking-[0.16em] text-cream/90 hover:text-cream hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                Journal
              </a>
              <a
                href="#ultra-collection"
                onClick={(e) => handleSmoothAnchorClick(e, '#ultra-collection')}
                className="hidden md:inline-flex px-3 py-1.5 rounded-full text-[11px] font-medium uppercase tracking-[0.16em] text-cream/90 hover:text-cream hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                Collection
              </a>
            </nav>
          </div>

          {/* Mobile Header Actions */}
          <div className="flex sm:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              aria-label={isDrawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isDrawerOpen}
              className="anim-fade-up z-50 -mr-2 h-10 w-10 flex items-center justify-center cursor-pointer focus:outline-none"
              style={{ animationDelay: '120ms' }}
            >
              <div className="h-4 w-6 relative flex flex-col justify-between">
                <span
                  className={`h-0.5 w-6 bg-cream transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] origin-center ${
                    isDrawerOpen ? 'translate-y-[7px] rotate-45' : 'translate-y-0 rotate-0'
                  }`}
                />
                <span
                  className={`h-0.5 w-6 bg-cream transition-opacity duration-300 ${
                    isDrawerOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`h-0.5 w-6 bg-cream transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] origin-center ${
                    isDrawerOpen ? '-translate-y-[7px] -rotate-45' : 'translate-y-0 rotate-0'
                  }`}
                />
              </div>
            </button>
          </div>
        </header>

        {/* Scroll down indicator */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 hidden sm:flex flex-col items-center gap-1 opacity-70 animate-bounce">
          <span className="text-[10px] tracking-[0.2em] uppercase font-hn">Scroll to Explore</span>
          <ChevronRight className="rotate-90" size={14} />
        </div>

        {/* Mobile Drawer */}
        <div className="sm:hidden" aria-hidden={!isDrawerOpen}>
          <div
            onClick={() => setIsDrawerOpen(false)}
            className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-500 ${
              isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          />

          <div
            className={`fixed top-0 right-0 bottom-0 z-40 w-[80%] max-w-sm border-l px-8 py-10 flex flex-col justify-between shadow-2xl transition-transform duration-600 ease-[cubic-bezier(0.76,0,0.24,1)] ${
              isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
            style={getThemeGlassStyle(themeColors, { darkness: 'deep', forceDarkGlass: true })}
          >
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              aria-label="Close menu"
              className={`absolute right-6 top-6 p-2 text-cream transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] cursor-pointer focus:outline-none ${
                isDrawerOpen
                  ? 'rotate-0 opacity-100 delay-[300ms]'
                  : 'rotate-90 opacity-0 pointer-events-none delay-0'
              }`}
            >
              <X size={26} strokeWidth={1.5} />
            </button>

            <div className="pt-16 flex flex-col gap-10">
              <div>
                <div className="text-xs uppercase tracking-[0.2em] text-cream/50 mb-6">Site Index</div>
                <nav className="flex flex-col gap-3.5">
                  {NAV_LINKS.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={(e) => {
                        setIsDrawerOpen(false);
                        handleSmoothAnchorClick(e, item.href);
                      }}
                      className="font-hn text-3xl text-cream hover:opacity-60 transition-opacity block"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div>
                <div className="text-xs uppercase tracking-[0.2em] text-cream/50 mb-4">Find Me</div>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-hn">
                  {SOCIAL_LINKS.map((social) => (
                    <a key={social} href="#" onClick={() => setIsDrawerOpen(false)} className="text-cream hover:opacity-60 transition-all">
                      {social}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs text-cream/40 font-hn">{heroConfig.logoText?.trim() || 'ULTRA'}</div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* SECTION 2: ULTRA EDITORIAL LANDING PAGE                                  */}
      {/* ========================================================================= */}
      <div id="ultra-studio" className="relative w-full" style={{ backgroundColor: themeColors.wine, color: themeColors.cream }}>
        {/* EMBEDDED SECTION: WELLNESS JOURNEY — ANIMATED ICONS */}
        <section
          id="transformations"
          className="px-4 sm:px-6 lg:px-16 py-14 sm:py-28 relative overflow-hidden transition-colors duration-500"
          style={{
            backgroundColor: themeColors.wellnessBg,
            backgroundImage: isLightHexColor(themeColors.wellnessBg)
              ? 'radial-gradient(ellipse 80% 65% at 50% 42%, rgba(255, 250, 245, 0.25) 0%, transparent 66%), linear-gradient(to bottom, rgba(46, 32, 24, 0.06) 0%, transparent 18%, rgba(46, 32, 24, 0.08) 100%)'
              : 'radial-gradient(ellipse 82% 68% at 50% 44%, rgba(136, 100, 81, 0.26) 0%, transparent 66%), linear-gradient(to bottom, rgba(30, 20, 15, 0.06) 0%, transparent 20%, rgba(30, 20, 15, 0.14) 100%)',
            color: themeColors.cream,
          }}
        >
          {isCloudHydrating ? (
            <WellnessSectionSkeleton themeColors={themeColors} />
          ) : (
            <>
              <div className="max-w-6xl mx-auto text-center mb-6 sm:mb-12 relative z-10">
                <span className="text-[10px] sm:text-xs uppercase tracking-[0.3em] font-semibold mb-2 sm:mb-3 block" style={{ color: themeColors.wellnessIcon }}>
                  {sectionCopy.wellnessKicker}
                </span>
                <h2 className="text-3xl sm:text-6xl font-extrabold uppercase tracking-tight mb-2.5 sm:mb-4" style={{ color: themeColors.cream }}>
                  {sectionCopy.wellnessTitle}
                </h2>
                <p className="text-xs sm:text-sm max-w-xl mx-auto leading-relaxed font-light" style={{ color: hexToRgba(themeColors.cream, 0.8) }}>
                  {sectionCopy.wellnessSubtitle}
                </p>
              </div>

              <div className="canvas-root max-w-4xl mx-auto grid grid-cols-2 sm:flex sm:flex-col items-center justify-center gap-x-4 gap-y-7 sm:gap-10 py-4 sm:py-8 relative z-10">
                {WELLNESS_PILLARS.map((node, index) => {
                  const IconComponent = getPillarIconComponent(node.defaultIcon);
                  const hasLinkedBlog = Boolean(findLinkedPostForPillar(blogPosts, node));
                  return (
                    <div
                      key={node.id}
                      onClick={() => setSelectedNode(node)}
                      data-linked-blog={hasLinkedBlog ? 'true' : 'false'}
                      className={`shape-container ${node.floatClass} transition-transform duration-300 hover:scale-110 cursor-pointer ${
                        index === WELLNESS_PILLARS.length - 1 ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                      style={{ animationDelay: node.delay }}
                    >
                      <IconComponent
                        className="wellness-icon w-11 h-11 sm:w-20 sm:h-20"
                        style={{
                          color: themeColors.wellnessIcon,
                        }}
                      />
                      <span className="label text-[11px] sm:text-sm" style={{ color: themeColors.cream }}>
                        {node.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="text-center mt-6 sm:mt-12 text-[9px] sm:text-[10px] uppercase tracking-[0.28em] sm:tracking-[0.4em] opacity-60" style={{ color: themeColors.wellnessIcon }}>
                {WELLNESS_PILLARS.some((node) => Boolean(findLinkedPostForPillar(blogPosts, node)))
                  ? 'Holistic Wellness Flow • Tap Icon to Explore Meaning & Blog'
                  : 'Holistic Wellness Flow • Tap Icon to Explore Meaning'}
              </div>
            </>
          )}
        </section>

        {/* Picture Gallery Section */}
        <section
          id="gallery"
          className="px-4 sm:px-6 lg:px-16 py-14 sm:py-28"
          style={{
            backgroundColor: themeColors.wine,
            backgroundImage: isLightHexColor(themeColors.wine)
              ? 'radial-gradient(ellipse 82% 62% at 28% 28%, rgba(255, 250, 245, 0.14) 0%, transparent 62%), linear-gradient(rgba(46, 32, 24, 0.14), rgba(46, 32, 24, 0.16))'
              : 'radial-gradient(ellipse 82% 62% at 28% 28%, rgba(238, 216, 201, 0.06) 0%, transparent 62%), linear-gradient(to bottom, rgba(28, 18, 13, 0.22) 0%, rgba(28, 18, 13, 0.18) 50%, rgba(28, 18, 13, 0.24) 100%)',
            color: themeColors.cream,
          }}
        >
          {isCloudHydrating ? (
            <GallerySectionSkeleton themeColors={themeColors} galleryFilter={galleryFilter} />
          ) : (
            <>
              <div className="max-w-7xl mx-auto mb-7 sm:mb-12 text-center">
                <h2 className="text-3xl sm:text-6xl lg:text-7xl font-extrabold uppercase tracking-tight" style={{ color: themeColors.cream }}>
                  {sectionCopy.galleryTitle}
                </h2>

                {/* Gallery controls removed from public view — managed exclusively in Admin Studio */}
              </div>

              <div className={`max-w-7xl mx-auto grid ${galleryFilter === 'compact' ? 'gap-2.5 sm:gap-4 grid-cols-3 sm:grid-cols-3 md:grid-cols-6 auto-rows-[110px] sm:auto-rows-[180px]' : galleryFilter === 'large' ? 'gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 auto-rows-[220px] sm:auto-rows-[420px]' : 'gap-3 sm:gap-6 grid-cols-2 md:grid-cols-4 auto-rows-[155px] sm:auto-rows-[240px] md:auto-rows-[300px]'}`}>
                {galleryItems.map((item) => {
                  let posClass = 'items-start justify-start text-left';
                  if (item.textPosition === 'top-right') posClass = 'items-end justify-start text-right';
                  if (item.textPosition === 'bottom-left') posClass = 'items-start justify-end text-left';
                  if (item.textPosition === 'bottom-right') posClass = 'items-end justify-end text-right';
                  if (item.textPosition === 'top-center') posClass = 'items-start justify-center text-center';
                  if (item.textPosition === 'bottom-center') posClass = 'items-end justify-center text-center';

                  const itemSize = galleryFilter === 'compact' || galleryFilter === 'large' ? 'col-span-1 row-span-1' : item.size;
                  const needsEdgeCrop =
                    item.image?.includes('7_99768df9') || item.image?.includes('6_33d7af51');
                  const needsTopBottomCrop = item.image?.includes('2_64ef2d00');
                  const effectiveStyle =
                    needsEdgeCrop && (!item.imageStyle?.scale || item.imageStyle.scale < 136)
                      ? { ...item.imageStyle, scale: 136 }
                      : needsTopBottomCrop && (!item.imageStyle?.scale || item.imageStyle.scale < 122)
                      ? { ...item.imageStyle, scale: 122 }
                      : item.imageStyle;
                  const tileStyled = getImageStyleProps(effectiveStyle, themeColors);

                  return (
                    <div
                      key={item.id}
                      className={`relative rounded-[24px] overflow-hidden border-0 group flex flex-col p-4 sm:p-6 md:p-8 ${itemSize}`}
                      style={{
                        backgroundColor: tileStyled.containerBg || themeColors.wine,
                        boxShadow:
                          '0 20px 44px -14px rgba(24, 15, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.26)',
                      }}
                    >
                      {item.image?.trim() && (
                        <SkeletonImage
                          src={item.image}
                          alt={item.title}
                          wrapperClassName="absolute inset-0 w-full h-full overflow-hidden rounded-[24px]"
                          className={`w-full h-full filter brightness-95 group-hover:scale-105 transition-transform duration-700 ease-out ${
                            item.image.includes('image_706072f8') ? 'object-[center_74%]' : ''
                          } ${tileStyled.fitClass} ${tileStyled.roundedClass}`}
                          style={tileStyled.imgStyle as React.CSSProperties}
                        />
                      )}
                      <div
                        className="absolute inset-0 pointer-events-none rounded-[24px]"
                        style={{
                          background: isLightHexColor(themeColors.wine)
                            ? 'linear-gradient(to bottom, rgba(255, 255, 255, 0.14) 0%, transparent 20%), linear-gradient(to top, rgba(36, 25, 19, 0.68) 0%, transparent 62%)'
                            : 'linear-gradient(to bottom, rgba(255, 255, 255, 0.12) 0%, transparent 20%), linear-gradient(to top, rgba(30, 20, 15, 0.65) 0%, transparent 58%)',
                        }}
                      />

                      <div className={`relative z-10 h-full flex flex-col ${posClass} w-full overflow-hidden`}>
                        {textAnimStyle === 'marquee' ? (
                          <div className="w-full overflow-hidden whitespace-nowrap py-0.5 sm:py-1">
                            <div className="marquee-fast flex w-max gap-4 sm:gap-8 font-extrabold uppercase tracking-tight text-sm sm:text-2xl md:text-3xl text-cream drop-shadow-lg">
                              <span>{item.title}</span>
                              <span>&mdash;</span>
                              <span>{item.title}</span>
                              <span>&mdash;</span>
                            </div>
                          </div>
                        ) : textAnimStyle === 'pulse' ? (
                          <h3 className="font-extrabold uppercase tracking-tight leading-none drop-shadow-lg anim-pulse-glow text-base sm:text-2xl md:text-4xl" style={{ color: isLightHexColor(themeColors.wine) ? '#fcf8f3' : themeColors.cream }}>
                            {item.title}
                          </h3>
                        ) : textAnimStyle === 'float' ? (
                          <h3 className="font-extrabold uppercase tracking-tight leading-none drop-shadow-lg anim-float-drift text-base sm:text-2xl md:text-4xl" style={{ color: isLightHexColor(themeColors.wine) ? '#fcf8f3' : themeColors.cream }}>
                            {item.title}
                          </h3>
                        ) : textAnimStyle === 'fadeUp' ? (
                          <h3 className="font-extrabold uppercase tracking-tight leading-none drop-shadow-lg anim-fade-up text-base sm:text-2xl md:text-4xl" style={{ color: isLightHexColor(themeColors.wine) ? '#fcf8f3' : themeColors.cream }}>
                            {item.title}
                          </h3>
                        ) : (
                          <h3 className="font-extrabold uppercase tracking-tight leading-none drop-shadow-lg text-base sm:text-2xl md:text-4xl" style={{ color: isLightHexColor(themeColors.wine) ? '#fcf8f3' : themeColors.cream }}>
                            {item.title}
                          </h3>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Blog Post Section & Reader Modal */}
        <JournalSection
          blogPosts={blogPosts}
          sectionCopy={sectionCopy}
          themeColors={themeColors}
          selectedPost={selectedPost}
          onSelectPost={setSelectedPost}
          isLoading={isCloudHydrating}
        />

        {/* Ultra Collection */}
        <section
          ref={ultraSectionRef}
          id="ultra-collection"
          className="px-4 sm:px-6 lg:px-16 py-14 sm:py-28 border-t"
          style={{
            backgroundColor: themeColors.wine,
            backgroundImage: isLightHexColor(themeColors.wine)
              ? 'radial-gradient(ellipse 82% 62% at 72% 26%, rgba(255, 250, 245, 0.22) 0%, transparent 62%), linear-gradient(to bottom, rgba(46, 32, 24, 0.05) 0%, transparent 15%, rgba(46, 32, 24, 0.06) 100%)'
              : 'radial-gradient(ellipse 82% 62% at 72% 26%, rgba(238, 216, 201, 0.12) 0%, transparent 62%), linear-gradient(to bottom, rgba(30, 20, 15, 0.14) 0%, transparent 15%, rgba(30, 20, 15, 0.16) 100%)',
            color: themeColors.cream,
            borderColor: `${themeColors.cream}0d`,
          }}
        >
          {isCloudHydrating ? (
            <UltraCollectionSkeleton themeColors={themeColors} />
          ) : (
            <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
            <div
              className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 transition-all duration-700 ease-out ${
                ultraSectionInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
              }`}
            >
              <div>
                <h2 className="text-3xl sm:text-6xl font-extrabold uppercase tracking-tight leading-none" style={{ color: themeColors.cream }}>
                  {sectionCopy.ultraTitle}
                </h2>
              </div>

              {/* Progress & Scroll Controls */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="text-[10px] sm:text-xs uppercase tracking-[0.22em] font-bold shrink-0"
                    style={{ color: themeColors.blush }}
                  >
                    {String(activeUltraSlideIdx + 1).padStart(2, '0')} /{' '}
                    {String(ultraProducts.length).padStart(2, '0')} &bull; Swipe or Scroll Releases
                  </span>
                  <div
                    className="h-[2px] w-20 sm:w-28 overflow-hidden"
                    style={{ backgroundColor: `${themeColors.cream}18` }}
                  >
                    <div
                      ref={ultraProgressBarRef}
                      className="h-full transition-[width] duration-150 ease-out"
                      style={{
                        width: `${100 / Math.max(1, ultraProducts.length)}%`,
                        backgroundColor: themeColors.blush,
                      }}
                    />
                  </div>
                </div>

                {ultraProducts.length > 1 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => scrollUltraRailByDirection(-1)}
                      disabled={activeUltraSlideIdx === 0}
                      aria-label="Scroll releases left"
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
                      onClick={() => scrollUltraRailByDirection(1)}
                      disabled={activeUltraSlideIdx >= ultraProducts.length - 1}
                      aria-label="Scroll releases right"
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
            </div>

            {/* Horizontal Rail */}
            <div
              ref={ultraRailRef}
              onScroll={handleUltraRailScroll}
              onMouseDown={handleUltraRailMouseDown}
              onDragStart={(e) => e.preventDefault()}
              className={`relative -mx-4 px-4 sm:mx-0 sm:px-0 flex overflow-x-auto overflow-y-hidden scroll-pl-4 sm:scroll-pl-0 gap-4 sm:gap-6 lg:gap-7 pb-4 scrollbar-none smooth-rail-x select-none ${
                isDraggingUltraRail ? 'cursor-grabbing' : 'cursor-grab snap-x snap-proximity'
              }`}
              style={{
                touchAction: 'pan-x pan-y',
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {ultraProducts.map((product, idx) => {
                const prodStyled = getImageStyleProps(product.imageStyle, themeColors);
                const tileFitClass = 'object-cover';
                const allPhotos = Array.from(
                  new Set([product.image, ...(product.additionalImages || [])].filter(Boolean))
                );
                const formattedPrice = formatUltraPrice(product.price);
                const directWhatsAppUrl = buildUltraWhatsAppOrderUrl({ product });
                const openProductShowcase = () => {
                  setSelectedProduct(product);
                  setActiveProductImageIdx(0);
                  setProductQty(1);
                  setIsProductCheckoutStep(false);
                  setIsProductOrderConfirmed(false);
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    url.searchParams.set('product', String(product.id));
                    url.hash = 'ultra-collection';
                    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
                  }
                };

                return (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (ultraDragStateRef.current.moved) return;
                      openProductShowcase();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openProductShowcase();
                      }
                    }}
                    className={`w-[84vw] sm:w-[360px] md:w-[390px] lg:w-[410px] shrink-0 snap-start group flex flex-col justify-between border overflow-hidden cursor-pointer shadow-2xl transition-[transform,opacity,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-white/60 focus:outline-none focus:ring-2 focus:ring-white/40 ${
                      ultraSectionInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                    }`}
                    style={{
                      backgroundColor: `${themeColors.cardBg}80`,
                      borderColor: `${themeColors.cream}18`,
                      transitionDelay: `${Math.min(idx * 80, 320)}ms`,
                    }}
                  >
                    <div>
                      <div
                        className="relative aspect-[4/5] sm:aspect-square overflow-hidden border-b flex items-center justify-center"
                        style={{
                          borderColor: `${themeColors.cream}15`,
                          backgroundColor: prodStyled.containerBg || '#ffffff',
                        }}
                      >
                        {product.image?.trim() && (
                          <SkeletonImage
                            src={product.image}
                            alt={product.title}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full transition-transform duration-700 ease-out group-hover:scale-105 ${tileFitClass} ${prodStyled.roundedClass}`}
                            style={prodStyled.imgStyle as React.CSSProperties}
                          />
                        )}
                        {allPhotos.length > 1 && (
                          <div className="absolute top-3.5 right-3.5 z-10">
                            <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1 bg-black/65 backdrop-blur-md text-white border border-white/15">
                              <ImageIcon size={11} className="text-[#f5e6da]" />
                              <span>{allPhotos.length} Photos</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 sm:p-6 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg sm:text-xl font-extrabold uppercase tracking-tight leading-snug" style={{ color: themeColors.cream }}>
                            {product.title}
                          </h3>
                        </div>

                        {product.description && (
                          <p className="text-xs leading-relaxed font-hn line-clamp-3" style={{ color: `${themeColors.cream}cc` }}>
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-3 border-t space-y-3" style={{ borderColor: `${themeColors.cream}15` }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-[0.2em] font-semibold" style={{ color: themeColors.blush }}>
                          Tap card for photos
                        </span>
                        <span className="text-sm font-extrabold" style={{ color: themeColors.cream }}>
                          {formattedPrice}
                        </span>
                      </div>
                      <a
                        href={directWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#25D366] hover:bg-[#20ba5a] text-black text-[11px] sm:text-xs font-extrabold uppercase tracking-widest transition-all shadow-lg cursor-pointer"
                      >
                        <WhatsAppIcon className="w-4 h-4 shrink-0" />
                        <span>Proceed to Checkout</span>
                        <ArrowUpRight size={14} />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Clickable Horizontal Slide Dots */}
            {ultraProducts.length > 1 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                {ultraProducts.map((p, dotIdx) => {
                  const isActive = dotIdx === activeUltraSlideIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => scrollToUltraSlide(dotIdx)}
                      aria-label={`Jump to release ${dotIdx + 1}: ${p.title}`}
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
        </section>

        {/* Footer */}
        <footer
          className="px-4 sm:px-6 lg:px-16 py-8 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:py-12 border-t text-[11px] sm:text-xs"
          style={{
            backgroundColor: themeColors.wine,
            backgroundImage: isLightHexColor(themeColors.wine)
              ? 'linear-gradient(rgba(46, 32, 24, 0.08), rgba(46, 32, 24, 0.08))'
              : 'linear-gradient(to bottom, rgba(30, 20, 15, 0.24), rgba(24, 16, 12, 0.36))',
            color: `${themeColors.cream}cc`,
            borderColor: `${themeColors.cream}12`,
          }}
        >
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6 text-center md:text-left">
            <div>
              <span>Boutique Reformer &amp; Private Coaching Studio</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <a href="#privacy" onClick={(e) => e.preventDefault()} className="hover:opacity-100 transition-opacity">Privacy Policy</a>
              <a href="#terms" onClick={(e) => e.preventDefault()} className="hover:opacity-100 transition-opacity">Terms of Service</a>
              <a href="#location" onClick={(e) => e.preventDefault()} className="hover:opacity-100 transition-opacity">Studio Location</a>
            </div>
            <div className="flex items-center justify-center md:justify-end gap-3">
              <button
                type="button"
                onClick={handleAdminAccessClick}
                className="opacity-40 hover:opacity-100 transition-opacity text-[10px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                title="Studio Admin"
              >
                <Lock size={11} />
                <span>ULTRA</span>
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* ADMIN PASSWORD PROMPT MODAL */}
      {isPasswordModalOpen && (
        <div
          className="admin-studio-shell fixed inset-x-0 top-0 z-50 flex items-start sm:items-center justify-center p-4 pt-10 sm:pt-4 bg-black/70 backdrop-blur-lg overflow-y-auto sm:bottom-0"
          style={
            adminViewport && typeof window !== 'undefined' && window.innerWidth < 640
              ? { height: `${adminViewport.height}px`, top: `${adminViewport.offsetTop}px` }
              : { bottom: 0 }
          }
          onClick={() => setIsPasswordModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl border p-6 sm:p-7 overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto"
            style={getThemeGlassStyle(themeColors, { forceDarkGlass: true })}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0 h-px"
              style={{
                background: `linear-gradient(90deg, transparent, ${hexToRgba(themeColors.cream, 0.65)}, transparent)`,
              }}
            />
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              aria-label="Close password modal"
              className="absolute top-3.5 right-3.5 p-2 rounded-full backdrop-blur-md border text-white/80 hover:text-white cursor-pointer transition-colors"
              style={{
                backgroundColor: hexToRgba(themeColors.wine, 0.45),
                borderColor: hexToRgba(themeColors.blush, 0.28),
              }}
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-10 h-10 rounded-full border backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner"
                style={{
                  backgroundColor: hexToRgba(themeColors.blush, 0.16),
                  borderColor: hexToRgba(themeColors.blush, 0.35),
                  color: themeColors.blush,
                }}
              >
                <Lock size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold uppercase tracking-tight" style={{ color: themeColors.cream }}>Studio Admin</h3>
                <p className="text-xs" style={{ color: hexToRgba(themeColors.cream, 0.72) }}>Enter passkey to edit studio</p>
              </div>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#ebd2d8] mb-1.5">
                  Passkey
                </label>
                <input
                  type="password"
                  autoFocus
                  value={adminPasswordInput}
                  onChange={(e) => {
                    setAdminPasswordInput(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Enter admin passkey"
                  className="w-full px-3.5 py-3 rounded-xl bg-black/50 border border-white/20 text-base sm:text-sm text-white placeholder-white/35 focus:outline-none focus:border-[#ebd2d8]"
                />
                {passwordError && (
                  <p className="mt-1.5 text-xs text-rose-400 font-medium flex items-center gap-1">
                    <AlertCircle size={13} />
                    <span>{passwordError}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#ebd2d8] hover:bg-[#efeee9] text-[#3d111e] text-xs font-extrabold uppercase tracking-wider cursor-pointer shadow-lg transition-all"
                >
                  Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WELLNESS PILLAR MODAL */}
      {selectedNode && (() => {
        const NodeIcon = getPillarIconComponent(selectedNode.defaultIcon);
        const linkedPost = findLinkedPostForPillar(blogPosts, selectedNode);
        const linkedPillarInfo = linkedPost ? resolvePostPillar(linkedPost) : null;
        const LinkedBlogIcon = linkedPillarInfo ? linkedPillarInfo.IconComponent : NodeIcon;

        const handleViewPillarBlog = () => {
          if (!linkedPost) return;
          setSelectedNode(null);
          setSelectedPost(linkedPost);
        };

        return (
        <div
          onClick={() => setSelectedNode(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-lg"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl sm:rounded-3xl p-5 sm:p-10 border animate-in fade-in zoom-in-95 duration-300"
            style={{ ...getThemeGlassStyle(themeColors), WebkitOverflowScrolling: 'touch' }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px"
              style={{
                background: `linear-gradient(90deg, transparent, ${hexToRgba(themeColors.cream, 0.7)}, transparent)`,
              }}
            />
            <button
              onClick={() => setSelectedNode(null)}
              aria-label="Close pillar"
              className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 sm:p-2.5 rounded-full backdrop-blur-md border transition-all hover:scale-105 cursor-pointer"
              style={{
                backgroundColor: hexToRgba(themeColors.cardBg, 0.55),
                borderColor: hexToRgba(themeColors.blush, 0.32),
                color: themeColors.cream,
              }}
            >
              <X size={18} />
            </button>
            <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6 pr-8">
              <div
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl backdrop-blur-md border flex items-center justify-center shadow-lg shrink-0"
                style={{
                  backgroundColor: hexToRgba(themeColors.blush, 0.14),
                  borderColor: hexToRgba(themeColors.blush, 0.34),
                  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.32)',
                }}
              >
                <NodeIcon className="w-7 h-7 sm:w-9 sm:h-9" style={{ color: themeColors.blush }} />
              </div>
              <div>
                <span
                  className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-bold block mb-0.5 sm:mb-1"
                  style={{ color: themeColors.blush }}
                >
                  Pillar {selectedNode.number} &bull; {selectedNode.label}
                </span>
                <h2
                  className="text-xl sm:text-3xl font-extrabold uppercase tracking-tight leading-tight"
                  style={{ color: themeColors.cream }}
                >
                  {selectedNode.meaning}
                </h2>
              </div>
            </div>
            <p
              className="text-xs sm:text-sm leading-relaxed font-light mb-5 sm:mb-8"
              style={{ color: hexToRgba(themeColors.cream, 0.85) }}
            >
              {selectedNode.description}
            </p>
            <div className="mb-5 sm:mb-8">
              <span
                className="text-[11px] sm:text-xs uppercase tracking-widest font-bold block mb-2.5 sm:mb-3"
                style={{ color: themeColors.blush }}
              >
                Core Physiological Benefits
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {selectedNode.benefits.map((benefit, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 sm:p-3 rounded-xl backdrop-blur-md border flex items-center gap-2"
                    style={{
                      backgroundColor: hexToRgba(themeColors.cardBg, 0.42),
                      borderColor: hexToRgba(themeColors.blush, 0.22),
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)',
                    }}
                  >
                    <CheckCircle2 size={15} className="shrink-0" style={{ color: themeColors.blush }} />
                    <span className="text-xs font-semibold" style={{ color: themeColors.cream }}>
                      {benefit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {linkedPost && (
              <div
                onClick={handleViewPillarBlog}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleViewPillarBlog();
                  }
                }}
                className="p-4 sm:p-5 rounded-2xl backdrop-blur-md border transition-all mb-5 sm:mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 cursor-pointer hover:-translate-y-0.5"
                style={{
                  backgroundColor: hexToRgba(themeColors.cardBg, 0.48),
                  borderColor: hexToRgba(themeColors.blush, 0.28),
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.24), 0 10px 30px -10px rgba(0,0,0,0.45)',
                }}
              >
                <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                  {linkedPost.image?.trim() && (
                    <div
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border shrink-0 bg-black/40"
                      style={{ borderColor: hexToRgba(themeColors.blush, 0.3) }}
                    >
                      <img
                        src={linkedPost.image}
                        alt={linkedPost.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span
                      className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold mb-1"
                      style={{ color: themeColors.blush }}
                    >
                      <LinkedBlogIcon size={12} />
                      <span>
                        Pillar {selectedNode.number} Journal · {linkedPillarInfo?.iconLabel || 'Studio'} Icon
                      </span>
                    </span>
                    <h4
                      className="text-sm sm:text-base font-bold mb-1 leading-snug"
                      style={{ color: themeColors.cream }}
                    >
                      {linkedPost.title}
                    </h4>
                    <p
                      className="text-xs line-clamp-2"
                      style={{ color: hexToRgba(themeColors.cream, 0.78) }}
                    >
                      {linkedPost.excerpt}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewPillarBlog();
                  }}
                  className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-lg shrink-0 whitespace-nowrap hover:brightness-105"
                  style={{
                    backgroundColor: themeColors.blush,
                    color: themeColors.wine,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6), 0 8px 20px -6px rgba(0,0,0,0.45)',
                  }}
                >
                  <BookOpen size={15} />
                  <span>Click to View Blog</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            )}
            <div className="flex justify-end">
              <button
                onClick={() => setSelectedNode(null)}
                className="w-full sm:w-auto px-6 py-3 rounded-full backdrop-blur-md text-xs font-bold uppercase tracking-widest cursor-pointer border transition-all hover:brightness-110"
                style={{
                  backgroundColor: hexToRgba(themeColors.cardBg, 0.55),
                  borderColor: hexToRgba(themeColors.blush, 0.34),
                  color: themeColors.cream,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
                }}
              >
                Close Pillar
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ULTRA PRODUCT GALLERY & CHECKOUT MODAL */}
      {selectedProduct && (() => {
        const rawGallery = Array.from(
          new Set([selectedProduct.image, ...(selectedProduct.additionalImages || [])].filter(Boolean))
        );
        const gallery = rawGallery.filter(
          (img) => !img.includes('image_8f6de05c.png') && !img.includes('3_8ce33e94.png')
        );
        const safeIdx = Math.min(activeProductImageIdx, Math.max(0, gallery.length - 1));
        const activePhoto = gallery[safeIdx] || selectedProduct.image;
        const unitPriceValue = normalizeUltraProductPrice(selectedProduct.price);
        const orderTotal = unitPriceValue * productQty;
        const formattedUnitPrice = formatUltraPrice(unitPriceValue);
        const formattedOrderTotal = formatUltraPrice(orderTotal);
        const whatsappCheckoutUrl = buildUltraWhatsAppOrderUrl({
          product: selectedProduct,
          quantity: productQty,
          customer: checkoutCustomer,
        });

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-lg"
            onClick={closeProductModal}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl max-h-[100dvh] sm:h-auto sm:max-h-[90vh] overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-12 rounded-none sm:rounded-3xl border-0 sm:border"
              style={{ ...getThemeGlassStyle(themeColors), WebkitOverflowScrolling: 'touch' }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px z-20"
                style={{
                  background: `linear-gradient(90deg, transparent, ${hexToRgba(themeColors.cream, 0.7)}, transparent)`,
                }}
              />
              <button
                type="button"
                onClick={closeProductModal}
                aria-label="Close product details"
                className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full backdrop-blur-md border cursor-pointer transition-all hover:scale-105"
                style={{
                  backgroundColor: hexToRgba(themeColors.cardBg, 0.72),
                  borderColor: hexToRgba(themeColors.cream, 0.24),
                  color: themeColors.cream,
                }}
              >
                <X size={18} />
              </button>

              {/* Left Column: Active Photo + Additional Uploads */}
              <div
                className="md:col-span-6 p-4 sm:p-6 flex flex-col gap-3.5 border-b md:border-b-0 md:border-r backdrop-blur-md"
                style={{
                  backgroundColor: hexToRgba(themeColors.cardBg, 0.55),
                  borderColor: hexToRgba(themeColors.cream, 0.16),
                }}
              >
                <div
                  className="relative h-72 sm:h-96 bg-white overflow-hidden border"
                  style={{
                    borderColor: `${themeColors.cream}18`,
                    backgroundColor:
                      getImageStyleProps(selectedProduct.imageStyle, themeColors).containerBg ||
                      '#ffffff',
                  }}
                >
                  {activePhoto && (
                    <SkeletonImage
                      src={activePhoto}
                      alt={`${selectedProduct.title} — photo ${safeIdx + 1}`}
                      className="w-full h-full object-contain"
                    />
                  )}
                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveProductImageIdx((safeIdx - 1 + gallery.length) % gallery.length)}
                        aria-label="Previous photo"
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/65 text-white hover:bg-black cursor-pointer border border-white/15"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveProductImageIdx((safeIdx + 1) % gallery.length)}
                        aria-label="Next photo"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/65 text-white hover:bg-black cursor-pointer border border-white/15"
                      >
                        <ChevronRight size={16} />
                      </button>
                      <span className="absolute bottom-3 right-3 px-2.5 py-1 bg-black/70 text-[10px] font-bold uppercase tracking-widest border border-white/10 text-[#f5e6da]">
                        {safeIdx + 1} / {gallery.length}
                      </span>
                    </>
                  )}
                </div>

                {gallery.length > 1 && (
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.2em] font-semibold mb-2" style={{ color: themeColors.blush }}>
                      Uploaded Photos ({gallery.length})
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {gallery.map((imgUrl, idx) => {
                        const isActive = idx === safeIdx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveProductImageIdx(idx)}
                            className={`relative w-16 h-16 bg-white overflow-hidden border transition-all cursor-pointer ${
                              isActive ? 'ring-2 ring-white/80 opacity-100 scale-105' : 'opacity-60 hover:opacity-100'
                            }`}
                            style={{ borderColor: isActive ? themeColors.blush : `${themeColors.cream}25` }}
                          >
                            <SkeletonImage src={imgUrl} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Details & Checkout Flow */}
              <div className="md:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-6">
                {!isProductCheckoutStep ? (
                  <>
                    <div className="space-y-4">
                      <span className="text-[10px] sm:text-xs uppercase tracking-[0.25em] font-semibold block" style={{ color: themeColors.blush }}>
                        {selectedProduct.category} &bull; Studio Exclusive
                      </span>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight leading-tight" style={{ color: themeColors.cream }}>
                          {selectedProduct.title}
                        </h3>
                        <span className="text-xl sm:text-2xl font-extrabold shrink-0" style={{ color: themeColors.cream }}>
                          {formattedUnitPrice}
                        </span>
                      </div>
                      {selectedProduct.description && (
                        <p className="text-xs sm:text-sm leading-relaxed font-hn" style={{ color: `${themeColors.cream}cc` }}>
                          {selectedProduct.description}
                        </p>
                      )}

                      <div className="pt-2 space-y-2">
                        <span className="block text-[10px] uppercase tracking-[0.2em] font-semibold" style={{ color: themeColors.blush }}>
                          Quantity
                        </span>
                        <div className="inline-flex items-center border" style={{ borderColor: `${themeColors.cream}25` }}>
                          <button
                            type="button"
                            onClick={() => setProductQty((q) => Math.max(1, q - 1))}
                            aria-label="Decrease quantity"
                            className="p-3 hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="px-5 text-sm font-extrabold">{productQty}</span>
                          <button
                            type="button"
                            onClick={() => setProductQty((q) => Math.min(20, q + 1))}
                            aria-label="Increase quantity"
                            className="p-3 hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t space-y-3" style={{ borderColor: `${themeColors.cream}18` }}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="uppercase tracking-wider font-semibold" style={{ color: `${themeColors.cream}aa` }}>
                          Total
                        </span>
                        <span className="text-xl font-extrabold" style={{ color: themeColors.cream }}>
                          {formattedOrderTotal}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsProductCheckoutStep(true)}
                        className="w-full py-4 bg-[#25D366] hover:bg-[#20ba5a] text-black text-xs font-extrabold uppercase tracking-widest transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                      >
                        <WhatsAppIcon className="w-4 h-4 shrink-0" />
                        <span>Proceed to Checkout</span>
                        <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col justify-between h-full gap-5">
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => {
                          setIsProductCheckoutStep(false);
                          setIsProductOrderConfirmed(false);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold opacity-75 hover:opacity-100 cursor-pointer"
                        style={{ color: themeColors.blush }}
                      >
                        <ChevronLeft size={14} />
                        <span>Back to Photos &amp; Details</span>
                      </button>

                      <div>
                        <span className="text-[10px] uppercase tracking-[0.25em] font-semibold block mb-1" style={{ color: themeColors.blush }}>
                          Order Checkout
                        </span>
                        <h4 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight">
                          {selectedProduct.title}
                        </h4>
                      </div>

                      <div className="p-3.5 border flex items-center justify-between text-xs" style={{ backgroundColor: `${themeColors.cardBg}70`, borderColor: `${themeColors.cream}18` }}>
                        <div>
                          <span className="font-bold block">{selectedProduct.title} &times; {productQty}</span>
                          <span className="text-[11px] opacity-70">{formattedUnitPrice} each</span>
                        </div>
                        <span className="text-base font-extrabold">{formattedOrderTotal}</span>
                      </div>

                      <div className="space-y-2.5">
                        <div>
                          <label className="block text-[10px] uppercase tracking-wider font-semibold mb-1 opacity-75">Your Name</label>
                          <input
                            type="text"
                            value={checkoutCustomer.name}
                            onChange={(e) => setCheckoutCustomer({ ...checkoutCustomer, name: e.target.value })}
                            placeholder="Full name"
                            className={
                              isLightHexColor(themeColors.wine)
                                ? 'w-full px-3.5 py-2.5 bg-white/80 border border-[#2e2018]/20 text-xs text-[#2e2018] placeholder-[#2e2018]/45 focus:outline-none focus:border-[#6e4e3a]'
                                : 'w-full px-3.5 py-2.5 bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-[#ebd2d8]'
                            }
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase tracking-wider font-semibold mb-1 opacity-75">Phone or Email</label>
                          <input
                            type="text"
                            value={checkoutCustomer.contact}
                            onChange={(e) => setCheckoutCustomer({ ...checkoutCustomer, contact: e.target.value })}
                            placeholder="Email or WhatsApp number"
                            className={
                              isLightHexColor(themeColors.wine)
                                ? 'w-full px-3.5 py-2.5 bg-white/80 border border-[#2e2018]/20 text-xs text-[#2e2018] placeholder-[#2e2018]/45 focus:outline-none focus:border-[#6e4e3a]'
                                : 'w-full px-3.5 py-2.5 bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-[#ebd2d8]'
                            }
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase tracking-wider font-semibold mb-1 opacity-75">Delivery / Pickup Note (Optional)</label>
                          <input
                            type="text"
                            value={checkoutCustomer.note}
                            onChange={(e) => setCheckoutCustomer({ ...checkoutCustomer, note: e.target.value })}
                            placeholder="Studio pickup or shipping address note"
                            className={
                              isLightHexColor(themeColors.wine)
                                ? 'w-full px-3.5 py-2.5 bg-white/80 border border-[#2e2018]/20 text-xs text-[#2e2018] placeholder-[#2e2018]/45 focus:outline-none focus:border-[#6e4e3a]'
                                : 'w-full px-3.5 py-2.5 bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-[#ebd2d8]'
                            }
                          />
                        </div>
                      </div>

                      {isProductOrderConfirmed && (
                        <div
                          className={`p-3 bg-[#25D366]/15 border border-[#25D366]/40 text-xs flex items-start gap-2 ${
                            isLightHexColor(themeColors.wine) ? 'text-[#14532d]' : 'text-[#d6ffe4]'
                          }`}
                        >
                          <CheckCircle2 size={16} className="text-[#25D366] shrink-0 mt-0.5" />
                          <span>Order summary opened for WhatsApp checkout. Thank you for choosing ULTRA!</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t space-y-2.5" style={{ borderColor: `${themeColors.cream}18` }}>
                      <a
                        href={whatsappCheckoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsProductOrderConfirmed(true)}
                        className="w-full py-3.5 bg-[#25D366] hover:bg-[#20ba5a] text-black text-xs font-extrabold uppercase tracking-widest transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2"
                      >
                        <WhatsAppIcon className="w-4 h-4 shrink-0" />
                        <span>Complete Checkout via WhatsApp ({formattedOrderTotal})</span>
                        <ArrowUpRight size={15} />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ADMIN STUDIO SETTINGS MODAL */}
      {isAdminOpen && (
        <div
          className="admin-studio-shell fixed inset-x-0 top-0 z-50 flex items-center justify-center p-0 sm:p-4 sm:bottom-0 bg-black/75 backdrop-blur-lg"
          style={
            adminViewport && typeof window !== 'undefined' && window.innerWidth < 640
              ? { height: `${adminViewport.height}px`, top: `${adminViewport.offsetTop}px` }
              : { bottom: 0 }
          }
        >
          <div
            className="relative w-full max-w-4xl h-full sm:h-auto sm:max-h-[90vh] rounded-none sm:rounded-3xl overflow-hidden flex flex-col border-0 sm:border min-w-0"
            style={getThemeGlassStyle(themeColors, { darkness: 'deep', forceDarkGlass: true })}
          >
            {/* Compact Sticky Header */}
            <div
              className="px-3.5 py-3 sm:px-6 sm:py-4 border-b flex items-center justify-between gap-2 backdrop-blur-md shrink-0"
              style={{
                backgroundColor: isLightHexColor(themeColors.wine)
                  ? 'rgba(34, 24, 18, 0.72)'
                  : hexToRgba(themeColors.wine, 0.62),
                borderColor: hexToRgba(themeColors.blush, 0.18),
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#ebd2d8] text-[#3d111e] flex items-center justify-center font-bold text-xs shrink-0">
                  AS
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">Admin Studio</h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {!(adminUser && isAdminVerified) && (
                  <button
                    type="button"
                    onClick={() => void handleAdminSignIn()}
                    className="px-2.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#ebd2d8] flex items-center gap-1.5 cursor-pointer min-h-[38px]"
                    title={`Sign in as ${ADMIN_EMAIL}`}
                  >
                    <LogIn size={13} />
                    <span className="hidden sm:inline">Sign In</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSavingCloud}
                  onClick={() => void handleSaveAndApply()}
                  className="px-3.5 py-2 sm:px-5 rounded-full bg-[#ebd2d8] text-[#3d111e] hover:bg-[#efeee9] disabled:opacity-60 font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer disabled:cursor-wait min-h-[38px]"
                >
                  <Save size={14} />
                  <span>{isSavingCloud ? 'Saving...' : 'Save Live'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAdminOpen(false)}
                  aria-label="Close Admin Studio"
                  className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Clean 6-Tab Bar */}
            <div
              className="flex border-b px-2 sm:px-6 gap-1 overflow-x-auto scrollbar-none backdrop-blur-md shrink-0"
              style={{
                backgroundColor: hexToRgba(themeColors.wine, 0.42),
                borderColor: hexToRgba(themeColors.blush, 0.14),
              }}
            >
              {[
                { id: 'hero', label: 'Hero', icon: ImageIcon },
                { id: 'copy', label: 'Text', icon: FileText },
                { id: 'blog', label: 'Journal', icon: BookOpen },
                { id: 'gallery', label: 'Gallery', icon: ImageIcon },
                { id: 'products', label: 'Products', icon: ShoppingBag },
                { id: 'colors', label: 'Theme', icon: Palette },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = adminTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAdminTab(tab.id as typeof adminTab)}
                    className={`flex items-center gap-1.5 py-3 px-3 sm:px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive ? 'border-[#ebd2d8] text-[#ebd2d8]' : 'border-transparent text-white/65 hover:text-white'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body (Fitted Frame, Auto-Scrolls Focused Field Above Keyboard) */}
            <div
              ref={adminBodyRef}
              onFocusCapture={(e) => {
                const target = e.target as HTMLElement | null;
                if (!target || !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
                window.setTimeout(() => {
                  target.scrollIntoView({ block: 'center', behavior: 'smooth' });
                }, 140);
              }}
              className="p-3.5 sm:p-6 overflow-y-auto overflow-x-hidden overscroll-contain flex-1 space-y-4 min-w-0 pb-20 sm:pb-8"
            >
              {authErrorDetail && (
                <div className="p-3.5 rounded-2xl bg-amber-950/45 border border-amber-500/35 text-amber-100 flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="text-amber-400 shrink-0 mt-0.5" size={16} />
                    <div className="text-xs space-y-1 min-w-0">
                      <div className="font-bold text-amber-200">{authErrorDetail.title}</div>
                      <p className="text-amber-100/85 break-words">{authErrorDetail.actionableStep}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthErrorDetail(null)}
                    className="p-1.5 text-amber-300/75 hover:text-white cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* TAB 1: HERO (Simple Upload-First Cards) */}
              {adminTab === 'hero' && (
                <div className="space-y-4 min-w-0">
                  {/* Marquee Text */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                    <label className="block text-xs font-bold text-white">Hero Moving Text</label>
                    <input
                      type="text"
                      value={draftHeroConfig.marqueeText}
                      onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, marqueeText: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white"
                    />
                  </div>

                  {/* Hero Photos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Background Photo */}
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 min-w-0">
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-black border border-white/10 shrink-0">
                          {draftHeroConfig.bgImage?.trim() ? (
                            <img src={draftHeroConfig.bgImage} alt="Hero background" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/30">
                              <ImageIcon size={18} />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <span className="block text-xs font-bold text-white">Background Photo</span>
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] hover:bg-[#efeee9] text-xs font-bold cursor-pointer">
                            <Upload size={13} />
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleFileUpload(e, (url) => setDraftHeroConfig((prev) => ({ ...prev, bgImage: url })))}
                            />
                          </label>
                        </div>
                      </div>
                      <ImageStyleControls
                        compact
                        style={draftHeroConfig.bgImageStyle}
                        onChange={(nextStyle) => setDraftHeroConfig({ ...draftHeroConfig, bgImageStyle: nextStyle })}
                        themeColors={draftThemeColors}
                        onOpenBgRemover={() =>
                          setBgRemoverTarget({
                            image: draftHeroConfig.bgImage || '',
                            label: 'Hero Background',
                            onApply: (url) => setDraftHeroConfig((prev) => ({ ...prev, bgImage: url })),
                          })
                        }
                      />
                    </div>

                    {/* Portrait Photo */}
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 min-w-0">
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-black border border-white/10 shrink-0">
                          {draftHeroConfig.portraitImage?.trim() ? (
                            <img src={draftHeroConfig.portraitImage} alt="Portrait overlay" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/30">
                              <ImageIcon size={18} />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <span className="block text-xs font-bold text-white">Portrait Overlay</span>
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] hover:bg-[#efeee9] text-xs font-bold cursor-pointer">
                            <Upload size={13} />
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleFileUpload(e, (url) => setDraftHeroConfig((prev) => ({ ...prev, portraitImage: url })))}
                            />
                          </label>
                        </div>
                      </div>
                      <ImageStyleControls
                        compact
                        style={draftHeroConfig.portraitImageStyle}
                        onChange={(nextStyle) => setDraftHeroConfig({ ...draftHeroConfig, portraitImageStyle: nextStyle })}
                        themeColors={draftThemeColors}
                        onOpenBgRemover={() =>
                          setBgRemoverTarget({
                            image: draftHeroConfig.portraitImage || '',
                            label: 'Portrait Overlay',
                            onApply: (url) => setDraftHeroConfig((prev) => ({ ...prev, portraitImage: url })),
                          })
                        }
                      />
                    </div>
                  </div>

                  {/* Brand Logo */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">Header Brand Logo</span>
                      {draftHeroConfig.logoImage?.trim() && (
                        <button
                          type="button"
                          onClick={() => setDraftHeroConfig({ ...draftHeroConfig, logoImage: '' })}
                          className="text-xs font-semibold text-red-300 hover:text-red-200 cursor-pointer"
                        >
                          Remove Image
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-20 h-14 rounded-xl bg-black/50 border border-white/10 flex items-center justify-center p-2 shrink-0 overflow-hidden">
                        {draftHeroConfig.logoImage?.trim() ? (
                          <img src={draftHeroConfig.logoImage} alt="Logo preview" className="max-h-full max-w-full object-contain" />
                        ) : (
                          <span className="text-xs text-white/60 truncate">{draftHeroConfig.logoText?.trim() || 'ULTRA'}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer">
                          <Upload size={13} />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e, (url) => setDraftHeroConfig((prev) => ({ ...prev, logoImage: url })))}
                          />
                        </label>
                        {draftHeroConfig.logoImage?.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setBgRemoverTarget({
                                image: draftHeroConfig.logoImage || '',
                                label: 'Header Logo',
                                onApply: (url) => setDraftHeroConfig((prev) => ({ ...prev, logoImage: url })),
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ebd2d8]/15 text-xs font-bold text-[#ebd2d8] cursor-pointer"
                          >
                            <Eraser size={13} />
                            <span>Remove BG</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowHeroAdvanced((prev) => !prev)}
                      className="text-xs font-semibold text-[#ebd2d8] flex items-center gap-1 cursor-pointer py-1"
                    >
                      <span>{showHeroAdvanced ? 'Hide Logo Size & Image URLs' : 'Logo Size, Text & URLs'}</span>
                      {showHeroAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {showHeroAdvanced && (
                      <div className="pt-2 border-t border-white/10 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-white/70 mb-1">Logo Brand Text</label>
                            <input
                              type="text"
                              value={draftHeroConfig.logoText ?? 'ULTRA'}
                              onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, logoText: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-xs font-semibold text-white/70 mb-1">
                              <span>Logo Size</span>
                              <span className="font-mono text-[#ebd2d8]">{draftHeroConfig.logoSize ?? 40}px</span>
                            </div>
                            <input
                              type="range"
                              min={20}
                              max={120}
                              value={draftHeroConfig.logoSize ?? 40}
                              onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, logoSize: Number(e.target.value) })}
                              className="w-full h-8 accent-[#ebd2d8] cursor-pointer"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-white/65 mb-1">Background Image URL</label>
                            <input
                              type="text"
                              value={draftHeroConfig.bgImage}
                              onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, bgImage: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-white/65 mb-1">Portrait Image URL</label>
                            <input
                              type="text"
                              value={draftHeroConfig.portraitImage}
                              onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, portraitImage: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDraftHeroConfig({ ...draftHeroConfig, logoMatchTheme: !draftHeroConfig.logoMatchTheme })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                              draftHeroConfig.logoMatchTheme ? 'bg-[#ebd2d8] text-[#3d111e]' : 'bg-white/10 text-white/80'
                            }`}
                          >
                            Match Theme
                          </button>
                          <select
                            value={draftHeroConfig.logoBlendMode || 'normal'}
                            onChange={(e) =>
                              setDraftHeroConfig({
                                ...draftHeroConfig,
                                logoBlendMode: e.target.value as HeroConfig['logoBlendMode'],
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-base sm:text-xs text-white"
                          >
                            <option value="normal">Normal BG</option>
                            <option value="screen">Hide Black BG</option>
                            <option value="multiply">Hide White BG</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: TEXT & HEADINGS */}
              {adminTab === 'copy' && (
                <div className="space-y-4 min-w-0">
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                    <label className="block text-xs font-bold text-white">Hero Scrolling Name</label>
                    <input
                      type="text"
                      value={draftHeroConfig.marqueeText}
                      onChange={(e) => setDraftHeroConfig({ ...draftHeroConfig, marqueeText: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white"
                    />
                  </div>

                  {([
                    {
                      label: 'Wellness Section',
                      kickerKey: 'wellnessKicker' as const,
                      titleKey: 'wellnessTitle' as const,
                      subtitleKey: 'wellnessSubtitle' as const,
                    },
                    { label: 'Gallery Section', titleKey: 'galleryTitle' as const },
                    { label: 'Journal Section', titleKey: 'blogTitle' as const },
                    { label: 'Products Section', titleKey: 'ultraTitle' as const },
                  ] as Array<{
                    label: string;
                    titleKey: 'wellnessTitle' | 'galleryTitle' | 'blogTitle' | 'ultraTitle';
                    kickerKey?: 'wellnessKicker';
                    subtitleKey?: 'wellnessSubtitle';
                  }>).map((section) => (
                    <div key={section.titleKey} className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 min-w-0">
                      <span className="block text-xs font-bold text-[#ebd2d8]">{section.label}</span>
                      <div className={section.kickerKey ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
                        {section.kickerKey && (
                          <div>
                            <label className="block text-xs font-semibold text-white/70 mb-1">Small Tag</label>
                            <input
                              type="text"
                              value={draftSectionCopy[section.kickerKey]}
                              onChange={(e) => setDraftSectionCopy({ ...draftSectionCopy, [section.kickerKey!]: e.target.value })}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-semibold text-white/70 mb-1">Heading</label>
                          <input
                            type="text"
                            value={draftSectionCopy[section.titleKey]}
                            onChange={(e) => setDraftSectionCopy({ ...draftSectionCopy, [section.titleKey]: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white font-semibold"
                          />
                        </div>
                      </div>
                      {section.subtitleKey && (
                        <div>
                          <label className="block text-xs font-semibold text-white/70 mb-1">Intro Description</label>
                          <textarea
                            rows={2}
                            value={draftSectionCopy[section.subtitleKey]}
                            onChange={(e) => setDraftSectionCopy({ ...draftSectionCopy, [section.subtitleKey!]: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: JOURNAL */}
              {adminTab === 'blog' && (
                <BlogAdminEditor
                  draftBlogPosts={draftBlogPosts}
                  setDraftBlogPosts={setDraftBlogPosts}
                  draftSectionCopy={draftSectionCopy}
                  setDraftSectionCopy={setDraftSectionCopy}
                  draftThemeColors={draftThemeColors}
                  onFileUpload={handleFileUpload}
                  onMultiFileUpload={handleMultiFileUpload}
                  onOpenBgRemover={(image, label, onApply) =>
                    setBgRemoverTarget({ image, label, onApply })
                  }
                />
              )}

              {/* TAB 4: GALLERY */}
              {adminTab === 'gallery' && (
                <div className="space-y-4 min-w-0">
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-white/75 mb-1.5">Layout</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'all', label: 'Editorial' },
                            { id: 'compact', label: 'Compact' },
                            { id: 'large', label: 'Large' },
                          ].map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => setDraftGalleryFilter(option.id as GalleryFilterMode)}
                              className={`py-2 px-2 rounded-xl text-xs font-bold cursor-pointer ${
                                draftGalleryFilter === option.id
                                  ? 'bg-[#ebd2d8] text-[#3d111e]'
                                  : 'bg-black/40 text-white/75'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-white/75 mb-1.5">Title Style</label>
                        <select
                          value={draftTextAnimStyle}
                          onChange={(e) => setDraftTextAnimStyle(e.target.value as TextAnimStyle)}
                          className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-base sm:text-xs text-white"
                        >
                          <option value="pulse">Soft Glow</option>
                          <option value="marquee">Scrolling Text</option>
                          <option value="float">Gentle Float</option>
                          <option value="fadeUp">Fade Up</option>
                          <option value="none">Still</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white">Gallery Tiles ({draftGalleryItems.length})</h4>
                    <button
                      type="button"
                      onClick={() => {
                        const newItem = {
                          id: Date.now(),
                          title: 'NEW STUDIO SNAP',
                          subtitle: `0${draftGalleryItems.length + 1} / ATMOSPHERE`,
                          image: BG_IMAGE_URL,
                          size: 'col-span-1 row-span-1',
                          textPosition: 'bottom-left',
                        };
                        setDraftGalleryItems([...draftGalleryItems, newItem]);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Plus size={15} /> <span>Add Photo</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {draftGalleryItems.map((item) => {
                      const isExpanded = expandedGalleryId === item.id;
                      return (
                        <div key={item.id} className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3 min-w-0">
                          <div className="flex items-center gap-3">
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-black border border-white/10 shrink-0 flex items-center justify-center">
                              {item.image?.trim() ? (
                                <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                              ) : (
                                <ImageIcon size={18} className="text-white/30" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0 space-y-2">
                              <input
                                type="text"
                                value={item.title}
                                placeholder="Tile title"
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftGalleryItems(draftGalleryItems.map((g) => (g.id === item.id ? { ...g, title: val } : g)));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white font-bold uppercase"
                              />
                              <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer">
                                  <Upload size={13} />
                                  <span>Replace</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const targetId = item.id;
                                      handleFileUpload(e, (url) =>
                                        setDraftGalleryItems((prev) =>
                                          prev.map((g) => (g.id === targetId ? { ...g, image: url } : g))
                                        )
                                      );
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setExpandedGalleryId(isExpanded ? null : item.id)}
                                  className="px-2.5 py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-[#ebd2d8] cursor-pointer"
                                >
                                  {isExpanded ? 'Less' : 'More'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDraftGalleryItems(draftGalleryItems.filter((g) => g.id !== item.id))}
                                  className="ml-auto p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                                  title="Delete Tile"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="pt-2 border-t border-white/10 space-y-3">
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-white/65 mb-1">Tile Size</label>
                                  <select
                                    value={item.size}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraftGalleryItems(draftGalleryItems.map((g) => (g.id === item.id ? { ...g, size: val } : g)));
                                    }}
                                    className="w-full px-2.5 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                                  >
                                    <option value="col-span-1 row-span-1">1x1 Standard</option>
                                    <option value="col-span-1 md:col-span-2 row-span-1">2x1 Wide</option>
                                    <option value="col-span-1 row-span-2">1x2 Tall</option>
                                    <option value="col-span-1 md:col-span-2 row-span-2">2x2 Large</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-white/65 mb-1">Text Spot</label>
                                  <select
                                    value={item.textPosition}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraftGalleryItems(draftGalleryItems.map((g) => (g.id === item.id ? { ...g, textPosition: val } : g)));
                                    }}
                                    className="w-full px-2.5 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                                  >
                                    <option value="top-left">Top Left</option>
                                    <option value="top-center">Top Center</option>
                                    <option value="top-right">Top Right</option>
                                    <option value="bottom-left">Bottom Left</option>
                                    <option value="bottom-center">Bottom Center</option>
                                    <option value="bottom-right">Bottom Right</option>
                                  </select>
                                </div>
                              </div>

                              <ImageStyleControls
                                compact
                                style={item.imageStyle}
                                onChange={(nextStyle) =>
                                  setDraftGalleryItems(
                                    draftGalleryItems.map((g) => (g.id === item.id ? { ...g, imageStyle: nextStyle } : g))
                                  )
                                }
                                themeColors={draftThemeColors}
                                onOpenBgRemover={() =>
                                  setBgRemoverTarget({
                                    image: item.image || '',
                                    label: `Gallery: ${item.title}`,
                                    onApply: (url) =>
                                      setDraftGalleryItems((prev) =>
                                        prev.map((g) => (g.id === item.id ? { ...g, image: url } : g))
                                      ),
                                  })
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 5: PRODUCTS */}
              {adminTab === 'products' && (
                <div className="space-y-4 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white">Collection Items ({draftUltraProducts.length})</h4>
                    {draftUltraProducts.length < 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftUltraProducts(JSON.parse(JSON.stringify(DEFAULT_STUDIO_FORMAT.ultraProducts)));
                        }}
                        className="px-3 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={13} /> <span>Restore 3 Items</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-4">
                    {draftUltraProducts.map((prod) => {
                      const isExpanded = expandedProductId === prod.id;
                      return (
                        <div key={prod.id} className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3.5 min-w-0">
                          <div className="flex items-center gap-3">
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-black border border-white/10 shrink-0 flex items-center justify-center">
                              {prod.image?.trim() ? (
                                <img src={prod.image} alt={prod.title} className="w-full h-full object-cover" />
                              ) : (
                                <ImageIcon size={18} className="text-white/30" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0 space-y-2">
                              <input
                                type="text"
                                value={prod.title}
                                placeholder="Product name"
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftUltraProducts(draftUltraProducts.map((p) => (p.id === prod.id ? { ...p, title: val } : p)));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white font-bold"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer">
                                  <Upload size={13} />
                                  <span>Cover Photo</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const targetId = prod.id;
                                      handleFileUpload(e, (url) =>
                                        setDraftUltraProducts((prev) =>
                                          prev.map((p) => (p.id === targetId ? { ...p, image: url } : p))
                                        )
                                      );
                                    }}
                                  />
                                </label>
                                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#ebd2d8]/15 text-[#ebd2d8] text-xs font-semibold cursor-pointer">
                                  <Plus size={13} />
                                  <span>Gallery ({(prod.additionalImages || []).length})</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => {
                                      const targetId = prod.id;
                                      handleMultiFileUpload(e, (urls) =>
                                        setDraftUltraProducts((prev) =>
                                          prev.map((p) =>
                                            p.id === targetId
                                              ? {
                                                  ...p,
                                                  additionalImages: [...(p.additionalImages || []), ...urls].slice(0, 10),
                                                }
                                              : p
                                          )
                                        )
                                      );
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-white/70 mb-1">
                                Price (MWK) &middot; <span className="text-[#ebd2d8]">{formatUltraPrice(prod.price)}</span>
                              </label>
                              <input
                                type="number"
                                min={0}
                                step={500}
                                value={prod.price}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  setDraftUltraProducts(draftUltraProducts.map((p) => (p.id === prod.id ? { ...p, price: val } : p)));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white font-bold"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-white/70 mb-1">Description</label>
                              <input
                                type="text"
                                value={prod.description || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftUltraProducts(draftUltraProducts.map((p) => (p.id === prod.id ? { ...p, description: val } : p)));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                              />
                            </div>
                          </div>

                          {(prod.additionalImages || []).length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {(prod.additionalImages || []).map((extraUrl, idx) => (
                                <div key={idx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-white/15 bg-black">
                                  <img src={extraUrl} alt={`Extra ${idx + 1}`} className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftUltraProducts((prev) =>
                                        prev.map((p) =>
                                          p.id === prod.id
                                            ? {
                                                ...p,
                                                additionalImages: (p.additionalImages || []).filter((_, i) => i !== idx),
                                              }
                                            : p
                                        )
                                      )
                                    }
                                    className="absolute top-0.5 right-0.5 p-1 rounded bg-black/80 text-red-400 cursor-pointer"
                                    title="Remove photo"
                                  >
                                    <Trash2 size={10} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedProductId(isExpanded ? null : prod.id)}
                            className="text-xs font-semibold text-[#ebd2d8] flex items-center gap-1 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Hide Image Style & Category' : 'Image Style & Category'}</span>
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>

                          {isExpanded && (
                            <div className="space-y-3 pt-1">
                              <div>
                                <label className="block text-xs font-semibold text-white/70 mb-1">Category</label>
                                <input
                                  type="text"
                                  value={prod.category}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftUltraProducts(draftUltraProducts.map((p) => (p.id === prod.id ? { ...p, category: val } : p)));
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                                />
                              </div>
                              <ImageStyleControls
                                compact
                                style={prod.imageStyle}
                                onChange={(nextStyle) =>
                                  setDraftUltraProducts(
                                    draftUltraProducts.map((p) => (p.id === prod.id ? { ...p, imageStyle: nextStyle } : p))
                                  )
                                }
                                themeColors={draftThemeColors}
                                onOpenBgRemover={() =>
                                  setBgRemoverTarget({
                                    image: prod.image || '',
                                    label: `Product: ${prod.title}`,
                                    onApply: (url) =>
                                      setDraftUltraProducts((prev) =>
                                        prev.map((p) => (p.id === prod.id ? { ...p, image: url } : p))
                                      ),
                                  })
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 6: THEME & ACCOUNT */}
              {adminTab === 'colors' && (
                <div className="space-y-5 min-w-0">
                  <div>
                    <h4 className="text-sm font-bold text-white mb-2">Studio Color Presets</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { name: 'Studio Clay', wine: '#785948', blush: '#eed8c9', cardBg: '#886451', cream: '#f8f1ec', wellnessBg: '#694C3D', wellnessIcon: '#f0d8c8' },
                        { name: 'Light Oat Latte', wine: '#dac6b3', blush: '#6e4e3a', cardBg: '#e4d4c5', cream: '#2e2018', wellnessBg: '#cebaa7', wellnessIcon: '#3d2a1f' },
                        { name: 'Warm Cashmere', wine: '#7d6251', blush: '#f5e6da', cardBg: '#8f7361', cream: '#fcf8f3', wellnessBg: '#886e5c', wellnessIcon: '#fbf0e6' },
                        { name: 'Wine & Sage', wine: '#3f1220', blush: '#ebd2d8', cardBg: '#52192b', cream: '#efeee9', wellnessBg: '#637341', wellnessIcon: '#d1dee7' },
                        { name: 'Nordic Sage', wine: '#2f3e35', blush: '#a3b19a', cardBg: '#3a4d40', cream: '#f4f6f4', wellnessBg: '#243329', wellnessIcon: '#c1d0c4' },
                        { name: 'Espresso', wine: '#2b1d16', blush: '#c68b59', cardBg: '#3d281f', cream: '#fdfbf7', wellnessBg: '#211611', wellnessIcon: '#e5b892' },
                        { name: 'Charcoal & Rose', wine: '#1c1c1e', blush: '#d4a5a5', cardBg: '#2c2c2e', cream: '#f2f2f7', wellnessBg: '#282428', wellnessIcon: '#f2c4c4' },
                        { name: 'Obsidian Gold', wine: '#0f0f0f', blush: '#d4af37', cardBg: '#1a1a1a', cream: '#fcfbfa', wellnessBg: '#1c2419', wellnessIcon: '#e5c158' },
                      ].map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() =>
                            setDraftThemeColors({
                              wine: preset.wine,
                              blush: preset.blush,
                              cardBg: preset.cardBg,
                              cream: preset.cream,
                              wellnessBg: preset.wellnessBg,
                              wellnessIcon: preset.wellnessIcon,
                              paletteVersion: STUDIO_CLAY_PALETTE_VERSION,
                            })
                          }
                          className={`p-3 rounded-2xl border text-left cursor-pointer flex flex-col justify-between min-h-[74px] ${
                            draftThemeColors.wine === preset.wine && draftThemeColors.wellnessBg === preset.wellnessBg
                              ? 'border-[#ebd2d8] bg-white/10 ring-1 ring-[#ebd2d8]'
                              : 'border-white/10 bg-white/[0.03]'
                          }`}
                        >
                          <span className="text-xs font-bold text-white truncate">{preset.name}</span>
                          <div className="flex items-center gap-1.5 mt-2">
                            <span className="w-3.5 h-3.5 rounded-full border border-white/25" style={{ backgroundColor: preset.wine }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-white/25" style={{ backgroundColor: preset.blush }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-white/25" style={{ backgroundColor: preset.wellnessBg }} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Color Pickers */}
                  <div>
                    <h4 className="text-sm font-bold text-white mb-2">Custom Colors</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { key: 'wine' as const, label: 'Page BG' },
                        { key: 'wellnessBg' as const, label: 'Wellness BG' },
                        { key: 'cardBg' as const, label: 'Card BG' },
                        { key: 'blush' as const, label: 'Accent' },
                        { key: 'cream' as const, label: 'Main Text' },
                        { key: 'wellnessIcon' as const, label: 'Icons' },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="p-3 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-white truncate">{item.label}</span>
                          <input
                            type="color"
                            value={draftThemeColors[item.key]}
                            onChange={(e) =>
                              setDraftThemeColors({
                                ...draftThemeColors,
                                [item.key]: e.target.value,
                                paletteVersion: STUDIO_CLAY_PALETTE_VERSION,
                              })
                            }
                            className="w-8 h-8 rounded cursor-pointer bg-transparent border-0 shrink-0"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Simple Account & Reset */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Cloud size={18} className={adminUser && isAdminVerified ? 'text-emerald-300 shrink-0' : 'text-white/50 shrink-0'} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {adminUser && isAdminVerified ? `Signed in: ${adminUser.email}` : 'Cloud Sync Account'}
                        </div>
                        <div className="text-[11px] text-white/55">
                          {adminUser && isAdminVerified ? 'Live Firestore sync ready' : 'Sign in with Google to publish live'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isSavingCloud}
                        onClick={() => void handleSaveAndApply('all images')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/30 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Cloud size={13} />
                        <span>{isSavingCloud ? 'Saving Images...' : 'Save All Images to Firebase'}</span>
                      </button>
                      {adminUser && isAdminVerified ? (
                        <button
                          type="button"
                          onClick={() => void signOutAdmin()}
                          className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut size={13} />
                          <span>Sign Out</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleAdminSignIn()}
                          className="px-3.5 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogIn size={13} />
                          <span>Sign In Google</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDraftHeroConfig({ ...DEFAULT_STUDIO_FORMAT.heroConfig });
                          setDraftSectionCopy({ ...DEFAULT_STUDIO_FORMAT.sectionCopy });
                          setDraftQualifierBullets([...DEFAULT_STUDIO_FORMAT.qualifierBullets]);
                          setDraftThemeColors({ ...DEFAULT_STUDIO_FORMAT.themeColors });
                          setDraftGalleryFilter(DEFAULT_STUDIO_FORMAT.galleryFilter);
                          setDraftTextAnimStyle(DEFAULT_STUDIO_FORMAT.textAnimStyle);
                          setDraftGalleryItems(JSON.parse(JSON.stringify(DEFAULT_STUDIO_FORMAT.galleryItems)));
                          setDraftBlogPosts(JSON.parse(JSON.stringify(DEFAULT_STUDIO_FORMAT.blogPosts)));
                          setDraftUltraProducts(JSON.parse(JSON.stringify(DEFAULT_STUDIO_FORMAT.ultraProducts)));
                          showToast('success', 'Restored default studio settings to draft');
                        }}
                        className="px-3 py-2 rounded-xl bg-red-500/15 text-red-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer (Automatically hides on mobile while software keyboard is open) */}
            {!(adminViewport?.keyboardOpen) && (
              <div
                className="px-4 py-3 sm:px-6 sm:py-3.5 border-t flex items-center justify-between gap-2.5 backdrop-blur-md shrink-0"
                style={{
                  backgroundColor: isLightHexColor(themeColors.wine)
                    ? 'rgba(34, 24, 18, 0.72)'
                    : hexToRgba(themeColors.wine, 0.62),
                  borderColor: hexToRgba(themeColors.blush, 0.18),
                }}
              >
                <span className="hidden sm:inline text-xs text-white/55 truncate">
                  {adminUser && isAdminVerified
                    ? `Connected as ${adminUser.email}`
                    : `Sign in (${ADMIN_EMAIL}) when saving live`}
                </span>
                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setIsAdminOpen(false)}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-full bg-white/10 text-white text-xs font-bold hover:bg-white/20 cursor-pointer min-h-[42px]"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={isSavingCloud}
                    onClick={async () => {
                      const ok = await handleSaveAndApply();
                      if (ok) setIsAdminOpen(false);
                    }}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[#ebd2d8] text-[#3d111e] text-xs font-bold shadow-lg hover:bg-[#efeee9] disabled:opacity-60 cursor-pointer disabled:cursor-wait flex items-center justify-center gap-1.5 min-h-[42px]"
                  >
                    <Save size={14} />
                    <span>{isSavingCloud ? 'Saving...' : 'Save & Close'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1:1 CONSULTATION BOOKING MODAL */}
      {isBookingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-md">
          <div
            className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#f6f1ea] text-[#4f3a2e] rounded-2xl sm:rounded-3xl shadow-2xl p-5 sm:p-10"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <button onClick={() => setIsBookingOpen(false)} className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-full bg-[#4f3a2e]/5 text-[#4f3a2e] hover:bg-[#4f3a2e]/10 cursor-pointer">
              <X size={18} />
            </button>
            {!isSubmitted ? (
              <form onSubmit={handleBookingSubmit} className="space-y-4 sm:space-y-6">
                <div className="pr-8">
                  <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-[#4f3a2e]/65 font-semibold block mb-1">Step {bookingStep} of 2</span>
                  <h3 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#4f3a2e]">
                    {bookingStep === 1 ? 'Select Your Session Type' : 'Client Intake & Schedule'}
                  </h3>
                </div>
                {bookingStep === 1 ? (
                  <div className="space-y-2.5 sm:space-y-3">
                    {[
                      { title: 'Reformer 1:1 Elite Container', desc: '60 minutes private reformer session.', price: '$150 / session' },
                      { title: 'Posture & Core Sculpt', desc: 'Targeted spine decompression & stability.', price: '$175 / session' },
                      { title: 'Milestone Preparation Container', desc: 'Intensive 4-week private coaching block.', price: '$650 / package' },
                    ].map((item) => {
                      const isSelected = selectedSession === item.title;
                      return (
                        <div
                          key={item.title}
                          onClick={() => setSelectedSession(item.title)}
                          className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border cursor-pointer transition-colors ${
                            isSelected ? '' : 'bg-white/80 border-[#4f3a2e]/10'
                          }`}
                          style={
                            isSelected
                              ? isLightHexColor(themeColors.wine)
                                ? { backgroundColor: hexToRgba(themeColors.blush, 0.14), borderColor: themeColors.blush }
                                : { backgroundColor: themeColors.blush, borderColor: themeColors.wine }
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-xs sm:text-sm">{item.title}</span>
                            <span
                              className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full shrink-0"
                              style={
                                isLightHexColor(themeColors.wine)
                                  ? { backgroundColor: themeColors.blush, color: '#fcf8f3' }
                                  : { backgroundColor: themeColors.wine, color: themeColors.cream }
                              }
                            >
                              {item.price}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-[#4f3a2e]/70">{item.desc}</p>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setBookingStep(2)}
                      className="w-full mt-3 sm:mt-4 py-3.5 sm:py-4 rounded-full text-xs font-bold tracking-widest uppercase shadow-lg cursor-pointer"
                      style={
                        isLightHexColor(themeColors.wine)
                          ? { backgroundColor: themeColors.blush, color: '#fcf8f3' }
                          : { backgroundColor: themeColors.wine, color: themeColors.cream }
                      }
                    >
                      Continue to Schedule
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase mb-1 text-[#4f3a2e]/80">Full Name</label>
                        <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="ULTRA Client" className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl bg-white border border-[#4f3a2e]/15 text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase mb-1 text-[#4f3a2e]/80">Email Address</label>
                        <input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="ultra@example.com" className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl bg-white border border-[#4f3a2e]/15 text-sm" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 sm:gap-3 pt-2">
                      <button type="button" onClick={() => setBookingStep(1)} className="px-5 py-3.5 sm:px-6 sm:py-4 rounded-full bg-white border border-[#4f3a2e]/20 text-[#4f3a2e] text-xs font-bold uppercase cursor-pointer">Back</button>
                      <button
                        type="submit"
                        className="flex-1 py-3.5 sm:py-4 rounded-full text-xs font-bold uppercase shadow-lg cursor-pointer"
                        style={
                          isLightHexColor(themeColors.wine)
                            ? { backgroundColor: themeColors.blush, color: '#fcf8f3' }
                            : { backgroundColor: themeColors.wine, color: themeColors.cream }
                        }
                      >
                        Confirm Request
                      </button>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <div className="text-center py-6 sm:py-8 space-y-4 sm:space-y-6">
                <div
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mx-auto text-xl sm:text-2xl shadow-xl"
                  style={
                    isLightHexColor(themeColors.wine)
                      ? { backgroundColor: themeColors.blush, color: '#fcf8f3' }
                      : { backgroundColor: themeColors.wine, color: themeColors.cream }
                  }
                >
                  ✓
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#4f3a2e]">We'll See You in Studio</h3>
                <p className="text-xs sm:text-sm text-[#4f3a2e]/80 max-w-sm mx-auto">Thank you, {formData.name}. Your consultation for {selectedSession} on {formData.date} at {formData.time} has been reserved.</p>
                <button
                  onClick={() => setIsBookingOpen(false)}
                  className="w-full sm:w-auto px-8 py-3.5 sm:py-4 rounded-full text-xs font-bold uppercase shadow-lg cursor-pointer"
                  style={
                    isLightHexColor(themeColors.wine)
                      ? { backgroundColor: themeColors.blush, color: '#fcf8f3' }
                      : { backgroundColor: themeColors.wine, color: themeColors.cream }
                  }
                >
                  Return to Portfolio
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* BACKGROUND REMOVER MODAL */}
      <BackgroundRemoverModal
        isOpen={Boolean(bgRemoverTarget)}
        initialImage={bgRemoverTarget?.image}
        targetLabel={bgRemoverTarget?.label}
        onClose={() => setBgRemoverTarget(null)}
        onApply={(url) => bgRemoverTarget?.onApply(url)}
      />
    </div>
  );
}
