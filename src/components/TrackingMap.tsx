import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  Gauge,
  Home,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Route as RouteIcon,
  Store,
  Timer,
} from 'lucide-react';
import { OrderStatus } from '../types';

export interface LiveTelemetry {
  progressPercent: number;
  speedKmh: number;
  remainingMeters: number;
  remainingSeconds: number;
  totalMeters: number;
  isMoving: boolean;
  routeSource: 'google' | 'fallback';
}

interface TrackingMapProps {
  orderId: string;
  status: OrderStatus;
  originAddress?: string;
  address: string;
  courierName: string;
  vehicle: string;
  courierRating?: number;
  minutesLeft: number;
  isLiveSimActive: boolean;
  simulationSpeed: 1 | 2 | 5;
  onToggleLiveSim?: () => void;
  onChangeSimulationSpeed?: (speed: 1 | 2 | 5) => void;
  onUpdateOrderStatus?: (newStatus: OrderStatus) => void;
  onTelemetryChange?: (telemetry: LiveTelemetry) => void;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const DEFAULT_ATYRAU_ORIGIN = 'просп. Азаттык, 17';

// Store dispatch hub in central Atyrau (Azattyk / Satpayev area)
const STORE_ORIGIN: google.maps.LatLngLiteral = {
  lat: 47.1066,
  lng: 51.9082,
};

// Realistic fallback route across central Atyrau if Routes API is unavailable or quota-limited
const FALLBACK_ROUTE_PATH: google.maps.LatLngLiteral[] = [
  { lat: 47.1066, lng: 51.9082 },
  { lat: 47.1079, lng: 51.9102 },
  { lat: 47.1095, lng: 51.9125 },
  { lat: 47.1112, lng: 51.9148 },
  { lat: 47.1128, lng: 51.9172 },
  { lat: 47.1142, lng: 51.9191 },
  { lat: 47.1154, lng: 51.9206 },
];

function normalizeAtyrauAddress(raw: string): string {
  // Strip apartment/entrance/floor suffixes that confuse street geocoding
  const withoutApt = raw
    .replace(/,\s*(кв\.?|офис|подъезд|этаж).*$/i, '')
    .trim();
  if (!withoutApt) return '';
  const lower = withoutApt.toLowerCase();
  const withCity = lower.includes('атырау')
    ? withoutApt
    : `г. Атырау, ${withoutApt}`;
  return withCity.toLowerCase().includes('казахстан')
    ? withCity
    : `${withCity}, Казахстан`;
}

function computeDistanceMeters(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeBearingDeg(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function buildCumulativeDistances(path: google.maps.LatLngLiteral[]): number[] {
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    cum.push(cum[i - 1] + computeDistanceMeters(path[i - 1], path[i]));
  }
  return cum;
}

function interpolateAlongPath(
  path: google.maps.LatLngLiteral[],
  cumDistances: number[],
  totalMeters: number,
  progress0to1: number
): {
  position: google.maps.LatLngLiteral;
  headingDeg: number;
  traveledPath: google.maps.LatLngLiteral[];
  remainingPath: google.maps.LatLngLiteral[];
} {
  if (path.length === 0) {
    return {
      position: STORE_ORIGIN,
      headingDeg: 0,
      traveledPath: [STORE_ORIGIN],
      remainingPath: [STORE_ORIGIN],
    };
  }
  if (path.length === 1 || totalMeters <= 0) {
    return {
      position: path[0],
      headingDeg: 0,
      traveledPath: [path[0]],
      remainingPath: [path[0]],
    };
  }

  const clamped = Math.max(0, Math.min(1, progress0to1));
  if (clamped <= 0) {
    return {
      position: path[0],
      headingDeg: computeBearingDeg(path[0], path[1]),
      traveledPath: [path[0]],
      remainingPath: [...path],
    };
  }
  if (clamped >= 1) {
    const last = path[path.length - 1];
    const prev = path[path.length - 2];
    return {
      position: last,
      headingDeg: computeBearingDeg(prev, last),
      traveledPath: [...path],
      remainingPath: [last],
    };
  }

  const targetDist = clamped * totalMeters;
  let segIndex = 0;
  for (let i = 0; i < cumDistances.length - 1; i++) {
    if (targetDist >= cumDistances[i] && targetDist <= cumDistances[i + 1]) {
      segIndex = i;
      break;
    }
  }

  const p1 = path[segIndex];
  const p2 = path[segIndex + 1];
  const segLen = Math.max(0.001, cumDistances[segIndex + 1] - cumDistances[segIndex]);
  const t = Math.max(0, Math.min(1, (targetDist - cumDistances[segIndex]) / segLen));

  const position: google.maps.LatLngLiteral = {
    lat: p1.lat + (p2.lat - p1.lat) * t,
    lng: p1.lng + (p2.lng - p1.lng) * t,
  };

  return {
    position,
    headingDeg: computeBearingDeg(p1, p2),
    traveledPath: [...path.slice(0, segIndex + 1), position],
    remainingPath: [position, ...path.slice(segIndex + 1)],
  };
}

function getBaseSpeedKmh(vehicle: string): number {
  const v = vehicle.toLowerCase();
  if (v.includes('авто') || v.includes('машин')) return 34;
  if (v.includes('пеш')) return 6;
  if (v.includes('скутер') || v.includes('мопед')) return 28;
  return 22; // Электровелосипед / e-bike default
}

function getBaselineProgressForStatus(status: OrderStatus): number {
  switch (status) {
    case 'accepted':
      return 0;
    case 'assembling':
      return 0.02;
    case 'picked_up':
      return 0.06;
    case 'on_the_way':
      return 0.34;
    case 'delivered':
      return 1;
    default:
      return 0;
  }
}

function formatDistanceLabel(meters: number): string {
  if (meters <= 15) return 'У двери';
  if (meters < 1000) return `${Math.round(meters)} м`;
  return `${(meters / 1000).toFixed(2)} км`;
}

function formatEtaLabel(seconds: number, status: OrderStatus): string {
  if (status === 'delivered') return 'Доставлено';
  if (status === 'accepted' || status === 'assembling') {
    const mins = Math.max(1, Math.round(seconds / 60));
    return `~${mins} мин`;
  }
  if (seconds <= 10) return 'Меньше 10 сек';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  if (mins === 0) return `${secs} сек`;
  return `${mins} мин ${String(secs).padStart(2, '0')} сек`;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? '');
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('429')
  );
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

interface LiveTrackingCanvasProps extends TrackingMapProps {}

const LiveTrackingCanvas: React.FC<LiveTrackingCanvasProps> = ({
  orderId,
  status,
  originAddress = DEFAULT_ATYRAU_ORIGIN,
  address,
  courierName,
  vehicle,
  courierRating,
  minutesLeft,
  isLiveSimActive,
  simulationSpeed,
  onToggleLiveSim,
  onChangeSimulationSpeed,
  onUpdateOrderStatus,
  onTelemetryChange,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const apiStatus = useApiLoadingStatus();

  // Imperative Polyline instances stored in useRef (never useState)
  const traveledPolylineRef = useRef<google.maps.Polyline | null>(null);
  const remainingPolylineRef = useRef<google.maps.Polyline | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>(FALLBACK_ROUTE_PATH);
  const [routeDistanceMeters, setRouteDistanceMeters] = useState<number>(() => {
    const cum = buildCumulativeDistances(FALLBACK_ROUTE_PATH);
    return cum[cum.length - 1] || 1450;
  });
  const [routeSource, setRouteSource] = useState<'google' | 'fallback'>('fallback');
  const [isLoadingRoute, setIsLoadingRoute] = useState<boolean>(false);

  const [followCourier, setFollowCourier] = useState<boolean>(true);
  const [selectedPin, setSelectedPin] = useState<'store' | 'courier' | 'destination' | null>(null);

  const [storeMarkerRef, storeMarker] = useAdvancedMarkerRef();
  const [courierMarkerRef, courierMarker] = useAdvancedMarkerRef();
  const [destMarkerRef, destMarker] = useAdvancedMarkerRef();

  // Refs for stable callbacks inside animation frame
  const statusRef = useRef<OrderStatus>(status);
  statusRef.current = status;
  const isLiveSimRef = useRef<boolean>(isLiveSimActive);
  isLiveSimRef.current = isLiveSimActive;
  const simSpeedRef = useRef<1 | 2 | 5>(simulationSpeed);
  simSpeedRef.current = simulationSpeed;
  const onUpdateStatusRef = useRef(onUpdateOrderStatus);
  onUpdateStatusRef.current = onUpdateOrderStatus;
  const onTelemetryRef = useRef(onTelemetryChange);
  onTelemetryRef.current = onTelemetryChange;

  const progressRef = useRef<number>(getBaselineProgressForStatus(status));
  const lastAutoStatusRef = useRef<OrderStatus | null>(null);
  const prevOrderIdRef = useRef<string>(orderId);
  const prevStatusPropRef = useRef<OrderStatus>(status);
  const lastPanTimeRef = useRef<number>(0);

  const [progress0to1, setProgress0to1] = useState<number>(() =>
    getBaselineProgressForStatus(status)
  );
  const [liveSpeedKmh, setLiveSpeedKmh] = useState<number>(() =>
    status === 'picked_up' || status === 'on_the_way' ? getBaseSpeedKmh(vehicle) : 0
  );

  // Cumulative geometry memoized cleanly
  const cumDistances = useMemo(() => buildCumulativeDistances(routePath), [routePath]);
  const computedTotalMeters = useMemo(() => {
    const geomMeters = cumDistances[cumDistances.length - 1] || 0;
    return Math.max(geomMeters, routeDistanceMeters || 0, 1);
  }, [cumDistances, routeDistanceMeters]);

  const geomTotalMeters = useMemo(
    () => Math.max(cumDistances[cumDistances.length - 1] || 0, 1),
    [cumDistances]
  );

  const interpolated = useMemo(
    () => interpolateAlongPath(routePath, cumDistances, geomTotalMeters, progress0to1),
    [routePath, cumDistances, geomTotalMeters, progress0to1]
  );

  // Sync progress when switching order or manually changing status
  useEffect(() => {
    if (prevOrderIdRef.current !== orderId) {
      prevOrderIdRef.current = orderId;
      prevStatusPropRef.current = status;
      lastAutoStatusRef.current = null;
      const base = getBaselineProgressForStatus(status);
      progressRef.current = base;
      setProgress0to1(base);
      return;
    }

    if (prevStatusPropRef.current !== status) {
      prevStatusPropRef.current = status;
      if (lastAutoStatusRef.current === status) {
        // Transition originated smoothly from live simulation
        lastAutoStatusRef.current = null;
        return;
      }
      const base = getBaselineProgressForStatus(status);
      progressRef.current = base;
      setProgress0to1(base);
    }
  }, [orderId, status]);

  // Helper to fit full route bounds cleanly
  const fitRouteBounds = useCallback(
    (targetPath: google.maps.LatLngLiteral[]) => {
      if (!map || targetPath.length === 0 || typeof google === 'undefined') return;
      const bounds = new google.maps.LatLngBounds();
      targetPath.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { top: 68, right: 56, bottom: 78, left: 56 });
    },
    [map]
  );

  // Initialize imperative polylines once map is ready
  useEffect(() => {
    if (!map || typeof google === 'undefined') return;

    const traveled = new google.maps.Polyline({
      strokeColor: '#143628',
      strokeOpacity: 0.95,
      strokeWeight: 6,
      zIndex: 12,
      map,
    });

    const remaining = new google.maps.Polyline({
      strokeColor: '#D97706',
      strokeOpacity: 0.25,
      strokeWeight: 5,
      zIndex: 8,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.95,
            strokeColor: '#D97706',
            strokeWeight: 4,
            scale: 2.6,
          },
          offset: '0',
          repeat: '14px',
        },
      ],
      map,
    });

    traveledPolylineRef.current = traveled;
    remainingPolylineRef.current = remaining;

    return () => {
      traveled.setMap(null);
      remaining.setMap(null);
      traveledPolylineRef.current = null;
      remainingPolylineRef.current = null;
    };
  }, [map]);

  // Update Polyline paths whenever interpolated segments update
  useEffect(() => {
    traveledPolylineRef.current?.setPath(interpolated.traveledPath);
    remainingPolylineRef.current?.setPath(interpolated.remainingPath);
  }, [interpolated.traveledPath, interpolated.remainingPath]);

  // Compute real street route in Atyrau from Point A to Point B via Route.computeRoutes
  const originQuery = normalizeAtyrauAddress(originAddress || DEFAULT_ATYRAU_ORIGIN);
  const destinationQuery = normalizeAtyrauAddress(address);

  useEffect(() => {
    if (!routesLib || !map || !originQuery || !destinationQuery) return;

    const requestKey = `${originQuery}->${destinationQuery}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originQuery,
        destination: destinationQuery,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    setIsLoadingRoute(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        setIsLoadingRoute(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute?.path || primaryRoute.path.length < 2) {
          return;
        }

        const extractedPath: google.maps.LatLngLiteral[] = primaryRoute.path.map((pt) => {
          const obj = pt as unknown as { lat: unknown; lng: unknown };
          const latVal =
            typeof obj.lat === 'function' ? (obj.lat as () => number)() : Number(obj.lat);
          const lngVal =
            typeof obj.lng === 'function' ? (obj.lng as () => number)() : Number(obj.lng);
          return { lat: latVal, lng: lngVal };
        });

        const cum = buildCumulativeDistances(extractedPath);
        const totalM =
          typeof primaryRoute.distanceMeters === 'number' && primaryRoute.distanceMeters > 0
            ? primaryRoute.distanceMeters
            : cum[cum.length - 1] || 1500;

        setRoutePath(extractedPath);
        setRouteDistanceMeters(totalM);
        setRouteSource('google');

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 68, right: 56, bottom: 78, left: 56 });
        } else {
          fitRouteBounds(extractedPath);
        }
      })
      .catch(async (err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Latch request key so failed requests never auto-retry in an effect loop
        lastFetchedKeyRef.current = requestKey;
        setIsLoadingRoute(false);

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          return;
        }

        // Server-side Geocoding fallback for both Point A and Point B in Atyrau
        try {
          const [origRes, destRes] = await Promise.all([
            fetch(`/api/geocode?address=${encodeURIComponent(originQuery)}`),
            fetch(`/api/geocode?address=${encodeURIComponent(destinationQuery)}`),
          ]);
          if (origRes.status === 429 || destRes.status === 429) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            return;
          }

          const origData = origRes.ok
            ? ((await origRes.json()) as { lat?: number; lng?: number })
            : null;
          const destData = destRes.ok
            ? ((await destRes.json()) as { lat?: number; lng?: number })
            : null;

          const startPt: google.maps.LatLngLiteral =
            typeof origData?.lat === 'number' && typeof origData?.lng === 'number'
              ? { lat: origData.lat, lng: origData.lng }
              : STORE_ORIGIN;

          if (typeof destData?.lat === 'number' && typeof destData?.lng === 'number' && !cancelled) {
            const destPt: google.maps.LatLngLiteral = { lat: destData.lat, lng: destData.lng };
            const mid1: google.maps.LatLngLiteral = {
              lat: startPt.lat + (destPt.lat - startPt.lat) * 0.45,
              lng: startPt.lng + (destPt.lng - startPt.lng) * 0.18,
            };
            const mid2: google.maps.LatLngLiteral = {
              lat: startPt.lat + (destPt.lat - startPt.lat) * 0.72,
              lng: startPt.lng + (destPt.lng - startPt.lng) * 0.78,
            };
            const fallback = [startPt, mid1, mid2, destPt];
            const cum = buildCumulativeDistances(fallback);
            setRoutePath(fallback);
            setRouteDistanceMeters(cum[cum.length - 1] || 1500);
            setRouteSource('fallback');
            fitRouteBounds(fallback);
          }
        } catch {
          // Keep clean default Atyrau fallback route without throwing
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originQuery, destinationQuery, fitRouteBounds]);

  // Initial fit on mount if fallback route is visible
  useEffect(() => {
    if (!map) return;
    fitRouteBounds(FALLBACK_ROUTE_PATH);
  }, [map, fitRouteBounds]);

  // Smooth continuous 60 FPS requestAnimationFrame loop (~30 FPS React commit cadence)
  const baseSpeedKmh = useMemo(() => getBaseSpeedKmh(vehicle), [vehicle]);

  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastCommitTime = 0;

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      const curStatus = statusRef.current;
      const canMove =
        isLiveSimRef.current &&
        (curStatus === 'picked_up' || curStatus === 'on_the_way');

      if (canMove && progressRef.current < 1) {
        // Organic street speed fluctuation (turns, traffic lights, straights)
        const wave =
          1 +
          Math.sin(now * 0.00085) * 0.14 +
          Math.cos(now * 0.0021) * 0.07;
        const currentSpeed = Math.max(4, baseSpeedKmh * wave);

        // Demo-calibrated pace: 1x completes full route in ~95s, 2x in ~48s, 5x in ~19s
        const progressPerSecond = 0.0105 * simSpeedRef.current * wave;
        const nextProgress = Math.min(1, progressRef.current + progressPerSecond * dtSec);
        progressRef.current = nextProgress;

        // Auto-sync order stage transitions smoothly with route progress
        if (curStatus === 'picked_up' && nextProgress >= 0.28) {
          lastAutoStatusRef.current = 'on_the_way';
          onUpdateStatusRef.current?.('on_the_way');
        } else if (curStatus === 'on_the_way' && nextProgress >= 0.998) {
          progressRef.current = 1;
          lastAutoStatusRef.current = 'delivered';
          onUpdateStatusRef.current?.('delivered');
        }

        if (now - lastCommitTime >= 33) {
          lastCommitTime = now;
          setProgress0to1(progressRef.current);
          setLiveSpeedKmh(currentSpeed);
        }
      } else {
        if (now - lastCommitTime >= 250) {
          lastCommitTime = now;
          setLiveSpeedKmh(0);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [baseSpeedKmh]);

  // Derived telemetry values
  const remainingMeters = Math.max(
    0,
    Math.round(computedTotalMeters * (1 - progress0to1))
  );
  const effectiveSpeedMps = Math.max(1.2, (liveSpeedKmh > 0 ? liveSpeedKmh : baseSpeedKmh) / 3.6);
  const remainingSeconds =
    status === 'delivered'
      ? 0
      : status === 'accepted' || status === 'assembling'
      ? Math.max(60, minutesLeft * 60)
      : Math.max(0, Math.round(remainingMeters / effectiveSpeedMps));

  const progressPercent = Math.round(progress0to1 * 100);
  const isMoving = isLiveSimActive && (status === 'picked_up' || status === 'on_the_way');

  // Notify parent telemetry listeners (throttled cleanly by React updates)
  useEffect(() => {
    onTelemetryRef.current?.({
      progressPercent,
      speedKmh: liveSpeedKmh,
      remainingMeters,
      remainingSeconds,
      totalMeters: computedTotalMeters,
      isMoving,
      routeSource,
    });
  }, [
    progressPercent,
    liveSpeedKmh,
    remainingMeters,
    remainingSeconds,
    computedTotalMeters,
    isMoving,
    routeSource,
  ]);

  // Smooth camera auto-follow without fighting user drag
  useEffect(() => {
    if (!map || !followCourier) return;
    const now = performance.now();
    if (now - lastPanTimeRef.current < 380) return;
    lastPanTimeRef.current = now;
    map.panTo(interpolated.position);
  }, [map, followCourier, interpolated.position]);

  const handleZoomIn = () => {
    if (!map) return;
    map.setZoom((map.getZoom() ?? 15) + 1);
  };

  const handleZoomOut = () => {
    if (!map) return;
    map.setZoom((map.getZoom() ?? 15) - 1);
  };

  const handleCenterCourier = () => {
    setFollowCourier(true);
    if (map) {
      map.panTo(interpolated.position);
      if ((map.getZoom() ?? 15) < 15) {
        map.setZoom(16);
      }
    }
  };

  const handleShowWholeRoute = () => {
    setFollowCourier(false);
    fitRouteBounds(routePath);
  };

  const storePoint = routePath[0] ?? STORE_ORIGIN;
  const destPoint = routePath[routePath.length - 1] ?? FALLBACK_ROUTE_PATH[FALLBACK_ROUTE_PATH.length - 1];

  const isApiFailed =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="relative w-full h-80 sm:h-[430px] rounded-2xl overflow-hidden border border-[#E5DEC9] bg-[#F3EDE2] shadow-inner">
      {isApiFailed ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#FAF8F4]">
          <RouteIcon className="w-9 h-9 text-[#D97706] mb-2" />
          <p className="font-serif text-base font-semibold text-[#143628]">
            Не удалось загрузить интерактивную карту Google Maps
          </p>
          <p className="text-xs text-[#5C665F] mt-1 max-w-md">
            Проверьте подключение или лимиты API-ключа. Телеметрия доставки ниже остаётся активной.
          </p>
        </div>
      ) : (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          defaultCenter={STORE_ORIGIN}
          defaultZoom={15}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          onDragstart={() => setFollowCourier(false)}
          style={{ width: '100%', height: '100%' }}
        >
          {/* Point A: Store Origin Marker */}
          <AdvancedMarker
            ref={storeMarkerRef}
            position={storePoint}
            title={`Точка А: ${originAddress}`}
            onClick={() => setSelectedPin((cur) => (cur === 'store' ? null : 'store'))}
          >
            <div className="flex flex-col items-center cursor-pointer group">
              <div className="relative w-9 h-9 rounded-2xl bg-[#143628] text-[#FAF8F4] border-2 border-[#FAF8F4] shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                <Store className="w-4 h-4 text-[#E59220]" />
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#E59220] text-[#143628] text-[9px] font-black flex items-center justify-center border border-[#FAF8F4]">
                  А
                </span>
              </div>
              <span className="mt-1 px-2 py-0.5 rounded-md bg-[#143628]/95 text-[#FAF8F4] text-[10px] font-bold shadow whitespace-nowrap">
                Точка А · Склад
              </span>
            </div>
          </AdvancedMarker>

          {/* Point B: Customer Destination Marker */}
          <AdvancedMarker
            ref={destMarkerRef}
            position={destPoint}
            title={`Точка Б: ${address}`}
            onClick={() => setSelectedPin((cur) => (cur === 'destination' ? null : 'destination'))}
          >
            <div className="flex flex-col items-center cursor-pointer group">
              <div className="relative">
                {status !== 'delivered' && (
                  <span className="absolute -inset-1.5 rounded-full bg-[#D97706]/30 animate-pulse" />
                )}
                <div className="relative w-9 h-9 rounded-2xl bg-[#D97706] text-white border-2 border-[#FAF8F4] shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Home className="w-4 h-4" />
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#143628] text-[#FAF8F4] text-[9px] font-black flex items-center justify-center border border-[#FAF8F4]">
                    Б
                  </span>
                </div>
              </div>
              <span className="mt-1 px-2 py-0.5 rounded-md bg-[#FAF8F4]/95 text-[#143628] border border-[#E5DEC9] text-[10px] font-bold shadow whitespace-nowrap">
                Точка Б · Адрес
              </span>
            </div>
          </AdvancedMarker>

          {/* Live Animated Courier Marker */}
          <AdvancedMarker
            ref={courierMarkerRef}
            position={interpolated.position}
            zIndex={50}
            title={`Курьер ${courierName}`}
            onClick={() => setSelectedPin((cur) => (cur === 'courier' ? null : 'courier'))}
          >
            <div className="relative flex items-center justify-center cursor-pointer">
              {isMoving && (
                <span className="absolute w-14 h-14 rounded-full bg-[#143628]/25 animate-ping" />
              )}
              <div
                className="relative w-11 h-11 rounded-full bg-[#143628] border-[3px] border-[#FAF8F4] shadow-xl flex items-center justify-center"
                style={{
                  boxShadow: '0 6px 20px rgba(20, 54, 40, 0.45)',
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-[#E59220] transition-transform duration-150"
                  style={{
                    transform: `rotate(${Math.round(interpolated.headingDeg)}deg)`,
                  }}
                  fill="currentColor"
                >
                  <path d="M12 2L19.5 20.5L12 16.8L4.5 20.5L12 2Z" />
                </svg>
              </div>
            </div>
          </AdvancedMarker>

          {/* InfoWindows anchored to AdvancedMarkers */}
          {selectedPin === 'store' && storeMarker && (
            <InfoWindow
              anchor={storeMarker}
              onCloseClick={() => setSelectedPin(null)}
              maxWidth={250}
            >
              <div className="p-1 text-xs text-[#1C241E] space-y-1">
                <div className="font-bold text-[#143628]">Точка А · Даркстор ГастроМаркет</div>
                <div className="text-[#1C241E] font-medium">г. Атырау, {originAddress}</div>
                <div className="text-[#5C665F]">Отправка и передача заказа курьеру</div>
              </div>
            </InfoWindow>
          )}

          {selectedPin === 'destination' && destMarker && (
            <InfoWindow
              anchor={destMarker}
              onCloseClick={() => setSelectedPin(null)}
              maxWidth={250}
            >
              <div className="p-1 text-xs text-[#1C241E] space-y-1">
                <div className="font-bold text-[#D97706]">Точка Б · Адрес доставки</div>
                <div className="text-[#1C241E] font-medium">{address}</div>
                <div className="text-[#5C665F] tabular-nums">
                  Осталось: {formatDistanceLabel(remainingMeters)}
                </div>
              </div>
            </InfoWindow>
          )}

          {selectedPin === 'courier' && courierMarker && (
            <InfoWindow
              anchor={courierMarker}
              onCloseClick={() => setSelectedPin(null)}
              maxWidth={250}
            >
              <div className="p-1 text-xs text-[#1C241E] space-y-1">
                <div className="font-bold text-[#143628]">
                  {courierName} {courierRating ? `★ ${courierRating}` : ''}
                </div>
                <div className="text-[#5C665F]">{vehicle}</div>
                <div className="font-semibold text-[#143628] tabular-nums">
                  {isMoving
                    ? `Скорость: ${liveSpeedKmh.toFixed(1)} км/ч · ETA ${formatEtaLabel(remainingSeconds, status)}`
                    : status === 'delivered'
                    ? 'Заказ доставлен'
                    : 'Ожидает передачи заказа'}
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      )}

      {/* Top-Left Live Courier & ETA Countdown HUD */}
      <div className="absolute top-3 left-3 right-16 sm:right-auto max-w-xs bg-[#FAF8F4]/95 backdrop-blur-md border border-[#E5DEC9] rounded-2xl p-2.5 px-3.5 shadow-lg flex items-center gap-3">
        <div className="relative flex items-center justify-center w-3 h-3 shrink-0">
          {isMoving && (
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
          )}
          <span
            className={`relative inline-flex rounded-full w-2.5 h-2.5 ${
              status === 'delivered'
                ? 'bg-[#143628]'
                : isMoving
                ? 'bg-emerald-600'
                : 'bg-[#D97706]'
            }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5C665F] truncate">
            <span className="truncate">{courierName}</span>
            <span className="text-[#C9BFA8]">·</span>
            <span className="truncate text-[#143628]">{vehicle}</span>
          </div>
          <div className="text-sm font-bold text-[#143628] flex items-center gap-1.5 tabular-nums">
            <Timer className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>{formatEtaLabel(remainingSeconds, status)}</span>
            {isLoadingRoute && (
              <Loader2 className="w-3 h-3 animate-spin text-[#5C665F] ml-1" />
            )}
          </div>
        </div>
      </div>

      {/* Top-Right Interactive Camera & Simulation Controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleZoomIn}
          className="w-9 h-9 rounded-xl bg-[#FAF8F4]/95 hover:bg-white text-[#143628] flex items-center justify-center text-base font-bold shadow-md border border-[#E5DEC9] transition"
          title="Приблизить карту"
        >
          +
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          className="w-9 h-9 rounded-xl bg-[#FAF8F4]/95 hover:bg-white text-[#143628] flex items-center justify-center text-base font-bold shadow-md border border-[#E5DEC9] transition"
          title="Отдалить карту"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleCenterCourier}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-md border transition ${
            followCourier
              ? 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
              : 'bg-[#FAF8F4]/95 hover:bg-white text-[#143628] border-[#E5DEC9]'
          }`}
          title={followCourier ? 'Камера следует за курьером' : 'Центрировать на курьере'}
        >
          <Compass className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleShowWholeRoute}
          className="w-9 h-9 rounded-xl bg-[#FAF8F4]/95 hover:bg-white text-[#143628] flex items-center justify-center shadow-md border border-[#E5DEC9] transition"
          title="Показать весь маршрут"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Live Telemetry Strip */}
      <div className="absolute bottom-3 left-3 right-3 bg-[#FAF8F4]/95 backdrop-blur-md border border-[#E5DEC9] rounded-2xl p-2.5 px-3.5 shadow-lg space-y-2">
        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#F3EDE2] border border-[#E5DEC9] flex items-center justify-center shrink-0">
              <Gauge className="w-3.5 h-3.5 text-[#143628]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[#6B746E] leading-none">Скорость</div>
              <div className="font-bold text-[#143628] truncate mt-0.5">
                {isMoving ? `${liveSpeedKmh.toFixed(1)} км/ч` : '0 км/ч'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#F3EDE2] border border-[#E5DEC9] flex items-center justify-center shrink-0">
              <RouteIcon className="w-3.5 h-3.5 text-[#D97706]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-[#6B746E] leading-none">Осталось</div>
              <div className="font-bold text-[#143628] truncate mt-0.5">
                {formatDistanceLabel(remainingMeters)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            {onToggleLiveSim && (
              <button
                type="button"
                onClick={onToggleLiveSim}
                disabled={status === 'delivered'}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition border disabled:opacity-45 ${
                  isMoving
                    ? 'bg-[#D97706] text-white border-[#D97706]'
                    : 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
                }`}
                title={isMoving ? 'Приостановить движение' : 'Запустить движение'}
              >
                {isMoving ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span className="hidden sm:inline">{isMoving ? 'Пауза' : 'Старт'}</span>
              </button>
            )}
            {onChangeSimulationSpeed && (
              <div className="hidden sm:flex items-center bg-[#F3EDE2] border border-[#E5DEC9] rounded-lg p-0.5">
                {([1, 2, 5] as const).map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => onChangeSimulationSpeed(mult)}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition ${
                      simulationSpeed === mult
                        ? 'bg-[#143628] text-[#FAF8F4]'
                        : 'text-[#5C665F] hover:text-[#143628]'
                    }`}
                  >
                    {mult}×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Route progress bar */}
        <div className="flex items-center gap-2.5 text-[11px] text-[#5C665F]">
          <div className="flex-1 h-1.5 bg-[#E5DEC9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#143628] rounded-full transition-[width] duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="font-bold text-[#143628] tabular-nums shrink-0">
            {progressPercent}% пути
          </span>
        </div>
      </div>
    </div>
  );
};

export const TrackingMap: React.FC<TrackingMapProps> = (props) => {
  if (!MAPS_API_KEY) {
    return (
      <div className="w-full h-80 sm:h-[430px] rounded-2xl border border-[#E5DEC9] bg-[#FAF8F4] flex flex-col items-center justify-center p-6 text-center">
        <RouteIcon className="w-9 h-9 text-[#D97706] mb-2" />
        <div className="font-serif text-base font-semibold text-[#143628]">
          Карта Google Maps ожидает настройки ключа
        </div>
        <p className="text-xs text-[#5C665F] mt-1 max-w-md">
          Добавьте VITE_GOOGLE_MAPS_API_KEY в конфигурацию окружения, чтобы включить живую карту маршрута.
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="ru"
      region="KZ"
      libraries={['routes', 'marker']}
    >
      <LiveTrackingCanvas {...props} />
    </APIProvider>
  );
};
