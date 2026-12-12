export type CreativeType = 'text' | 'image' | 'video';

export type AnalysisStatus = 'complete' | 'partial' | 'insufficient_evidence';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type SeverityLevel = 'low' | 'medium' | 'high';

export interface CampaignContextInput {
  campaign_id?: string | null;
  campaign_name?: string | null;
  campaign_objective?: string | null;
  campaign_brief?: string | null;
  target_audience?: string | null;
  primary_success_event?: string | null;
  brand_requirements?: string | null;
}

export interface AdvertisementInput {
  ad_id?: string | null;
  ad_copy?: string | null;
  headline?: string | null;
  description?: string | null;
  call_to_action?: string | null;
  creative_type: CreativeType;
}

export interface MediaAttachmentInput {
  mime_type: string;
  data_base64: string;
  file_name?: string;
  size_bytes?: number;
}

export interface CreativeAnalysisRequest {
  campaign_context: CampaignContextInput;
  advertisement: AdvertisementInput;
  performance_evidence?: Record<string, unknown> | unknown[] | null;
  media?: MediaAttachmentInput | null;
}

export interface Observation {
  dimension: string;
  observation: string;
  evidence_source: string;
  evidence_detail: string;
}

export interface CampaignAlignment {
  audience_alignment: string;
  objective_alignment: string;
  message_alignment: string;
  cta_alignment: string;
  limitations: string[];
}

export interface Issue {
  issue: string;
  severity: SeverityLevel;
  evidence: string;
  reason: string;
}

export interface Recommendation {
  element: string;
  current_state: string;
  proposed_change: string;
  reason: string;
  expected_mechanism: string;
  evidence: string[];
  confidence: ConfidenceLevel;
}

export interface TestHypothesis {
  control: string;
  variant: string;
  changed_element: string;
  held_fixed: string[];
  hypothesis: string;
  success_metric: string;
  guardrail_metric: string | null;
  decision_rule: string;
}

export interface VideoTimestamp {
  timestamp_start: string | null;
  timestamp_end: string | null;
  observation: string;
  reason: string;
}

export interface CreativeAnalysisResult {
  campaign_id: string | null;
  ad_id: string | null;
  analysis_status: AnalysisStatus;
  creative_type: CreativeType;
  observations: Observation[];
  campaign_alignment: CampaignAlignment;
  strengths: string[];
  issues: Issue[];
  recommendations: Recommendation[];
  test_hypotheses: TestHypothesis[];
  video_timestamps: VideoTimestamp[];
  overall_confidence: ConfidenceLevel;
  limitations: string[];
  additional_evidence_needed: string[];
}
