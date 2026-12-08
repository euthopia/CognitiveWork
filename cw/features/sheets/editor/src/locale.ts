import { LocaleType } from '@univerjs/presets'

type Messages = { default: Record<string, unknown> }

/**
 * The app's languages (its i18n codes) as Univer locales, each loaded only when used. Thai has
 * no Univer translation, so it falls back to English.
 */
export const UNIVER_LOCALES: Record<string, { type: LocaleType; load: () => Promise<Messages> }> = {
  en: { type: LocaleType.EN_US, load: () => import('@univerjs/preset-sheets-core/locales/en-US') },
  es: { type: LocaleType.ES_ES, load: () => import('@univerjs/preset-sheets-core/locales/es-ES') },
  fr: { type: LocaleType.FR_FR, load: () => import('@univerjs/preset-sheets-core/locales/fr-FR') },
  id: { type: LocaleType.ID_ID, load: () => import('@univerjs/preset-sheets-core/locales/id-ID') },
  ja: { type: LocaleType.JA_JP, load: () => import('@univerjs/preset-sheets-core/locales/ja-JP') },
  ko: { type: LocaleType.KO_KR, load: () => import('@univerjs/preset-sheets-core/locales/ko-KR') },
  'zh-CN': {
    type: LocaleType.ZH_CN,
    load: () => import('@univerjs/preset-sheets-core/locales/zh-CN'),
  },
  'zh-TW': {
    type: LocaleType.ZH_TW,
    load: () => import('@univerjs/preset-sheets-core/locales/zh-TW'),
  },
}

export function univerLocale(lang: string | null) {
  return UNIVER_LOCALES[lang ?? 'en'] ?? UNIVER_LOCALES.en!
}
