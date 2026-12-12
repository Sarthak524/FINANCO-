import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Check,
  Clock,
  Info,
} from 'lucide-react';
import type { CreativeAnalysisResult } from '../engine/types.ts';

interface AnalysisOutputProps {
  result: CreativeAnalysisResult | null;
  isLoading: boolean;
  error: string | null;
}

function StatusLabel({ status }: { status: CreativeAnalysisResult['analysis_status'] }) {
  if (status === 'complete') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        Complete
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        Partial Analysis
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
      <AlertCircle className="h-4 w-4 shrink-0" />
      Insufficient Evidence
    </span>
  );
}

function LevelText({ level, prefix }: { level: 'low' | 'medium' | 'high'; prefix: string }) {
  const colorClass =
    level === 'high'
      ? 'text-emerald-700'
      : level === 'medium'
        ? 'text-amber-700'
        : 'text-slate-600';
  const label = level.charAt(0).toUpperCase() + level.slice(1);
  return (
    <span className={`text-xs font-medium ${colorClass}`}>
      {prefix}: {label}
    </span>
  );
}

function SeverityText({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const colorClass =
    severity === 'high'
      ? 'text-red-700'
      : severity === 'medium'
        ? 'text-amber-700'
        : 'text-slate-600';
  const label = severity.charAt(0).toUpperCase() + severity.slice(1);
  return <span className={`text-xs font-semibold ${colorClass}`}>{label} severity</span>;
}

export function AnalysisOutput({ result, isLoading, error }: AnalysisOutputProps) {
  const [viewMode, setViewMode] = useState<'report' | 'json'>('report');
  const [copied, setCopied] = useState(false);

  const handleCopyJson = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted frame
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="space-y-1.5">
            <div className="h-5 w-44 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 w-64 bg-slate-100 rounded animate-pulse" />
          </div>
          <div className="h-8 w-32 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="space-y-4">
          <div className="h-4 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-16 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-16 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-40 bg-slate-200 rounded animate-pulse mt-4" />
          <div className="h-24 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="bg-white border border-red-300 rounded-lg p-6 space-y-2"
      >
        <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Analysis Error</span>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">{error}</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          Creative Analysis Output
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Enter campaign context and advertisement details on the left, upload any image or video creative if applicable, and select Run Analysis to generate a structured evaluation.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <StatusLabel status={result.analysis_status} />
            <span className="text-slate-300" aria-hidden="true">/</span>
            <LevelText level={result.overall_confidence} prefix="Confidence" />
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span className="text-xs font-medium text-slate-600 capitalize">
              {result.creative_type} creative
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>Campaign: {result.campaign_id ?? 'null'}</span>
            <span aria-hidden="true">·</span>
            <span>Ad: {result.ad_id ?? 'null'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('report')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'report'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Structured Report
            </button>
            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'json'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              JSON Output
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Copied
              </>
            ) : (
              <>
                <Clipboard className="h-3.5 w-3.5" />
                Copy JSON
              </>
            )}
          </button>
        </div>
      </div>

      {viewMode === 'json' ? (
        <div className="p-6">
          <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {/* Campaign Alignment */}
          <section className="p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Campaign Alignment</h3>
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500 mb-1">Audience Alignment</dt>
                <dd className="text-slate-800 leading-relaxed">{result.campaign_alignment.audience_alignment}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 mb-1">Objective Alignment</dt>
                <dd className="text-slate-800 leading-relaxed">{result.campaign_alignment.objective_alignment}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 mb-1">Message Alignment</dt>
                <dd className="text-slate-800 leading-relaxed">{result.campaign_alignment.message_alignment}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500 mb-1">Call-to-Action Alignment</dt>
                <dd className="text-slate-800 leading-relaxed">{result.campaign_alignment.cta_alignment}</dd>
              </div>
            </dl>
            {result.campaign_alignment.limitations.length > 0 && (
              <div className="pt-2">
                <p className="text-xs font-medium text-slate-500 mb-1.5">Alignment Limitations</p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {result.campaign_alignment.limitations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Creative Observations */}
          <section className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Creative Observations ({result.observations.length})
            </h3>
            {result.observations.length === 0 ? (
              <p className="text-sm text-slate-500">No grounded observations recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {result.observations.map((obs, idx) => (
                  <div key={idx} className="p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{obs.dimension}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Source: {obs.evidence_source}</span>
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{obs.observation}</p>
                    <p className="text-xs text-slate-600">
                      Evidence: {obs.evidence_detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Video Timestamps (shown for video or when present) */}
          {(result.creative_type === 'video' || result.video_timestamps.length > 0) && (
            <section className="p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Video Timestamps ({result.video_timestamps.length})
                </h3>
              </div>
              {result.video_timestamps.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No verified scene timestamps recorded.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {result.video_timestamps.map((ts, idx) => (
                    <div key={idx} className="p-3.5 space-y-1">
                      <div className="text-xs font-mono tabular-nums font-medium text-slate-700">
                        {ts.timestamp_start ?? 'N/A'} — {ts.timestamp_end ?? 'N/A'}
                      </div>
                      <p className="text-sm text-slate-800">{ts.observation}</p>
                      <p className="text-xs text-slate-600">{ts.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Strengths */}
          <section className="p-6 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Strengths ({result.strengths.length})
            </h3>
            {result.strengths.length === 0 ? (
              <p className="text-sm text-slate-500">None identified from supplied inputs.</p>
            ) : (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-800 leading-relaxed">
                {result.strengths.map((str, idx) => (
                  <li key={idx}>{str}</li>
                ))}
              </ul>
            )}
          </section>

          {/* Problems Identified */}
          <section className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Problems Identified ({result.issues.length})
            </h3>
            {result.issues.length === 0 ? (
              <p className="text-sm text-slate-500">No evidence-backed problems identified.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {result.issues.map((issue, idx) => (
                  <div key={idx} className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">{issue.issue}</p>
                      <SeverityText severity={issue.severity} />
                    </div>
                    <p className="text-xs text-slate-700">{issue.reason}</p>
                    <p className="text-xs text-slate-500">Evidence: {issue.evidence}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recommendations */}
          <section className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Recommendations ({result.recommendations.length})
            </h3>
            {result.recommendations.length === 0 ? (
              <p className="text-sm text-slate-500">
                No changes recommended based on supplied evidence.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {result.recommendations.map((rec, idx) => (
                  <div key={idx} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Element: {rec.element}
                      </span>
                      <LevelText level={rec.confidence} prefix="Confidence" />
                    </div>
                    <dl className="space-y-1.5 text-xs">
                      <div>
                        <dt className="font-medium text-slate-500 inline">Current issue: </dt>
                        <dd className="text-slate-800 inline">{rec.current_state}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-500 inline">Proposed change: </dt>
                        <dd className="text-slate-900 font-medium inline">{rec.proposed_change}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-500 inline">Reason: </dt>
                        <dd className="text-slate-700 inline">{rec.reason}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-500 inline">Expected mechanism: </dt>
                        <dd className="text-slate-700 inline">{rec.expected_mechanism}</dd>
                      </div>
                    </dl>
                    {rec.evidence.length > 0 && (
                      <div className="text-xs text-slate-500 pt-1">
                        Supporting evidence: {rec.evidence.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Suggested Controlled Tests */}
          <section className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Suggested Controlled Tests ({result.test_hypotheses.length})
            </h3>
            {result.test_hypotheses.length === 0 ? (
              <p className="text-sm text-slate-500">
                No controlled A/B tests proposed.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {result.test_hypotheses.map((test, idx) => (
                  <div key={idx} className="p-4 space-y-2 text-xs">
                    <div className="font-semibold text-sm text-slate-900">
                      Test Variable: {test.changed_element}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <span className="font-medium text-slate-500 block">Control</span>
                        <span className="text-slate-800">{test.control}</span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-500 block">Proposed Variant</span>
                        <span className="text-slate-900 font-medium">{test.variant}</span>
                      </div>
                    </div>
                    <div>
                      <span className="font-medium text-slate-500">Hypothesis: </span>
                      <span className="text-slate-800">{test.hypothesis}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                      <span>
                        <strong className="font-medium text-slate-500">Primary metric:</strong>{' '}
                        {test.success_metric}
                      </span>
                      {test.guardrail_metric && (
                        <span>
                          <strong className="font-medium text-slate-500">Guardrail:</strong>{' '}
                          {test.guardrail_metric}
                        </span>
                      )}
                    </div>
                    {test.held_fixed.length > 0 && (
                      <div className="text-slate-600">
                        <span className="font-medium text-slate-500">Held constant: </span>
                        {test.held_fixed.join(', ')}
                      </div>
                    )}
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-500">Decision rule: </span>
                      {test.decision_rule}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Limitations & Additional Evidence Needed */}
          <section className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/70">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Info className="h-4 w-4 text-slate-500" />
                <h3>Limitations ({result.limitations.length})</h3>
              </div>
              {result.limitations.length === 0 ? (
                <p className="text-xs text-slate-500">None reported.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                  {result.limitations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Additional Evidence Required ({result.additional_evidence_needed.length})
              </h3>
              {result.additional_evidence_needed.length === 0 ? (
                <p className="text-xs text-slate-500">No additional evidence required.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                  {result.additional_evidence_needed.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
