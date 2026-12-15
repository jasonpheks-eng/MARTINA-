import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  Heading2,
  Image as ImageIcon,
  List,
  Minus,
  PenLine,
  Plus,
  Quote,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  calculateReadTime,
  getImageStyleProps,
  REFERENCE_IMAGE_PATH,
  WELLNESS_PILLARS,
  type BlogPost,
  type SectionCopyConfig,
  type ThemeColors,
} from '../studioFormat';
import { ArticleBodyRenderer } from './JournalSection';
import {
  getIconOptionMeta,
  getPillarMetaById,
  SELECTABLE_BLOG_ICONS,
} from './PillarIcons';
import { ImageStyleControls } from './ImageStyleControls';

const PRESET_CATEGORIES = [
  'Vitality & Growth',
  'Reformer Mechanics',
  'Nourishment & Fuel',
  'Breath & Peace',
  'Private Practice',
  'Mobility & Recovery',
  'Studio Notes',
];

interface BlogAdminEditorProps {
  draftBlogPosts: BlogPost[];
  setDraftBlogPosts: React.Dispatch<React.SetStateAction<BlogPost[]>>;
  draftSectionCopy: SectionCopyConfig;
  setDraftSectionCopy: React.Dispatch<React.SetStateAction<SectionCopyConfig>>;
  draftThemeColors: ThemeColors;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => void;
  onMultiFileUpload?: (e: React.ChangeEvent<HTMLInputElement>, callback: (urls: string[]) => void) => void;
  onOpenBgRemover: (image: string, label: string, onApply: (url: string) => void) => void;
  onSaveAndApply?: (specificTabName?: string) => void;
}

export function BlogAdminEditor({
  draftBlogPosts,
  setDraftBlogPosts,
  draftSectionCopy,
  setDraftSectionCopy,
  draftThemeColors,
  onFileUpload,
  onMultiFileUpload,
  onOpenBgRemover,
}: BlogAdminEditorProps) {
  const [activePostId, setActivePostId] = useState<number | null>(
    draftBlogPosts[0]?.id ?? null
  );
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [showPhotoTools, setShowPhotoTools] = useState(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (draftBlogPosts.length === 0) {
      setActivePostId(null);
      return;
    }
    if (!draftBlogPosts.some((p) => p.id === activePostId)) {
      setActivePostId(draftBlogPosts[0].id);
    }
  }, [draftBlogPosts, activePostId]);

  const activePost = useMemo(
    () => draftBlogPosts.find((p) => p.id === activePostId) || draftBlogPosts[0] || null,
    [draftBlogPosts, activePostId]
  );

  const activeIndex = useMemo(
    () => draftBlogPosts.findIndex((p) => p.id === activePost?.id),
    [draftBlogPosts, activePost?.id]
  );

  const updateActivePost = (patch: Partial<BlogPost>, targetId?: number) => {
    const idToUpdate = targetId ?? activePost?.id;
    if (idToUpdate === undefined || idToUpdate === null) return;
    setDraftBlogPosts((prev) =>
      prev.map((p) => (p.id === idToUpdate ? { ...p, ...patch } : p))
    );
  };

  const handleAddArticle = () => {
    const maxId = draftBlogPosts.reduce((max, p) => (p.id > max ? p.id : max), 0);
    const newId = maxId + 1;
    const newPost: BlogPost = {
      id: newId,
      title: 'New Journal Story',
      subtitle: 'Studio Notes',
      excerpt: 'Write a short summary for your clients.',
      content: `Introduce your main idea here.

## Key Focus
Share your coaching tip or movement cue.

- Cue 01: Breath and alignment
- Cue 02: Controlled spring flow`,
      date: 'Nov 2026',
      category: 'Vitality & Growth',
      image: REFERENCE_IMAGE_PATH,
      author: 'ULTRA',
      readTime: '2 min read',
      featured: false,
      status: 'published',
      pillarId: 'healthy',
      pillarIcon: 'Sprout',
      pillarMeaning: 'Vitality & Organic Growth — Rooted spinal alignment and natural daily vitality',
      takeaways: [],
    };
    setDraftBlogPosts([...draftBlogPosts, newPost]);
    setActivePostId(newId);
    setEditorMode('write');
  };

  const handleMoveArticle = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draftBlogPosts.length) return;
    const updated = [...draftBlogPosts];
    const first = updated[index];
    const second = updated[targetIndex];
    updated[index] = { ...second, id: first.id };
    updated[targetIndex] = { ...first, id: second.id };
    setDraftBlogPosts(updated);
    setActivePostId(second.id === activePost?.id ? first.id : activePost?.id ?? first.id);
  };

  const handleInsertFormatting = (snippet: string, prefixNewLine = true) => {
    if (!activePost) return;
    const current = activePost.content || '';
    const textarea = bodyTextareaRef.current;

    if (!textarea) {
      const next = current ? `${current}\n\n${snippet}` : snippet;
      updateActivePost({ content: next });
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const before = current.slice(0, start);
    const selected = current.slice(start, end);
    const after = current.slice(end);

    const needsLeadingNewline =
      prefixNewLine && before.length > 0 && !before.endsWith('\n');
    const insertion = `${needsLeadingNewline ? '\n\n' : ''}${
      selected
        ? snippet
            .replace('Heading', selected)
            .replace('Quote...', selected)
            .replace('Point', selected)
        : snippet
    }`;

    const next = `${before}${insertion}${after}`;
    updateActivePost({ content: next });

    requestAnimationFrame(() => {
      if (bodyTextareaRef.current) {
        const cursor = before.length + insertion.length;
        bodyTextareaRef.current.focus();
        bodyTextareaRef.current.setSelectionRange(cursor, cursor);
      }
    });
  };

  const activeAutoReadTime = useMemo(
    () => calculateReadTime(activePost?.content, activePost?.excerpt),
    [activePost?.content, activePost?.excerpt]
  );

  return (
    <div className="space-y-4 min-w-0">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-white truncate">
            Journal Stories ({draftBlogPosts.length})
          </h4>
          <p className="text-xs text-white/55 truncate">
            Add or edit studio stories
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddArticle}
          className="px-3.5 py-2.5 rounded-xl bg-[#ebd2d8] text-[#3d111e] hover:bg-[#efeee9] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[40px]"
        >
          <Plus size={15} />
          <span>New Story</span>
        </button>
      </div>

      {draftBlogPosts.length === 0 ? (
        <div className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 text-center space-y-3">
          <p className="text-sm text-white/75">No stories yet.</p>
          <button
            type="button"
            onClick={handleAddArticle}
            className="px-5 py-2.5 rounded-full bg-[#ebd2d8] text-[#3d111e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Create First Story</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0">
          {/* Mobile Article Switcher (Replaces long stacked list on phones) */}
          <div className="lg:hidden space-y-2 min-w-0">
            <label className="block text-xs font-semibold text-white/70">
              Select Story to Edit
            </label>
            <div className="flex items-center gap-2 min-w-0">
              <select
                value={activePost?.id ?? ''}
                onChange={(e) => setActivePostId(Number(e.target.value))}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-black/50 border border-white/15 text-base text-white font-semibold truncate"
              >
                {draftBlogPosts.map((post, idx) => (
                  <option key={post.id} value={post.id}>
                    {idx + 1}. {post.title || 'Untitled Story'}
                    {post.status === 'draft' ? ' (Draft)' : ''}
                  </option>
                ))}
              </select>
              {activePost && (
                <button
                  type="button"
                  onClick={() =>
                    setDraftBlogPosts(draftBlogPosts.filter((p) => p.id !== activePost.id))
                  }
                  className="p-2.5 rounded-xl bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  title="Delete Story"
                  aria-label="Delete Story"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Desktop Left Rail */}
          <div className="hidden lg:block lg:col-span-4 space-y-2 max-h-[580px] overflow-y-auto pr-1">
            {draftBlogPosts.map((post, idx) => {
              const isSelected = activePost?.id === post.id;
              const isDraft = post.status === 'draft';
              return (
                <div
                  key={post.id}
                  onClick={() => setActivePostId(post.id)}
                  className={`p-3 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#ebd2d8]/12 border-[#ebd2d8]'
                      : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-lg bg-black overflow-hidden shrink-0 flex items-center justify-center">
                      {post.image?.trim() ? (
                        <img
                          src={post.image}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon size={15} className="text-white/30" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#ebd2d8]">
                        {String(idx + 1).padStart(2, '0')} &middot;{' '}
                        <span className={isDraft ? 'text-amber-300' : 'text-emerald-300'}>
                          {isDraft ? 'Draft' : 'Live'}
                        </span>
                      </div>
                      <h5 className="text-xs font-bold text-white truncate">
                        {post.title || 'Untitled Story'}
                      </h5>
                    </div>
                  </div>
                  <div
                    className="flex items-center justify-between pt-1.5 border-t border-white/10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveArticle(idx, -1)}
                        className="p-1.5 rounded-md bg-white/5 text-white/75 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftBlogPosts.length - 1}
                        onClick={() => handleMoveArticle(idx, 1)}
                        className="p-1.5 rounded-md bg-white/5 text-white/75 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftBlogPosts(draftBlogPosts.filter((p) => p.id !== post.id))
                      }
                      className="p-1.5 rounded-md bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Focused Single-Story Editor */}
          {activePost && (
            <div className="lg:col-span-8 p-3.5 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-4 min-w-0">
              {/* Compact Toolbar: Edit/Preview + Status + Featured */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="inline-flex items-center gap-1 p-1 bg-black/40 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      editorMode === 'write'
                        ? 'bg-[#ebd2d8] text-[#3d111e]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <PenLine size={13} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      editorMode === 'preview'
                        ? 'bg-[#ebd2d8] text-[#3d111e]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    <Eye size={13} />
                    <span>Preview</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const nextFeatured = !activePost.featured;
                      setDraftBlogPosts(
                        draftBlogPosts.map((p) => {
                          if (p.id === activePost.id) return { ...p, featured: nextFeatured };
                          return nextFeatured ? { ...p, featured: false } : p;
                        })
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer min-h-[34px] ${
                      activePost.featured
                        ? 'bg-[#ebd2d8]/20 text-[#ebd2d8]'
                        : 'bg-white/8 text-white/70'
                    }`}
                  >
                    <Star size={12} fill={activePost.featured ? 'currentColor' : 'none'} />
                    <span>Featured</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateActivePost({
                        status: activePost.status === 'draft' ? 'published' : 'draft',
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer min-h-[34px] ${
                      activePost.status === 'draft'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {activePost.status === 'draft' ? 'Draft' : 'Live'}
                  </button>
                </div>
              </div>

              {editorMode === 'write' ? (
                <div className="space-y-4 min-w-0">
                  {/* Essential: Title & Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <label className="block text-xs font-semibold text-white/75 mb-1">
                        Story Title
                      </label>
                      <input
                        type="text"
                        value={activePost.title}
                        onChange={(e) => updateActivePost({ title: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white font-semibold"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-xs font-semibold text-white/75 mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        list="journal-category-suggestions"
                        value={activePost.category}
                        onChange={(e) => updateActivePost({ category: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white"
                      />
                      <datalist id="journal-category-suggestions">
                        {PRESET_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {/* Essential: Cover Photo & Extra Photos */}
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-black shrink-0 flex items-center justify-center border border-white/10">
                        {activePost.image?.trim() ? (
                          <img
                            src={activePost.image}
                            alt={activePost.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={20} className="text-white/30" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="px-3.5 py-2 rounded-xl bg-[#ebd2d8] text-[#3d111e] hover:bg-[#efeee9] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 min-h-[38px]">
                            <Upload size={13} />
                            <span>Upload Cover</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const targetId = activePost.id;
                                onFileUpload(e, (url) => updateActivePost({ image: url }, targetId));
                              }}
                            />
                          </label>
                          <label className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1 min-h-[38px]">
                            <Plus size={13} />
                            <span>Gallery ({(activePost.additionalImages || []).length})</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => {
                                const targetId = activePost.id;
                                if (onMultiFileUpload) {
                                  onMultiFileUpload(e, (urls) =>
                                    setDraftBlogPosts((prev) =>
                                      prev.map((p) =>
                                        p.id === targetId
                                          ? {
                                              ...p,
                                              additionalImages: [
                                                ...(p.additionalImages || []),
                                                ...urls,
                                              ].slice(0, 10),
                                            }
                                          : p
                                      )
                                    )
                                  );
                                } else {
                                  onFileUpload(e, (url) =>
                                    setDraftBlogPosts((prev) =>
                                      prev.map((p) =>
                                        p.id === targetId
                                          ? {
                                              ...p,
                                              additionalImages: [
                                                ...(p.additionalImages || []),
                                                url,
                                              ].slice(0, 10),
                                            }
                                          : p
                                      )
                                    )
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {(activePost.additionalImages || []).length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {(activePost.additionalImages || []).map((extraImg, idx) => (
                          <div
                            key={idx}
                            className="relative w-14 h-14 rounded-lg overflow-hidden bg-black border border-white/15"
                          >
                            <img
                              src={extraImg}
                              alt={`Story photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePost({
                                  additionalImages: (activePost.additionalImages || []).filter(
                                    (_, i) => i !== idx
                                  ),
                                })
                              }
                              className="absolute top-0.5 right-0.5 p-1 rounded bg-black/80 text-red-400 cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowPhotoTools((prev) => !prev)}
                      className="text-xs font-semibold text-[#ebd2d8] flex items-center gap-1 cursor-pointer py-1"
                    >
                      <span>{showPhotoTools ? 'Hide Photo URL & Style' : 'Photo URL & Style Options'}</span>
                      {showPhotoTools ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    {showPhotoTools && (
                      <div className="space-y-3 pt-1">
                        <input
                          type="text"
                          value={activePost.image}
                          placeholder="Paste image URL..."
                          onChange={(e) => updateActivePost({ image: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white font-mono"
                        />
                        <ImageStyleControls
                          compact
                          style={activePost.imageStyle}
                          onChange={(nextStyle) => updateActivePost({ imageStyle: nextStyle })}
                          themeColors={draftThemeColors}
                          onOpenBgRemover={() =>
                            onOpenBgRemover(
                              activePost.image || '',
                              `Story: ${activePost.title || 'Cover'}`,
                              (url) => updateActivePost({ image: url })
                            )
                          }
                        />
                      </div>
                    )}
                  </div>

                  {/* Essential: Summary */}
                  <div>
                    <label className="block text-xs font-semibold text-white/75 mb-1">
                      Short Summary
                    </label>
                    <textarea
                      rows={2}
                      value={activePost.excerpt}
                      onChange={(e) => updateActivePost({ excerpt: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/15 text-base sm:text-sm text-white leading-relaxed"
                    />
                  </div>

                  {/* Essential: Story Content */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-white/75">
                        Story Content
                      </label>
                      <span className="text-[11px] text-white/50">{activeAutoReadTime}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleInsertFormatting('**Bold**', false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-white cursor-pointer"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertFormatting('*Italic*', false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs italic text-white cursor-pointer"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertFormatting('## Heading')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Heading2 size={12} />
                        <span>Heading</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertFormatting('> "Quote..."')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Quote size={12} />
                        <span>Quote</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertFormatting('- Point')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <List size={12} />
                        <span>List</span>
                      </button>
                    </div>

                    <textarea
                      ref={bodyTextareaRef}
                      rows={6}
                      value={activePost.content || ''}
                      placeholder="Write your story here..."
                      onChange={(e) => updateActivePost({ content: e.target.value })}
                      className="w-full px-3.5 py-3 rounded-xl bg-black/50 border border-white/20 text-base sm:text-sm text-white leading-relaxed focus:border-[#ebd2d8] focus:outline-none"
                    />
                  </div>

                  {/* Optional Advanced Details Accordion */}
                  <div className="rounded-xl bg-black/25 border border-white/10 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowMoreDetails((prev) => !prev)}
                      className="w-full px-3.5 py-3 flex items-center justify-between text-xs font-semibold text-white/85 cursor-pointer hover:bg-white/5"
                    >
                      <span>More Options (Subtitle, Pillar Icon, Takeaways, Order)</span>
                      {showMoreDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {showMoreDetails && (
                      <div className="p-3.5 border-t border-white/10 space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-white/70 mb-1">
                            Journal Section Heading
                          </label>
                          <input
                            type="text"
                            value={draftSectionCopy.blogTitle}
                            onChange={(e) =>
                              setDraftSectionCopy({ ...draftSectionCopy, blogTitle: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-white/70 mb-1">
                              Subtitle
                            </label>
                            <input
                              type="text"
                              value={activePost.subtitle || ''}
                              onChange={(e) => updateActivePost({ subtitle: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-white/70 mb-1">
                              Date
                            </label>
                            <input
                              type="text"
                              value={activePost.date}
                              onChange={(e) => updateActivePost({ date: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-white/70 mb-1">
                              Author
                            </label>
                            <input
                              type="text"
                              value={activePost.author || ''}
                              onChange={(e) => updateActivePost({ author: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                            />
                          </div>
                        </div>

                        {/* Pillar */}
                        <div>
                          <label className="block text-xs font-semibold text-white/70 mb-1.5">
                            Wellness Pillar
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {WELLNESS_PILLARS.map((pillar) => {
                              const isSelectedPillar = activePost.pillarId === pillar.id;
                              const PillarIconComp = getIconOptionMeta(pillar.defaultIcon).icon;
                              return (
                                <button
                                  key={pillar.id}
                                  type="button"
                                  onClick={() =>
                                    updateActivePost({
                                      pillarId: pillar.id,
                                      pillarIcon: pillar.defaultIcon,
                                      pillarMeaning: `${pillar.meaning} — ${pillar.benefits.join(', ')}`,
                                    })
                                  }
                                  className={`p-2 rounded-lg border text-left cursor-pointer flex items-center gap-2 ${
                                    isSelectedPillar
                                      ? 'bg-[#637341]/55 border-[#d1dee7] text-white'
                                      : 'bg-black/40 border-white/10 text-white/75'
                                  }`}
                                >
                                  <PillarIconComp size={14} className="shrink-0 text-[#d1dee7]" />
                                  <span className="text-[11px] font-bold truncate">
                                    {pillar.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Icon Picker */}
                        <div>
                          <label className="block text-xs font-semibold text-white/70 mb-1.5">
                            Story Icon
                          </label>
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePost({
                                  pillarId: '',
                                  pillarIcon: 'none',
                                  pillarMeaning: '',
                                })
                              }
                              className={`p-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer ${
                                activePost.pillarIcon === 'none'
                                  ? 'bg-red-500/20 text-red-200 border-red-400/50'
                                  : 'bg-black/40 text-white/60 border-white/10'
                              }`}
                            >
                              <Minus size={14} />
                              <span className="text-[10px] font-bold">None</span>
                            </button>
                            {SELECTABLE_BLOG_ICONS.map((iconOpt) => {
                              const IconComp = iconOpt.icon;
                              const isIconSelected =
                                activePost.pillarIcon !== 'none' &&
                                (activePost.pillarIcon ||
                                  getPillarMetaById(activePost.pillarId)?.defaultIcon) === iconOpt.name;
                              return (
                                <button
                                  key={iconOpt.name}
                                  type="button"
                                  onClick={() =>
                                    updateActivePost({
                                      pillarIcon: iconOpt.name,
                                      pillarMeaning: activePost.pillarMeaning || iconOpt.hint,
                                    })
                                  }
                                  className={`p-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer ${
                                    isIconSelected
                                      ? 'bg-[#ebd2d8] text-[#3d111e] border-[#ebd2d8]'
                                      : 'bg-black/40 text-white/75 border-white/10'
                                  }`}
                                >
                                  <IconComp size={14} />
                                  <span className="text-[10px] font-bold">{iconOpt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Takeaways */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-white/70">
                              Key Takeaways
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePost({
                                  takeaways: [...(activePost.takeaways || []), 'New takeaway'],
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={12} />
                              <span>Add</span>
                            </button>
                          </div>
                          {(activePost.takeaways || []).map((point, tIdx) => (
                            <div key={tIdx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={point}
                                onChange={(e) => {
                                  const next = [...(activePost.takeaways || [])];
                                  next[tIdx] = e.target.value;
                                  updateActivePost({ takeaways: next });
                                }}
                                className="flex-1 px-3 py-2 rounded-lg bg-black/45 border border-white/15 text-base sm:text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (activePost.takeaways || []).filter((_, i) => i !== tIdx);
                                  updateActivePost({ takeaways: next });
                                }}
                                className="p-2 rounded-lg bg-red-500/10 text-red-400 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Reorder on mobile */}
                        {activeIndex >= 0 && draftBlogPosts.length > 1 && (
                          <div className="flex items-center justify-between pt-2 border-t border-white/10 lg:hidden">
                            <span className="text-xs text-white/65">Order in Journal</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={activeIndex === 0}
                                onClick={() => handleMoveArticle(activeIndex, -1)}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white disabled:opacity-35 cursor-pointer"
                              >
                                Move Up
                              </button>
                              <button
                                type="button"
                                disabled={activeIndex === draftBlogPosts.length - 1}
                                onClick={() => handleMoveArticle(activeIndex, 1)}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white disabled:opacity-35 cursor-pointer"
                              >
                                Move Down
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Single Clean Preview */
                <div
                  className="p-4 sm:p-6 rounded-2xl space-y-4 max-h-[60vh] overflow-y-auto"
                  style={{
                    backgroundColor: draftThemeColors.wine,
                    color: draftThemeColors.cream,
                  }}
                >
                  {(() => {
                    const imgProps = getImageStyleProps(activePost.imageStyle, draftThemeColors);
                    return activePost.image?.trim() ? (
                      <div className="h-44 rounded-xl overflow-hidden">
                        <img
                          src={activePost.image}
                          alt={activePost.title}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full ${imgProps.fitClass}`}
                          style={imgProps.imgStyle as React.CSSProperties}
                        />
                      </div>
                    ) : null;
                  })()}
                  <div className="text-xs opacity-75">
                    {activePost.category} &middot; {activePost.date}
                  </div>
                  <h3 className="text-xl font-bold leading-snug">{activePost.title}</h3>
                  <ArticleBodyRenderer
                    content={activePost.content || activePost.excerpt}
                    themeColors={draftThemeColors}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
