// The Sheets page: the workspace's sheets, newest first, and the one being edited. Bots build
// most of them (the cognitivework-sheets Skill); people open, check and adjust them here.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Bot, Sheet, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { parseAtlasError } from '../../api/errors'
import { Age } from '../../components/Age'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { Button } from '../../components/ui/button'
import { toast } from '../../components/ui/toast'
import { useToolbarPrimaryAction } from '../../hooks/useToolbarPrimaryAction'
import { t } from '../../i18n'

import { cwApi } from './api.ts'
import { cwFeaturesQuery, cwKeys, sheetsQuery } from './queries.ts'
import { SheetEditor } from './SheetEditor.tsx'

import type { SheetSummary } from './types.ts'

const BUILD_PROMPT =
  'Build a sheet in CognitiveWork Sheets for this team: ask me what it should track, then create it with a header row and formulas for any totals.'

export function SheetsPage({
  teamId,
  openSheetId,
  onOpenSheet,
  onOpenAgentChat,
  onCount,
  onLoading,
}: {
  teamId: string
  openSheetId: string | null
  onOpenSheet: (sheetId: string | null) => void
  onOpenAgentChat?: (prompt: string, options?: { send?: boolean }) => void
  onCount?: (n: number) => void
  onLoading?: (loading: boolean) => void
}) {
  const queryClient = useQueryClient()
  const features = useQuery(cwFeaturesQuery(teamId))
  const enabled = features.data?.sheets === true
  const list = useQuery({ ...sheetsQuery(teamId), enabled })
  const [deleting, setDeleting] = useState<SheetSummary | null>(null)
  const count = enabled ? (list.data?.length ?? 0) : 0

  useEffect(() => onCount?.(count), [count, onCount])
  useEffect(
    () => onLoading?.(features.isPending || list.isFetching),
    [features.isPending, list.isFetching, onLoading],
  )
  // An Administrator turned Sheets off since the switch was read: read it again, and the page
  // shows why the sheets are gone.
  useEffect(() => {
    if (list.error && parseAtlasError(list.error).code === 'sheets_disabled')
      void queryClient.invalidateQueries({ queryKey: cwKeys.features(teamId) })
  }, [list.error, queryClient, teamId])

  const create = useMutation({
    mutationFn: () => cwApi().cwSheetCreate(teamId, t('Untitled sheet')),
    onSuccess: (sheet) => {
      void queryClient.invalidateQueries({ queryKey: cwKeys.sheets(teamId), exact: true })
      onOpenSheet(sheet.id)
    },
    onError: (error) => toast.apiError(t('Could not create the sheet'), error),
  })
  const remove = useMutation({
    mutationFn: (sheet: SheetSummary) => cwApi().cwSheetDelete(teamId, sheet.id),
    onSuccess: (_, sheet) => {
      void queryClient.invalidateQueries({ queryKey: cwKeys.sheets(teamId), exact: true })
      if (openSheetId === sheet.id) onOpenSheet(null)
    },
    onError: (error) => toast.apiError(t('Could not delete the sheet'), error),
  })

  useToolbarPrimaryAction(
    enabled && !openSheetId ? t('New sheet') : null,
    () => create.mutate(),
    create.isPending,
  )

  if (features.isPending) return null
  if (!enabled) {
    return (
      <EmptyState
        icon={Sheet}
        title={t('Sheets')}
        description={t(
          'Sheets is off for this workspace. An Administrator can turn it on in Settings, under General.',
        )}
      />
    )
  }

  const open = openSheetId ? list.data?.find((s) => s.id === openSheetId) : undefined

  if (openSheetId) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-line-control/70 px-3 py-1.5">
          <Button size="xs" variant="ghost" onClick={() => onOpenSheet(null)}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
            {t('All sheets')}
          </Button>
          <div className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-main">
            {open?.title ?? ''}
          </div>
        </div>
        <SheetEditor teamId={teamId} sheetId={openSheetId} readOnly={false} />
      </div>
    )
  }

  if (list.data && list.data.length === 0) {
    return (
      <EmptyState
        icon={Sheet}
        title={t('Sheets')}
        description={t(
          'Spreadsheets your Bots build for the team, with formulas you can check and edit. Ask a Bot to build one, or start a blank sheet.',
        )}
        primaryAction={{ label: t('New sheet'), onClick: () => create.mutate() }}
        agentAction={{ label: t('Ask a Bot to build a sheet'), prompt: BUILD_PROMPT }}
        onOpenAgentChat={onOpenAgentChat}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-auto px-4 py-3">
      <ul className="divide-y divide-line-control/60" aria-label={t('Sheets')}>
        {(list.data ?? []).map((sheet) => (
          <li key={sheet.id} className="group flex items-center gap-3 py-2">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              onClick={() => onOpenSheet(sheet.id)}
            >
              <Sheet className="h-4 w-4 flex-shrink-0 text-tertiary" strokeWidth={1.8} />
              <span className="min-w-0 flex-1 truncate text-[13px] text-main">{sheet.title}</span>
              {sheet.botId && (
                <span className="flex items-center gap-1 text-[12px] text-tertiary">
                  <Bot className="h-3.5 w-3.5" strokeWidth={1.8} />
                  {t('Built by a Bot')}
                </span>
              )}
              <span className="text-[12px] text-tertiary">
                <Age value={sheet.updatedAt} />
              </span>
            </button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t('Delete sheet')}
              onClick={() => setDeleting(sheet)}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
            </Button>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        title={t('Delete this sheet?')}
        description={t('Everyone in the workspace loses it, and Bots can no longer update it.')}
        confirmLabel={t('Delete')}
        destructive
        onConfirm={() => {
          if (deleting) remove.mutate(deleting)
          setDeleting(null)
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}
