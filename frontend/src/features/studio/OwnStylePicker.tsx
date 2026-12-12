import { useEffect, useRef, useState } from 'react'
import { getLocale, t } from '../../i18n'
import {
  OWN_STYLE_FALLBACK,
  isOwnStyleItem,
  ownStyleTemplate,
  readActiveOwnStyle,
  writeActiveOwnStyle,
  type HtmlTemplateChoice,
} from './editingStyle'
import TemplateCloneModal from './TemplateCloneModal'
import {
  fetchTemplateCatalog,
  resolveLocalizedCopy,
  resolveTemplateAssetUrl,
  uninstallUserTemplate,
  useTemplateCatalog,
} from './templateCatalogClient'

/**
 * '내 스타일 전용' 모드의 스타일 선택 화면.
 * 기본 제공 스타일과 자동 추천 없이, 샘플 영상으로 만든 내 스타일과 기본 스타일(자막만)만 보여 준다.
 */
export default function OwnStylePicker({
  value, disabled, onChange, file, hideLegend = false, openCloneSignal = 0,
}: {
  value: string | undefined
  disabled?: boolean
  onChange: (next: HtmlTemplateChoice) => void
  file?: File | null
  hideLegend?: boolean
  openCloneSignal?: number
}) {
  const { installed } = useTemplateCatalog()
  const own = installed.filter(isOwnStyleItem).sort((a, b) => a.order - b.order)
  const ownIds = new Set(own.map(item => item.id))
  const locale = getLocale()
  const [cloneOpen, setCloneOpen] = useState(false)
  const [error, setError] = useState('')

  const resolved = ownStyleTemplate(value)
  const selected = resolved === OWN_STYLE_FALLBACK || ownIds.has(resolved) ? resolved : OWN_STYLE_FALLBACK

  // 시작 화면의 '내 스타일' 버튼: 만든 스타일이 없으면 곧바로 만들기 창을 연다.
  const handledSignal = useRef(0)
  useEffect(() => {
    if (!openCloneSignal || openCloneSignal === handledSignal.current) return
    handledSignal.current = openCloneSignal
    if (!own.length) setCloneOpen(true)
  }, [openCloneSignal, own.length])

  const choose = (id: HtmlTemplateChoice) => {
    if (disabled) return
    writeActiveOwnStyle(id === OWN_STYLE_FALLBACK ? null : id)
    onChange(id)
  }

  const remove = async (id: string) => {
    if (disabled || !window.confirm(t('own_style.delete_confirm'))) return
    setError('')
    try {
      await uninstallUserTemplate(id)
      if (readActiveOwnStyle() === id) writeActiveOwnStyle(null)
      if (selected === id) onChange(OWN_STYLE_FALLBACK)
    } catch {
      setError(t('own_style.delete_failed'))
    }
  }

  const card = (id: string, name: string, desc: string, poster: string | null, removable: boolean) => (
    <div key={id} className="studio-own-style">
      <button
        type="button"
        className={id === selected ? 'studio-template-option is-selected' : 'studio-template-option'}
        aria-pressed={id === selected}
        disabled={disabled}
        onClick={() => choose(id)}
      >
        {poster ? <img className="studio-own-style-poster" src={poster} alt="" loading="lazy" /> : null}
        <b>{name}</b>
        <span>{desc}</span>
      </button>
      {removable ? (
        <button type="button" className="studio-own-style-remove" disabled={disabled} onClick={() => void remove(id)}>
          {t('own_style.delete')}
        </button>
      ) : null}
    </div>
  )

  return <fieldset className="studio-template-picker studio-own-style-picker" disabled={disabled}>
    <legend className={hideLegend ? 'studio-sr' : undefined}>{t('editing_style.title')}</legend>
    <p className="studio-muted">{t('own_style.hint')}</p>
    <div className="studio-template-options">
      {card(OWN_STYLE_FALLBACK, t('own_style.default_name'), t('own_style.default_desc'), null, false)}
      {own.map(item => card(
        item.id,
        resolveLocalizedCopy(item.name, locale, item.id),
        resolveLocalizedCopy(item.desc, locale, ''),
        resolveTemplateAssetUrl(item.poster_url),
        true,
      ))}
    </div>
    {!own.length ? <p className="studio-muted">{t('own_style.empty')}</p> : null}
    {error ? <p className="studio-muted" role="alert">{error}</p> : null}
    <button type="button" className="studio-own-style-create" disabled={disabled} onClick={() => setCloneOpen(true)}>
      {t('own_style.create')}
    </button>
    <TemplateCloneModal
      open={cloneOpen}
      previewFile={file ?? null}
      onClose={() => setCloneOpen(false)}
      onSaved={id => {
        setCloneOpen(false)
        writeActiveOwnStyle(id)
        onChange(id)
        void fetchTemplateCatalog(true)
      }}
    />
  </fieldset>
}
