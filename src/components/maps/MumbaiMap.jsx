import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, AlertTriangle } from 'lucide-react'
import { translateArea, translateEmergencyType } from '@/lib/i18nHelpers'

const MUMBAI_CENTER = [19.065, 72.858]

function createDivIcon(html, size = [28, 28]) {
  return L.divIcon({
    html,
    className: 'custom-leaflet-icon',
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] / 2],
    popupAnchor: [0, -size[1] / 2],
  })
}

const hospitalIcon = (status) => {
  const bg =
    status === 'Ready'
      ? '#10B981'
      : status === 'Busy'
      ? '#F59E0B'
      : '#EF4444'
  return createDivIcon(
    `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#0B1120;border:2px solid ${bg};color:${bg};font-weight:700;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,0.6);">H</div>`
  )
}

const ambulanceIcon = (status) => {
  const bg =
    status === 'En Route'
      ? '#3B82F6'
      : status === 'Assigned'
      ? '#F59E0B'
      : status === 'Available'
      ? '#10B981'
      : '#64748B'
  return createDivIcon(
    `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${bg};border:2px solid #0B1120;color:#fff;font-weight:700;font-size:10px;box-shadow:0 2px 8px rgba(0,0,0,0.6);">A</div>`,
    [26, 26]
  )
}

const emergencyIcon = (priority) => {
  const bg = priority === 'Critical' ? '#EF4444' : priority === 'High' ? '#F59E0B' : '#3B82F6'
  return createDivIcon(
    `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${bg};border:2px solid #fff;color:#fff;font-weight:700;font-size:12px;box-shadow:0 0 0 4px rgba(239,68,68,0.25);">!</div>`,
    [26, 26]
  )
}

function MapSizeInvalidator() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150)
    const onResize = () => map.invalidateSize()
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', onResize)
    }
  }, [map])
  return null
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export function MumbaiMap({
  hospitals = [],
  ambulances = [],
  emergencies = [],
  routes = [],
  selectedRouteId = null,
  customPin = null,
  onMapClick = null,
  heightClass = 'h-[380px]',
  center = MUMBAI_CENTER,
  zoom = 12,
}) {
  const { t } = useTranslation()
  const [tileError, setTileError] = useState(false)

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-[#1E2D4A] bg-[#080D18] ${heightClass}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="h-full w-full z-10"
      >
        <MapSizeInvalidator />
        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          eventHandlers={{
            tileerror: () => setTileError(true),
            tileload: () => setTileError(false),
          }}
        />

        {/* Simulated Routes */}
        {routes.map((r) => {
          const isSelected = selectedRouteId ? r.id === selectedRouteId : r.isRecommended
          return (
            <Polyline
              key={r.id}
              positions={r.polyline}
              pathOptions={{
                color: isSelected ? '#3B82F6' : '#64748B',
                weight: isSelected ? 5 : 3,
                opacity: isSelected ? 0.9 : 0.55,
                dashArray: isSelected ? undefined : '6 6',
              }}
            />
          )
        })}

        {/* Hospitals */}
        {hospitals.map((h) => (
          <Marker key={h.id} position={[h.lat, h.lng]} icon={hospitalIcon(h.status)}>
            <Popup>
              <div className="space-y-1 text-xs min-w-[180px]">
                <div className="font-semibold text-white">{h.name}</div>
                <div className="text-slate-400">
                  {translateArea(h.area, t)} • {t('map.status')} {t(`status.hospital.${h.status}`, h.status)}
                </div>
                <div className="text-slate-300">
                  {t('dashboard.icuLabel')}: <span className="font-mono font-semibold">{h.icuBeds}/{h.icuTotal}</span> • {t('dashboard.erCapLabel')}: {h.emergencyCapacityPct}%
                </div>
                <div className="text-[10px] text-slate-500">{t('map.simulatedNode')}</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Ambulances */}
        {ambulances.map((a) => (
          <Marker key={a.id} position={[a.lat, a.lng]} icon={ambulanceIcon(a.status)}>
            <Popup>
              <div className="space-y-1 text-xs min-w-[170px]">
                <div className="font-semibold text-white">{a.callSign}</div>
                <div className="text-slate-400">
                  {a.id} • {t(`status.ambulance.${a.status}`, a.status)}
                </div>
                <div className="text-slate-300">{translateArea(a.area, t)}</div>
                {a.etaMinutes !== null && (
                  <div className="text-blue-300 font-medium">
                    {t('map.simulatedEta', { eta: a.etaMinutes })}
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Emergencies */}
        {emergencies.map((e) => (
          <Marker key={e.id} position={[e.lat, e.lng]} icon={emergencyIcon(e.priority)}>
            <Popup>
              <div className="space-y-1 text-xs min-w-[180px]">
                <div className="font-semibold text-red-300">
                  {e.id} ({t(`status.priority.${e.priority}`, e.priority)})
                </div>
                <div className="text-white font-medium">{translateEmergencyType(e.type, t)}</div>
                <div className="text-slate-400">{translateArea(e.area, t)}</div>
                <div className="text-slate-300">
                  {t('map.status')} {t(`status.${e.status}`, e.status)}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Custom Picker Pin */}
        {customPin && (
          <Marker position={[customPin.lat, customPin.lng]} icon={emergencyIcon('Critical')}>
            <Popup>{t('map.customPin')}</Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Tile Fallback Banner if network/tiles blocked */}
      {tileError && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#080D18]/90 p-6 text-center">
          <AlertTriangle className="h-8 w-8 text-amber-400 mb-2" />
          <div className="text-sm font-semibold text-white">{t('map.fallbackTitle')}</div>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            {t('map.fallbackDesc')}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[11px] text-slate-300">
            {hospitals.slice(0, 4).map((h) => (
              <div key={h.id} className="flex items-center gap-1.5 rounded border border-[#1E2D4A] bg-[#111B2E] px-2 py-1">
                <MapPin className="h-3 w-3 text-emerald-400 shrink-0" />
                <span className="truncate">{translateArea(h.area, t)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Map Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-[#1E2D4A] bg-[#080D18]/90 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> {t('map.legendHospital')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> {t('map.legendAmbulance')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> {t('map.legendEmergency')}
        </span>
        <span className="text-slate-500">• {t('common.simulatedGps')}</span>
      </div>
    </div>
  )
}
