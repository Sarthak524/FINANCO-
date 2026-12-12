import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { Upload, X, Play, RotateCcw } from 'lucide-react';
import { AnalysisOutput } from './components/AnalysisOutput.tsx';
import type {
  CreativeAnalysisResult,
  CreativeType,
  MediaAttachmentInput,
} from './engine/types.ts';

interface MediaPreviewState {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  dataBase64: string;
}

const MAX_UPLOAD_BYTES = 35 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Unable to read uploaded media file.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function App() {
  // Section A — Campaign context
  const [campaignId, setCampaignId] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('');
  const [campaignBrief, setCampaignBrief] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [primarySuccessEvent, setPrimarySuccessEvent] = useState('');
  const [brandRequirements, setBrandRequirements] = useState('');

  // Section B — Advertisement information
  const [adId, setAdId] = useState('');
  const [creativeType, setCreativeType] = useState<CreativeType>('text');
  const [headline, setHeadline] = useState('');
  const [adCopy, setAdCopy] = useState('');
  const [description, setDescription] = useState('');
  const [callToAction, setCallToAction] = useState('');
  const [media, setMedia] = useState<MediaPreviewState | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Section C — Optional performance evidence
  const [performanceEvidenceJson, setPerformanceEvidenceJson] = useState('');
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  // Section D — Analysis execution & output
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<CreativeAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearMedia = () => {
    if (media?.previewUrl) {
      URL.revokeObjectURL(media.previewUrl);
    }
    setMedia(null);
    setMediaError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreativeTypeChange = (nextType: CreativeType) => {
    if (nextType === creativeType) return;
    setCreativeType(nextType);
    // Clear incompatible attachment when switching modality
    clearMedia();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setMediaError(null);
    if (!file) return;

    if (creativeType === 'image' && !file.type.startsWith('image/')) {
      setMediaError('Please select a valid image file (JPEG, PNG, WebP, or GIF).');
      e.target.value = '';
      return;
    }

    if (creativeType === 'video' && !file.type.startsWith('video/')) {
      setMediaError('Please select a valid video file (MP4, WebM, MOV, or MPEG).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setMediaError('File exceeds the 35 MB limit.');
      e.target.value = '';
      return;
    }

    try {
      const base64 = await readFileAsBase64(file);
      if (media?.previewUrl) {
        URL.revokeObjectURL(media.previewUrl);
      }
      setMedia({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        previewUrl: URL.createObjectURL(file),
        dataBase64: base64,
      });
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to read selected file.');
    }
  };

  const handleReset = () => {
    setCampaignId('');
    setCampaignName('');
    setCampaignObjective('');
    setCampaignBrief('');
    setTargetAudience('');
    setPrimarySuccessEvent('');
    setBrandRequirements('');
    setAdId('');
    setCreativeType('text');
    setHeadline('');
    setAdCopy('');
    setDescription('');
    setCallToAction('');
    clearMedia();
    setPerformanceEvidenceJson('');
    setEvidenceError(null);
    setAnalysisResult(null);
    setAnalysisError(null);
  };

  const handleRunAnalysis = async (e: FormEvent) => {
    e.preventDefault();
    setAnalysisError(null);
    setEvidenceError(null);

    let parsedEvidence: Record<string, unknown> | unknown[] | null = null;
    const trimmedEvidence = performanceEvidenceJson.trim();
    if (trimmedEvidence.length > 0) {
      try {
        const parsed = JSON.parse(trimmedEvidence);
        if (!parsed || typeof parsed !== 'object') {
          setEvidenceError('Performance evidence must be a JSON object or array.');
          return;
        }
        parsedEvidence = parsed as Record<string, unknown> | unknown[];
      } catch (err) {
        setEvidenceError(
          `Invalid JSON in performance evidence: ${err instanceof Error ? err.message : 'parse error'}`,
        );
        return;
      }
    }

    const mediaPayload: MediaAttachmentInput | null =
      creativeType !== 'text' && media
        ? {
            mime_type: media.mimeType,
            data_base64: media.dataBase64,
            file_name: media.fileName,
            size_bytes: media.sizeBytes,
          }
        : null;

    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign_context: {
            campaign_id: campaignId || null,
            campaign_name: campaignName || null,
            campaign_objective: campaignObjective || null,
            campaign_brief: campaignBrief || null,
            target_audience: targetAudience || null,
            primary_success_event: primarySuccessEvent || null,
            brand_requirements: brandRequirements || null,
          },
          advertisement: {
            ad_id: adId || null,
            ad_copy: adCopy || null,
            headline: headline || null,
            description: description || null,
            call_to_action: callToAction || null,
            creative_type: creativeType,
          },
          performance_evidence: parsedEvidence,
          media: mediaPayload,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setAnalysisError(data?.error || `Request failed with status ${response.status}`);
        setAnalysisResult(null);
        return;
      }

      setAnalysisResult(data as CreativeAnalysisResult);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Network error while running creative analysis.',
      );
      setAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Creative Intelligence Engine
          </a>

          <nav
            aria-label="Workbench sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#campaign-context"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Campaign Context
            </a>
            <a
              href="#advertisement-info"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Advertisement
            </a>
            <a
              href="#performance-evidence"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Evidence
            </a>
            <a
              href="#analysis-output"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Analysis Output
            </a>
          </nav>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Form
          </button>
        </div>
      </header>

      {/* Main Workbench */}
      <main id="top" className="max-w-[1440px] mx-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Input Workbench (Sections A, B, C + Run Action) */}
          <form onSubmit={handleRunAnalysis} className="lg:col-span-5 space-y-6">
            {/* Section A — Campaign context */}
            <section
              id="campaign-context"
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Section A. Campaign Context
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="campaign_id"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Campaign ID
                  </label>
                  <input
                    id="campaign_id"
                    type="text"
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    placeholder="e.g. cmp_2026_q4_01"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="campaign_name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Campaign Name or Brand
                  </label>
                  <input
                    id="campaign_name"
                    type="text"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. Northstar Cloud Backup"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="campaign_objective"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Campaign Objective
                  </label>
                  <input
                    id="campaign_objective"
                    type="text"
                    value={campaignObjective}
                    onChange={(e) => setCampaignObjective(e.target.value)}
                    placeholder="e.g. Lead generation"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="primary_success_event"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Primary Success Event
                  </label>
                  <input
                    id="primary_success_event"
                    type="text"
                    value={primarySuccessEvent}
                    onChange={(e) => setPrimarySuccessEvent(e.target.value)}
                    placeholder="e.g. qualified_demo_booking"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="target_audience"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Target Audience
                </label>
                <input
                  id="target_audience"
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="Who the campaign aims to reach"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="campaign_brief"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Campaign Brief
                </label>
                <textarea
                  id="campaign_brief"
                  rows={3}
                  value={campaignBrief}
                  onChange={(e) => setCampaignBrief(e.target.value)}
                  placeholder="Core value proposition, offer details, and positioning"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="brand_requirements"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Brand or Communication Requirements
                </label>
                <textarea
                  id="brand_requirements"
                  rows={2}
                  value={brandRequirements}
                  onChange={(e) => setBrandRequirements(e.target.value)}
                  placeholder="Tone constraints, compliance disclaimers, or mandatory disclosures"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>
            </section>

            {/* Section B — Advertisement information */}
            <section
              id="advertisement-info"
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            >
              <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Section B. Advertisement Information
                </h2>

                <div
                  role="group"
                  aria-label="Creative type"
                  className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
                >
                  {(['text', 'image', 'video'] as const).map((typeOption) => (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() => handleCreativeTypeChange(typeOption)}
                      className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        creativeType === typeOption
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {typeOption}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ad_id"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Ad ID
                  </label>
                  <input
                    id="ad_id"
                    type="text"
                    value={adId}
                    onChange={(e) => setAdId(e.target.value)}
                    placeholder="e.g. ad_014"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="call_to_action"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Call to Action
                  </label>
                  <input
                    id="call_to_action"
                    type="text"
                    value={callToAction}
                    onChange={(e) => setCallToAction(e.target.value)}
                    placeholder="e.g. Book a Demo"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="headline"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Headline (optional)
                </label>
                <input
                  id="headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Advertisement headline"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="ad_copy"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Ad Copy
                </label>
                <textarea
                  id="ad_copy"
                  rows={3}
                  value={adCopy}
                  onChange={(e) => setAdCopy(e.target.value)}
                  placeholder="Primary advertisement body text"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Description (optional)
                </label>
                <input
                  id="description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Supporting link description if available"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              {/* Media Upload for Image or Video */}
              {creativeType !== 'text' && (
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {creativeType === 'image' ? 'Image Creative Asset' : 'Video Creative Asset'}
                  </label>

                  {!media ? (
                    <label className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-slate-300 rounded-md px-4 py-5 bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer">
                      <Upload className="h-4 w-4 text-slate-500" />
                      <span className="text-xs font-medium text-slate-700">
                        Select {creativeType === 'image' ? 'one image file' : 'one video file'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {creativeType === 'image'
                          ? 'JPEG, PNG, WebP, or GIF (max 35 MB)'
                          : 'MP4, WebM, MOV, or MPEG (max 35 MB)'}
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={creativeType === 'image' ? 'image/*' : 'video/*'}
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  ) : (
                    <div className="border border-slate-200 rounded-md p-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            {media.fileName}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {media.mimeType} · {formatBytes(media.sizeBytes)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={clearMedia}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>

                      {creativeType === 'image' ? (
                        <img
                          src={media.previewUrl}
                          alt="Uploaded advertisement creative"
                          className="max-h-56 w-full object-contain rounded bg-white border border-slate-200"
                        />
                      ) : (
                        <video
                          src={media.previewUrl}
                          controls
                          className="max-h-56 w-full rounded bg-black"
                        />
                      )}
                    </div>
                  )}

                  {mediaError && (
                    <p className="text-xs text-red-700 font-medium">{mediaError}</p>
                  )}
                </div>
              )}
            </section>

            {/* Section C — Optional performance evidence */}
            <section
              id="performance-evidence"
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-3"
            >
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Section C. Optional Performance Evidence (JSON)
                </h2>
              </div>

              <textarea
                id="performance_evidence"
                rows={4}
                value={performanceEvidenceJson}
                onChange={(e) => {
                  setPerformanceEvidenceJson(e.target.value);
                  setEvidenceError(null);
                }}
                placeholder='{"confirmed_qualifying_outcomes": 42, "cost_per_outcome": 18.50}'
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />

              {evidenceError && (
                <p className="text-xs text-red-700 font-medium">{evidenceError}</p>
              )}
            </section>

            {/* Section D Action — Run Analysis */}
            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={isAnalyzing}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {isAnalyzing ? 'Analyzing Creative...' : 'Run Analysis'}
              </button>
            </div>
          </form>

          {/* Right Column: Analysis Output */}
          <section id="analysis-output" className="lg:col-span-7">
            <AnalysisOutput
              result={analysisResult}
              isLoading={isAnalyzing}
              error={analysisError}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
