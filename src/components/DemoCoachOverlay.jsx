import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X, ChevronRight, ChevronLeft, PlayCircle, RotateCcw } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const STEP_ROUTES = ['/', '/matching', '/matching', '/routes', '/pre-alerts', '/routes']

export function DemoCoachOverlay() {
  const { t } = useTranslation()
  const { state, dispatch } = useApp()
  const navigate = useNavigate()
  const { open, step } = state.demoGuide

  if (!open) return null

  const steps = t('demo.steps', { returnObjects: true }) || []
  const current = steps[step] || steps[0] || { title: '', description: '' }

  const goToStep = (idx) => {
    const clamped = Math.max(0, Math.min(STEP_ROUTES.length - 1, idx))
    dispatch({ type: 'SET_DEMO_GUIDE', payload: { step: clamped } })
    dispatch({ type: 'SET_ACTIVE_EMERGENCY', id: 'EMR-2026-101' })
    navigate(STEP_ROUTES[clamped])
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[92vw] max-w-md rounded-xl border border-blue-500/50 bg-[#111B2E] p-4 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-4 w-4 text-blue-400 shrink-0" />
          <Badge variant="default">
            {t('demo.badge', { step: step + 1, total: STEP_ROUTES.length })}
          </Badge>
        </div>
        <button
          onClick={() => dispatch({ type: 'SET_DEMO_GUIDE', payload: { open: false } })}
          aria-label={t('demo.closeAria')}
          className="rounded p-1 text-slate-400 hover:bg-[#16223A] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h3 className="mt-2.5 text-sm font-semibold text-white">{current.title}</h3>
      <p className="mt-1 text-xs text-slate-300 leading-relaxed">{current.description}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E2D4A]">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs text-amber-300"
          onClick={() => {
            dispatch({ type: 'RESET_DEMO' })
            dispatch({ type: 'SET_DEMO_GUIDE', payload: { open: true, step: 0 } })
            navigate('/')
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t('demo.restart')}</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            disabled={step === 0}
            onClick={() => goToStep(step - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>{t('demo.back')}</span>
          </Button>
          {step < STEP_ROUTES.length - 1 ? (
            <Button size="sm" className="h-7 text-xs" onClick={() => goToStep(step + 1)}>
              <span>{t('demo.nextStep')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              variant="success"
              size="sm"
              className="h-7 text-xs"
              onClick={() => dispatch({ type: 'SET_DEMO_GUIDE', payload: { open: false } })}
            >
              {t('demo.finishTour')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
