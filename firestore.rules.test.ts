/**
 * Security rules verification checklist for NICEMOB.
 * Executed manually against the Firebase Rules Emulator when running local tests:
 *   - Denies creating apps without publishProofs/{appId}
 *   - Denies creating apps with wrong token in publishProofs/{appId}
 *   - Denies reading or listing publishProofs
 *   - Denies shadow fields on apps, appStats, reviews, reports
 *   - Denies forged timestamps not matching request.time
 *   - Denies invalid rating outside [1, 5] or reported=true on create
 *   - Denies extraDownloads jumps > +1 by unauthenticated visitors
 *   - Denies unauthenticated reads/lists on reports
 */
export const SECURITY_RULES_TESTS = [
  'deny_app_create_without_proof',
  'deny_app_create_with_wrong_token',
  'deny_publish_proof_read',
  'deny_shadow_fields',
  'deny_forged_timestamps',
  'deny_poisoned_ids',
  'deny_stats_bulk_jump',
  'deny_review_rating_out_of_range',
  'deny_review_create_reported_true',
  'deny_review_comment_tamper',
  'deny_reports_list_unauthenticated',
  'deny_screenshots_over_limit',
] as const;
