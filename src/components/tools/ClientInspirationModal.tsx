import React, { useState, useMemo } from 'react';
import { 
  InspirationItem, 
  InspirationCategory, 
  ParticipantRole,
  IndustryPlaylist
} from '../../types';
import { InspirationCard } from './InspirationCard';
import { InspirationFormModal } from './InspirationFormModal';
import { categoryIcon } from './categoryIcon';
import { inspirationThumbnail } from './inspirationThumbnail';
import { 
  X, 
  Plus, 
  ArrowLeft,
  Utensils,
  GlassWater,
  Sparkles,
  Flower2,
  Building2,
  Car,
  Gem,
  Cpu,
  Dumbbell,
  Coffee,
  HeartPulse,
  Shirt,
  GraduationCap,
  Plane,
  BedDouble,
  Landmark,
  Camera,
  PawPrint,
  ShoppingBag,
  ScanLine,
  Armchair,
  Gamepad2,
  Palette,
  Megaphone,
  Package,
  Wrench,
  Layers,
  ChevronRight,
  ExternalLink
} from 'lucide-react';

interface ClientInspirationModalProps {
  items: InspirationItem[];
  initialClientId?: string;
  categories?: { id: string; name: string }[];
  onAddCategory?: (name: string) => Promise<boolean>;
  error?: string;
  onClose: () => void;
  onAddItem: (item: InspirationItem) => Promise<boolean>;
  onUpdateItem: (item: InspirationItem) => void;
  onDeleteItem: (itemId: string) => void;
  onTogglePin?: (itemId: string) => void;
  onToggleLike?: (itemId: string) => void;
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
  onAddCategory,
  error,
  onClose,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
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
  const [selectedLightboxImage, setSelectedLightboxImage] = useState<string | null>(null);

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
    });
  }, [items, selectedPlaylistId, activePlaylist]);

  // Handler to update note or link directly from card
  const handleUpdateNote = (itemId: string, newNote: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;

    const isLink = newNote.startsWith('http://') || 
                   newNote.startsWith('https://') || 
                   newNote.startsWith('www.');

    const updated: InspirationItem = {
      ...target,
      note: newNote,
      sourceUrl: isLink ? newNote : target.sourceUrl,
      updatedAt: new Date().toISOString()
    };
    onUpdateItem(updated);
  };

  return (
    <div data-appearance-shell="inspiration" data-appearance-owner="inspiration" className={embedded ? "w-full h-full flex flex-col bg-white dark:bg-[var(--ui-color-e49c766b3c,#121212)] text-zinc-900 dark:text-white transition-colors overflow-hidden relative" : "fixed inset-0 z-50 flex items-center justify-center p-0 bg-white dark:bg-[var(--ui-color-e49c766b3c,#121212)] text-zinc-900 dark:text-white animate-in fade-in duration-200 transition-colors"}>
      <div 
        className="inspiration-canvas w-full h-full rounded-none bg-white dark:bg-[var(--ui-color-e49c766b3c,#121212)] text-zinc-900 dark:text-white border-0 shadow-none flex flex-col overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* VIEW 1: SECTIONS GRID VIEW (LEFT SCREEN IN USER'S PHOTO)                 */}
        {/* ========================================================================= */}
        {error && <p role="alert" className="px-6 pt-4 text-sm text-rose-300">{error}</p>}
        {!selectedPlaylistId ? (
          <div className="flex-1 flex flex-col overflow-hidden w-full max-w-7xl mx-auto">
            {/* Minimal Top Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4">
              <div>
                <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-zinc-900 dark:text-white" data-ui-copy="copy-fbd527d2195f">
                  Inspirations
                </h2>
              </div>

              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800/70 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Close" data-ui-title="copy-09631b3dcb28"
              >
                <X size={20} />
              </button>
            </div>

            {onAddCategory && <form className="inspiration-category-form" onSubmit={async event => {
              event.preventDefault();
              const name = categoryName.trim();
              if (!name || categoryBusy) return;
              if (playlists.some(playlist => playlist.name.toLowerCase() === name.toLowerCase())) {
                setCategoryError('A category with this name already exists.');
                return;
              }
              setCategoryError('');
              setCategoryBusy(true);
              try { if (await onAddCategory(name)) setCategoryName(''); }
              finally { setCategoryBusy(false); }
            }}>
              <label htmlFor="inspiration-category">New category</label>
              <input id="inspiration-category" placeholder="Category name" maxLength={60} required value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(''); }} />
              <button type="submit" disabled={!categoryName.trim() || categoryBusy}><Plus size={16} />{categoryBusy ? 'Adding…' : 'Add category'}</button>
              {categoryError && <p role="alert">{categoryError}</p>}
            </form>}
            {/* Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-gutter)] pt-4 pb-24">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {playlists.map((pl) => {
                  const count = getItemCount(pl.id);
                  const cover = [...items].reverse().find(item => (item.clientId === pl.clientId || (playlistIndustryTypeMap[pl.id] && item.industryType === playlistIndustryTypeMap[pl.id])) && (item.images?.[0] || item.imageUrl));
                  const coverImage = cover?.images?.[0] || cover?.imageUrl || pl.coverImage;

                  return (
                    <div
                      key={pl.id}
                      onClick={() => {
                        setSelectedPlaylistId(pl.id);
                      }}
                      className="group relative rounded-2xl sm:rounded-3xl bg-zinc-50 dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200/90 dark:border-zinc-800/80 hover:border-[var(--workspace-primary,#f4e8be)] dark:hover:border-[var(--workspace-primary,#f4e8be)]/60 transition-all duration-200 p-3 flex flex-col cursor-pointer hover:shadow-lg hover:-translate-y-0.5 active:scale-98"
                    >
                      {/* Top Cover Image Thumbnail */}
                      <div className="relative w-full aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-950 mb-2.5">
                        {coverImage ? <img
                          src={inspirationThumbnail(coverImage)}
                          alt={pl.name}
                          loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        /> : <div className="grid h-full place-items-center text-zinc-400">{getSectionIcon(categoryIcon(pl.name), 26)}</div>}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />
                        
                        {/* Count Badge */}
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-sm text-[9px] font-mono font-bold text-white border border-white/10">
                          {count} {count === 1 ? <span data-ui-copy="copy-146d02ddffab">{"idea"}</span> : <span data-ui-copy="copy-2a92a17181eb">{"ideas"}</span>}
                        </div>
                      </div>

                      {/* Bottom Row: Circular Icon + Section Name */}
                      <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/60 flex items-center justify-center text-zinc-700 dark:text-zinc-200 group-hover:bg-[var(--workspace-primary,#f4e8be)] group-hover:text-zinc-950 group-hover:border-[var(--workspace-primary,#f4e8be)] transition-colors shrink-0 font-bold">
                            {getSectionIcon(pl.icon || categoryIcon(pl.name), 15)}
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
          <div className="flex-1 flex flex-col overflow-hidden w-full max-w-7xl mx-auto">
            {/* Top Navigation Bar with circular back <, plus +, and close X */}
            <div className="flex items-center justify-between px-6 pt-6 pb-3">
              <button
                onClick={() => setSelectedPlaylistId(null)}
                className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Back to all sections" data-ui-title="copy-76078de46457"
              >
                <ArrowLeft size={20} />
              </button>

              <div className="flex items-center gap-2">
                {/* Minimal Add Image & Note/Link Button */}
                <button
                  onClick={() => setIsFormOpen(true)}
                  className="w-10 h-10 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold flex items-center justify-center transition-transform active:scale-95 shadow-md shadow-[var(--workspace-primary,#f4e8be)]/30 cursor-pointer"
                  title="Add image" data-ui-title="copy-5ce6ddc6b699"
                >
                  <Plus size={22} className="stroke-[2.5]" />
                </button>

                {/* Close modal */}
                <button
                  onClick={onClose}
                  className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Close" data-ui-title="copy-09631b3dcb28"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Hero Section: Cover Image on Left + Large Title & Subtitle on Right */}
            <div className="px-6 py-4 flex items-center gap-4">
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
                  {activePlaylist?.description || <span data-ui-copy="copy-6fae8b3c4970">{"Food ideas, menu, and inspirations"}</span>}
                </p>
              </div>
            </div>

            {/* Images Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-gutter)] pt-4 pb-24">
              {currentSectionItems.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {currentSectionItems.map((item) => (
                    <InspirationCard
                      key={item.id}
                      item={item}
                      canDelete={true}
                      onSelect={(it) => setSelectedLightboxImage(it.images?.[0] || null)}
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
                    className="mt-4 flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs shadow-md cursor-pointer"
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
          currentUser={currentUser}
        />

        {/* Minimal Lightbox Viewer */}
        {selectedLightboxImage && (
          <div 
            onClick={() => setSelectedLightboxImage(null)}
            className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button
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
