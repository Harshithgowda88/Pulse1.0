import React from 'react';

export const RoadsideAdapterDoc: React.FC = () => {
  const sampleCommand = {
    boardId: 'HW-MATRIX-0941-NORTH',
    journeyId: 'jrn_89410_emergency',
    alertId: 'alt_junction_42',
    action: 'ACTIVATE',
    direction: 'Northbound Main Corridor',
    timestamp: '2026-11-05T14:16:44Z',
    expiry: '2026-11-05T14:26:44Z',
  };

  const sampleResponse = {
    boardId: 'HW-MATRIX-0941-NORTH',
    alertId: 'alt_junction_42',
    acknowledgedAction: 'ACTIVATE',
    timestamp: '2026-11-05T14:16:44.200Z',
    status: 'DISPLAY_CONFIRMED',
    error: null,
  };

  return (
    <div className="space-y-6 text-xs text-slate-300">
      <div>
        <h3 className="text-base font-bold text-white">Section 20: Roadside Device Physical Adapter Specification</h3>
        <p className="text-slate-400 mt-1">
          Hardware integration contract for roadside matrix message signs, traffic signal preemptor controllers, and intelligent transportation system (ITS) gateways.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Command JSON */}
        <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/80 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-white uppercase text-[11px] tracking-wider">Outbound Board Command Payload</span>
            <span className="text-[10px] text-blue-400 font-mono">MQTT: pulse/corridor/+/command</span>
          </div>
          <pre className="p-3 rounded-xl bg-black/60 border border-slate-800 text-[11px] font-mono text-[#D4FF24] overflow-x-auto">
            {JSON.stringify(sampleCommand, null, 2)}
          </pre>
        </div>

        {/* Response JSON */}
        <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/80 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-white uppercase text-[11px] tracking-wider">Inbound Board Response & Acknowledgment</span>
            <span className="text-[10px] text-emerald-400 font-mono">MQTT: pulse/corridor/+/ack</span>
          </div>
          <pre className="p-3 rounded-xl bg-black/60 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto">
            {JSON.stringify(sampleResponse, null, 2)}
          </pre>
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-3">
        <h4 className="text-sm font-bold text-white">Protocol & Transport Architecture</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60">
            <div className="text-white font-semibold">Secure MQTT (TLS 1.3)</div>
            <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
              Low-latency bidirectional pub/sub over port 8883 with client mTLS X.509 device certificates for roadside units.
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60">
            <div className="text-white font-semibold">NTCIP 1203 Compliance</div>
            <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
              Standard dynamic message sign protocol mappings for municipal variable message signs (VMS) and flashing amber beacons.
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60">
            <div className="text-white font-semibold">Fail-Safe Auto Clear</div>
            <p className="text-slate-400 text-[11px] mt-1 leading-relaxed">
              Mandatory hardware expiry timeout (default 120s) clears emergency warning display if central dispatch connection drops.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
