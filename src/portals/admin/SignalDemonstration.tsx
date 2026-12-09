import React, { useState, useEffect, useRef } from 'react';
import { TrafficSignalJunction, WarningBoardEvent } from '../../types/pulse';
import { pulseApi } from '../../services/api';
import { pulseWs } from '../../services/websocket';
import { pulseAudio } from '../../services/audio';
import { MapView } from '../../components/MapView';

export const SignalDemonstration: React.FC = () => {
  // Demonstration Route Coordinates
  const defaultRoute: [number, number][] = [
    [37.7650, -122.4300], // Ambulance Base
    [37.7675, -122.4280],
    [37.7695, -122.4260],
    [37.7715, -122.4240], // Approach Junction A
    [37.7730, -122.4225], // Signal A: Market & Castro Crossing
    [37.7745, -122.4210],
    [37.7760, -122.4195], // Approach Junction B
    [37.7775, -122.4180], // Signal B: Van Ness Expressway Junction
    [37.7790, -122.4165],
    [37.7810, -122.4145], // Trauma Center Bay
  ];

  const [routeCoords, setRouteCoords] = useState<[number, number][]>(defaultRoute);
  const [signals, setSignals] = useState<TrafficSignalJunction[]>([]);
  const [activeSignal, setActiveSignal] = useState<TrafficSignalJunction | null>(null);
  const [events, setEvents] = useState<WarningBoardEvent[]>([]);

  // Simulation State
  const [simState, setSimState] = useState<'idle' | 'running' | 'paused' | 'completed'>('idle');
  const [simIndex, setSimIndex] = useState<number>(0);
  const [simPosition, setSimPosition] = useState<[number, number] | null>(defaultRoute[0]);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [approachThresholdMeters, setApproachThresholdMeters] = useState<number>(180);

  // Virtual Roadside Board Visual State (Section 19)
  const [virtualBoardStatus, setVirtualBoardStatus] = useState<'CLEAR' | 'ACTIVATE'>('CLEAR');
  const [virtualBoardMessage, setVirtualBoardMessage] = useState<string>('NORMAL TRAFFIC FLOW - SPEED LIMIT 30 MPH');
  const [boardAckMessage, setBoardAckMessage] = useState<string>('Board Standby · MQTT Online');

  const animationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const signalsRef = useRef<TrafficSignalJunction[]>([]);
  const activeSignalRef = useRef<TrafficSignalJunction | null>(null);

  useEffect(() => {
    signalsRef.current = signals;
  }, [signals]);

  useEffect(() => {
    activeSignalRef.current = activeSignal;
  }, [activeSignal]);

  // Load signals for route
  const loadSignals = async () => {
    try {
      const res = await pulseApi.queryRouteSignals(routeCoords);
      setSignals(res.signals);
    } catch (e) {
      console.error('Failed to query route signals:', e);
    }
  };

  // Load past events
  const loadEvents = async () => {
    try {
      const list = await pulseApi.getSignalEvents();
      setEvents(list);
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    loadSignals();
    loadEvents();

    const unsub = pulseWs.on('SIGNAL_BOARD_EVENT', (payload) => {
      if (payload.event) {
        setEvents((prev) => [payload.event, ...prev]);
      }
    });

    return () => unsub();
  }, []);

  // Distance helper in meters
  const distanceMeters = (p1: [number, number], p2: [number, number]) => {
    const [lat1, lon1] = p1;
    const [lat2, lon2] = p2;
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Proximity check & Roadside Board activation logic (Section 19)
  const checkSignalProximity = async (currentPos: [number, number]) => {
    const currentSignals = signalsRef.current;

    for (const sig of currentSignals) {
      const dist = distanceMeters(currentPos, [sig.lat, sig.lng]);

      // Check if ambulance is approaching within threshold and signal is ahead
      if (dist <= approachThresholdMeters && sig.status !== 'activated' && sig.status !== 'passed') {
        updateSignalStatus(sig.id, 'activated');
        setActiveSignal(sig);
        activeSignalRef.current = sig;
        setVirtualBoardStatus('ACTIVATE');
        setVirtualBoardMessage(`⚠️ EMERGENCY AMBULANCE APPROACHING ${sig.label.toUpperCase()} - YIELD RIGHT OF WAY`);

        pulseAudio.playRoadsideBoardBeep();

        try {
          const res = await pulseApi.sendRoadsideBoardCommand({
            boardId: `VIRTUAL_BOARD_${sig.label.replace(/\s+/g, '_')}`,
            journeyId: 'jrn_demo_sim',
            alertId: `alt_${sig.id}`,
            action: 'ACTIVATE',
            direction: 'Northbound Emergency Corridor',
          });
          setBoardAckMessage(`ACK: Activated by Central Dispatch (${res.protocol})`);
        } catch (e) {
          console.error('Board command error:', e);
        }
      } else if (dist > approachThresholdMeters && sig.status === 'activated') {
        updateSignalStatus(sig.id, 'passed');
        if (activeSignalRef.current?.id === sig.id) {
          setActiveSignal(null);
          activeSignalRef.current = null;
          setVirtualBoardStatus('CLEAR');
          setVirtualBoardMessage('ALL CLEAR - NORMAL TRAFFIC RESTORED');

          try {
            const res = await pulseApi.sendRoadsideBoardCommand({
              boardId: `VIRTUAL_BOARD_${sig.label.replace(/\s+/g, '_')}`,
              journeyId: 'jrn_demo_sim',
              alertId: `alt_${sig.id}`,
              action: 'CLEAR',
              direction: 'Northbound Emergency Corridor',
            });
            setBoardAckMessage(`ACK: Cleared by Corridor Sensor (${res.protocol})`);
          } catch (e) {
            // ignore
          }
        }
      }
    }
  };

  const updateSignalStatus = (id: string, status: TrafficSignalJunction['status']) => {
    setSignals((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, status } : s));
      signalsRef.current = updated;
      return updated;
    });
  };

  const handleClearAllSignals = () => {
    setSignals((prev) => {
      const cleared = prev.map((s) => ({ ...s, status: 'idle' as const }));
      signalsRef.current = cleared;
      return cleared;
    });
    setActiveSignal(null);
    activeSignalRef.current = null;
    setVirtualBoardStatus('CLEAR');
    setVirtualBoardMessage('ALL CLEAR - NORMAL TRAFFIC FLOW RESTORED');
  };

  // Play / Pause / Reset
  const handleStart = () => {
    if (simState === 'completed') {
      if (animationTimerRef.current) clearInterval(animationTimerRef.current);
      setSimIndex(0);
      setSimPosition(routeCoords[0]);
      handleClearAllSignals();
      setBoardAckMessage('Board Standby · Ready for Run');
    }
    setSimState('running');
  };

  const handlePause = () => {
    setSimState('paused');
    if (animationTimerRef.current) {
      clearInterval(animationTimerRef.current);
      animationTimerRef.current = null;
    }
  };

  const handleReset = () => {
    if (animationTimerRef.current) {
      clearInterval(animationTimerRef.current);
      animationTimerRef.current = null;
    }
    setSimState('idle');
    setSimIndex(0);
    setSimPosition(routeCoords[0]);
    handleClearAllSignals();
    setBoardAckMessage('Board Standby · Ready for Run');
  };

  // Advance waypoint index cleanly on interval (no side-effects inside setState updater)
  useEffect(() => {
    if (simState === 'running') {
      const intervalMs = Math.max(300, 1500 / speedMultiplier);
      animationTimerRef.current = setInterval(() => {
        setSimIndex((prev) => {
          if (prev + 1 >= routeCoords.length) {
            return prev;
          }
          return prev + 1;
        });
      }, intervalMs);
    } else if (animationTimerRef.current) {
      clearInterval(animationTimerRef.current);
      animationTimerRef.current = null;
    }

    return () => {
      if (animationTimerRef.current) {
        clearInterval(animationTimerRef.current);
        animationTimerRef.current = null;
      }
    };
  }, [simState, speedMultiplier, routeCoords.length]);

  // React to waypoint progression safely in useEffect
  useEffect(() => {
    if (simState !== 'running') return;

    const currentPos = routeCoords[simIndex];
    if (currentPos) {
      setSimPosition(currentPos);
      checkSignalProximity(currentPos);
    }

    if (simIndex >= routeCoords.length - 1) {
      setSimState('completed');
      handleClearAllSignals();
    }
  }, [simIndex, simState]);

  return (
    <div className="space-y-6">
      {/* Header & Description */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4FF24] mb-1">
            <span className="w-2 h-2 rounded-full bg-[#D4FF24] animate-ping" />
            Live Preemption & Roadside Sensor Demonstration (Section 19)
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">
            Corridor Traffic Signal & Warning Board Engine
          </h3>
          <p className="text-xs text-slate-400">
            OpenStreetMap Overpass queried signals, simulated ambulance route movement, and autonomous roadside preemption broadcasting.
          </p>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-2">
          {simState !== 'running' ? (
            <button
              type="button"
              onClick={handleStart}
              className="px-4 py-2 rounded-xl bg-[#1558C9] hover:bg-blue-600 text-white font-bold text-xs transition-colors shadow flex items-center gap-1.5"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
              <span>{simState === 'paused' ? 'Resume Sim' : 'Start Demonstration'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition-colors shadow flex items-center gap-1.5"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
              </svg>
              <span>Pause Sim</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-medium transition-colors"
          >
            Reset
          </button>

          {/* Speed Toggle */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {[1, 2, 4].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setSpeedMultiplier(mult)}
                className={`px-2 py-1 text-[11px] font-mono font-bold rounded-lg ${
                  speedMultiplier === mult ? 'bg-[#1558C9] text-white' : 'text-slate-400'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Interactive Map + Virtual Roadside LED Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Map (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <MapView
            routeGeometry={routeCoords}
            signals={signals}
            activeSignalId={activeSignal?.id}
            simulatedAmbulancePos={simPosition}
            className="h-[440px] w-full"
          />

          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 text-xs flex flex-wrap items-center justify-between gap-3 text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#D4FF24]" />
              <span>Approach Trigger Radius: <strong className="text-white font-mono">{approachThresholdMeters}m</strong></span>
            </div>
            <div>
              Sim Progress: <span className="text-white font-mono">{simIndex + 1} / {routeCoords.length} Waypoints</span>
            </div>
            <div>
              Status: <span className="uppercase font-mono text-[#D4FF24]">{simState}</span>
            </div>
          </div>
        </div>

        {/* Right: Virtual Roadside LED Warning Board (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <h4 className="text-sm font-bold text-white">Virtual Roadside Matrix Board</h4>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                Unit #VMB-09-CORRIDOR
              </span>
            </div>

            {/* Simulated High-Contrast Matrix Signboard Display */}
            <div
              className={`p-6 rounded-xl border-2 transition-all text-center flex flex-col justify-center items-center min-h-[170px] ${
                virtualBoardStatus === 'ACTIVATE'
                  ? 'border-[#D4FF24] bg-black shadow-[0_0_25px_rgba(212,255,36,0.3)] animate-pulse'
                  : 'border-slate-800 bg-[#020305]'
              }`}
            >
              <div
                className={`font-mono text-sm sm:text-base font-extrabold tracking-widest leading-relaxed uppercase ${
                  virtualBoardStatus === 'ACTIVATE'
                    ? 'text-[#D4FF24]'
                    : 'text-slate-500'
                }`}
              >
                {virtualBoardMessage}
              </div>

              {virtualBoardStatus === 'ACTIVATE' && (
                <div className="mt-3 flex items-center gap-2 text-xs font-mono text-red-400 bg-red-950/40 px-3 py-1 rounded-full border border-red-800">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  <span>EMERGENCY AMBULANCE PASSING · YIELD TO RIGHT</span>
                </div>
              )}
            </div>

            {/* Board Telemetry & Acknowledgment */}
            <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/90 text-xs font-mono space-y-1.5 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">Board Status:</span>
                <span className={virtualBoardStatus === 'ACTIVATE' ? 'text-[#D4FF24] font-bold' : 'text-slate-400'}>
                  {virtualBoardStatus}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Active Junction:</span>
                <span className="text-white">{activeSignal ? activeSignal.name : 'Corridor Free'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Protocol Adapter:</span>
                <span className="text-blue-400">{boardAckMessage}</span>
              </div>
            </div>
          </div>

          {/* Mapped Signal Junctions List */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
            <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Corridor Traffic Signal Preemption Inventory
            </h5>
            <div className="space-y-2">
              {signals.map((sig) => (
                <div
                  key={sig.id}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between transition-colors ${
                    sig.status === 'activated'
                      ? 'border-[#D4FF24] bg-lime-950/20 text-white'
                      : sig.status === 'passed'
                      ? 'border-emerald-800/80 bg-emerald-950/20 text-slate-300'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  <div>
                    <span className="font-bold text-white block">{sig.label}: {sig.name}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      GPS: {sig.lat.toFixed(4)}, {sig.lng.toFixed(4)}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                      sig.status === 'activated'
                        ? 'bg-[#D4FF24] text-black'
                        : sig.status === 'passed'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {sig.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Event History Log (Section 19) */}
      <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-white">Warning-Board Event Audit Log</h4>
          <span className="text-xs text-slate-400">{events.length} Recorded Events</span>
        </div>

        <div className="max-h-56 overflow-y-auto space-y-2 pr-1 text-xs">
          {events.length === 0 ? (
            <div className="p-6 text-center text-slate-500">No events generated yet. Start the demonstration to observe preemption broadcasts.</div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl border border-slate-800 bg-slate-950/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      ev.action === 'ACTIVATE' ? 'bg-[#D4FF24] text-black' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {ev.action}
                  </span>
                  <span className="text-white">{ev.boardId}</span>
                  <span className="text-slate-400 truncate max-w-sm">"{ev.message}"</span>
                </div>
                <div className="text-slate-500 text-[11px] whitespace-nowrap">
                  {new Date(ev.timestamp).toLocaleTimeString()} · ACK: OK
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
