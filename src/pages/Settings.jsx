import React from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, ShieldAlert, Database } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'

export function Settings() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()

  const handleReset = () => {
    dispatch({ type: 'RESET_DEMO' })
    toast.success(t('settings.resetToast'))
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-400 shrink-0" />
            <span>{t('settings.persistenceTitle')}</span>
          </CardTitle>
          <CardDescription>{t('settings.persistenceDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-4">
            <div>
              <div className="text-sm font-medium text-white">{t('settings.persistToggleTitle')}</div>
              <div className="text-xs text-slate-400 mt-0.5">{t('settings.persistToggleDesc')}</div>
            </div>
            <Switch
              checked={state.persistState}
              onCheckedChange={(enabled) => {
                dispatch({ type: 'SET_PERSISTENCE', enabled })
                toast.info(enabled ? t('settings.persistenceOn') : t('settings.persistenceOff'))
              }}
              aria-label={t('settings.persistToggleTitle')}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-[#1E2D4A] bg-[#0B1120] p-4">
            <div>
              <div className="text-sm font-medium text-white">{t('settings.resetTitle')}</div>
              <div className="text-xs text-slate-400 mt-0.5">{t('settings.resetDesc')}</div>
            </div>
            <Button variant="destructive" size="sm" onClick={handleReset} className="shrink-0">
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>{t('settings.resetBtn')}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{t('settings.disclaimerTitle')}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <p>{t('settings.disclaimer1')}</p>
          <p>{t('settings.disclaimer2')}</p>
          <p>{t('settings.disclaimer3')}</p>
        </CardContent>
      </Card>
    </div>
  )
}
