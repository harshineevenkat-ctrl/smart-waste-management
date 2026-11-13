'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Camera, ShieldAlert, CheckCircle, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';

// Address of the Python model service (runs on the same laptop)
const API = process.env.NEXT_PUBLIC_WASTE_API ?? 'http://127.0.0.1:8000';
// Distance (cm) from the sensor to the bottom of an EMPTY bin. Edit to match your bin.
const BIN_DEPTH_CM = 30;

interface Rec {
    id: string;
    time: string;
    predicted_class: string;
    confidence: number;
    command: string | null;
    ack: string | null;
    steps: string[];
    status: string;
    message: string;
}

interface StateResp {
    latest: Rec | null;
    pending: Rec | null;
    bins: { ORGANIC: number | null; RECYCLABLE: number | null };
    full_distance_cm: number;
    history: Rec[];
}

const LABELS: Record<string, string> = {
    Bouteille_plastique: 'Plastic Bottle',
    Brique_en_carton: 'Carton Packaging',
    Emballage_metallique: 'Metal Packaging / Can',
    Ordure_ménagère: 'Mixed Household Waste',
    Papier_Carton: 'Paper / Cardboard',
    Verre: 'Glass',
    organic: 'Organic Waste',
};

const STATUS_TEXT: Record<string, string> = {
    sorted: 'Sorted',
    dry_run: 'Dry run',
    needs_help: 'Needs your help',
    rejected: 'No bin for this item',
    rejected_by_user: 'Rejected by you',
    blocked_full: 'Bin full',
    blocked_sensor: 'Bin sensor fault',
    blocked_by_controller: 'Controller refused',
    hardware_error: 'Hardware error',
    unconfirmed: 'Not confirmed',
};

function statusStyle(status: string) {
    if (status === 'sorted' || status === 'dry_run') {
        return 'bg-[#E5F1E7] border-[#8FC49A]/50 text-[#173D2B]';
    }
    if (status === 'needs_help' || status === 'rejected' || status === 'rejected_by_user') {
        return 'bg-[#FEF6E9] border-[#F6DEB5] text-[#8F5F11]';
    }
    return 'bg-[#FDEEEE] border-[#F6C6C6] text-[#C34A4A]';
}

function BinCard({ name, cm, fullCm }: { name: string; cm: number | null; fullCm: number }) {
    const fill =
        cm === null ? null : Math.max(0, Math.min(100, Math.round(((BIN_DEPTH_CM - cm) / BIN_DEPTH_CM) * 100)));
    const label = cm === null ? 'Sensor: no valid reading' : cm <= fullCm ? 'Full' : 'Available';
    const labelColor = cm === null ? 'text-[#C34A4A]' : cm <= fullCm ? 'text-[#C28424]' : 'text-[#2F6B4F]';

    return (
        <div className="p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE] space-y-2">
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#173D2B]">{name}</span>
                <span className={`text-[11px] font-semibold ${labelColor}`}>{label}</span>
            </div>
            <div className="h-2 rounded-full bg-[#DCE7DE] overflow-hidden">
                <div className="h-full bg-[#2F6B4F]" style={{ width: `${fill ?? 0}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#68766D]">
                <span>{fill === null ? 'Fill level unknown' : `Fill ≈ ${fill}%`}</span>
                <span className="font-mono">{cm === null ? '-' : `${cm} cm to waste`}</span>
            </div>
        </div>
    );
}

export default function LiveSortPage() {
    const [state, setState] = useState<StateResp | null>(null);
    const [offline, setOffline] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        try {
            const r = await fetch(`${API}/state`, { cache: 'no-store' });
            if (r.ok) {
                setState(await r.json());
                setOffline(false);
            }
        } catch {
            setOffline(true);
        }
    }, []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, 3000);
        return () => clearInterval(timer);
    }, [refresh]);

    const scan = async () => {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const r = await fetch(`${API}/sort`, { method: 'POST' });
            const data = await r.json();
            if (!r.ok) setError(data.error ?? 'Sorting failed');
            await refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not reach the model service');
        } finally {
            setBusy(false);
        }
    };

    const resolve = async (decision: 'ORGANIC' | 'RECYCLABLE' | 'REJECT') => {
        if (!state?.pending) return;
        setBusy(true);
        setError(null);
        try {
            const r = await fetch(`${API}/resolve`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: state.pending.id, decision }),
            });
            const data = await r.json();
            if (r.ok) setNotice(data.message);
            else setError(data.error ?? 'Could not save your answer');
            await refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not reach the model service');
        } finally {
            setBusy(false);
        }
    };

    const latest = state?.latest ?? null;
    const pending = state?.pending ?? null;
    const shown = latest;
    const photoUrl = latest ? `${API}/latest.jpg?t=${latest.id}` : null;

    return (
        <div className="space-y-6 max-w-5xl mx-auto pb-12">
            <PageHeader
                title="Live Sorting (ESP32-CAM)"
                subtitle="Real photo, real bin levels and the decision steps from the sorting system."
            />

            {offline && (
                <div className="p-4 rounded-2xl bg-[#FDEEEE] border border-[#F6C6C6] text-[#C34A4A] text-xs flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">Cannot reach the model service at {API}. Is it running?</span>
                </div>
            )}
            {error && (
                <div className="p-4 rounded-2xl bg-[#FDEEEE] border border-[#F6C6C6] text-[#C34A4A] text-xs flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{error}</span>
                </div>
            )}
            {notice && (
                <div className="p-4 rounded-2xl bg-[#E5F1E7] border border-[#8FC49A]/50 text-[#173D2B] text-xs flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 shrink-0 text-[#2F6B4F]" />
                    <span className="font-medium">{notice}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* LEFT: photo from the ESP32-CAM */}
                <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between pb-3.5 border-b border-[#DCE7DE]">
                        <span className="text-xs font-semibold text-[#173D2B] flex items-center gap-1.5">
                            <Camera className="w-4 h-4 text-[#2F6B4F]" />
                            Captured Photo
                        </span>
                        <span className="text-[11px] text-[#8F9E94]">{shown ? shown.time.replace('T', ' ') : 'Nothing scanned yet'}</span>
                    </div>

                    <div className="aspect-4/3 rounded-xl bg-[#102C20]/5 border border-[#DCE7DE] overflow-hidden flex items-center justify-center">
                        {photoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={photoUrl} alt="Item captured by the ESP32-CAM" className="w-full h-full object-contain bg-white" />
                        ) : (
                            <p className="text-xs text-[#8F9E94]">Place an item in front of the camera, then press Scan.</p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={scan}
                        disabled={busy || offline}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
                    >
                        {busy ? 'Working...' : 'Scan with ESP32-CAM'}
                    </button>
                </div>

                {/* RIGHT: result, help card, bins */}
                <div className="space-y-5">
                    <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-2xs space-y-4">
                        <span className="text-xs font-semibold text-[#173D2B] block pb-3.5 border-b border-[#DCE7DE]">
                            Decision
                        </span>

                        {shown ? (
                            <>
                                <div className="flex items-center justify-between p-4 rounded-xl bg-[#F7FAF7] border border-[#DCE7DE]">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F9E94] block">
                                            Predicted Category
                                        </span>
                                        <span className="text-lg font-bold text-[#173D2B]">
                                            {LABELS[shown.predicted_class] ?? shown.predicted_class}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F9E94] block">
                                            Confidence
                                        </span>
                                        <span className="text-2xl font-bold font-mono text-[#173D2B]">
                                            {(shown.confidence * 100).toFixed(1)}%
                                        </span>
                                    </div>
                                </div>

                                <div className={`p-4 rounded-xl border text-xs space-y-1 ${statusStyle(shown.status)}`}>
                                    <div className="font-semibold">{STATUS_TEXT[shown.status] ?? shown.status}</div>
                                    <p className="text-[11px] leading-relaxed">{shown.message}</p>
                                </div>

                                {pending && shown && pending.id === shown.id && (
                                    <div className="p-4 rounded-xl bg-[#FEF6E9] border border-[#F6DEB5] space-y-3">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-[#C28424]">
                                            <ShieldAlert className="w-4 h-4 shrink-0" />
                                            <span>I need your help. No bin was opened.</span>
                                        </div>
                                        <p className="text-[11px] text-[#8F5F11]">Where does this item belong?</p>
                                        <div className="grid grid-cols-3 gap-2">
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => resolve('ORGANIC')}
                                                className="px-2 py-2 rounded-xl bg-[#2F6B4F] hover:bg-[#173D2B] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                                Organic
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => resolve('RECYCLABLE')}
                                                className="px-2 py-2 rounded-xl bg-[#3C6E82] hover:bg-[#1C3A4B] text-white text-xs font-semibold disabled:opacity-50"
                                            >
                                                Recyclable
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => resolve('REJECT')}
                                                className="px-2 py-2 rounded-xl border border-[#DCE7DE] bg-white hover:bg-[#F0F5F1] text-[#68766D] text-xs font-semibold disabled:opacity-50"
                                            >
                                                Neither
                                            </button>
                                        </div>
                                        <p className="text-[10px] text-[#8F9E94]">
                                            Your answer and the photo are saved for reviewing and retraining the model later.
                                        </p>
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8F9E94] block">
                                        What the system did
                                    </span>
                                    <ol className="space-y-1 text-[11px] text-[#68766D] list-decimal list-inside">
                                        {shown.steps.map((s, i) => (
                                            <li key={i}>{s}</li>
                                        ))}
                                    </ol>
                                </div>
                            </>
                        ) : (
                            <p className="py-10 text-center text-xs text-[#8F9E94]">No scan yet. Press Scan with ESP32-CAM.</p>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl border border-[#DCE7DE] p-5 shadow-2xs space-y-3">
                        <span className="text-xs font-semibold text-[#173D2B] block pb-3.5 border-b border-[#DCE7DE]">
                            Bin Levels (live sensors)
                        </span>
                        <BinCard name="Organic Bin" cm={state?.bins.ORGANIC ?? null} fullCm={state?.full_distance_cm ?? 5} />
                        <BinCard name="Recyclable Bin" cm={state?.bins.RECYCLABLE ?? null} fullCm={state?.full_distance_cm ?? 5} />
                    </div>
                </div>
            </div>

            {/* Recent activity */}
            {state && state.history.length > 0 && (
                <div className="bg-white rounded-2xl border border-[#DCE7DE] overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-[#DCE7DE] text-xs font-semibold text-[#173D2B]">
                        Recent activity
                    </div>
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#F7FAF7] text-[#68766D] uppercase text-[11px]">
                            <tr>
                                <th className="px-5 py-3">Time</th>
                                <th className="px-5 py-3">Category</th>
                                <th className="px-5 py-3">Confidence</th>
                                <th className="px-5 py-3">Outcome</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DCE7DE]/70">
                            {state.history.slice(0, 8).map((h) => (
                                <tr key={`${h.id}-${h.status}`}>
                                    <td className="px-5 py-3 whitespace-nowrap text-[#1C2B22]">{h.time.replace('T', ' ')}</td>
                                    <td className="px-5 py-3 whitespace-nowrap">{LABELS[h.predicted_class] ?? h.predicted_class}</td>
                                    <td className="px-5 py-3 whitespace-nowrap font-mono">{(h.confidence * 100).toFixed(1)}%</td>
                                    <td className="px-5 py-3 whitespace-nowrap">{STATUS_TEXT[h.status] ?? h.status}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
