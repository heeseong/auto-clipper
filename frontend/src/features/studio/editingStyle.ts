export const HTML_TEMPLATE_CHOICES = ['editorial', 'street', 'news', 'cinema', 'classic'] as const
export type BuiltinTemplateChoice = (typeof HTML_TEMPLATE_CHOICES)[number]
export type HtmlTemplateChoice = string
export type EditingStyle = HtmlTemplateChoice
export const DEFAULT_HTML_TEMPLATE: BuiltinTemplateChoice = 'editorial'
export const TEMPLATE_SLUG_RE = /^[a-z][a-z0-9_-]{1,31}$/

export function isBuiltinTemplate(value: string | undefined): value is BuiltinTemplateChoice {
  return Boolean(value && (HTML_TEMPLATE_CHOICES as readonly string[]).includes(value))
}

export function isValidTemplateChoice(value: string | undefined): boolean {
  return Boolean(value && (value === 'classic' || TEMPLATE_SLUG_RE.test(value)))
}

export const REASON_CODES = ['seated_interview', 'street_quick', 'speech', 'default', 'timeout'] as const
export type ReasonCode = (typeof REASON_CODES)[number]

export type StyleSignals = {
  scene: 'seated_interview' | 'street' | 'speech' | 'unknown'
  people: 'solo' | 'duo' | 'group' | 'unknown'
  pace: 'calm' | 'fast' | 'unknown'
  captions: 'bilingual' | 'zh' | 'en' | 'none' | 'unknown'
  duration_bucket: 'short' | 'medium' | 'long' | 'unknown'
}

export type StyleRecommendation = {
  template: EditingStyle
  reason_code: ReasonCode
  signals: StyleSignals
}

const EMPTY_SIGNALS: StyleSignals = {
  scene: 'unknown', people: 'unknown', pace: 'unknown', captions: 'unknown', duration_bucket: 'unknown',
}

/**
 * '내 스타일 전용' 모드. 빌드 시 vite `define` 으로 주입된다(VITE_OWN_STYLES_ONLY, 기본 켜짐).
 * 켜져 있으면 기본 제공 스타일과 자동 추천을 쓰지 않고, 샘플 영상으로 만든 내 스타일만 쓴다.
 * 내 스타일을 고르지 않았으면 기본 스타일(classic, 자막만)로 만든다.
 * 주입되지 않은 환경(단위 테스트)에서는 원래 동작을 유지한다.
 * 이 파일은 테스트에서 단독으로 불러오므로 다른 모듈을 import 하지 않는다.
 */
declare const __AUTOCLIP_OWN_STYLES_ONLY__: string | undefined

export const OWN_STYLES_ONLY: boolean = (() => {
  if (typeof __AUTOCLIP_OWN_STYLES_ONLY__ === 'undefined') return false
  return !['', '0', 'false', 'off'].includes(String(__AUTOCLIP_OWN_STYLES_ONLY__).trim().toLowerCase())
})()

export const OWN_STYLE_FALLBACK: BuiltinTemplateChoice = 'classic'
const ACTIVE_OWN_STYLE_KEY = 'autoclip.own_style.active.v1'

/** 마지막으로 고른 내 스타일 id. 없으면 null. */
export function readActiveOwnStyle(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(ACTIVE_OWN_STYLE_KEY)
    return raw && TEMPLATE_SLUG_RE.test(raw) && !isBuiltinTemplate(raw) ? raw : null
  } catch {
    return null
  }
}

export function writeActiveOwnStyle(id: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return
    if (id && TEMPLATE_SLUG_RE.test(id) && !isBuiltinTemplate(id)) localStorage.setItem(ACTIVE_OWN_STYLE_KEY, id)
    else localStorage.removeItem(ACTIVE_OWN_STYLE_KEY)
  } catch { /* 기억은 선택 사항 */ }
}

/** 샘플 영상으로 복제해 만든 스타일인지. */
export function isOwnStyleItem(item: { source?: string; tags?: string[] }): boolean {
  return item.source === 'installed' && Array.isArray(item.tags) && item.tags.includes('cloned')
}

/** 내 스타일 전용 모드에서 실제로 쓸 스타일: 고른 내 스타일 → 마지막 내 스타일 → 기본 스타일. */
export function ownStyleTemplate(value: string | undefined): HtmlTemplateChoice {
  if (value === OWN_STYLE_FALLBACK) return OWN_STYLE_FALLBACK
  if (value && !isBuiltinTemplate(value) && TEMPLATE_SLUG_RE.test(value)) return value
  return readActiveOwnStyle() || OWN_STYLE_FALLBACK
}

export function chosenTemplate(value: string | undefined): HtmlTemplateChoice {
  if (OWN_STYLES_ONLY) return ownStyleTemplate(value)
  return value && isValidTemplateChoice(value) ? value : DEFAULT_HTML_TEMPLATE
}

/** Import fields for the HTML template. The flag-off path sends nothing. */
export function templateImportFields(enabled: boolean, value: string | undefined, recommended?: string | null): { html_template?: HtmlTemplateChoice; recommended_template?: HtmlTemplateChoice } {
  if (!enabled) return {}
  const html_template = chosenTemplate(value)
  if (OWN_STYLES_ONLY) return { html_template }
  const recommended_template = recommended === 'editorial' || recommended === 'street' || recommended === 'classic' ? recommended : undefined
  // Recommendation stays on the three scored styles. Additional templates are explicit choices.
  return recommended_template ? { html_template, recommended_template } : { html_template }
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback
}

/** Drop anything that is not an enum. A bad payload becomes the editorial default. */
export function normalizeRecommendation(raw: unknown): StyleRecommendation | null {
  if (!raw || typeof raw !== 'object') return null
  const body = raw as Record<string, unknown>
  const signals = body.signals && typeof body.signals === 'object' ? body.signals as Record<string, unknown> : {}
  return {
    template: oneOf(body.template, HTML_TEMPLATE_CHOICES, 'editorial'),
    reason_code: oneOf(body.reason_code, REASON_CODES, 'default'),
    signals: {
      scene: oneOf(signals.scene, ['seated_interview', 'street', 'speech', 'unknown'] as const, 'unknown'),
      people: oneOf(signals.people, ['solo', 'duo', 'group', 'unknown'] as const, 'unknown'),
      pace: oneOf(signals.pace, ['calm', 'fast', 'unknown'] as const, 'unknown'),
      captions: oneOf(signals.captions, ['bilingual', 'zh', 'en', 'none', 'unknown'] as const, 'unknown'),
      duration_bucket: oneOf(signals.duration_bucket, ['short', 'medium', 'long', 'unknown'] as const, 'unknown'),
    },
  }
}

export function recommendationTimedOut(): StyleRecommendation {
  return { template: 'editorial', reason_code: 'timeout', signals: { ...EMPTY_SIGNALS } }
}

export function recommendationFailed(): StyleRecommendation {
  return { template: 'editorial', reason_code: 'default', signals: { ...EMPTY_SIGNALS } }
}

/** A manual choice wins. Otherwise the recommendation replaces the preselected style. */
export function selectionAfterRecommendation(manual: EditingStyle | null, recommended: EditingStyle | null, current: EditingStyle): { selected: EditingStyle; apply: boolean } {
  if (manual) return { selected: manual, apply: false }
  const selected = recommended || current
  return { selected, apply: Boolean(recommended) && selected !== current }
}

export function degradeFromEnvironment(cores: number | undefined, backdrop: boolean, reducedTransparency: boolean): boolean {
  if (reducedTransparency || !backdrop) return true
  return typeof cores === 'number' && cores > 0 && cores <= 2
}

export function supportsBackdrop(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))
}

export function intelMacFromHints(platform: string, architecture: string): boolean {
  if (!/mac/i.test(platform)) return false
  if (!architecture || /arm/i.test(architecture)) return false
  return /x86|x64|ia32|amd64/i.test(architecture)
}

export function sceneKey(scene: StyleSignals['scene']): string {
  return `editing_style.scene.${scene}`
}
export function paceKey(pace: StyleSignals['pace']): string {
  return `editing_style.pace.${pace}`
}
export function captionsKey(captions: StyleSignals['captions']): string {
  return `editing_style.captions.${captions}`
}
export function durationKey(bucket: StyleSignals['duration_bucket']): string {
  return `editing_style.duration.${bucket}`
}

export const PREVIEW_SECONDS = 2.5
export const RECOMMEND_TIMEOUT_MS = 2000
