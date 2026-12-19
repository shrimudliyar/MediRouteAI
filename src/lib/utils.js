import { useEffect, useState } from 'react'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function formatMinutesAgo(isoString, t = null, nowMs = Date.now()) {
  if (!isoString) return t ? t('common.unknown') : 'Unknown'
  const diffMs = nowMs - new Date(isoString).getTime()
  const mins = Math.max(0, Math.floor(diffMs / 60000))
  if (mins < 1) return t ? t('common.justNow') : 'Just now'
  if (mins < 60) return t ? t('common.minutesAgo', { count: mins }) : `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  if (rem > 0) {
    return t
      ? t('common.hoursMinutesAgo', { hours: hrs, minutes: rem })
      : `${hrs}h ${rem}m ago`
  }
  return t ? t('common.hoursAgo', { count: hrs }) : `${hrs}h ago`
}

export function formatElapsedSeconds(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(s / 60)
  const secs = s % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatExactTime(isoString, lang = 'en') {
  if (!isoString) return '—'
  try {
    return new Date(isoString).toLocaleTimeString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return new Date(isoString).toTimeString().slice(0, 5)
  }
}

export function useLiveNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
