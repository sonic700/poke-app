import { Check, Search, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

export interface BottomSheetOption {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
  badgeCls?: string;
  category?: string;
  keywords?: string;
  leftNode?: ReactNode;
  disabled?: boolean;
}

export interface BottomSheetPickerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  items: BottomSheetOption[];
  selectedId: string;
  categories?: Array<{ id: string; label: string }>;
  searchable?: boolean;
  searchPlaceholder?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function BottomSheetPicker({
  open,
  title,
  subtitle,
  items,
  selectedId,
  categories,
  searchable = true,
  searchPlaceholder = '搜索名称 / 属性 / 地区...',
  onSelect,
  onClose,
}: BottomSheetPickerProps) {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (activeCat !== 'all' && it.category !== activeCat) return false;
      if (!q) return true;
      const hay = `${it.label} ${it.sublabel ?? ''} ${it.badge ?? ''} ${it.keywords ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, activeCat, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/72 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-[412px] max-h-[78dvh] rounded-t-3xl xiaomi-sheet animate-sheet-up flex flex-col overflow-hidden shadow-[0_-16px_48px_rgba(0,0,0,0.72)]"
        style={{ paddingBottom: 'max(var(--safe-bottom), 14px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="shrink-0 flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="shrink-0 px-4 pb-2.5 flex items-start justify-between gap-2 border-b border-white/10">
          <div className="min-w-0">
            <h3 className="text-[14px] font-black text-white truncate">{title}</h3>
            {subtitle && (
              <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭选择器"
            className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/14 flex items-center justify-center text-slate-300 active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & category strip */}
        {(searchable || (categories && categories.length > 0)) && (
          <div className="shrink-0 px-3.5 pt-2.5 pb-2 flex flex-col gap-2 border-b border-white/8">
            {searchable && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-black/45 border border-white/12 text-[12.5px] text-white placeholder:text-slate-500 outline-none focus:border-amber-300/65"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="清空搜索"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/12 flex items-center justify-center text-slate-300"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {categories && categories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto poke-scroll pb-0.5">
                {categories.map((cat) => {
                  const active = activeCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCat(cat.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-black whitespace-nowrap shrink-0 transition active:scale-95 ${
                        active
                          ? 'bg-amber-400/24 border-amber-300/65 text-amber-100'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Option List */}
        <div className="flex-1 overflow-y-auto poke-scroll px-3 py-2 flex flex-col gap-1.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              未找到匹配项，试试换个关键词
            </div>
          ) : (
            filtered.map((item) => {
              const selected = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    onSelect(item.id);
                    setQuery('');
                    onClose();
                  }}
                  className={`w-full min-h-[52px] px-3 py-2 rounded-2xl border flex items-center gap-2.5 text-left transition active:scale-[0.99] ${
                    selected
                      ? 'border-amber-300/70 bg-amber-400/14 shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                      : 'border-white/8 bg-slate-900/65 hover:bg-slate-800/75'
                  } ${item.disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                >
                  {item.leftNode && (
                    <div className="shrink-0 w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center overflow-hidden">
                      {item.leftNode}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[12.5px] font-black truncate ${
                          selected ? 'text-amber-100' : 'text-slate-100'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`px-1.5 py-[1px] rounded-md border text-[9px] font-black shrink-0 ${
                            item.badgeCls ?? 'bg-white/10 border-white/15 text-slate-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.sublabel && (
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {item.sublabel}
                      </div>
                    )}
                  </div>

                  {selected && (
                    <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
