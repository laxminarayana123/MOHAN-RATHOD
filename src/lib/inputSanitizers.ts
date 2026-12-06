import type React from 'react';
import type { PortfolioData } from '../types/portfolio';

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ALL_CONTROL_AND_NL_RE = /[\u0000-\u001F\u007F]/g;

// Strict dangerous characters blocked across text fields to prevent SQL/HTML/script/template injection
const INJECTION_SYMBOLS_RE = /[<>;'"`\\{}\[\]$=^|~]/g;
const EXTRA_LABEL_SYMBOLS_RE = /[<>;'"`\\{}\[\]$=^|~*!?@#%]/g;

// Pattern detector for multi-character SQLi, XSS, and template injection signatures
const SUSPICIOUS_INJECTION_PATTERNS: RegExp[] = [
  /<\s*\/?\s*(script|iframe|object|embed|svg|img|style|link|meta)\b/i,
  /\b(javascript|vbscript)\s*:/i,
  /\bdata\s*:\s*text\/html/i,
  /\bon(load|error|click|mouse\w+|focus|blur|input|submit)\s*=/i,
  /(--|\/\*|\*\/)/,
  /(\$\{|\{\{|\}\})/,
  /\b(union\s+(all\s+)?select|select\s+.+\s+from|insert\s+into|delete\s+from|drop\s+(table|database)|alter\s+table|exec(\s|\()+xp_|sleep\s*\(|benchmark\s*\()\b/i
];

export function hasSuspiciousInjection(value: unknown): boolean {
  if (typeof value !== 'string' || !value) return false;
  return SUSPICIOUS_INJECTION_PATTERNS.some((re) => re.test(value));
}

export function stripDangerousSequences(value: string): string {
  return value
    .replace(/(--|\/\*|\*\/)/g, ' ')
    .replace(/(\$\{|\{\{|\}\})/g, '')
    .replace(/\b(javascript|vbscript)\s*:/gi, '');
}

/**
 * Strictly allows ASCII digits 0-9 only (no '-', '+', 'e', '.', spaces, or symbols).
 */
export function sanitizeDigitsOnly(value: unknown, maxLen = 6): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/[^0-9]+/g, '').slice(0, maxLen);
}

/**
 * KeyDown guard for numeric-only inputs so letters ('e'), signs ('+', '-'), decimals ('.'),
 * and symbols cannot even be typed into numeric fields.
 */
export function guardDigitsKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowedNav = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End'
  ];
  if (allowedNav.includes(e.key)) return;
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault();
  }
}

/**
 * Clamp integer percentage strictly between 0 and 100.
 */
export function sanitizePercentageInt(value: unknown): number {
  const digits = sanitizeDigitsOnly(value, 3);
  if (!digits) return 0;
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

/**
 * Person names: letters (any script), spaces, periods, and hyphens only.
 * Blocks digits and all symbols/quotes/SQL operators.
 */
export function sanitizePersonName(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^\p{L}\s.\-]/gu, '')
    .slice(0, maxLen);
}

/**
 * Geographic locations: letters, spaces, commas, periods, and hyphens only.
 */
export function sanitizeLocationText(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^\p{L}\s,.\-]/gu, '')
    .slice(0, maxLen);
}

/**
 * Alphanumeric badge/ID codes (e.g. "ID // 24AI061"): letters, digits, spaces, '/', '-', '_'.
 */
export function sanitizeIdCode(value: unknown, maxLen = 40): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^a-zA-Z0-9\s/_-]/g, '')
    .slice(0, maxLen);
}

/**
 * Date range labels (e.g. "2024 — 2028" or "2024 — PRESENT"): digits, letters, spaces, '-', '—', '–', '/'.
 */
export function sanitizeDateRange(value: unknown, maxLen = 48): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^a-zA-Z0-9\s\-—–/]/g, '')
    .slice(0, maxLen);
}

/**
 * Email input character whitelist: only valid email address characters allowed.
 */
export function sanitizeEmailChars(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^a-zA-Z0-9._%+\-@]/g, '')
    .slice(0, maxLen);
}

export function isValidEmailAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 160) return false;
  if (trimmed.includes('..')) return false;
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed);
}

/**
 * Formspree IDs: strictly alphanumeric, hyphens, and underscores.
 */
export function sanitizeFormspreeId(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, maxLen);
}

/**
 * URL character filter: strips spaces, control characters, quotes, angle brackets, semicolons, and braces.
 */
export function sanitizeUrlChars(value: unknown, maxLen = 240): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[\s<>"'`;{}\[\]\\|^]/g, '')
    .slice(0, maxLen);
}

export function isValidHttpUrl(value: string, allowEmpty = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty;
  if (hasSuspiciousInjection(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidPhotoInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) {
    return (
      trimmed.length <= 260000 &&
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
    );
  }
  if (trimmed.startsWith('/assets/')) {
    return /^\/assets\/[a-zA-Z0-9_./-]+$/.test(trimmed);
  }
  return isValidHttpUrl(trimmed, false);
}

/**
 * Single-line headings, titles, roles, kickers, institutions, metric labels.
 * Strips newlines, control chars, HTML/SQL/script symbols (< > ; ' " ` \ { } [ ] $ = ^ | ~ * ! ? @ # %).
 */
export function sanitizeHeadingOrLabel(value: unknown, maxLen = 140): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(EXTRA_LABEL_SYMBOLS_RE, '')
    .slice(0, maxLen);
}

/**
 * Skill names & tech stack badges (allows C++, C#, Node.js, etc. via '+', '#', '.', '/', '&', '·', '(', ')', '-', ',').
 * Strictly strips HTML/SQL/template symbols (< > ; ' " ` \ { } [ ] $ = ^ | ~ * ! ? @ %).
 */
export function sanitizeTechText(value: unknown, maxLen = 180): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(ALL_CONTROL_AND_NL_RE, '')
    .replace(/[<>;'"`\\{}\[\]$=^|~*!?@%]/g, '')
    .slice(0, maxLen);
}

/**
 * Multi-line or single-line descriptive prose (taglines, bios, descriptions, highlights).
 * Strips control chars and injection metacharacters (< > ; ' " ` \ { } [ ] $ = ^ | ~) while allowing readable punctuation.
 */
export function sanitizeProseText(value: unknown, maxLen = 1200, allowNewlines = false): string {
  if (typeof value !== 'string') return '';
  const cleaned = allowNewlines
    ? value.replace(CONTROL_CHARS_RE, '')
    : value.replace(ALL_CONTROL_AND_NL_RE, ' ');
  return cleaned.replace(INJECTION_SYMBOLS_RE, '').slice(0, maxLen);
}

function collectPortfolioStrings(data: PortfolioData): Array<{ field: string; value: string }> {
  const entries: Array<{ field: string; value: string }> = [
    { field: 'Display Name', value: data.profile.fullName },
    { field: 'Hero Kicker', value: data.profile.kicker },
    { field: 'Role Subtitle', value: data.profile.role },
    { field: 'Hero Tagline', value: data.profile.tagline },
    { field: 'Live Status', value: data.profile.availability },
    { field: 'Location', value: data.profile.location },
    { field: 'Badge Role', value: data.profile.idRole },
    { field: 'ID Code', value: data.profile.idCode },
    { field: 'Institution', value: data.profile.institution },
    { field: 'Degree', value: data.profile.idDegree },
    { field: 'Campus', value: data.profile.idCampus },
    { field: 'Validity', value: data.profile.idValidity },
    { field: 'Access', value: data.profile.idAccess },
    { field: 'Work Kicker', value: data.workSection.kicker },
    { field: 'Work Heading', value: data.workSection.title },
    { field: 'About Kicker', value: data.about.kicker },
    { field: 'About Heading', value: data.about.title },
    { field: 'About Subtitle', value: data.about.subtitle },
    { field: 'ML Skills Heading', value: data.about.mlSkillsTitle },
    { field: 'Systems Skills Heading', value: data.about.systemsSkillsTitle },
    { field: 'Timeline Kicker', value: data.timelineSection.kicker },
    { field: 'Timeline Heading', value: data.timelineSection.title },
    { field: 'Timeline Subtitle', value: data.timelineSection.subtitle },
    { field: 'Contact Kicker', value: data.contact.kicker },
    { field: 'Contact Heading', value: data.contact.title },
    { field: 'Contact Subtitle', value: data.contact.subtitle },
    { field: 'Public Email', value: data.contact.email },
    { field: 'Formspree ID', value: data.contact.formspreeId },
    { field: 'GitHub URL', value: data.contact.githubUrl },
    { field: 'LinkedIn URL', value: data.contact.linkedinUrl },
    { field: 'YouTube URL', value: data.contact.youtubeUrl },
    { field: 'Portfolio URL', value: data.contact.portfolioUrl },
    { field: 'Résumé Tagline', value: data.resume.tagline },
    { field: 'Résumé Availability', value: data.resume.availability },
    { field: 'Résumé Bio Summary', value: data.resume.bioSummary }
  ];

  data.profile.metrics.forEach((m, i) => {
    entries.push({ field: `Metric #${i + 1} Label`, value: m.label });
    entries.push({ field: `Metric #${i + 1} Value`, value: m.value });
  });

  data.about.paragraphs.forEach((p, i) => {
    entries.push({ field: `Bio Paragraph #${i + 1}`, value: p });
  });

  data.about.details.forEach((d, i) => {
    entries.push({ field: `Detail #${i + 1} Label`, value: d.label });
    entries.push({ field: `Detail #${i + 1} Value`, value: d.value });
  });

  data.about.mlSkills.forEach((s, i) => {
    entries.push({ field: `ML Skill #${i + 1}`, value: s.name });
  });

  data.about.systemsSkills.forEach((s, i) => {
    entries.push({ field: `Systems Skill #${i + 1}`, value: s.name });
  });

  data.projects.forEach((proj, i) => {
    entries.push({ field: `Project #${i + 1} Title`, value: proj.title });
    entries.push({ field: `Project #${i + 1} Meta`, value: proj.meta });
    entries.push({ field: `Project #${i + 1} Description`, value: proj.desc });
    entries.push({ field: `Project #${i + 1} Stack`, value: proj.stack });
    entries.push({ field: `Project #${i + 1} Link`, value: proj.link });
    proj.highlights.forEach((h, hi) => {
      entries.push({ field: `Project #${i + 1} Highlight #${hi + 1}`, value: h });
    });
  });

  data.timeline.forEach((item, i) => {
    entries.push({ field: `Timeline #${i + 1} Date`, value: item.date });
    entries.push({ field: `Timeline #${i + 1} Role`, value: item.role });
    entries.push({ field: `Timeline #${i + 1} Organization`, value: item.org });
    entries.push({ field: `Timeline #${i + 1} Summary`, value: item.desc });
  });

  return entries;
}

/**
 * Validates the complete portfolio payload before saving or publishing.
 * Returns null if valid, or a clear user-facing error message describing the invalid field.
 */
export function validatePortfolioPayload(data: PortfolioData, photoUrl: string): string | null {
  if (!data.profile.fullName.trim()) return 'Display Name is required.';
  if (!data.profile.role.trim()) return 'Role Subtitle is required.';
  if (!data.workSection.title.trim()) return 'Selected Work Section Heading is required.';
  if (!data.about.title.trim()) return 'About Section Heading is required.';
  if (!data.timelineSection.title.trim()) return 'Timeline Section Heading is required.';
  if (!data.contact.title.trim()) return 'Contact Section Heading is required.';

  if (!isValidEmailAddress(data.contact.email)) {
    return 'Public Email must be a valid email address (e.g. name@domain.com).';
  }

  if (data.contact.formspreeId && !/^[a-zA-Z0-9_-]{1,80}$/.test(data.contact.formspreeId)) {
    return 'Formspree ID may only contain letters, numbers, hyphens, and underscores.';
  }

  const urlChecks: Array<[string, string, boolean]> = [
    ['GitHub URL', data.contact.githubUrl, true],
    ['LinkedIn URL', data.contact.linkedinUrl, true],
    ['YouTube URL', data.contact.youtubeUrl, true],
    ['Portfolio Canonical URL', data.contact.portfolioUrl, true]
  ];
  for (const [label, url, allowEmpty] of urlChecks) {
    if (!isValidHttpUrl(url, allowEmpty)) {
      return `${label} must start with https:// or http:// and contain no spaces or symbols.`;
    }
  }

  for (let i = 0; i < data.projects.length; i++) {
    const proj = data.projects[i];
    if (!proj.title.trim()) {
      return `Project #${i + 1} Title is required.`;
    }
    if (!isValidHttpUrl(proj.link, false)) {
      return `Project #${i + 1} URL must start with https:// or http://.`;
    }
  }

  for (const sk of [...data.about.mlSkills, ...data.about.systemsSkills]) {
    if (!Number.isInteger(sk.pct) || sk.pct < 0 || sk.pct > 100) {
      return `Skill "${sk.name || 'entry'}" percentage must be a whole number from 0 to 100.`;
    }
  }

  if (!isValidPhotoInput(photoUrl)) {
    return 'Photo URL must be a valid https:// URL, /assets/ path, or uploaded JPEG/PNG/WebP image.';
  }

  for (const { field, value } of collectPortfolioStrings(data)) {
    if (hasSuspiciousInjection(value)) {
      return `${field} contains disallowed script or SQL characters (such as --, /*, or script patterns).`;
    }
  }

  return null;
}
