import type {
  AnalysisStatus,
  CampaignAlignment,
  ConfidenceLevel,
  CreativeAnalysisRequest,
  CreativeAnalysisResult,
  CreativeType,
  Issue,
  MediaAttachmentInput,
  Observation,
  Recommendation,
  SeverityLevel,
  TestHypothesis,
  VideoTimestamp,
} from './types.ts';

const ALLOWED_CREATIVE_TYPES: readonly CreativeType[] = ['text', 'image', 'video'];
const ALLOWED_STATUSES: readonly AnalysisStatus[] = [
  'complete',
  'partial',
  'insufficient_evidence',
];
const ALLOWED_LEVELS: readonly ConfidenceLevel[] = ['low', 'medium', 'high'];

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/mpeg',
  'video/x-m4v',
  'video/3gpp',
]);

const MAX_MEDIA_BYTES = 35 * 1024 * 1024; // 35 MB decoded binary cap

export class InputValidationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'InputValidationError';
    this.statusCode = statusCode;
  }
}

export class OutputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OutputValidationError';
  }
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function ensureString(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  return value.trim();
}

function ensureStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

function validateEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  return fallback;
}

export function validateAnalysisRequest(raw: unknown): CreativeAnalysisRequest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new InputValidationError('Request payload must be a JSON object.');
  }

  const record = raw as Record<string, unknown>;
  const rawCampaign =
    record.campaign_context && typeof record.campaign_context === 'object' && !Array.isArray(record.campaign_context)
      ? (record.campaign_context as Record<string, unknown>)
      : {};
  const rawAd =
    record.advertisement && typeof record.advertisement === 'object' && !Array.isArray(record.advertisement)
      ? (record.advertisement as Record<string, unknown>)
      : null;

  if (!rawAd) {
    throw new InputValidationError('advertisement object is required.');
  }

  const creativeType = rawAd.creative_type;
  if (
    typeof creativeType !== 'string' ||
    !(ALLOWED_CREATIVE_TYPES as readonly string[]).includes(creativeType)
  ) {
    throw new InputValidationError(
      'advertisement.creative_type must be one of: text, image, video.',
    );
  }

  let performanceEvidence: Record<string, unknown> | unknown[] | null = null;
  if (record.performance_evidence !== undefined && record.performance_evidence !== null) {
    if (typeof record.performance_evidence !== 'object') {
      throw new InputValidationError(
        'performance_evidence must be a JSON object or array when provided.',
      );
    }
    performanceEvidence = record.performance_evidence as Record<string, unknown> | unknown[];
  }

  let media: MediaAttachmentInput | null = null;
  if (record.media !== undefined && record.media !== null) {
    if (typeof record.media !== 'object' || Array.isArray(record.media)) {
      throw new InputValidationError('media must be an object when provided.');
    }
    const rawMedia = record.media as Record<string, unknown>;
    const mimeType = ensureString(rawMedia.mime_type).toLowerCase();
    const dataBase64 = ensureString(rawMedia.data_base64);

    if (!mimeType || !dataBase64) {
      throw new InputValidationError('media requires both mime_type and data_base64.');
    }

    if (creativeType === 'text') {
      throw new InputValidationError(
        'Text advertisements do not accept uploaded image or video attachments.',
      );
    }

    if (creativeType === 'image' && !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new InputValidationError(
        `Unsupported image media type "${mimeType}". Supported formats: JPEG, PNG, WebP, GIF.`,
      );
    }

    if (creativeType === 'video' && !ALLOWED_VIDEO_MIME_TYPES.has(mimeType)) {
      throw new InputValidationError(
        `Unsupported video media type "${mimeType}". Supported formats: MP4, WebM, MOV, MPEG, M4V, 3GPP.`,
      );
    }

    const strippedBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const estimatedBytes = Math.floor((strippedBase64.length * 3) / 4);
    if (estimatedBytes > MAX_MEDIA_BYTES) {
      throw new InputValidationError(
        `Uploaded media exceeds the ${Math.round(MAX_MEDIA_BYTES / (1024 * 1024))} MB maximum size limit.`,
        413,
      );
    }

    media = {
      mime_type: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
      data_base64: strippedBase64,
      file_name: normalizeOptionalString(rawMedia.file_name) ?? undefined,
      size_bytes: estimatedBytes,
    };
  }

  return {
    campaign_context: {
      campaign_id: normalizeOptionalString(rawCampaign.campaign_id),
      campaign_name: normalizeOptionalString(rawCampaign.campaign_name),
      campaign_objective: normalizeOptionalString(rawCampaign.campaign_objective),
      campaign_brief: normalizeOptionalString(rawCampaign.campaign_brief),
      target_audience: normalizeOptionalString(rawCampaign.target_audience),
      primary_success_event: normalizeOptionalString(rawCampaign.primary_success_event),
      brand_requirements: normalizeOptionalString(rawCampaign.brand_requirements),
    },
    advertisement: {
      ad_id: normalizeOptionalString(rawAd.ad_id),
      ad_copy: normalizeOptionalString(rawAd.ad_copy),
      headline: normalizeOptionalString(rawAd.headline),
      description: normalizeOptionalString(rawAd.description),
      call_to_action: normalizeOptionalString(rawAd.call_to_action),
      creative_type: creativeType as CreativeType,
    },
    performance_evidence: performanceEvidence,
    media,
  };
}

export function getMissingEvidenceAssessment(req: CreativeAnalysisRequest): {
  hasAnyCreativeContent: boolean;
  missingCampaignFields: string[];
  missingCreativeAssets: string[];
} {
  const { campaign_context: ctx, advertisement: ad, media } = req;

  const hasTextCopy = Boolean(
    ad.ad_copy || ad.headline || ad.description || ad.call_to_action,
  );
  const hasRequiredMedia =
    ad.creative_type === 'text' ? true : Boolean(media && media.data_base64);

  const hasAnyCreativeContent =
    hasTextCopy || Boolean(media && media.data_base64);

  const missingCampaignFields: string[] = [];
  if (!ctx.campaign_objective) missingCampaignFields.push('campaign_objective');
  if (!ctx.campaign_brief) missingCampaignFields.push('campaign_brief');
  if (!ctx.target_audience) missingCampaignFields.push('target_audience');
  if (!ctx.primary_success_event) missingCampaignFields.push('primary_success_event');

  const missingCreativeAssets: string[] = [];
  if (ad.creative_type === 'image' && !hasRequiredMedia) {
    missingCreativeAssets.push('image asset file');
  }
  if (ad.creative_type === 'video' && !hasRequiredMedia) {
    missingCreativeAssets.push('video asset file');
  }
  if (ad.creative_type === 'text' && !ad.ad_copy && !ad.headline) {
    missingCreativeAssets.push('ad copy or headline');
  }

  return {
    hasAnyCreativeContent,
    missingCampaignFields,
    missingCreativeAssets,
  };
}

export function buildInsufficientEvidenceResult(
  req: CreativeAnalysisRequest,
  limitations: string[],
  additionalNeeded: string[],
): CreativeAnalysisResult {
  return {
    campaign_id: req.campaign_context.campaign_id ?? null,
    ad_id: req.advertisement.ad_id ?? null,
    analysis_status: 'insufficient_evidence',
    creative_type: req.advertisement.creative_type,
    observations: [],
    campaign_alignment: {
      audience_alignment: 'Cannot be evaluated due to insufficient supplied creative or campaign information.',
      objective_alignment: 'Cannot be evaluated due to insufficient supplied creative or campaign information.',
      message_alignment: 'Cannot be evaluated due to insufficient supplied creative or campaign information.',
      cta_alignment: 'Cannot be evaluated due to insufficient supplied creative or campaign information.',
      limitations,
    },
    strengths: [],
    issues: [],
    recommendations: [],
    test_hypotheses: [],
    video_timestamps: [],
    overall_confidence: 'low',
    limitations,
    additional_evidence_needed: additionalNeeded,
  };
}

function stripJsonCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

export function validateAndNormalizeAnalysisOutput(
  rawModelText: string,
  req: CreativeAnalysisRequest,
): CreativeAnalysisResult {
  const cleaned = stripJsonCodeFences(rawModelText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new OutputValidationError(
      `Model returned invalid JSON: ${err instanceof Error ? err.message : 'parse failure'}`,
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new OutputValidationError('Model output must be a JSON object.');
  }

  const data = parsed as Record<string, unknown>;
  const assessment = getMissingEvidenceAssessment(req);

  const rawObservations = Array.isArray(data.observations) ? data.observations : [];
  const observations: Observation[] = rawObservations
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      dimension: ensureString(item.dimension, 'general'),
      observation: ensureString(item.observation),
      evidence_source: ensureString(item.evidence_source, 'supplied_input'),
      evidence_detail: ensureString(item.evidence_detail),
    }))
    .filter((item) => item.observation.length > 0 && item.evidence_detail.length > 0);

  const rawAlign =
    data.campaign_alignment &&
    typeof data.campaign_alignment === 'object' &&
    !Array.isArray(data.campaign_alignment)
      ? (data.campaign_alignment as Record<string, unknown>)
      : {};

  const campaign_alignment: CampaignAlignment = {
    audience_alignment: ensureString(
      rawAlign.audience_alignment,
      'Insufficient audience context to evaluate.',
    ),
    objective_alignment: ensureString(
      rawAlign.objective_alignment,
      'Insufficient objective context to evaluate.',
    ),
    message_alignment: ensureString(
      rawAlign.message_alignment,
      'Insufficient message context to evaluate.',
    ),
    cta_alignment: ensureString(
      rawAlign.cta_alignment,
      'Insufficient CTA context to evaluate.',
    ),
    limitations: ensureStringArray(rawAlign.limitations),
  };

  const strengths = ensureStringArray(data.strengths);

  const rawIssues = Array.isArray(data.issues) ? data.issues : [];
  const issues: Issue[] = rawIssues
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      issue: ensureString(item.issue),
      severity: validateEnum<SeverityLevel>(item.severity, ALLOWED_LEVELS, 'medium'),
      evidence: ensureString(item.evidence),
      reason: ensureString(item.reason),
    }))
    .filter((item) => item.issue.length > 0 && item.evidence.length > 0);

  const rawRecs = Array.isArray(data.recommendations) ? data.recommendations : [];
  const recommendations: Recommendation[] = rawRecs
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      element: ensureString(item.element),
      current_state: ensureString(item.current_state),
      proposed_change: ensureString(item.proposed_change),
      reason: ensureString(item.reason),
      expected_mechanism: ensureString(item.expected_mechanism),
      evidence: ensureStringArray(item.evidence),
      confidence: validateEnum<ConfidenceLevel>(item.confidence, ALLOWED_LEVELS, 'low'),
    }))
    .filter(
      (item) =>
        item.element.length > 0 &&
        item.current_state.length > 0 &&
        item.proposed_change.length > 0,
    );

  const rawTests = Array.isArray(data.test_hypotheses) ? data.test_hypotheses : [];
  const test_hypotheses: TestHypothesis[] = rawTests
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      control: ensureString(item.control),
      variant: ensureString(item.variant),
      changed_element: ensureString(item.changed_element),
      held_fixed: ensureStringArray(item.held_fixed),
      hypothesis: ensureString(item.hypothesis),
      success_metric: ensureString(
        item.success_metric,
        req.campaign_context.primary_success_event ?? 'Campaign-defined primary success event',
      ),
      guardrail_metric: normalizeOptionalString(item.guardrail_metric),
      decision_rule: ensureString(item.decision_rule),
    }))
    .filter(
      (item) =>
        item.control.length > 0 &&
        item.variant.length > 0 &&
        item.hypothesis.length > 0,
    );

  // Never permit video timestamps unless creative_type is 'video' AND video media was supplied
  const allowTimestamps = req.advertisement.creative_type === 'video' && Boolean(req.media);
  const rawTimestamps =
    allowTimestamps && Array.isArray(data.video_timestamps) ? data.video_timestamps : [];
  const video_timestamps: VideoTimestamp[] = rawTimestamps
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      timestamp_start: normalizeOptionalString(item.timestamp_start),
      timestamp_end: normalizeOptionalString(item.timestamp_end),
      observation: ensureString(item.observation),
      reason: ensureString(item.reason),
    }))
    .filter((item) => item.observation.length > 0);

  let analysis_status = validateEnum<AnalysisStatus>(
    data.analysis_status,
    ALLOWED_STATUSES,
    'partial',
  );
  let overall_confidence = validateEnum<ConfidenceLevel>(
    data.overall_confidence,
    ALLOWED_LEVELS,
    'low',
  );

  const limitations = ensureStringArray(data.limitations);
  const additional_evidence_needed = ensureStringArray(data.additional_evidence_needed);

  // Deterministic guardrail: missing critical context or missing media prevents 'complete' + 'high'
  const hasMissingCriticalContext =
    assessment.missingCampaignFields.length >= 2 ||
    assessment.missingCreativeAssets.length > 0;

  if (hasMissingCriticalContext) {
    if (analysis_status === 'complete') {
      analysis_status = 'partial';
    }
    if (overall_confidence === 'high') {
      overall_confidence = assessment.missingCampaignFields.length >= 3 ? 'low' : 'medium';
    }
    for (const field of assessment.missingCampaignFields) {
      const spaceField = field.replace(/_/g, ' ');
      const matchesField = (entry: string) => {
        const lower = entry.toLowerCase();
        return lower.includes(field.toLowerCase()) || lower.includes(spaceField.toLowerCase());
      };
      if (!limitations.some(matchesField)) {
        limitations.push(`Missing campaign context field: ${field}.`);
      }
      if (!additional_evidence_needed.some(matchesField)) {
        additional_evidence_needed.push(`Supply ${spaceField}.`);
      }
    }
    for (const missingAsset of assessment.missingCreativeAssets) {
      const note = `Missing creative asset: ${missingAsset}.`;
      if (!limitations.some((l) => l.toLowerCase().includes(missingAsset))) {
        limitations.push(note);
      }
      if (!additional_evidence_needed.some((a) => a.toLowerCase().includes(missingAsset))) {
        additional_evidence_needed.push(`Upload or provide ${missingAsset}.`);
      }
    }
  }

  // Exact schema output with no unrequested fields and anchored IDs
  return {
    campaign_id: req.campaign_context.campaign_id ?? null,
    ad_id: req.advertisement.ad_id ?? null,
    analysis_status,
    creative_type: req.advertisement.creative_type,
    observations,
    campaign_alignment,
    strengths,
    issues,
    recommendations,
    test_hypotheses,
    video_timestamps,
    overall_confidence,
    limitations,
    additional_evidence_needed,
  };
}
