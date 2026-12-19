import { GlassButton } from "../ui/glass-button";
import { ToolBackButton } from '../common/ToolHeader';
import React, { useEffect, useState, useMemo } from 'react';
import { 
  InspirationItem, 
  InspirationCategory, 
  ParticipantRole,
  IndustryPlaylist
} from '../../types';
import { InspirationCard } from './InspirationCard';
import { QueuedImage } from './QueuedImage';
import { InspirationFormModal } from './InspirationFormModal';
import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import { categoryIcon } from './categoryIcon';
import { inspirationThumbnail } from './inspirationThumbnail';
import { X, Gift, WashingMachine, Boxes, Plus, Pencil, Trash2, Utensils, GlassWater, Sparkles, Flower2, Building2, Car, Gem, Cpu, Dumbbell, Coffee, HeartPulse, Shirt, GraduationCap, Plane, BedDouble, Landmark, Camera, PawPrint, ShoppingBag, ScanLine, Armchair, Gamepad2, Palette, Megaphone, Package, Wrench, Layers, ChevronRight, ExternalLink } from 'lucide-react';

import { BackIcon } from '../common/BackIcon';
function InspirationCover({ src, name, fallback }: { src?: string; name: string; fallback: React.ReactNode }) {
  const [attempt, setAttempt] = useState(0);
  if (!src || attempt >= 2) return <div className="inspiration-cover-fallback" aria-label={name}>{fallback}</div>;
  return <QueuedImage src={attempt ? src : inspirationThumbnail(src)} alt={name}
    onError={() => setAttempt(value => value + 1)} className="w-full h-full object-cover " />;
}

function CategoryCover({ sources, name, fallback }: { sources: string[]; name: string; fallback: React.ReactNode }) {
  return <InspirationCover src={sources[0]} name={name} fallback={fallback} />;
}

interface ClientInspirationModalProps {
  items: InspirationItem[];
  initialClientId?: string;
  categories?: { id: string; name: string }[];
  onRenameCategory?: (id: string, name: string) => Promise<boolean>;
  onAddCategory?: (name: string) => Promise<boolean>;
  onDeleteCategory?: (id: string) => Promise<boolean>;
  error?: string;
  onClose: () => void;
  onAddItem: (item: InspirationItem) => Promise<boolean>;
  onUpdateItem: (item: InspirationItem) => Promise<boolean>;
  onDeleteItem: (itemId: string) => Promise<boolean>;
  onTogglePin?: (itemId: string) => void;
  onToggleLike?: (itemId: string) => void;
  teamBoard?: boolean;
  currentUser: {
    id: string;
    displayName: string;
    username: string;
    avatar?: string;
    role?: ParticipantRole;
  };
  embedded?: boolean;
}

export const ClientInspirationModal: React.FC<ClientInspirationModalProps> = ({
  items,
  initialClientId,
  categories = [],
  onRenameCategory,
  onAddCategory,
  onDeleteCategory,
  error,
  onClose,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  teamBoard = false,
  currentUser,
  embedded = false,
}) => {
  // Map playlist ID to industryType
  const playlistIndustryTypeMap: Record<string, string> = {
    'pl_restaurant': 'restaurant_food',
    'pl_juice': 'juice',
    'pl_cleaning': 'cleaning_service',
    'pl_beauty': 'beauty_products',
    'pl_carwash': 'car_wash',
    'pl_realestate': 'real_estate',
    'pl_jewelry': 'luxury_jewelry',
    'pl_smartcity': 'smart_city'
  };

  // State: null = Section Grid (Left phone screen), string = Section Gallery (Right phone screen)
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(() => {
    return null;
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [renameCategory, setRenameCategory] = useState<{ id: string; name: string } | null>(null);
  const [renameBusy, setRenameBusy] = useState(false);
  const [renameError, setRenameError] = useState('');
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [deleteCategoryOpen, setDeleteCategoryOpen] = useState(false);
  const [selectedLightboxImage, setSelectedLightboxImage] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedLightboxImage) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedLightboxImage(null);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selectedLightboxImage]);

  const [categoryName, setCategoryName] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState('');
  const playlists: IndustryPlaylist[] = categories.map(category => ({
    ...category, industry: category.name, clientId: category.id, clientName: category.name, itemCount: 0, coverImage: '',
  }));

  // Active playlist
  const activePlaylist = useMemo(() => {
    if (!selectedPlaylistId) return null;
    return playlists.find((p) => p.id === selectedPlaylistId) || null;
  }, [selectedPlaylistId, categories]);

  // Helper icon for section
  const getSectionIcon = (iconName?: string, size = 18) => {
    switch (iconName) {
      case 'WashingMachine':
        return <WashingMachine size={size} />;
      case 'Boxes':
        return <Boxes size={size} />;
      case 'Gift':
        return <Gift size={size} />;
      case 'Utensils':
        return <Utensils size={size} />;
      case 'GlassWater':
        return <GlassWater size={size} />;
      case 'Flower2':
        return <Flower2 size={size} />;
      case 'Building2':
        return <Building2 size={size} />;
      case 'Car':
        return <Car size={size} />;
      case 'Gem':
        return <Gem size={size} />;
      case 'Cpu':
        return <Cpu size={size} />;
      case 'Dumbbell': return <Dumbbell size={size} />;
      case 'Coffee': return <Coffee size={size} />;
      case 'HeartPulse': return <HeartPulse size={size} />;
      case 'Shirt': return <Shirt size={size} />;
      case 'GraduationCap': return <GraduationCap size={size} />;
      case 'Plane': return <Plane size={size} />;
      case 'BedDouble': return <BedDouble size={size} />;
      case 'Landmark': return <Landmark size={size} />;
      case 'Camera': return <Camera size={size} />;
      case 'PawPrint': return <PawPrint size={size} />;
      case 'ShoppingBag': return <ShoppingBag size={size} />;
      case 'ScanLine': return <ScanLine size={size} />;
      case 'Armchair': return <Armchair size={size} />;
      case 'Gamepad2': return <Gamepad2 size={size} />;
      case 'Palette': return <Palette size={size} />;
      case 'Megaphone': return <Megaphone size={size} />;
      case 'Package': return <Package size={size} />;
      case 'Wrench': return <Wrench size={size} />;
      case 'Layers': return <Layers size={size} />;
      default:
        return <Sparkles size={size} />;
    }
  };

  // Count items per section
  const getItemCount = (playlistId: string) => {
    const targetType = playlistIndustryTypeMap[playlistId];
    const targetPlaylist = playlists.find((p) => p.id === playlistId);
    return items.filter((item) => {
      if (targetType && item.industryType === targetType) return true;
      if (targetPlaylist && item.clientId === targetPlaylist.clientId) return true;
      return false;
    }).length;
  };

  // Filter items for active section
  const currentSectionItems = useMemo(() => {
    if (!selectedPlaylistId) return [];
    const targetType = playlistIndustryTypeMap[selectedPlaylistId];
    const targetClientId = activePlaylist?.clientId;

    return items.filter((item) => {
      const matchesIndustry = 
        (targetType && item.industryType === targetType) ||
        (targetClientId && item.clientId === targetClientId);
      
      return !!matchesIndustry;
    }).sort((a, b) => (Date.parse(b.createdAt || b.updatedAt || '') || 0) - (Date.parse(a.createdAt || a.updatedAt || '') || 0));
  }, [items, selectedPlaylistId, activePlaylist]);

  // Handler to update note or link directly from card
  const handleUpdateNote = (itemId: string, newNote: string, field: 'note' | 'link' = 'note') => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return Promise.resolve(false);

    const text = newNote.trim();
    const legacyLink = !target.sourceUrl && /^(https?:\/\/|www\.)/i.test(target.note || '') ? target.note : '';
    const currentLink = target.sourceUrl || legacyLink || '';
    const keptNote = target.note && target.note.trim() !== currentLink ? target.note : '';
    const updated: InspirationItem = {
      ...target,
      note: field === 'link' ? keptNote : text,
      sourceUrl: field === 'link' ? (text || undefined) : (currentLink || undefined),
      updatedAt: new Date().toISOString()
    };
    return onUpdateItem(updated);
  };

  return (
    <div data-appearance-shell="inspiration" data-appearance-owner="inspiration" className={embedded ? "inspiration-shell w-full h-full flex flex-col text-zinc-900 dark:text-white transition-colors overflow-hidden relative" : "inspiration-shell fixed inset-0 z-50 flex items-center justify-center p-0 text-zinc-900 dark:text-white animate-in fade-in duration-200 transition-colors"}>
      <div 
        className="inspiration-canvas w-full h-full rounded-none text-zinc-900 dark:text-white border-0 shadow-none flex flex-col overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* VIEW 1: SECTIONS GRID VIEW (LEFT SCREEN IN USER'S PHOTO)                 */}
        {/* ========================================================================= */}
        {error && <p role="alert" className="px-6 pt-4 text-sm text-rose-300">{error}</p>}
        {!selectedPlaylistId ? (
          <div className="inspiration-view flex-1 flex flex-col overflow-hidden w-full max-w-7xl mx-auto">
            {/* Minimal Top Header */}
            <div className="flex items-center gap-3 px-6 pt-6 pb-4"><ToolBackButton onClick={onClose} />
              <div>
                <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-zinc-900 dark:text-white" data-ui-copy="copy-fbd527d2195f">
                  Inspirations
                </h2>
              </div>

              <div className="inspiration-header-actions ml-auto">
              {onAddCategory && <button type="button" className="inspiration-icon-button" aria-label="Add category" aria-expanded={categoryFormOpen} onClick={() => setCategoryFormOpen(open => !open)}><Plus size={20} /></button>}

              </div>
            </div>

            {onAddCategory && categoryFormOpen && <form className="inspiration-category-form" onSubmit={async event => {
              event.preventDefault();
              const name = categoryName.trim();
              if (!name || categoryBusy) return;
              if (playlists.some(playlist => playlist.name.toLowerCase() === name.toLowerCase())) {
                setCategoryError('A category with this name already exists.');
                return;
              }
              setCategoryError('');
              setCategoryBusy(true);
              try { if (await onAddCategory(name)) { setCategoryName(''); setCategoryFormOpen(false); } }
              finally { setCategoryBusy(false); }
            }}>
              <label htmlFor="inspiration-category" className="sr-only">Category name</label>
              <input id="inspiration-category" autoFocus placeholder="Category name" maxLength={60} required value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(''); }} onKeyDown={event => { if (event.key === 'Escape') { setCategoryFormOpen(false); setCategoryError(''); } }} />
              <button type="submit" className="inspiration-category-submit" disabled={!categoryName.trim() || categoryBusy}><Plus size={16} aria-hidden="true" /><span>{categoryBusy ? 'Adding…' : 'Add'}</span></button>
              {categoryError && <p role="alert">{categoryError}</p>}
            </form>}
            {/* Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-gutter)] pt-4 pb-24">
              <div className="inspiration-category-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {playlists.map((pl) => {
                  const count = getItemCount(pl.id);
                  const covers = [...items].sort((a, b) => (Date.parse(b.createdAt || b.updatedAt || '') || 0) - (Date.parse(a.createdAt || a.updatedAt || '') || 0))
                    .filter(item => (item.clientId === pl.clientId || (playlistIndustryTypeMap[pl.id] && item.industryType === playlistIndustryTypeMap[pl.id])) && (item.images?.[0] || item.imageUrl))
                    .map(item => (item.images?.[0] || item.imageUrl) as string)
                    .filter((src, position, all) => all.indexOf(src) === position)
                    .slice(0, 1);
                  if (!covers.length && pl.coverImage) covers.push(pl.coverImage);

                  return (
                    <div
                      key={pl.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open ${pl.name}, ${count} ${count === 1 ? 'idea' : 'ideas'}`}
                      onClick={() => {
                        setSelectedPlaylistId(pl.id);
                      }}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedPlaylistId(pl.id); } }}
                      className="inspiration-category-card group relative rounded-2xl sm:rounded-3xl border transition-all duration-200 p-3 flex flex-col cursor-pointer"
                    >
                      {/* Top Cover Image Thumbnail */}
                      <div className="relative w-full aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-950 mb-2.5">
                        <CategoryCover sources={covers} name={pl.name} fallback={getSectionIcon(categoryIcon(pl.name), 32)} />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />
                        
                        {/* Count Badge */}
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-sm text-[9px] font-mono font-bold text-white border border-white/10">
                          {count} {count === 1 ? <span data-ui-copy="copy-146d02ddffab">{"idea"}</span> : <span data-ui-copy="copy-2a92a17181eb">{"ideas"}</span>}
                        </div>
                      </div>

                      {/* Bottom Row: Circular Icon + Section Name */}
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="inspiration-category-icon w-8 h-8 rounded-full border flex items-center justify-center shrink-0 font-bold">
                            {getSectionIcon(categoryIcon(pl.name) === 'Layers' ? pl.icon || 'Layers' : categoryIcon(pl.name), 15)}
                          </div>
                          <h3 className="font-display font-bold text-sm text-zinc-900 dark:text-white group-hover:text-amber-800 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] transition-colors truncate">
                            {pl.name}
                          </h3>
                        </div>

                        <div className="w-5 h-5 rounded-full text-zinc-400 group-hover:text-amber-800 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] flex items-center justify-center transition-colors">
                          <ChevronRight size={14} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* VIEW 2: SECTION GALLERY VIEW (RIGHT SCREEN IN USER'S PHOTO - E.G. RESTAURANT) */
          /* ========================================================================= */
          <div className="inspiration-view flex-1 flex flex-col overflow-hidden w-full max-w-7xl mx-auto">
            {/* Top Navigation Bar with circular back <, plus +, and close X */}
            <div className="inspiration-gallery-controls flex items-center justify-between px-6 pt-6 pb-3">
              <button
                onClick={() => { setRenameCategory(null); setSelectedPlaylistId(null); }}
                aria-label="Back to all inspiration categories"
                className="inspiration-icon-button w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                title="Back to all sections" data-ui-title="copy-76078de46457"
              >
                <BackIcon size={20} />
              </button>

              <div className="flex items-center gap-2">
                {onRenameCategory && activePlaylist && (
                  <button type="button" className="inspiration-icon-button" aria-label="Rename category" title="Rename category"
                    onClick={() => { setRenameError(''); setRenameCategory({ id: activePlaylist.id, name: activePlaylist.name }); }}>
                    <Pencil size={18} />
                  </button>
                )}
                {/* Super admins can remove the whole category and its ideas. */}
                {onDeleteCategory && activePlaylist && (
                  <button
                    type="button" onClick={() => setDeleteCategoryOpen(true)}
                    aria-label="Delete category" title="Delete category"
                    className="inspiration-icon-button inspiration-danger-icon w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
                {/* Minimal Add Image & Note/Link Button */}
                <button
                  onClick={() => setIsFormOpen(true)}
                  aria-label="Add inspiration"
                  className="inspiration-primary-icon w-10 h-10 rounded-full font-bold flex items-center justify-center transition-transform cursor-pointer"
                  title="Add image" data-ui-title="copy-5ce6ddc6b699"
                >
                  <Plus size={22} className="stroke-[2.5]" />
                </button>

                {/* Close modal */}
                <button
                  onClick={onClose}
                  aria-label="Close inspirations"
                  className="inspiration-icon-button w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                  title="Close" data-ui-title="copy-09631b3dcb28"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {onRenameCategory && renameCategory && activePlaylist?.id === renameCategory.id && (
              <form className="inspiration-rename-form" onSubmit={async event => {
                event.preventDefault();
                const name = renameCategory.name.trim();
                if (!name || renameBusy) return;
                if (name === activePlaylist.name) { setRenameCategory(null); return; }
                setRenameBusy(true);
                setRenameError('');
                try {
                  if (await onRenameCategory(renameCategory.id, name)) setRenameCategory(null);
                  else setRenameError('Could not rename the category. Try again.');
                } catch {
                  setRenameError('Could not rename the category. Try again.');
                } finally { setRenameBusy(false); }
              }}>
                <label htmlFor="inspiration-rename-input">Category name</label>
                <input id="inspiration-rename-input" autoFocus required maxLength={60} value={renameCategory.name}
                  disabled={renameBusy} onChange={event => setRenameCategory({ ...renameCategory, name: event.target.value })} />
                <div className="inspiration-rename-actions">
                  <button type="button" disabled={renameBusy} onClick={() => setRenameCategory(null)}>Cancel</button>
                  <button type="submit" disabled={renameBusy || !renameCategory.name.trim()}>Save name</button>
                </div>
                {renameError && <p role="alert">{renameError}</p>}
              </form>
            )}

            {/* Hero Section: Cover Image on Left + Large Title & Subtitle on Right */}
            <div className="inspiration-gallery-heading px-6 py-4 flex items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shrink-0 shadow-md">
                {activePlaylist?.coverImage ? <img
                  src={activePlaylist?.coverImage}
                  alt={activePlaylist?.name}
                  className="w-full h-full object-cover"
                /> : <div className="grid h-full place-items-center text-zinc-400">{getSectionIcon(categoryIcon(activePlaylist?.name || ''), 28)}</div>}
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="font-display font-black text-2xl sm:text-3xl text-zinc-900 dark:text-white tracking-tight leading-tight">
                  {activePlaylist?.name}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">
                  {activePlaylist?.description || 'Saved ideas and inspirations'}
                </p>
              </div>
            </div>

            {/* Images Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-gutter)] pt-4 pb-24">
              {currentSectionItems.length > 0 ? (
              <div className="inspiration-item-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {currentSectionItems.map((item) => (
                    <InspirationCard
                      key={item.id}
                      item={item}
                      canDelete={true}
                      onSelect={(it) => setSelectedLightboxImage(it.images?.[0] || it.imageUrl || null)}
                      onDelete={(id) => onDeleteItem(id)}
                      onUpdateNote={handleUpdateNote}
                    />
                  ))}
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300" data-ui-copy="copy-941d06db03f8">No items found in this section</p>
                  <p className="text-xs mt-1" data-ui-copy="copy-4a614fac76f3">Click the + button at top to add an image</p>
                  <button
                    onClick={() => setIsFormOpen(true)}
                    className="inspiration-primary-button mt-4 flex items-center gap-1.5 px-4 py-2 rounded-full font-bold text-xs cursor-pointer"
                  >
                    <Plus size={14} />
                    <span data-ui-copy="copy-38aad17ff350">Add Image</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Minimal Add Item Modal (Images & Text Type: Note or Link) */}
        <InspirationFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onSave={(newItem) => {
            if (activePlaylist) {
              newItem.clientId = activePlaylist.clientId;
              newItem.clientName = activePlaylist.clientName;
              newItem.industryType = playlistIndustryTypeMap[activePlaylist.id] || activePlaylist.id;
              newItem.category = activePlaylist.name;
              newItem.industryName = activePlaylist.name;
            }
            return onAddItem(newItem);
          }}
          defaultClientId={activePlaylist?.clientId || 'pl_restaurant'}
          defaultIndustryType={playlistIndustryTypeMap[activePlaylist?.id || 'pl_restaurant'] || 'restaurant_food'}
          teamBoard={teamBoard}
          saveError={error}
          currentUser={currentUser}
        />

        {/* Minimal Lightbox Viewer */}
        {onDeleteCategory && activePlaylist && (
          <SatisfyingDeleteModal
            isOpen={deleteCategoryOpen}
            title="Delete category"
            itemName={activePlaylist.name}
            description={'This permanently deletes the category and its ' + currentSectionItems.length + (currentSectionItems.length === 1 ? ' idea' : ' ideas') + ' for everyone who can see this board. This action cannot be undone.'}
            confirmLabel="Delete category"
            onClose={() => setDeleteCategoryOpen(false)}
            onConfirmDelete={async () => {
              if (!await onDeleteCategory(activePlaylist.id)) throw new Error('Could not delete the category. Try again.');
              setSelectedPlaylistId(null);
            }}
          />
        )}
        {selectedLightboxImage && (
          <div 
            onClick={() => setSelectedLightboxImage(null)}
            className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button
              type="button" aria-label="Close image preview" autoFocus
              onClick={() => setSelectedLightboxImage(null)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-zinc-800 text-white flex items-center justify-center hover:bg-zinc-700 transition-colors"
            >
              <X size={20} />
            </button>
            <img
              src={selectedLightboxImage}
              alt="High Resolution Preview"
              className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    </div>
  );
};
