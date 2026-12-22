import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  BackendConnectionMode,
  Lang,
  RescueAlternative,
  RescueRequestItem,
} from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import {
  getRescueAlternativesLocal,
  getRescueRequestsLocal,
  getRescueStatsLocal,
  PARK_RESCUE_SUCCESS_MESSAGE,
  resetJayanagarDemoScenarioLocal,
  transferRescueBookingLocal,
  verifyRescueRequestLocal,
} from '../lib/parkingStore.ts';
import { getJavaApiBaseUrl, javaApi } from '../lib/javaApiClient.ts';
import { formatInr, formatIstTimestamp } from '../lib/locale.ts';

interface Props {
  lang: Lang;
  backendMode: BackendConnectionMode;
  isAdmin: boolean;
  initialSelectedRescueId?: number | null;
  onDataUpdated: () => void;
  onRecheckBackend: () => void;
}

export function ParkRescueCenter({
  lang,
  backendMode,
  isAdmin,
  initialSelectedRescueId,
  onDataUpdated,
  onRecheckBackend,
}: Props) {
  const [requests, setRequests] = useState<RescueRequestItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedRescueId ?? null);
  const [alternatives, setAlternatives] = useState<RescueAlternative[]>([]);
  const [stats, setStats] = useState({
    activeRequests: 0,
    pendingVerification: 0,
    successfulReallocations: 0,
    failedAttempts: 0,
    availableReplacementSlots: 0,
  });
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let list: RescueRequestItem[] = [];
      if (backendMode === 'JAVA_CONNECTED') {
        list = await javaApi.getRescueRequests();
        const available = (await javaApi.getAvailableSlots()) as unknown[];
        setStats({
          activeRequests: list.filter(
            (r) => r.status === 'PENDING_VERIFICATION' || r.status === 'VERIFIED'
          ).length,
          pendingVerification: list.filter((r) => r.status === 'PENDING_VERIFICATION').length,
          successfulReallocations: list.filter((r) => r.status === 'TRANSFERRED').length,
          failedAttempts: list.filter(
            (r) => r.status === 'NO_ALTERNATIVES' || r.status === 'FAILED' || r.status === 'REJECTED'
          ).length,
          availableReplacementSlots: available.length,
        });
      } else {
        list = getRescueRequestsLocal();
        setStats(getRescueStatsLocal());
      }
      setRequests(list);
      setSelectedId((prev) => {
        if (initialSelectedRescueId && list.some((r) => r.id === initialSelectedRescueId)) {
          return initialSelectedRescueId;
        }
        if (prev && list.some((r) => r.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ParkRescue requests.');
    } finally {
      setLoading(false);
    }
  }, [backendMode, initialSelectedRescueId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selected = requests.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) {
      setAlternatives([]);
      return;
    }
    let cancelled = false;
    const loadAlts = async () => {
      try {
        const res =
          backendMode === 'JAVA_CONNECTED'
            ? await javaApi.getRescueAlternatives(selected.id)
            : getRescueAlternativesLocal(selected.id);
        if (!cancelled) setAlternatives(res);
      } catch {
        if (!cancelled) setAlternatives([]);
      }
    };
    void loadAlts();
    return () => {
      cancelled = true;
    };
  }, [selected, backendMode]);

  const handleRunDemoScenario = () => {
    setError(null);
    setSuccessMsg(null);
    try {
      const created = resetJayanagarDemoScenarioLocal();
      setSelectedId(created.id);
      void loadAll();
      onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Jayanagar demo.');
    }
  };

  const handleVerify = async (rescueId: number, approved: boolean, simulationMode: boolean) => {
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (backendMode === 'JAVA_CONNECTED') {
        await javaApi.verifyRescue(
          rescueId,
          approved,
          simulationMode,
          approved ? 'Verified via ParkRescue Center' : 'Rejected after inspection',
          isAdmin ? 'ADMIN' : 'OPERATOR'
        );
      } else {
        verifyRescueRequestLocal(
          rescueId,
          approved,
          simulationMode,
          approved ? 'Verified via ParkRescue Center' : 'Rejected after inspection'
        );
      }
      await loadAll();
      onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAcceptReplacement = async (rescueId: number, replacementSlotId: number) => {
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      let msg = PARK_RESCUE_SUCCESS_MESSAGE;
      if (backendMode === 'JAVA_CONNECTED') {
        const res = await javaApi.transferRescueBooking(rescueId, replacementSlotId, false);
        msg = res.message || PARK_RESCUE_SUCCESS_MESSAGE;
      } else {
        const res = transferRescueBookingLocal(rescueId, replacementSlotId);
        msg = res.message;
      }
      setSuccessMsg(msg);
      await loadAll();
      onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reallocation failed. Original booking preserved.');
    } finally {
      setActionBusy(false);
    }
  };

  const historyList = requests.filter((r) =>
    ['TRANSFERRED', 'REJECTED', 'NO_ALTERNATIVES', 'FAILED'].includes(r.status)
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            {backendMode === 'JAVA_CONNECTED'
              ? `Connected to Java Spring Boot Backend (${getJavaApiBaseUrl()})`
              : `Frontend Demo Mode (Java Spring Boot not detected at ${getJavaApiBaseUrl()})`}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {t(lang, 'parkRescueTitle')}
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">{t(lang, 'parkRescueSub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRecheckBackend}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Java API</span>
          </button>
          {backendMode !== 'JAVA_CONNECTED' && (
            <button
              type="button"
              onClick={handleRunDemoScenario}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>{t(lang, 'launchJayanagarDemo')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit honesty banner for college evaluation */}
      <div
        className={`p-4 rounded-xl border text-xs leading-relaxed ${
          backendMode === 'JAVA_CONNECTED'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-amber-50 border-amber-200 text-amber-950'
        }`}
      >
        {backendMode === 'JAVA_CONNECTED' ? (
          <span>
            Live Java Execution Active: All booking locks, ParkRescue scoring weights, atomic reallocation
            transactions, and Parking Reliability scores are running on the Spring Boot server in{' '}
            <code className="font-mono font-semibold">/backend</code>.
          </span>
        ) : (
          <span>
            <strong>Preview Demo Mode:</strong> The Java Spring Boot server is not reachable inside this
            browser preview, so this screen is demonstrating the workflow using local browser state.
            To execute the real Java recommendation and transactional transfer logic locally, run{' '}
            <code className="font-mono font-semibold">mvn spring-boot:run</code> inside{' '}
            <code className="font-mono font-semibold">/backend</code> and click Check Java API.
          </span>
        )}
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex items-start gap-3 text-sm text-emerald-950">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">{successMsg}</p>
            <p className="text-xs text-emerald-800 mt-1">
              Slot availability counts and the facility Reliability Index have been updated atomically.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Active Rescue Requests</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.activeRequests}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Pending Verification</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.pendingVerification}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Successful Reallocations</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {stats.successfulReallocations}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Failed / Rejected</p>
          <p className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{stats.failedAttempts}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Available Replacements</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {stats.availableReplacementSlots}
          </p>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Request Queue */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Rescue Requests</h2>
            <span className="text-xs text-slate-500 tabular-nums">{requests.length} total</span>
          </div>
          {loading ? (
            <div className="p-5 space-y-3">
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : requests.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-slate-500 leading-relaxed">
                No rescue incidents reported yet. Click <strong>My Parking Slot Is Unavailable</strong> on
                an active booking, or run the Jayanagar Slot A12 demo scenario.
              </p>
              {backendMode !== 'JAVA_CONNECTED' && (
                <button
                  type="button"
                  onClick={handleRunDemoScenario}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  {t(lang, 'launchJayanagarDemo')}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left px-5 py-3.5 transition-colors hover:bg-slate-50 ${
                    selected?.id === r.id ? 'bg-slate-50' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-900">{r.rescueCode}</span>
                    <span
                      className={`font-semibold ${
                        r.status === 'TRANSFERRED'
                          ? 'text-emerald-700'
                          : r.status === 'PENDING_VERIFICATION'
                            ? 'text-amber-700'
                            : r.status === 'VERIFIED'
                              ? 'text-slate-900'
                              : 'text-red-700'
                      }`}
                    >
                      {r.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-800 mt-1">
                    {r.locality} · Slot {r.originalSlotCode}
                    {r.replacementSlotCode ? ` → ${r.replacementSlotCode}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {r.bookingCode} · {r.vehicleNumber} · {r.reasonLabel}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Request Inspector & Ranked Alternatives */}
        <div className="lg:col-span-8 space-y-6">
          {!selected ? (
            <div className="p-10 rounded-xl bg-white border border-slate-200 text-center text-sm text-slate-500">
              Select a ParkRescue request from the left queue to inspect ranked alternatives and price
              protection details.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {selected.rescueCode} · Reported {formatIstTimestamp(selected.reportedAtIst)}
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 mt-1">
                      {lang === 'kn' ? selected.facilityNameKn : selected.facilityNameEn}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      Booking <span className="font-mono font-semibold">{selected.bookingCode}</span>
                      {' · '}Original Slot{' '}
                      <span className="font-mono font-semibold">{selected.originalSlotCode}</span>
                      {' · '}Vehicle <span className="font-mono font-semibold">{selected.vehicleNumber}</span>{' '}
                      ({selected.vehicleCategory}) · {selected.durationHours} hr ·{' '}
                      {formatInr(selected.originalHourlyRateInr)}/hr
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Rescue Status</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {selected.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-700 space-y-1">
                  <p>
                    <strong>Reported Issue:</strong> {selected.reasonLabel}
                  </p>
                  {selected.customerNotes && (
                    <p className="text-slate-600">
                      <strong>Customer Notes:</strong> {selected.customerNotes}
                    </p>
                  )}
                  <p className="text-slate-600">
                    <strong>Verification:</strong>{' '}
                    {selected.status === 'PENDING_VERIFICATION'
                      ? 'Pending Verification (original slot remains reserved until checked)'
                      : selected.simulationVerified
                        ? 'Verified via explicit Demonstration Simulation Mode'
                        : `Verified by ${selected.verifiedBy ?? 'Administrator'}`}
                  </p>
                </div>

                {selected.status === 'PENDING_VERIFICATION' && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleVerify(selected.id, true, true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {t(lang, 'verifySimBtn')}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleVerify(selected.id, true, false)}
                        className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                      >
                        Approve as Admin
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleVerify(selected.id, false, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject Report
                    </button>
                  </div>
                )}

                {selected.status === 'TRANSFERRED' && (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                    <p className="font-bold text-sm">{PARK_RESCUE_SUCCESS_MESSAGE}</p>
                    <p className="tabular-nums">
                      Transferred Slot <span className="font-mono font-semibold">{selected.originalSlotCode}</span>
                      {' → '}
                      <span className="font-mono font-semibold">{selected.replacementSlotCode}</span>
                      {' · '}New Rate: {formatInr(selected.replacementHourlyRateInr ?? 0)}/hr
                      {selected.compensationCreditInr > 0 &&
                        ` · Simulated Price Protection Credit: ${formatInr(selected.compensationCreditInr)}`}
                      {selected.refundCreditInr > 0 &&
                        ` · Simulated Refund Credit: ${formatInr(selected.refundCreditInr)}`}
                    </p>
                  </div>
                )}
              </div>

              {/* Ranked Alternatives */}
              {selected.status !== 'TRANSFERRED' && selected.status !== 'REJECTED' && (
                <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Ranked Replacement Alternatives
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {t(lang, 'priceProtectionNote')}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {alternatives.length} compatible slots
                    </span>
                  </div>

                  {alternatives.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      No compatible available replacement slots were found for {selected.vehicleCategory}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 border-t border-slate-100">
                      {alternatives.slice(0, 6).map((alt, idx) => (
                        <div key={alt.slotId} className="py-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="space-y-1">
                              <p className="text-sm font-bold text-slate-900">
                                {idx === 0 ? 'Top Match · ' : ''}Slot {alt.slotCode} —{' '}
                                {lang === 'kn' ? alt.facilityNameKn : alt.facilityNameEn}
                              </p>
                              <p className="text-xs text-slate-600 tabular-nums">
                                {alt.locality} · {alt.floor} · {alt.distanceMeters} m away ·{' '}
                                {formatInr(alt.hourlyRateInr)}/hr (was{' '}
                                {formatInr(alt.originalHourlyRateInr)}/hr) · Reliability:{' '}
                                {alt.facilityReliabilityScore === null
                                  ? t(lang, 'insufficientData')
                                  : `${alt.facilityReliabilityScore}/100`}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-slate-500">Match Score</p>
                              <p className="text-xl font-bold text-emerald-700 tabular-nums">
                                {alt.totalScore}/100
                              </p>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500 font-mono">{alt.explanation}</p>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs tabular-nums">
                              {alt.compensationCreditInr > 0 ? (
                                <span className="text-amber-800 font-medium">
                                  Price difference +{formatInr(alt.priceDifferenceInr)} covered by
                                  simulated credit (₹0 extra charge).
                                </span>
                              ) : alt.refundCreditInr > 0 ? (
                                <span className="text-emerald-700 font-medium">
                                  Lower price! Simulated refund credit of{' '}
                                  {formatInr(alt.refundCreditInr)}.
                                </span>
                              ) : (
                                <span className="text-slate-600">
                                  Same hourly rate — no price change.
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={selected.status !== 'VERIFIED' || actionBusy}
                              onClick={() => void handleAcceptReplacement(selected.id, alt.slotId)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                            >
                              <span>{t(lang, 'acceptReplacement')}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Recovery History Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">ParkRescue Recovery History</h2>
        {historyList.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Completed, rejected, or failed ParkRescue recoveries will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Rescue ID</th>
                  <th className="py-2 pr-4">Booking</th>
                  <th className="py-2 pr-4">Facility</th>
                  <th className="py-2 pr-4">Transfer</th>
                  <th className="py-2 pr-4">Price Protection</th>
                  <th className="py-2 pr-4">Outcome</th>
                  <th className="py-2">Resolved (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {historyList.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                      {h.rescueCode}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{h.bookingCode}</td>
                    <td className="py-2.5 pr-4">{h.locality}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {h.originalSlotCode}
                      {h.replacementSlotCode ? ` → ${h.replacementSlotCode}` : ''}
                    </td>
                    <td className="py-2.5 pr-4">
                      {h.compensationCreditInr > 0
                        ? `Credit ${formatInr(h.compensationCreditInr)}`
                        : h.refundCreditInr > 0
                          ? `Refund ${formatInr(h.refundCreditInr)}`
                          : '₹0'}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold">{h.status}</td>
                    <td className="py-2.5 text-slate-500">
                      {h.resolvedAtIst ? formatIstTimestamp(h.resolvedAtIst) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
