/**
 * Security Rules Unit Verification Spec for Mohan Rathod Portfolio
 * Covers Dirty Dozen adversarial payloads against firestore.rules invariants.
 */

export const DIRTY_DOZEN_CASES = [
  { name: '01_anon_read_draft', path: '/portfolio/draft', op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { name: '02_non_owner_read_draft', path: '/portfolio/draft', op: 'get', auth: { uid: 'u2', email: 'visitor@example.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: '03_unverified_owner_email_spoof', path: '/portfolio/draft', op: 'get', auth: { uid: 'u3', email: 'mohanrathod7486@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: '04_admin_self_escalation', path: '/admins/attacker', op: 'create', auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: '05_anon_publish_overwrite', path: '/portfolio/published', op: 'update', auth: null, expected: 'PERMISSION_DENIED' },
  { name: '06_shadow_ghost_field_injection', path: '/portfolio/draft', op: 'update', payload: { isSuperAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: '07_collection_list_scrape', path: '/portfolio', op: 'list', auth: null, expected: 'PERMISSION_DENIED' },
  { name: '08_id_poisoning_long_id', path: `/portfolio/${'x'.repeat(200)}`, op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { name: '09_xss_javascript_url_rejection', path: '/portfolio_media/draft_portrait', op: 'update', payload: { photoUrl: 'javascript:alert(1)' }, expected: 'PERMISSION_DENIED' },
  { name: '10_oversized_tagline_payload', path: '/portfolio/draft', op: 'update', payload: { tagline: 'a'.repeat(5000) }, expected: 'PERMISSION_DENIED' },
  { name: '11_owner_id_immutability_bypass', path: '/portfolio/draft', op: 'update', payload: { ownerId: 'someone-else' }, expected: 'PERMISSION_DENIED' },
  { name: '12_timestamp_tampering', path: '/portfolio/draft', op: 'update', payload: { createdAt: '1999-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' }
];
