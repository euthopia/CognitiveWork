// CognitiveWork's workspace pages, rendered from upstream's team page switch
// (registered by cw/patches/sheets-desktop.patch).
import { Sheet } from 'lucide-react'

import { t } from '../../i18n'

import { SheetsPage } from './SheetsPage.tsx'

import type { ScopeRenderContext } from '../../app/scopeContent/context'

export const SHEETS_PAGE = 'team.cw-sheets'

export function renderCwPages(ctx: ScopeRenderContext): React.ReactNode | undefined {
  const { scope, active, filter, onFilterChange, onOpenAgentChat, onCount, onLoading, renderPage } =
    ctx

  if (scope.kind !== 'team' || active !== SHEETS_PAGE) return undefined

  return renderPage(
    SHEETS_PAGE,
    t('Sheets'),
    <Sheet className="w-3.5 h-3.5 text-tertiary" strokeWidth={1.8} />,
    <SheetsPage
      teamId={scope.teamId}
      openSheetId={filter || null}
      onOpenSheet={(id) => onFilterChange(id ?? '')}
      onOpenAgentChat={onOpenAgentChat}
      onCount={onCount}
      onLoading={onLoading}
    />,
  )
}
