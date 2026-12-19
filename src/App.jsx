import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppProvider } from '@/context/AppContext'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppShell } from '@/components/layout/AppShell'
import { DemoCoachOverlay } from '@/components/DemoCoachOverlay'
import { DispatcherDashboard } from '@/pages/DispatcherDashboard'
import { EmergencyRegistration } from '@/pages/EmergencyRegistration'
import { EmergencyRequests } from '@/pages/EmergencyRequests'
import { HospitalMatching } from '@/pages/HospitalMatching'
import { RoutePlanning } from '@/pages/RoutePlanning'
import { AmbulanceTracking } from '@/pages/AmbulanceTracking'
import { HospitalManagement } from '@/pages/HospitalManagement'
import { HospitalPreAlert } from '@/pages/HospitalPreAlert'
import { Analytics } from '@/pages/Analytics'
import { Settings } from '@/pages/Settings'

export default function App() {
  return (
    <TooltipProvider delayDuration={150}>
      <AppProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<DispatcherDashboard />} />
              <Route path="/register" element={<EmergencyRegistration />} />
              <Route path="/requests" element={<EmergencyRequests />} />
              <Route path="/matching" element={<HospitalMatching />} />
              <Route path="/routes" element={<RoutePlanning />} />
              <Route path="/ambulances" element={<AmbulanceTracking />} />
              <Route path="/hospitals" element={<HospitalManagement />} />
              <Route path="/pre-alerts" element={<HospitalPreAlert />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
          <DemoCoachOverlay />
        </BrowserRouter>
        <Toaster theme="dark" position="bottom-left" richColors />
      </AppProvider>
    </TooltipProvider>
  )
}
