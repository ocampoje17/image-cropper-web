import type { CurveKind, LutCategoryId, LutRecipe } from '../types'

type Variant = {
  suffix: string
  name: string
  patch: Partial<LutRecipe>
}

function rgb(r: number, g: number, b: number): [number, number, number] {
  return [r, g, b]
}

function make(
  id: string,
  name: string,
  category: LutCategoryId,
  patch: Partial<LutRecipe> = {},
): LutRecipe {
  return { id, name, category, ...patch }
}

function expand(
  baseId: string,
  baseName: string,
  category: LutCategoryId,
  base: Partial<LutRecipe>,
  variants: Variant[],
): LutRecipe[] {
  return variants.map((v) =>
    make(`${baseId}-${v.suffix}`, `${baseName} ${v.name}`, category, {
      ...base,
      ...v.patch,
    }),
  )
}

const STRENGTH: Variant[] = [
  { suffix: 'soft', name: 'Soft', patch: { contrast: -0.02, saturation: -0.05 } },
  { suffix: 'med', name: 'Med', patch: {} },
  { suffix: 'strong', name: 'Strong', patch: { contrast: 0.08, saturation: 0.06 } },
]

const FILM_CURVES: CurveKind[] = ['film', 'soft', 's', 'lift-shadows']

/**
 * Generate ~200 curated procedural LUT recipes across categories.
 * Names avoid trademarked film stock brands.
 */
export function generateAllRecipes(): LutRecipe[] {
  const recipes: LutRecipe[] = []

  // —— Neutral / utility ——
  recipes.push(
    make('identity', 'Original', 'neutral', { featured: true }),
    make('neutral-mild-contrast', 'Mild Contrast', 'neutral', {
      contrast: 0.08,
      curve: 's',
      featured: true,
    }),
    make('neutral-soft', 'Soft Light', 'neutral', {
      contrast: -0.06,
      brightness: 0.02,
      curve: 'soft',
    }),
    make('neutral-punch', 'Punch', 'neutral', {
      contrast: 0.16,
      saturation: 0.1,
      vibrance: 0.12,
      featured: true,
    }),
    make('neutral-matte', 'Matte', 'neutral', {
      contrast: -0.04,
      lift: rgb(0.04, 0.04, 0.045),
      gain: rgb(0.92, 0.92, 0.9),
      curve: 'crush',
      featured: true,
    }),
    make('neutral-flat', 'Flat Log-ish', 'neutral', {
      contrast: -0.18,
      saturation: -0.08,
      curve: 'lift-shadows',
    }),
    make('neutral-crisp', 'Crisp', 'neutral', {
      contrast: 0.12,
      curve: 'hard',
      vibrance: 0.05,
    }),
    make('neutral-shadow-lift', 'Shadow Lift', 'neutral', {
      lift: rgb(0.06, 0.06, 0.07),
      contrast: -0.02,
    }),
    make('neutral-deep-blacks', 'Deep Blacks', 'neutral', {
      lift: rgb(-0.03, -0.03, -0.03),
      contrast: 0.1,
      curve: 'crush',
    }),
    make('neutral-high-key', 'High Key', 'neutral', {
      brightness: 0.08,
      contrast: -0.05,
      gain: rgb(1.05, 1.05, 1.04),
    }),
    make('neutral-low-key', 'Low Key', 'neutral', {
      brightness: -0.08,
      contrast: 0.12,
      gain: rgb(0.9, 0.9, 0.92),
    }),
    make('neutral-clean-studio', 'Clean Studio', 'neutral', {
      contrast: 0.06,
      saturation: -0.03,
      vibrance: 0.08,
    }),
  )

  // —— Cinematic ——
  const cineBases: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'cine-teal-orange',
      'Teal & Orange',
      {
        splitShadow: rgb(-0.06, 0.02, 0.08),
        splitHighlight: rgb(0.1, 0.04, -0.04),
        contrast: 0.12,
        saturation: 0.05,
        featured: true,
      },
    ],
    [
      'cine-blockbuster',
      'Blockbuster',
      {
        splitShadow: rgb(-0.04, 0, 0.06),
        splitHighlight: rgb(0.08, 0.03, -0.05),
        contrast: 0.15,
        curve: 'film',
        featured: true,
      },
    ],
    [
      'cine-noir',
      'Noir Night',
      {
        contrast: 0.2,
        saturation: -0.25,
        brightness: -0.06,
        lift: rgb(-0.02, -0.02, 0.02),
        featured: true,
      },
    ],
    [
      'cine-bleach',
      'Bleach Bypass',
      {
        contrast: 0.22,
        saturation: -0.35,
        curve: 'hard',
        gain: rgb(1.05, 1.02, 0.98),
      },
    ],
    [
      'cine-cyber',
      'Cyber Neon',
      {
        splitShadow: rgb(0.05, -0.02, 0.1),
        splitHighlight: rgb(-0.02, 0.08, 0.12),
        contrast: 0.1,
        saturation: 0.15,
        vibrance: 0.2,
      },
    ],
    [
      'cine-horror',
      'Horror Green',
      {
        tint: -12,
        temperature: -8,
        lift: rgb(-0.02, 0.03, -0.01),
        contrast: 0.14,
        saturation: -0.1,
      },
    ],
    [
      'cine-drama',
      'Drama Crush',
      {
        contrast: 0.18,
        curve: 'crush',
        saturation: -0.05,
        lift: rgb(0.02, 0.015, 0.02),
      },
    ],
    [
      'cine-epic',
      'Epic Wide',
      {
        temperature: 6,
        contrast: 0.1,
        splitHighlight: rgb(0.06, 0.04, 0),
        vibrance: 0.1,
      },
    ],
  ]
  for (const [id, name, base] of cineBases) {
    recipes.push(...expand(id, name, 'cinematic', base, STRENGTH))
  }
  recipes.push(
    make('cine-steel', 'Steel Blue', 'cinematic', {
      temperature: -18,
      tint: -4,
      contrast: 0.1,
      splitShadow: rgb(-0.02, 0, 0.05),
    }),
    make('cine-amber-night', 'Amber Night', 'cinematic', {
      temperature: 22,
      brightness: -0.05,
      contrast: 0.12,
      splitHighlight: rgb(0.12, 0.05, -0.04),
    }),
    make('cine-fog', 'Fog Roll', 'cinematic', {
      contrast: -0.12,
      lift: rgb(0.08, 0.08, 0.1),
      saturation: -0.15,
      curve: 'soft',
    }),
  )

  // —— Film-inspired ——
  const filmLooks: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'film-soft-portrait',
      'Soft Portrait Film',
      {
        temperature: 8,
        contrast: -0.04,
        curve: 'film',
        splitHighlight: rgb(0.04, 0.02, 0),
        saturation: 0.04,
        featured: true,
      },
    ],
    [
      'film-vivid-day',
      'Vivid Day Film',
      {
        contrast: 0.08,
        saturation: 0.12,
        vibrance: 0.15,
        curve: 'film',
        temperature: 4,
        featured: true,
      },
    ],
    [
      'film-gold',
      'Golden Film',
      {
        temperature: 20,
        tint: 4,
        contrast: 0.06,
        gain: rgb(1.05, 0.98, 0.88),
        curve: 'film',
      },
    ],
    [
      'film-cool-slide',
      'Cool Slide',
      {
        temperature: -12,
        contrast: 0.1,
        saturation: 0.08,
        curve: 's',
      },
    ],
    [
      'film-cinema-still',
      'Cinema Still',
      {
        contrast: 0.1,
        curve: 'film',
        splitShadow: rgb(0.02, 0.01, 0.04),
        gain: rgb(0.98, 0.97, 0.95),
      },
    ],
    [
      'film-super8',
      'Super8 Warm',
      {
        temperature: 16,
        contrast: 0.14,
        saturation: 0.1,
        curve: 'hard',
        lift: rgb(0.03, 0.02, 0),
      },
    ],
    [
      'film-muted',
      'Muted Print',
      {
        saturation: -0.18,
        contrast: 0.05,
        curve: 'soft',
        lift: rgb(0.03, 0.03, 0.04),
      },
    ],
    [
      'film-green-cast',
      'Green Cast Film',
      {
        tint: -10,
        gain: rgb(0.98, 1.04, 0.96),
        contrast: 0.06,
        curve: 'film',
      },
    ],
  ]
  for (const [id, name, base] of filmLooks) {
    recipes.push(...expand(id, name, 'film', base, STRENGTH))
  }

  // —— Vintage ——
  const vintage: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'vintage-70s',
      '70s Fade',
      {
        contrast: -0.08,
        saturation: -0.1,
        temperature: 12,
        lift: rgb(0.06, 0.04, 0.02),
        gain: rgb(0.95, 0.92, 0.85),
        featured: true,
      },
    ],
    [
      'vintage-sepia',
      'Sepia Soft',
      {
        monoMix: 0.85,
        monoTint: rgb(1.05, 0.9, 0.7),
        contrast: 0.05,
        featured: true,
      },
    ],
    [
      'vintage-polaroid',
      'Polaroid Soft',
      {
        contrast: -0.1,
        brightness: 0.04,
        temperature: 10,
        lift: rgb(0.05, 0.04, 0.06),
        curve: 'soft',
      },
    ],
    [
      'vintage-print',
      'Retro Print',
      {
        contrast: 0.12,
        saturation: -0.12,
        curve: 'crush',
        splitShadow: rgb(0.04, 0.02, 0),
      },
    ],
    [
      'vintage-faded-rose',
      'Faded Rose',
      {
        tint: 8,
        temperature: 6,
        saturation: -0.08,
        lift: rgb(0.05, 0.03, 0.04),
      },
    ],
    [
      'vintage-mustard',
      'Mustard Years',
      {
        temperature: 18,
        tint: -6,
        contrast: 0.08,
        saturation: 0.05,
      },
    ],
  ]
  for (const [id, name, base] of vintage) {
    recipes.push(...expand(id, name, 'vintage', base, STRENGTH))
  }

  // —— Warm ——
  const warms = [
    ['warm-golden', 'Golden Hour', 28, 0.08, true],
    ['warm-sunset', 'Sunset', 35, 0.12, true],
    ['warm-amber', 'Amber', 22, 0.06, false],
    ['warm-candle', 'Candle', 40, -0.04, false],
    ['warm-peach', 'Peach Glow', 18, 0.1, false],
    ['warm-honey', 'Honey', 24, 0.05, false],
    ['warm-copper', 'Copper', 20, 0.02, false],
    ['warm-saffron', 'Saffron', 26, 0.08, false],
  ] as const
  for (const [id, name, temp, sat, feat] of warms) {
    recipes.push(
      ...expand(
        id,
        name,
        'warm',
        {
          temperature: temp,
          saturation: sat,
          contrast: 0.06,
          splitHighlight: rgb(0.06, 0.03, -0.02),
          featured: feat,
        },
        STRENGTH,
      ),
    )
  }

  // —— Cool ——
  const cools = [
    ['cool-arctic', 'Arctic', -28, -0.05, true],
    ['cool-steel', 'Steel', -18, -0.02, false],
    ['cool-moon', 'Moonlight', -22, -0.08, true],
    ['cool-overcast', 'Overcast', -12, -0.1, false],
    ['cool-ice', 'Ice Blue', -30, 0.02, false],
    ['cool-ocean', 'Ocean', -16, 0.06, false],
    ['cool-mint', 'Mint', -10, 0.04, false],
    ['cool-twilight', 'Twilight', -20, -0.04, false],
  ] as const
  for (const [id, name, temp, sat, feat] of cools) {
    recipes.push(
      ...expand(
        id,
        name,
        'cool',
        {
          temperature: temp,
          saturation: sat,
          contrast: 0.08,
          splitShadow: rgb(-0.02, 0.01, 0.06),
          featured: feat,
        },
        STRENGTH,
      ),
    )
  }

  // —— Portrait ——
  const portraits: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'port-skin-soft',
      'Skin Soft',
      {
        temperature: 6,
        contrast: -0.05,
        curve: 'soft',
        saturation: -0.04,
        vibrance: 0.08,
        featured: true,
      },
    ],
    [
      'port-beauty',
      'Beauty Glow',
      {
        brightness: 0.03,
        contrast: -0.04,
        temperature: 8,
        gain: rgb(1.04, 1.01, 0.98),
        featured: true,
      },
    ],
    [
      'port-flatter-warm',
      'Flattering Warm',
      {
        temperature: 12,
        tint: 2,
        contrast: 0.04,
        splitHighlight: rgb(0.05, 0.02, 0),
      },
    ],
    [
      'port-editorial',
      'Editorial',
      {
        contrast: 0.12,
        saturation: -0.08,
        curve: 's',
        temperature: -2,
      },
    ],
    [
      'port-ivory',
      'Ivory',
      {
        brightness: 0.05,
        temperature: 4,
        lift: rgb(0.03, 0.03, 0.02),
        saturation: -0.06,
      },
    ],
    [
      'port-cinema-skin',
      'Cinema Skin',
      {
        temperature: 5,
        curve: 'film',
        contrast: 0.08,
        splitShadow: rgb(0.02, 0.01, 0.03),
      },
    ],
  ]
  for (const [id, name, base] of portraits) {
    recipes.push(...expand(id, name, 'portrait', base, STRENGTH))
  }

  // —— Landscape ——
  const lands: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'land-verdant',
      'Verdant',
      {
        tint: -8,
        saturation: 0.12,
        vibrance: 0.15,
        contrast: 0.08,
        featured: true,
      },
    ],
    [
      'land-desert',
      'Desert',
      {
        temperature: 22,
        saturation: 0.08,
        contrast: 0.1,
        splitHighlight: rgb(0.08, 0.04, -0.03),
        featured: true,
      },
    ],
    [
      'land-mountain',
      'Mountain Air',
      {
        temperature: -6,
        contrast: 0.12,
        vibrance: 0.1,
        curve: 's',
      },
    ],
    [
      'land-seascape',
      'Seascape',
      {
        temperature: -10,
        tint: -4,
        saturation: 0.1,
        splitShadow: rgb(-0.02, 0.02, 0.06),
      },
    ],
    [
      'land-autumn',
      'Autumn',
      {
        temperature: 16,
        tint: 6,
        saturation: 0.14,
        contrast: 0.08,
      },
    ],
    [
      'land-misty',
      'Misty Hills',
      {
        contrast: -0.1,
        lift: rgb(0.06, 0.06, 0.08),
        saturation: -0.08,
        temperature: -4,
      },
    ],
  ]
  for (const [id, name, base] of lands) {
    recipes.push(...expand(id, name, 'landscape', base, STRENGTH))
  }

  // —— Moody ——
  const moody: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'moody-dark-acad',
      'Dark Academia',
      {
        brightness: -0.06,
        contrast: 0.14,
        temperature: 8,
        saturation: -0.12,
        curve: 'crush',
        featured: true,
      },
    ],
    [
      'moody-fog',
      'Foggy Mood',
      {
        contrast: -0.14,
        lift: rgb(0.1, 0.1, 0.12),
        saturation: -0.2,
        featured: true,
      },
    ],
    [
      'moody-underex',
      'Underexposed Drama',
      {
        brightness: -0.12,
        contrast: 0.18,
        gain: rgb(0.88, 0.88, 0.92),
      },
    ],
    [
      'moody-ember',
      'Ember Shadows',
      {
        temperature: 14,
        brightness: -0.08,
        splitShadow: rgb(0.06, 0.01, -0.02),
        contrast: 0.12,
      },
    ],
    [
      'moody-slate',
      'Slate',
      {
        saturation: -0.22,
        temperature: -6,
        contrast: 0.1,
        lift: rgb(0.02, 0.02, 0.04),
      },
    ],
    [
      'moody-violet',
      'Violet Dusk',
      {
        splitShadow: rgb(0.04, 0, 0.08),
        temperature: -8,
        brightness: -0.05,
        contrast: 0.1,
      },
    ],
  ]
  for (const [id, name, base] of moody) {
    recipes.push(...expand(id, name, 'moody', base, STRENGTH))
  }

  // —— Vibrant ——
  const vib: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'vib-pop',
      'Pop',
      {
        saturation: 0.22,
        vibrance: 0.25,
        contrast: 0.1,
        featured: true,
      },
    ],
    [
      'vib-neon',
      'Neon',
      {
        saturation: 0.28,
        vibrance: 0.2,
        contrast: 0.12,
        splitHighlight: rgb(0.04, 0.02, 0.06),
        featured: true,
      },
    ],
    [
      'vib-hyper',
      'Hyper Sat',
      {
        saturation: 0.35,
        vibrance: 0.15,
        contrast: 0.08,
      },
    ],
    [
      'vib-candy',
      'Candy',
      {
        saturation: 0.2,
        tint: 6,
        brightness: 0.03,
        contrast: 0.06,
      },
    ],
    [
      'vib-electric',
      'Electric',
      {
        saturation: 0.18,
        temperature: -8,
        contrast: 0.14,
        curve: 'hard',
      },
    ],
    [
      'vib-tropical',
      'Tropical',
      {
        saturation: 0.2,
        temperature: 8,
        tint: -4,
        vibrance: 0.18,
      },
    ],
  ]
  for (const [id, name, base] of vib) {
    recipes.push(...expand(id, name, 'vibrant', base, STRENGTH))
  }

  // —— B&W ——
  const bws: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'bw-classic',
      'Classic B&W',
      { monoMix: 1, monoTint: rgb(1, 1, 1), contrast: 0.1, featured: true },
    ],
    [
      'bw-high-key',
      'High Key B&W',
      {
        monoMix: 1,
        brightness: 0.1,
        contrast: -0.05,
        featured: true,
      },
    ],
    [
      'bw-low-key',
      'Low Key B&W',
      { monoMix: 1, brightness: -0.1, contrast: 0.18, curve: 'crush' },
    ],
    [
      'bw-red-filter',
      'Red Filter B&W',
      {
        monoMix: 1,
        // approximate red filter: boost R contribution via pre-sat
        saturation: 0.3,
        hue: -10,
        contrast: 0.12,
      },
    ],
    [
      'bw-green-filter',
      'Green Filter B&W',
      { monoMix: 1, tint: -20, contrast: 0.1, saturation: 0.15 },
    ],
    [
      'bw-blue-filter',
      'Blue Filter B&W',
      { monoMix: 1, temperature: -25, contrast: 0.12 },
    ],
    [
      'bw-silver',
      'Silver Gelatin',
      {
        monoMix: 1,
        contrast: 0.14,
        curve: 'film',
        lift: rgb(0.02, 0.02, 0.02),
      },
    ],
    [
      'bw-paper',
      'Warm Paper B&W',
      {
        monoMix: 1,
        monoTint: rgb(1.04, 1.0, 0.92),
        contrast: 0.08,
      },
    ],
    [
      'bw-hard',
      'Hard Contrast B&W',
      { monoMix: 1, contrast: 0.28, curve: 'hard' },
    ],
  ]
  for (const [id, name, base] of bws) {
    recipes.push(...expand(id, name, 'bw', base, [
      { suffix: 'soft', name: 'Soft', patch: { contrast: (base.contrast ?? 0) - 0.06 } },
      { suffix: 'med', name: 'Med', patch: {} },
      { suffix: 'strong', name: 'Strong', patch: { contrast: (base.contrast ?? 0) + 0.08 } },
    ]))
  }

  // —— Fade / Pastel ——
  const fades: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'fade-washed',
      'Washed',
      {
        contrast: -0.15,
        lift: rgb(0.08, 0.08, 0.09),
        saturation: -0.12,
        featured: true,
      },
    ],
    [
      'fade-pastel',
      'Pastel Dream',
      {
        contrast: -0.1,
        saturation: -0.05,
        brightness: 0.05,
        vibrance: 0.1,
        featured: true,
      },
    ],
    [
      'fade-milk',
      'Milk',
      {
        lift: rgb(0.1, 0.1, 0.1),
        gain: rgb(0.95, 0.95, 0.96),
        contrast: -0.08,
        saturation: -0.15,
      },
    ],
    [
      'fade-haze',
      'Haze',
      {
        contrast: -0.12,
        lift: rgb(0.07, 0.07, 0.1),
        temperature: -4,
      },
    ],
    [
      'fade-blush',
      'Blush Fade',
      {
        tint: 10,
        lift: rgb(0.06, 0.04, 0.05),
        contrast: -0.08,
        saturation: -0.06,
      },
    ],
    [
      'fade-aqua',
      'Aqua Fade',
      {
        temperature: -8,
        lift: rgb(0.05, 0.07, 0.09),
        contrast: -0.1,
      },
    ],
  ]
  for (const [id, name, base] of fades) {
    recipes.push(...expand(id, name, 'fade', base, STRENGTH))
  }

  // —— Night / Urban ——
  const nights: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'night-neon-city',
      'Neon City',
      {
        brightness: -0.06,
        contrast: 0.14,
        saturation: 0.15,
        splitHighlight: rgb(0.06, 0.02, 0.1),
        featured: true,
      },
    ],
    [
      'night-street',
      'Night Street',
      {
        temperature: -8,
        brightness: -0.08,
        contrast: 0.12,
        featured: true,
      },
    ],
    [
      'night-club',
      'Club Lights',
      {
        saturation: 0.2,
        contrast: 0.1,
        splitShadow: rgb(0.06, 0, 0.1),
        splitHighlight: rgb(0.08, 0.02, 0.04),
      },
    ],
    [
      'night-sodium',
      'Sodium Lamps',
      {
        temperature: 30,
        tint: -4,
        brightness: -0.05,
        contrast: 0.1,
        saturation: -0.05,
      },
    ],
    [
      'night-blue-hour',
      'Blue Hour',
      {
        temperature: -24,
        brightness: -0.04,
        contrast: 0.08,
        vibrance: 0.08,
      },
    ],
    [
      'night-rain',
      'Rainy Night',
      {
        temperature: -14,
        saturation: -0.12,
        contrast: 0.1,
        lift: rgb(0.02, 0.02, 0.05),
      },
    ],
  ]
  for (const [id, name, base] of nights) {
    recipes.push(...expand(id, name, 'night', base, STRENGTH))
  }

  // —— Instant / Toy ——
  const instant: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'inst-instax',
      'Instax Soft',
      {
        contrast: -0.08,
        brightness: 0.04,
        temperature: 8,
        lift: rgb(0.04, 0.04, 0.05),
        featured: true,
      },
    ],
    [
      'inst-lomo',
      'LOMO Vivid',
      {
        contrast: 0.16,
        saturation: 0.2,
        curve: 'hard',
        vibrance: 0.1,
        featured: true,
      },
    ],
    [
      'inst-cross',
      'Cross Process',
      {
        contrast: 0.14,
        splitShadow: rgb(-0.04, 0.05, 0.02),
        splitHighlight: rgb(0.1, -0.02, 0.06),
        saturation: 0.12,
      },
    ],
    [
      'inst-toy',
      'Toy Camera',
      {
        contrast: 0.18,
        saturation: 0.15,
        temperature: 10,
        curve: 'hard',
        lift: rgb(0.03, 0.02, 0),
      },
    ],
    [
      'inst-holga',
      'Holga Soft',
      {
        contrast: -0.06,
        saturation: -0.05,
        temperature: 6,
        curve: 'soft',
      },
    ],
    [
      'inst-expired',
      'Expired Stock',
      {
        tint: 8,
        temperature: 12,
        contrast: 0.08,
        saturation: -0.08,
        lift: rgb(0.04, 0.02, 0.01),
      },
    ],
  ]
  for (const [id, name, base] of instant) {
    recipes.push(...expand(id, name, 'instant', base, STRENGTH))
  }

  // —— Food / Product ——
  const food: Array<[string, string, Partial<LutRecipe>]> = [
    [
      'food-fresh',
      'Fresh Green',
      {
        tint: -6,
        saturation: 0.12,
        vibrance: 0.15,
        contrast: 0.06,
        featured: true,
      },
    ],
    [
      'food-warm-dish',
      'Warm Dish',
      {
        temperature: 16,
        contrast: 0.08,
        saturation: 0.1,
        featured: true,
      },
    ],
    [
      'food-studio',
      'Studio Clean',
      {
        contrast: 0.08,
        saturation: -0.02,
        vibrance: 0.1,
        brightness: 0.02,
      },
    ],
    [
      'food-rustic',
      'Rustic Table',
      {
        temperature: 12,
        contrast: 0.1,
        curve: 'film',
        saturation: 0.05,
      },
    ],
    [
      'food-pastry',
      'Pastry Soft',
      {
        temperature: 10,
        brightness: 0.04,
        contrast: -0.04,
        curve: 'soft',
      },
    ],
    [
      'food-product-pop',
      'Product Pop',
      {
        contrast: 0.12,
        saturation: 0.14,
        vibrance: 0.12,
        curve: 's',
      },
    ],
  ]
  for (const [id, name, base] of food) {
    recipes.push(...expand(id, name, 'food', base, STRENGTH))
  }

  // Extra curve variants for featured neutrals → push count toward 200+
  for (const curve of FILM_CURVES) {
    recipes.push(
      make(`neutral-curve-${curve}`, `Utility ${curve}`, 'neutral', {
        curve,
        contrast: 0.04,
      }),
    )
  }

  // Deduplicate by id
  const seen = new Set<string>()
  const unique: LutRecipe[] = []
  for (const r of recipes) {
    if (seen.has(r.id)) continue
    seen.add(r.id)
    unique.push(r)
  }

  // Mark featured only on soft/med variants that already have featured
  return unique
}

export function getRecipeCount(): number {
  return generateAllRecipes().length
}
