import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  Filter,
  Layers,
  ListFilter,
  Loader2,
  Star,
  StarOff,
  Trash2,
  Upload,
  Image as ImageIcon,
  FileCode2,
  Sparkles,
  X,
} from 'lucide-react'
import { useLutThumb } from '@/hooks/use-lut-thumb'
import {
  createBaseThumb,
  type BaseThumb,
} from '@/lib/lut/thumb-grade'
import { clearThumbQueueForImage } from '@/lib/lut/thumb-queue'
import { THUMB_DISPLAY_PX } from '@/lib/lut/thumb-cache'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useImageSession } from '@/stores/image-session'
import {
  DEFAULT_FX,
  LUT_CATEGORY_ORDER,
  type LutCategoryId,
  type LutFxSettings,
  type LutLayer,
  type LutListEntry,
  type Lut3D,
  type GpuBackendKind,
  type ColorMatchMode,
  getAllRecipes,
  getFeaturedRecipes,
  searchRecipes,
  recipeToSwatchColors,
  resolveLut,
  setCustomLut,
  removeCustomLut,
  gradeImage,
  gradeImagePreview,
  parseCubeFile,
  parseHaldFile,
  buildColorMatchLutFromFiles,
  bakeMergedLuts,
  lutToCubeBlob,
  loadRecent,
  loadFavorites,
  pushRecent,
  toggleFavorite,
  isFavorite as checkFavorite,
  loadPrefs,
  savePrefs,
  removeFavorite,
  removeRecent,
  idbSaveCustomLut,
  idbListCustomLuts,
  idbDeleteCustomLut,
  storedToLut3D,
  detectGpuBackendSafe,
} from './lut-api'
import { downloadBlob, cn } from '@/lib/utils'

type CategoryFilter = LutCategoryId | 'recent' | 'favorites' | 'all'

const CATEGORY_FILTER_IDS = new Set<string>([
  'featured',
  'recent',
  'favorites',
  'all',
  ...LUT_CATEGORY_ORDER,
])

function loadSavedCategory(): CategoryFilter {
  const raw = loadPrefs().lastCategory
  if (raw && CATEGORY_FILTER_IDS.has(raw)) return raw as CategoryFilter
  return 'featured'
}

function fxIsDefault(fx: LutFxSettings): boolean {
  return (
    fx.grain === DEFAULT_FX.grain &&
    fx.grainSize === DEFAULT_FX.grainSize &&
    fx.halation === DEFAULT_FX.halation &&
    fx.halationRadius === DEFAULT_FX.halationRadius &&
    fx.bloom === DEFAULT_FX.bloom &&
    fx.bloomRadius === DEFAULT_FX.bloomRadius &&
    fx.bloomThreshold === DEFAULT_FX.bloomThreshold
  )
}

function newLayer(lutId: string | null = null, amount = 1): LutLayer {
  return {
    id: crypto.randomUUID(),
    lutId,
    amount,
    enabled: true,
  }
}

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr
  const next = [...arr]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

export function LutPanel() {
  const { t } = useTranslation()
  const working = useImageSession((s) => s.working)
  const applyCanvas = useImageSession((s) => s.applyCanvas)
  const isBusy = useImageSession((s) => s.isBusy)
  const setBusy = useImageSession((s) => s.setBusy)
  const setError = useImageSession((s) => s.setError)
  const contentEpoch = useImageSession((s) => s.contentEpoch)

  // Default Featured; restore last filter from localStorage
  const [category, setCategoryState] = useState<CategoryFilter>(() =>
    loadSavedCategory(),
  )
  const setCategory = useCallback((c: CategoryFilter) => {
    setCategoryState(c)
    savePrefs({ lastCategory: c })
  }, [])
  const [search, setSearch] = useState('')
  const [amount, setAmount] = useState(() => loadPrefs().defaultAmount)
  const [activeLutId, setActiveLutId] = useState<string | null>(null)
  const [advanced, setAdvanced] = useState(() => loadPrefs().advancedLayers)
  const [layers, setLayers] = useState<LutLayer[]>(() => [newLayer(null, 1)])
  const [fx, setFx] = useState<LutFxSettings>({ ...DEFAULT_FX })
  const [matchMode, setMatchMode] = useState<ColorMatchMode>('reinhard')
  const [recent, setRecent] = useState<LutListEntry[]>(() => loadRecent())
  const [favorites, setFavorites] = useState<LutListEntry[]>(() => loadFavorites())
  const [customLuts, setCustomLuts] = useState<Lut3D[]>([])
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [backend, setBackend] = useState<GpuBackendKind | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [favIds, setFavIds] = useState<Set<string>>(
    () => new Set(loadFavorites().map((f) => f.id)),
  )
  const lastEpochRef = useRef(contentEpoch)

  const previewUrlRef = useRef<string | null>(null)
  const genRef = useRef(0)
  const haldInputRef = useRef<HTMLInputElement>(null)
  const cubeInputRef = useRef<HTMLInputElement>(null)
  const matchInputRef = useRef<HTMLInputElement>(null)
  const [libraryRoot, setLibraryRoot] = useState<HTMLDivElement | null>(null)
  const [baseThumb, setBaseThumb] = useState<BaseThumb | null>(null)

  // Eager load — never empty unless generation fails
  const recipes = useMemo(() => {
    try {
      const list = getAllRecipes()
      return list.length > 0 ? list : []
    } catch {
      return []
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const stored = await idbListCustomLuts()
        if (cancelled) return
        const luts = stored.map(storedToLut3D)
        for (const lut of luts) setCustomLut(lut)
        setCustomLuts(luts)
      } catch {
        /* ignore */
      }
      const b = await detectGpuBackendSafe()
      if (!cancelled) setBackend(b)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Shared 64px base for all list thumbnails; rebuild when working image changes
  const prevImageIdRef = useRef<string | null>(null)
  useEffect(() => {
    if (!working) {
      if (prevImageIdRef.current) {
        clearThumbQueueForImage(prevImageIdRef.current)
        prevImageIdRef.current = null
      }
      setBaseThumb(null)
      return
    }
    const id = working.meta.id
    if (prevImageIdRef.current && prevImageIdRef.current !== id) {
      clearThumbQueueForImage(prevImageIdRef.current)
    }
    prevImageIdRef.current = id
    try {
      setBaseThumb(
        createBaseThumb(
          working.bitmap,
          working.meta.width,
          working.meta.height,
        ),
      )
    } catch {
      setBaseThumb(null)
    }
  }, [working?.meta.id, working])

  useEffect(() => {
    savePrefs({ defaultAmount: amount, advancedLayers: advanced })
  }, [amount, advanced])

  // Undo / reset / apply / load: drop ephemeral LUT selection so toolbar actions
  // show the real working image (not a lingering graded preview).
  useEffect(() => {
    if (lastEpochRef.current === contentEpoch) return
    lastEpochRef.current = contentEpoch
    setActiveLutId(null)
    setLayers([newLayer(null, 1)])
    setFx({ ...DEFAULT_FX })
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreviewUrl(null)
  }, [contentEpoch])

  const categories = useMemo(
    (): Array<{ id: CategoryFilter; label: string }> => [
      { id: 'featured', label: t('lut.categories.featured') },
      { id: 'recent', label: t('lut.categories.recent') },
      { id: 'favorites', label: t('lut.categories.favorites') },
      ...LUT_CATEGORY_ORDER.filter((c) => c !== 'featured').map((id) => ({
        id,
        label: t(`lut.categories.${id}`),
      })),
      { id: 'all', label: t('lut.categories.all') },
    ],
    [t],
  )

  const categoryLabel =
    categories.find((c) => c.id === category)?.label ?? t('lut.categories.featured')

  type PresetRow = {
    kind: 'recipe' | 'custom'
    id: string
    name: string
    category: LutCategoryId
    source: LutListEntry['source']
    /** Mid color for thumb placeholder while loading */
    placeholderColor: string
  }

  const displayedPresets = useMemo((): PresetRow[] => {
    const q = search.trim().toLowerCase()
    let recipeList = recipes
    let customList = customLuts

    if (q) {
      recipeList = searchRecipes(q)
      customList = customLuts.filter((c) => c.name.toLowerCase().includes(q))
    } else if (category === 'recent') {
      const ids = new Set(recent.map((r) => r.id))
      recipeList = recipes.filter((r) => ids.has(r.id))
      customList = customLuts.filter((c) => ids.has(c.id))
    } else if (category === 'favorites') {
      const ids = new Set(favorites.map((f) => f.id))
      recipeList = recipes.filter((r) => ids.has(r.id))
      customList = customLuts.filter((c) => ids.has(c.id))
    } else if (category === 'featured') {
      recipeList = getFeaturedRecipes()
      customList = []
    } else if (category === 'custom') {
      recipeList = []
      customList = customLuts
    } else if (category !== 'all') {
      recipeList = recipes.filter((r) => r.category === category)
      customList = []
    }

    const rows: PresetRow[] = []
    for (const lut of customList) {
      rows.push({
        kind: 'custom',
        id: lut.id,
        name: lut.name,
        category: 'custom',
        source: lut.source,
        placeholderColor: 'rgb(120, 120, 128)',
      })
    }
    for (const recipe of recipeList) {
      // Skip identity recipe in list — we already have "Original" card
      if (recipe.id === 'identity') continue
      const sw = recipeToSwatchColors(recipe)
      rows.push({
        kind: 'recipe',
        id: recipe.id,
        name: recipe.name,
        category: recipe.category,
        source: 'preset',
        placeholderColor: sw[3] ?? sw[0] ?? 'rgb(120, 120, 128)',
      })
    }

    // When showing all / search / featured: keep category order for scanning
    if (category === 'all' || category === 'featured' || q) {
      const order = new Map(LUT_CATEGORY_ORDER.map((c, i) => [c, i]))
      rows.sort((a, b) => {
        const ca = order.get(a.category) ?? 99
        const cb = order.get(b.category) ?? 99
        if (ca !== cb) return ca - cb
        return a.name.localeCompare(b.name)
      })
    }

    return rows
  }, [category, search, recipes, customLuts, recent, favorites])

  /** Group rows for sticky category headers when browsing mixed lists */
  const groupedPresets = useMemo(() => {
    const showGroups =
      category === 'all' ||
      category === 'featured' ||
      category === 'recent' ||
      category === 'favorites' ||
      search.trim().length > 0

    if (!showGroups) {
      return [{ category: category as LutCategoryId, items: displayedPresets }]
    }

    const groups: Array<{ category: LutCategoryId; items: PresetRow[] }> = []
    let current: { category: LutCategoryId; items: PresetRow[] } | null = null
    for (const row of displayedPresets) {
      if (!current || current.category !== row.category) {
        current = { category: row.category, items: [] }
        groups.push(current)
      }
      current.items.push(row)
    }
    return groups
  }, [displayedPresets, category, search])

  const runPreview = useCallback(async () => {
    if (!working) return
    const gen = ++genRef.current
    setPreviewing(true)
    try {
      const gradeOpts = {
        amount,
        lutId: advanced ? undefined : activeLutId,
        layers: advanced
          ? layers
          : activeLutId
            ? [{ id: 'main', lutId: activeLutId, amount, enabled: true }]
            : [],
        fx,
        resolveLut: (id: string) => resolveLut(id),
        seed: 42,
        maxEdge: 1600,
      }
      const result = await gradeImagePreview(
        working.bitmap,
        working.meta.width,
        working.meta.height,
        gradeOpts,
      )
      if (gen !== genRef.current) return
      setBackend(result.backend)
      result.canvas.toBlob((blob) => {
        if (!blob || gen !== genRef.current) return
        const url = URL.createObjectURL(blob)
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = url
        setPreviewUrl(url)
      }, 'image/png')
    } catch {
      if (gen === genRef.current) setError('LUT_PREVIEW_FAILED')
    } finally {
      if (gen === genRef.current) setPreviewing(false)
    }
  }, [working, amount, activeLutId, advanced, layers, fx, setError])

  useEffect(() => {
    if (!working) return
    const tmr = window.setTimeout(() => void runPreview(), 80)
    return () => window.clearTimeout(tmr)
  }, [working, runPreview])

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  if (!working) return null

  const selectLut = (id: string, meta: LutListEntry) => {
    setActiveLutId(id)
    if (advanced) {
      setLayers((prev) => {
        const next = [...prev]
        const idx = next.findIndex((l) => l.enabled)
        if (idx >= 0) {
          next[idx] = { ...next[idx]!, lutId: id, amount: next[idx]!.amount }
        } else {
          next.push(newLayer(id, amount))
        }
        return next
      })
    }
    setRecent(pushRecent(meta))
  }

  const onToggleFavorite = (entry: LutListEntry) => {
    const { favorites: favs, isFavorite } = toggleFavorite(entry)
    setFavorites(favs)
    setFavIds((prev) => {
      const n = new Set(prev)
      if (isFavorite) n.add(entry.id)
      else n.delete(entry.id)
      return n
    })
  }

  const registerCustom = async (lut: Lut3D) => {
    setCustomLut(lut)
    setCustomLuts((prev) => [lut, ...prev.filter((p) => p.id !== lut.id)])
    try {
      await idbSaveCustomLut(lut)
    } catch {
      /* quota */
    }
    selectLut(lut.id, {
      id: lut.id,
      name: lut.name,
      category: 'custom',
      source: lut.source,
    })
    // Keep user on custom filter so the new LUT is visible
    setCategory('custom')
  }

  const deleteCustom = async (id: string) => {
    try {
      await idbDeleteCustomLut(id)
    } catch {
      /* ignore */
    }
    removeCustomLut(id)
    setCustomLuts((prev) => prev.filter((c) => c.id !== id))
    setFavorites(removeFavorite(id))
    setRecent(removeRecent(id))
    setFavIds((prev) => {
      const n = new Set(prev)
      n.delete(id)
      return n
    })
    if (activeLutId === id) setActiveLutId(null)
    setLayers((prev) =>
      prev.map((l) => (l.lutId === id ? { ...l, lutId: null } : l)),
    )
  }

  const handleHald = async (file: File) => {
    setBusy(true, 'lut-import')
    setError(null)
    try {
      await registerCustom(await parseHaldFile(file))
    } catch {
      setError('LUT_IMPORT_FAILED')
    } finally {
      setBusy(false)
    }
  }

  const handleCube = async (file: File) => {
    setBusy(true, 'lut-import')
    setError(null)
    try {
      await registerCustom(await parseCubeFile(file))
    } catch {
      setError('LUT_IMPORT_FAILED')
    } finally {
      setBusy(false)
    }
  }

  const handleMatch = async (file: File) => {
    setBusy(true, 'lut-match')
    setError(null)
    try {
      const lut = await buildColorMatchLutFromFiles(working.bitmap, file, {
        mode: matchMode,
      })
      await registerCustom(lut)
    } catch {
      setError('LUT_MATCH_FAILED')
    } finally {
      setBusy(false)
    }
  }

  const handleApply = async () => {
    setBusy(true, 'applying')
    setError(null)
    try {
      const result = await gradeImage(
        working.bitmap,
        working.meta.width,
        working.meta.height,
        {
          amount,
          lutId: advanced ? undefined : activeLutId,
          layers: advanced
            ? layers
            : activeLutId
              ? [{ id: 'main', lutId: activeLutId, amount, enabled: true }]
              : [],
          fx,
          resolveLut: (id) => resolveLut(id),
          seed: 42,
        },
      )
      await applyCanvas(result.canvas, 'lut')
      setActiveLutId(null)
      setLayers([newLayer(null, 1)])
      setFx({ ...DEFAULT_FX })
    } catch {
      setError('APPLY_FAILED')
    } finally {
      setBusy(false)
    }
  }

  const handleExportCube = () => {
    const resolvedLayers: Array<{ lut: Lut3D; amount: number }> = []
    if (advanced) {
      for (const layer of layers) {
        if (!layer.enabled || !layer.lutId) continue
        const lut = resolveLut(layer.lutId)
        if (lut && lut.id !== 'identity') {
          resolvedLayers.push({ lut, amount: layer.amount })
        }
      }
    } else if (activeLutId) {
      const lut = resolveLut(activeLutId)
      if (lut && lut.id !== 'identity') {
        resolvedLayers.push({ lut, amount })
      }
    }
    if (resolvedLayers.length === 0) {
      setError('LUT_EXPORT_EMPTY')
      return
    }
    const merged = bakeMergedLuts(resolvedLayers, 33, {
      name: resolvedLayers.map((l) => l.lut.name).join(' + '),
    })
    downloadBlob(
      lutToCubeBlob(merged),
      `${merged.name.replace(/[^\w\-]+/g, '_')}.cube`,
    )
  }

  const displayUrl = previewUrl ?? working.objectUrl
  const presetCount = displayedPresets.length

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="relative flex min-h-[200px] flex-1 items-center justify-center checkerboard p-4 lg:min-h-0">
        <img
          src={displayUrl}
          alt={working.meta.name}
          className="max-h-full max-w-full object-contain shadow-md"
        />
        {previewing && (
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs text-muted-foreground shadow">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t('lut.previewing')}
          </div>
        )}
        {backend && (
          <div className="absolute bottom-3 left-3 rounded-md bg-background/90 px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground shadow">
            {t('lut.backend', { backend })}
          </div>
        )}
      </div>

      <aside className="flex max-h-[70vh] w-full shrink-0 flex-col gap-3 overflow-hidden border-t border-border bg-card p-3 lg:max-h-none lg:h-full lg:w-96 lg:border-l lg:border-t-0 xl:w-[26rem]">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{t('lut.title')}</h2>
            <p className="text-xs text-muted-foreground">{t('lut.hint')}</p>
          </div>
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        </div>

        <div className="flex shrink-0 gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('lut.search')}
            className="h-8 flex-1"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 gap-1 px-2"
              >
                <ListFilter className="h-3.5 w-3.5" />
                <span className="max-w-[7rem] truncate text-xs">{categoryLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                <Filter className="h-3 w-3" />
                {t('lut.filterCategory')}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {categories.map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={cn(
                    'justify-between text-xs',
                    category === c.id && 'bg-accent font-medium',
                  )}
                >
                  {c.label}
                  {category === c.id && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Primary: scrollable LUT library — always visible, fixed min height */}
        <section className="flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-md border border-border bg-background/50">
          <div className="flex shrink-0 items-center justify-between border-b border-border px-2 py-1.5">
            <span className="text-xs font-medium">{t('lut.library')}</span>
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {t('lut.presetCount', { count: presetCount })}
              {recipes.length > 0
                ? ` · ${t('lut.totalBuiltIn', { count: recipes.length })}`
                : ''}
            </span>
          </div>

          <div
            ref={setLibraryRoot}
            className="min-h-0 flex-1 overflow-y-auto p-2"
          >
            {recipes.length === 0 && (
              <p className="px-1 py-4 text-center text-xs text-destructive">
                {t('lut.emptyRecipes')}
              </p>
            )}

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <PresetCard
                name={t('lut.none')}
                categoryLabel={t('lut.categories.neutral')}
                lutId={null}
                imageId={working.meta.id}
                base={baseThumb}
                libraryRoot={libraryRoot}
                placeholderColor="rgb(140, 140, 148)"
                active={activeLutId === null && !advanced}
                favorite={false}
                showFavorite={false}
                onSelect={() => {
                  setActiveLutId(null)
                  if (advanced) setLayers([newLayer(null, amount)])
                }}
              />
            </div>

            {groupedPresets.map((group) => (
              <div key={String(group.category)} className="mt-2.5">
                {group.items.length > 0 && (
                  <div className="sticky top-0 z-10 mb-1.5 bg-background/95 px-0.5 py-1 backdrop-blur-sm">
                    <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t(`lut.categories.${group.category}`)}
                      <span className="ml-1 font-normal opacity-70">
                        ({group.items.length})
                      </span>
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {group.items.map((row) => (
                    <PresetCard
                      key={row.id}
                      name={row.name}
                      categoryLabel={t(`lut.categories.${row.category}`)}
                      lutId={row.id}
                      imageId={working.meta.id}
                      base={baseThumb}
                      libraryRoot={libraryRoot}
                      placeholderColor={row.placeholderColor}
                      active={activeLutId === row.id}
                      favorite={favIds.has(row.id) || checkFavorite(row.id)}
                      onSelect={() =>
                        selectLut(row.id, {
                          id: row.id,
                          name: row.name,
                          category: row.category,
                          source: row.source,
                        })
                      }
                      onToggleFav={() =>
                        onToggleFavorite({
                          id: row.id,
                          name: row.name,
                          category: row.category,
                          source: row.source,
                        })
                      }
                      onDelete={
                        row.kind === 'custom'
                          ? () => void deleteCustom(row.id)
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            ))}

            {presetCount === 0 && recipes.length > 0 && (
              <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                {t('lut.emptyFilter')}
              </p>
            )}
          </div>
        </section>

        {/* Secondary controls — scroll independently if needed */}
        <div className="flex min-h-0 max-h-[38%] shrink-0 flex-col gap-3 overflow-y-auto border-t border-border pt-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">{t('lut.amount')}</Label>
            <span className="text-xs tabular-nums text-muted-foreground">
              {Math.round(amount * 100)}%
            </span>
          </div>
          <Slider
            min={0}
            max={100}
            step={1}
            value={[Math.round(amount * 100)]}
            onValueChange={(v) => setAmount((v[0] ?? 0) / 100)}
            disabled={advanced}
          />
          {advanced && (
            <p className="text-[10px] text-muted-foreground">{t('lut.amountPerLayer')}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1.5">
          <div className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5" />
            <Label className="text-xs">{t('lut.advancedLayers')}</Label>
          </div>
          <Switch
            checked={advanced}
            onCheckedChange={(on) => {
              setAdvanced(on)
              if (on && activeLutId) {
                setLayers([newLayer(activeLutId, amount)])
              }
            }}
          />
        </div>

        {advanced && (
          <div className="space-y-2 rounded-md border border-border p-2">
            {layers.map((layer, idx) => (
              <div
                key={layer.id}
                className="space-y-1 border-b border-border/60 pb-2 last:border-0"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium">
                    {t('lut.layer', { n: idx + 1 })}
                    {layer.lutId
                      ? `: ${resolveLut(layer.lutId)?.name ?? layer.lutId}`
                      : ` — ${t('lut.none')}`}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      disabled={idx === 0}
                      title={t('lut.moveUp')}
                      onClick={() =>
                        setLayers((prev) => moveItem(prev, idx, idx - 1))
                      }
                    >
                      <ArrowUp className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      disabled={idx >= layers.length - 1}
                      title={t('lut.moveDown')}
                      onClick={() =>
                        setLayers((prev) => moveItem(prev, idx, idx + 1))
                      }
                    >
                      <ArrowDown className="h-3 w-3" />
                    </Button>
                    <Switch
                      checked={layer.enabled}
                      onCheckedChange={(on) =>
                        setLayers((prev) =>
                          prev.map((l) =>
                            l.id === layer.id ? { ...l, enabled: on } : l,
                          ),
                        )
                      }
                    />
                    {layers.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0"
                        onClick={() =>
                          setLayers((prev) =>
                            prev.filter((l) => l.id !== layer.id),
                          )
                        }
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={[Math.round(layer.amount * 100)]}
                  onValueChange={(v) =>
                    setLayers((prev) =>
                      prev.map((l) =>
                        l.id === layer.id
                          ? { ...l, amount: (v[0] ?? 0) / 100 }
                          : l,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() =>
                setLayers((prev) => [...prev, newLayer(activeLutId, amount)])
              }
            >
              {t('lut.addLayer')}
            </Button>
          </div>
        )}

        <div className="space-y-2 rounded-md border border-border p-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium">{t('lut.fx.title')}</p>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[11px]"
              disabled={fxIsDefault(fx)}
              onClick={() => setFx({ ...DEFAULT_FX })}
            >
              {t('lut.fx.reset')}
            </Button>
          </div>
          <FxSlider
            label={t('lut.fx.grain')}
            value={fx.grain}
            onChange={(v) => setFx((f) => ({ ...f, grain: v }))}
            display={`${Math.round(fx.grain * 100)}%`}
          />
          <FxSlider
            label={t('lut.fx.grainSize')}
            value={(fx.grainSize - 0.5) / 3.5}
            onChange={(v) =>
              setFx((f) => ({ ...f, grainSize: 0.5 + v * 3.5 }))
            }
            display={fx.grainSize.toFixed(1)}
          />
          <FxSlider
            label={t('lut.fx.halation')}
            value={fx.halation}
            onChange={(v) => setFx((f) => ({ ...f, halation: v }))}
            display={`${Math.round(fx.halation * 100)}%`}
          />
          <FxSlider
            label={t('lut.fx.halationRadius')}
            value={(fx.halationRadius - 1) / 31}
            onChange={(v) =>
              setFx((f) => ({
                ...f,
                halationRadius: Math.round(1 + v * 31),
              }))
            }
            display={`${Math.round(fx.halationRadius)}px`}
          />
          <FxSlider
            label={t('lut.fx.bloom')}
            value={fx.bloom}
            onChange={(v) => setFx((f) => ({ ...f, bloom: v }))}
            display={`${Math.round(fx.bloom * 100)}%`}
          />
          <FxSlider
            label={t('lut.fx.bloomRadius')}
            value={(fx.bloomRadius - 1) / 47}
            onChange={(v) =>
              setFx((f) => ({
                ...f,
                bloomRadius: Math.round(1 + v * 47),
              }))
            }
            display={`${Math.round(fx.bloomRadius)}px`}
          />
          <FxSlider
            label={t('lut.fx.bloomThreshold')}
            value={fx.bloomThreshold}
            onChange={(v) => setFx((f) => ({ ...f, bloomThreshold: v }))}
            display={`${Math.round(fx.bloomThreshold * 100)}%`}
          />
        </div>

        <div className="space-y-1.5 rounded-md border border-border p-2">
          <p className="text-xs font-medium">{t('lut.matchMode')}</p>
          <div className="grid grid-cols-2 gap-1">
            <Button
              type="button"
              size="sm"
              variant={matchMode === 'reinhard' ? 'default' : 'outline'}
              className="h-7 text-[11px]"
              onClick={() => setMatchMode('reinhard')}
            >
              {t('lut.matchReinhard')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={matchMode === 'histogram' ? 'default' : 'outline'}
              className="h-7 text-[11px]"
              onClick={() => setMatchMode('histogram')}
            >
              {t('lut.matchHistogram')}
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">{t('lut.matchModeHint')}</p>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <input
            ref={haldInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void handleHald(f)
            }}
          />
          <input
            ref={cubeInputRef}
            type="file"
            accept=".cube,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void handleCube(f)
            }}
          />
          <input
            ref={matchInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void handleMatch(f)
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => haldInputRef.current?.click()}
            disabled={isBusy}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {t('lut.importHald')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => cubeInputRef.current?.click()}
            disabled={isBusy}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            {t('lut.importCube')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => matchInputRef.current?.click()}
            disabled={isBusy}
          >
            <Upload className="h-3.5 w-3.5" />
            {t('lut.matchImage')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleExportCube}
            disabled={isBusy}
          >
            <Download className="h-3.5 w-3.5" />
            {t('lut.exportCube')}
          </Button>
        </div>
        </div>

        <Button
          type="button"
          className="w-full shrink-0"
          disabled={isBusy}
          onClick={() => void handleApply()}
        >
          {isBusy ? <Loader2 className="animate-spin" /> : <Check />}
          {t('lut.apply')}
        </Button>
      </aside>
    </div>
  )
}

function FxSlider({
  label,
  value,
  onChange,
  display,
}: {
  label: string
  /** 0..1 normalized */
  value: number
  onChange: (v: number) => void
  display: string
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span>{label}</span>
        <span className="tabular-nums text-muted-foreground">{display}</span>
      </div>
      <Slider
        min={0}
        max={100}
        step={1}
        value={[Math.round(Math.min(1, Math.max(0, value)) * 100)]}
        onValueChange={(v) => onChange((v[0] ?? 0) / 100)}
      />
    </div>
  )
}

function PresetCard({
  name,
  categoryLabel,
  lutId,
  imageId,
  base,
  libraryRoot,
  placeholderColor,
  active,
  favorite,
  showFavorite = true,
  onSelect,
  onToggleFav,
  onDelete,
}: {
  name: string
  categoryLabel?: string
  /** null = Original ungraded */
  lutId: string | null
  imageId: string
  base: BaseThumb | null
  libraryRoot: Element | null
  placeholderColor: string
  active: boolean
  favorite: boolean
  showFavorite?: boolean
  onSelect: () => void
  onToggleFav?: () => void
  onDelete?: () => void
}) {
  const { t } = useTranslation()
  const { elementRef, status, url } = useLutThumb({
    imageId,
    lutId,
    base,
    root: libraryRoot,
    enabled: true,
  })

  const size = THUMB_DISPLAY_PX

  return (
    <div
      ref={elementRef}
      className={cn(
        'group flex items-stretch overflow-hidden rounded-md border bg-card text-left shadow-sm',
        active ? 'border-primary ring-2 ring-primary/40' : 'border-border',
      )}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1 px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onSelect}
      >
        <div className="min-w-0 flex-1">
          {categoryLabel && (
            <span className="block truncate text-[9px] font-semibold uppercase tracking-wide text-primary/80">
              {categoryLabel}
            </span>
          )}
          <span className="line-clamp-2 text-[11px] font-medium leading-tight text-foreground">
            {name}
          </span>
        </div>
      </button>

      {/* Actions sit beside text, never over category */}
      {((showFavorite && onToggleFav) || onDelete) && (
        <div className="flex shrink-0 flex-col justify-center gap-0.5 py-1 pr-0.5">
          {showFavorite && onToggleFav && (
            <button
              type="button"
              className="rounded p-1 text-muted-foreground hover:bg-muted"
              onClick={onToggleFav}
              aria-label="favorite"
            >
              {favorite ? (
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              ) : (
                <StarOff className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
              onClick={onDelete}
              aria-label="delete"
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Right column: graded photo thumb */}
      <button
        type="button"
        className="relative shrink-0 self-center overflow-hidden rounded-sm border border-border/60 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ width: size, height: size, margin: 4 }}
        onClick={onSelect}
        aria-label={t('lut.thumbAria', { name })}
      >
        {url ? (
          <img
            src={url}
            alt=""
            width={size}
            height={size}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ backgroundColor: placeholderColor }}
          >
            {status === 'loading' && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-white/90 drop-shadow" />
            )}
            {status === 'error' && (
              <span className="text-[9px] font-medium text-white/90">!</span>
            )}
          </div>
        )}
      </button>
    </div>
  )
}
