// Workspace settings → General: an Administrator turns Sheets on or off for the workspace
// (registered by cw/patches/sheets-desktop.patch).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Sheet } from 'lucide-react'

import { Switch } from '../../components/ui/Switch'
import { toast } from '../../components/ui/toast'
import { UiIcon } from '../../components/ui/ui-icon'
import { t } from '../../i18n'

import { cwApi } from './api.ts'
import { cwFeaturesQuery, cwKeys } from './queries.ts'

export function CwFeaturesCard({ team }: { team: { id: string; role?: string } }) {
  const queryClient = useQueryClient()
  const isAdmin = team.role === 'ADMINISTRATOR'
  const features = useQuery(cwFeaturesQuery(team.id))
  const set = useMutation({
    mutationFn: (sheets: boolean) => cwApi().cwFeaturesSet(team.id, { sheets }),
    onSuccess: (next) => {
      queryClient.setQueryData(cwKeys.features(team.id), next)
      void queryClient.invalidateQueries({ queryKey: cwKeys.sheets(team.id) })
    },
    onError: (error) => toast.apiError(t('Could not change workspace features'), error),
  })

  return (
    <div className="mt-10">
      <div className="mb-4">
        <h2 className="text-[15px] font-semibold text-main">{t('Workspace features')}</h2>
        <p className="mt-1 text-[13px] text-tertiary">
          {t('Choose what this workspace uses. Turning a feature off hides it but keeps its data.')}
        </p>
      </div>
      <div className="flex items-center gap-4 rounded-lg border border-line-control/70 bg-surface px-4 py-3.5">
        <UiIcon size={14} icon={Sheet} className="w-3.5 h-3.5 flex-shrink-0 text-tertiary" />
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] text-main">{t('Sheets')}</div>
          <div className="text-[12px] text-tertiary">
            {t('Spreadsheets Bots build and people edit, with formulas.')}
          </div>
        </div>
        <Switch
          checked={features.data?.sheets === true}
          disabled={!isAdmin || features.isPending || set.isPending}
          label={t('Sheets')}
          onChange={(next) => set.mutate(next)}
        />
      </div>
      {!isAdmin && (
        <p className="mt-2 text-[12px] text-tertiary">
          {t('Only Administrators can change workspace features.')}
        </p>
      )}
    </div>
  )
}
