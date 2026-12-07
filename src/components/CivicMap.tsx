import React, { useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import { Complaint, ComplaintStatus } from '../types/civic';
import { DEFAULT_CITY_CENTER } from '../lib/sampleData';
import { useCivic } from '../context/CivicContext';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

function statusColor(status: ComplaintStatus, priority: string): { bg: string; border: string } {
  if (status === 'verified_closed') return { bg: '#15803D', border: '#14532D' };
  if (status === 'resolved') return { bg: '#22C55E', border: '#166534' };
  if (status === 'in_progress' || status === 'assigned') return { bg: '#2563EB', border: '#1D4ED8' };
  if (priority === 'urgent' || status === 'reopened') return { bg: '#DC2626', border: '#991B1B' };
  return { bg: '#EA580C', border: '#9A3412' };
}

interface CivicMapProps {
  mode: 'picker' | 'issues' | 'heatmap';
  complaints?: Complaint[];
  selectedPosition?: { lat: number; lng: number };
  onSelectPosition?: (pos: { lat: number; lng: number }) => void;
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClass?: string;
}

export function CivicMap({
  mode,
  complaints = [],
  selectedPosition,
  onSelectPosition,
  onSelectComplaint,
  heightClass = 'h-[380px]',
}: CivicMapProps) {
  const { t } = useCivic();
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null);

  const center = useMemo(() => {
    if (selectedPosition) return selectedPosition;
    if (complaints.length > 0) {
      return { lat: complaints[0].latitude, lng: complaints[0].longitude };
    }
    return DEFAULT_CITY_CENTER;
  }, [selectedPosition, complaints]);

  // Aggregate area hotspots for heatmap visualization (no WebGL dependency, works reliably everywhere)
  const hotspots = useMemo(() => {
    if (mode !== 'heatmap') return [];
    const buckets: Record<
      string,
      { area: string; latSum: number; lngSum: number; count: number; urgentCount: number }
    > = {};
    for (const c of complaints) {
      const key = c.area || 'City Ward';
      if (!buckets[key]) {
        buckets[key] = { area: key, latSum: 0, lngSum: 0, count: 0, urgentCount: 0 };
      }
      buckets[key].latSum += c.latitude;
      buckets[key].lngSum += c.longitude;
      buckets[key].count += 1;
      if (c.priority === 'urgent' || c.priority === 'high') {
        buckets[key].urgentCount += 1;
      }
    }
    return Object.values(buckets).map((b) => ({
      area: b.area,
      lat: b.latSum / b.count,
      lng: b.lngSum / b.count,
      count: b.count,
      urgentCount: b.urgentCount,
    }));
  }, [mode, complaints]);

  const handleMapClick = (event: MapMouseEvent) => {
    if (mode === 'picker' && onSelectPosition && event.detail.latLng) {
      onSelectPosition({
        lat: Number(event.detail.latLng.lat.toFixed(6)),
        lng: Number(event.detail.latLng.lng.toFixed(6)),
      });
    } else {
      setActiveComplaint(null);
    }
  };

  if (!MAPS_API_KEY) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-7 h-7 text-[#0F5132] mb-2" />
        <p className="text-sm font-semibold text-slate-800">Google Maps API key not configured</p>
        <p className="text-xs text-slate-500 mt-1 max-w-md">
          Coordinates remain editable via GPS or manual entry. Configure{' '}
          <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to display interactive city tiles.
        </p>
        {selectedPosition && (
          <p className="mt-3 text-xs font-mono tabular-nums text-slate-600">
            Selected: {selectedPosition.lat.toFixed(5)}, {selectedPosition.lng.toFixed(5)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={mode === 'picker' ? 14 : 12}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={handleMapClick}
        style={{ width: '100%', height: '100%' }}
      >
        {mode === 'picker' && selectedPosition && (
          <AdvancedMarker position={selectedPosition} title="Selected issue location">
            <Pin background="#0F5132" borderColor="#064E3B" glyphColor="#FFFFFF" scale={1.15} />
          </AdvancedMarker>
        )}

        {mode === 'issues' &&
          complaints.map((c) => {
            const colors = statusColor(c.status, c.priority);
            return (
              <AdvancedMarker
                key={c.complaintId}
                position={{ lat: c.latitude, lng: c.longitude }}
                title={`${c.complaintId}: ${c.title}`}
                onClick={() => setActiveComplaint(c)}
              >
                <Pin
                  background={colors.bg}
                  borderColor={colors.border}
                  glyphColor="#FFFFFF"
                  scale={c.priority === 'urgent' ? 1.15 : 0.95}
                />
              </AdvancedMarker>
            );
          })}

        {mode === 'heatmap' &&
          hotspots.map((spot) => {
            const intensity = Math.min(1, 0.35 + spot.count * 0.18 + spot.urgentCount * 0.12);
            const sizePx = Math.min(130, 56 + spot.count * 18);
            const colorRgb =
              spot.urgentCount > 0 || spot.count >= 3
                ? '220, 38, 38'
                : spot.count >= 2
                ? '234, 88, 12'
                : '15, 81, 50';
            return (
              <AdvancedMarker key={spot.area} position={{ lat: spot.lat, lng: spot.lng }} title={spot.area}>
                <div
                  className="flex flex-col items-center justify-center rounded-full pointer-events-auto cursor-pointer transition-transform hover:scale-105"
                  style={{
                    width: `${sizePx}px`,
                    height: `${sizePx}px`,
                    background: `radial-gradient(circle, rgba(${colorRgb}, ${intensity}) 0%, rgba(${colorRgb}, ${
                      intensity * 0.35
                    }) 55%, rgba(${colorRgb}, 0) 75%)`,
                  }}
                >
                  <span className="text-xs font-bold font-mono tabular-nums text-white bg-slate-900/80 px-2 py-0.5 rounded-md">
                    {spot.count}
                  </span>
                </div>
              </AdvancedMarker>
            );
          })}

        {mode === 'issues' && activeComplaint && (
          <InfoWindow
            position={{ lat: activeComplaint.latitude, lng: activeComplaint.longitude }}
            onCloseClick={() => setActiveComplaint(null)}
            maxWidth={270}
          >
            <div className="p-1 text-slate-900">
              <div className="text-[11px] font-mono text-slate-500 mb-1">
                {activeComplaint.complaintId} · {t.statuses[activeComplaint.status]}
              </div>
              <p className="text-sm font-semibold text-slate-900 leading-snug mb-1">
                {activeComplaint.title}
              </p>
              <p className="text-xs text-slate-600 mb-2">
                {activeComplaint.location} · {activeComplaint.area}
              </p>
              {onSelectComplaint && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectComplaint(activeComplaint);
                    setActiveComplaint(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] hover:underline"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Inspect details & timeline
                </button>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {mode === 'issues' && (
        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-700 flex flex-wrap items-center gap-3 shadow-xs">
          <span className="font-semibold text-red-700">Urgent / Reopened</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-semibold text-orange-700">Pending</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-semibold text-blue-700">Assigned / Active</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-semibold text-emerald-800">Resolved / Verified</span>
        </div>
      )}
    </div>
  );
}
