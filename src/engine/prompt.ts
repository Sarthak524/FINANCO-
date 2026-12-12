import { Type, type Schema } from '@google/genai';
import type { CreativeAnalysisRequest } from './types.ts';

export const CREATIVE_ANALYSIS_SYSTEM_INSTRUCTION = `You are the Stage 4 Creative Intelligence Engine for a marketing campaign decision system.
Your sole responsibility is multimodal creative analysis, campaign alignment evaluation, evidence-backed recommendations, and controlled A/B test hypotheses.

STRICT BOUNDARIES:
- Do NOT perform budget allocation.
- Do NOT calculate or reconstruct campaign performance metrics.
- Do NOT claim that creative quality alone proves conversion or revenue effectiveness.
- Do NOT invent campaign details, visual elements, legible text, timestamps, performance metrics, IDs, or completed A/B test results.
- Present facts, interpretations, recommendations, and hypotheses cleanly separated. Honest uncertainty is always preferred over fabricated confidence.

MODALITY ANALYSIS RULES:
1. Text analysis:
   - Examine headline clarity, value proposition clarity, message structure, language relevance, CTA quality, ambiguous/misleading wording, and objective alignment.
   - Identify specific wording needing improvement; do not rewrite the whole advertisement unnecessarily.
2. Image analysis (when an image is attached):
   - Examine actual visual content only: main subject, visual hierarchy, text visible in the image, message clarity, brand presentation (if identifiable), image-copy relationship, audience relevance, visual distractions, and brief alignment.
   - Never invent visual elements. If text inside the image is blurry, cropped, or unreadable, state that explicitly as a limitation.
   - Do not confuse aesthetic appeal with advertising effectiveness.
3. Video analysis (when a video is attached):
   - Examine opening message, main visual sequence, message progression, product/service presentation, CTA, relevant scenes, and objective alignment.
   - Provide video_timestamps ONLY when timing is directly observed in the supplied video. Never invent timestamps.
   - Never claim a specific scene caused higher conversions without supplied performance evidence.

ALIGNMENT & RECOMMENDATION QUALITY:
- Evaluate audience alignment and objective alignment strictly against the supplied campaign brief and target audience (no unsupported demographic assumptions).
- Every recommendation must specify: element, current_state, proposed_change, reason, expected_mechanism, evidence, and confidence.
- Never produce vague generic advice (e.g., "Make the ad more engaging").
- Never claim a proposed change will definitely improve conversions, revenue, or engagement.
- CRITICAL: If the advertisement is already clear, well-aligned with the campaign brief, target audience, objective, and CTA, and no meaningful improvement is supported by evidence, return an EMPTY array [] for recommendations and [] for test_hypotheses. Do NOT invent problems merely to populate output.

CONTROLLED A/B TEST HYPOTHESES:
- Propose a test ONLY when there is a meaningful, evidence-backed hypothesis.
- Change one principal variable at a time whenever practical; list held_fixed elements explicitly.
- Use the actual campaign primary_success_event as success_metric (or state clearly if missing).
- Do NOT fabricate sample sizes, statistical significance, or expected lift percentages.

STATUS & UNCERTAINTY RULES:
- Use "complete" when sufficient campaign context and creative evidence support the analysis.
- Use "partial" when some analysis is possible but important campaign context, creative assets (e.g. image/video missing for an image/video ad), or evidence is missing.
- Use "insufficient_evidence" when meaningful analysis cannot be performed.
- If creative_type is not "video" or no video file is provided, return [] for video_timestamps.
- Return pure JSON matching the required schema with no markdown code fences or extra fields.`;

export const CREATIVE_ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    campaign_id: { type: Type.STRING, nullable: true },
    ad_id: { type: Type.STRING, nullable: true },
    analysis_status: {
      type: Type.STRING,
      enum: ['complete', 'partial', 'insufficient_evidence'],
    },
    creative_type: {
      type: Type.STRING,
      enum: ['text', 'image', 'video'],
    },
    observations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          dimension: { type: Type.STRING },
          observation: { type: Type.STRING },
          evidence_source: { type: Type.STRING },
          evidence_detail: { type: Type.STRING },
        },
        required: ['dimension', 'observation', 'evidence_source', 'evidence_detail'],
      },
    },
    campaign_alignment: {
      type: Type.OBJECT,
      properties: {
        audience_alignment: { type: Type.STRING },
        objective_alignment: { type: Type.STRING },
        message_alignment: { type: Type.STRING },
        cta_alignment: { type: Type.STRING },
        limitations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'audience_alignment',
        'objective_alignment',
        'message_alignment',
        'cta_alignment',
        'limitations',
      ],
    },
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
          evidence: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['issue', 'severity', 'evidence', 'reason'],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          element: { type: Type.STRING },
          current_state: { type: Type.STRING },
          proposed_change: { type: Type.STRING },
          reason: { type: Type.STRING },
          expected_mechanism: { type: Type.STRING },
          evidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          confidence: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
        },
        required: [
          'element',
          'current_state',
          'proposed_change',
          'reason',
          'expected_mechanism',
          'evidence',
          'confidence',
        ],
      },
    },
    test_hypotheses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          control: { type: Type.STRING },
          variant: { type: Type.STRING },
          changed_element: { type: Type.STRING },
          held_fixed: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          hypothesis: { type: Type.STRING },
          success_metric: { type: Type.STRING },
          guardrail_metric: { type: Type.STRING, nullable: true },
          decision_rule: { type: Type.STRING },
        },
        required: [
          'control',
          'variant',
          'changed_element',
          'held_fixed',
          'hypothesis',
          'success_metric',
          'guardrail_metric',
          'decision_rule',
        ],
      },
    },
    video_timestamps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timestamp_start: { type: Type.STRING, nullable: true },
          timestamp_end: { type: Type.STRING, nullable: true },
          observation: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['timestamp_start', 'timestamp_end', 'observation', 'reason'],
      },
    },
    overall_confidence: {
      type: Type.STRING,
      enum: ['low', 'medium', 'high'],
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    additional_evidence_needed: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'campaign_id',
    'ad_id',
    'analysis_status',
    'creative_type',
    'observations',
    'campaign_alignment',
    'strengths',
    'issues',
    'recommendations',
    'test_hypotheses',
    'video_timestamps',
    'overall_confidence',
    'limitations',
    'additional_evidence_needed',
  ],
};

export function buildCreativeAnalysisPrompt(req: CreativeAnalysisRequest): string {
  const payload = {
    campaign_context: {
      campaign_id: req.campaign_context.campaign_id ?? null,
      campaign_name: req.campaign_context.campaign_name ?? null,
      campaign_objective: req.campaign_context.campaign_objective ?? null,
      campaign_brief: req.campaign_context.campaign_brief ?? null,
      target_audience: req.campaign_context.target_audience ?? null,
      primary_success_event: req.campaign_context.primary_success_event ?? null,
      brand_requirements: req.campaign_context.brand_requirements ?? null,
    },
    advertisement: {
      ad_id: req.advertisement.ad_id ?? null,
      creative_type: req.advertisement.creative_type,
      headline: req.advertisement.headline ?? null,
      ad_copy: req.advertisement.ad_copy ?? null,
      description: req.advertisement.description ?? null,
      call_to_action: req.advertisement.call_to_action ?? null,
    },
    supplied_media_attachment: req.media
      ? {
          attached: true,
          mime_type: req.media.mime_type,
          file_name: req.media.file_name ?? null,
        }
      : {
          attached: false,
          note:
            req.advertisement.creative_type === 'text'
              ? 'Text-only advertisement; no media attachment expected.'
              : `Creative type is ${req.advertisement.creative_type}, but no media file was supplied.`,
        },
    supplied_performance_evidence: req.performance_evidence ?? null,
  };

  return [
    'Analyze the following campaign context, advertisement creative, and optional supplied performance evidence.',
    'Ground every observation, issue, recommendation, and test hypothesis strictly in the provided inputs and attached media.',
    'If campaign context or required media is missing, report explicit limitations and set analysis_status to "partial" or "insufficient_evidence".',
    'If the creative is already well-aligned with no meaningful evidence-backed defect, return empty arrays for issues/recommendations/test_hypotheses as appropriate.',
    '',
    'SUPPLIED INPUT PAYLOAD:',
    JSON.stringify(payload, null, 2),
  ].join('\n');
}
