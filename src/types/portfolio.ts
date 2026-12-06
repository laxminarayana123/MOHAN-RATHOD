import {
  isValidEmailAddress,
  sanitizeDateRange,
  sanitizeEmailChars,
  sanitizeFormspreeId,
  sanitizeHeadingOrLabel,
  sanitizeIdCode,
  sanitizeLocationText,
  sanitizePercentageInt,
  sanitizePersonName,
  sanitizeProseText,
  sanitizeTechText,
  sanitizeUrlChars,
  stripDangerousSequences
} from '../lib/inputSanitizers';

export const OWNER_EMAIL = 'mohanrathod7486@gmail.com';
export const DEFAULT_PORTRAIT_SRC = '/assets/aistudio/mohan_photo-40kb_d6d555d3.jpeg';

export interface HeroMetric {
  label: string;
  value: string;
  accent: boolean;
}

export interface PortfolioProfile {
  fullName: string;
  kicker: string;
  role: string;
  tagline: string;
  availability: string;
  location: string;
  idRole: string;
  idCode: string;
  institution: string;
  idDegree: string;
  idCampus: string;
  idValidity: string;
  idAccess: string;
  metrics: HeroMetric[];
}

export interface PortfolioWorkSection {
  kicker: string;
  title: string;
}

export interface PortfolioTimelineSection {
  kicker: string;
  title: string;
  subtitle: string;
}

export interface DetailItem {
  label: string;
  value: string;
}

export interface SkillItem {
  name: string;
  pct: number;
}

export interface PortfolioAbout {
  kicker: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  details: DetailItem[];
  mlSkillsTitle: string;
  mlSkills: SkillItem[];
  systemsSkillsTitle: string;
  systemsSkills: SkillItem[];
}

export type ProjectCategory = 'aiml' | 'systems';
export type ProjectSpan = 'span-2' | 'span-3' | 'span-4';

export interface PortfolioProject {
  id: string;
  meta: string;
  title: string;
  category: ProjectCategory;
  span: ProjectSpan;
  desc: string;
  stack: string;
  link: string;
  highlights: string[];
}

export interface TimelineItem {
  date: string;
  node: string;
  role: string;
  org: string;
  desc: string;
}

export interface PortfolioContact {
  kicker: string;
  title: string;
  subtitle: string;
  email: string;
  githubUrl: string;
  linkedinUrl: string;
  youtubeUrl: string;
  portfolioUrl: string;
  formspreeId: string;
}

export interface PortfolioResume {
  tagline: string;
  availability: string;
  bioSummary: string;
}

export interface PortfolioData {
  profile: PortfolioProfile;
  workSection: PortfolioWorkSection;
  about: PortfolioAbout;
  projects: PortfolioProject[];
  timelineSection: PortfolioTimelineSection;
  timeline: TimelineItem[];
  contact: PortfolioContact;
  resume: PortfolioResume;
}

export function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? stripDangerousSequences(val).trim() : fallback;
  return str.slice(0, maxLen);
}

export function sanitizeHttpUrl(val: unknown, maxLen = 240): string {
  const str = sanitizeUrlChars(val, maxLen);
  if (!str) return '';
  if (/^https?:\/\//i.test(str)) return str;
  return '';
}

export function sanitizePhotoUrl(val: unknown): string {
  const str = typeof val === 'string' ? val.trim() : '';
  if (!str) return DEFAULT_PORTRAIT_SRC;
  if (str.length > 260000) return DEFAULT_PORTRAIT_SRC;
  if (
    /^https?:\/\//i.test(str) ||
    /^\/assets\/[a-zA-Z0-9_./-]+$/.test(str) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(str)
  ) {
    return str;
  }
  return DEFAULT_PORTRAIT_SRC;
}

export function sanitizeProjectSlug(val: unknown, idx: number): string {
  const raw = typeof val === 'string' ? val.trim().toLowerCase() : '';
  const cleaned = raw.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (cleaned || `project-${idx + 1}`).slice(0, 48);
}

function upgradeLegacyProjectUrl(rawUrl: string): string {
  const clean = sanitizeHttpUrl(rawUrl, 240);
  if (!clean) return 'https://github.com/mohan-rathod-git';
  if (/^https?:\/\/github\.com\/mohanrathod(\/|$)/i.test(clean)) {
    return clean.replace(/^https?:\/\/github\.com\/mohanrathod/i, 'https://github.com/mohan-rathod-git');
  }
  return clean;
}

export function normalizePortfolioData(input: Partial<PortfolioData> | null | undefined): PortfolioData {
  const src = input || {};
  const dp = DEFAULT_PORTFOLIO_DATA;

  const profileIn = src.profile || dp.profile;
  const metricsIn = Array.isArray(profileIn.metrics) && profileIn.metrics.length > 0
    ? profileIn.metrics.slice(0, 4)
    : dp.profile.metrics;

  const workSectionIn = src.workSection || dp.workSection;
  const timelineSectionIn = src.timelineSection || dp.timelineSection;

  const aboutIn = src.about || dp.about;
  const paragraphsIn = Array.isArray(aboutIn.paragraphs) && aboutIn.paragraphs.length > 0
    ? aboutIn.paragraphs
        .slice(0, 6)
        .map((p) => stripDangerousSequences(sanitizeProseText(p, 1200, true)).trim())
        .filter(Boolean)
    : dp.about.paragraphs;
  const detailsIn = Array.isArray(aboutIn.details) && aboutIn.details.length > 0
    ? aboutIn.details.slice(0, 6).map((d) => ({
        label: sanitizeHeadingOrLabel(d?.label, 48).trim() || 'DETAIL',
        value: sanitizeProseText(d?.value, 140).trim() || '-'
      }))
    : dp.about.details;
  const mlSkillsIn = Array.isArray(aboutIn.mlSkills) && aboutIn.mlSkills.length > 0
    ? aboutIn.mlSkills.slice(0, 12).map((s) => ({
        name: sanitizeTechText(s?.name, 80).trim() || 'Skill',
        pct: sanitizePercentageInt(s?.pct)
      }))
    : dp.about.mlSkills;
  const sysSkillsIn = Array.isArray(aboutIn.systemsSkills) && aboutIn.systemsSkills.length > 0
    ? aboutIn.systemsSkills.slice(0, 12).map((s) => ({
        name: sanitizeTechText(s?.name, 80).trim() || 'Skill',
        pct: sanitizePercentageInt(s?.pct)
      }))
    : dp.about.systemsSkills;

  const projectsIn = Array.isArray(src.projects)
    ? src.projects.slice(0, 16).map((proj, idx) => ({
        id: sanitizeProjectSlug(proj?.id || proj?.title, idx),
        meta: sanitizeHeadingOrLabel(proj?.meta, 96).trim() || `${String(idx + 1).padStart(2, '0')} · PROJECT`,
        title: sanitizeHeadingOrLabel(proj?.title, 120).trim() || 'Untitled Project',
        category: (proj?.category === 'systems' ? 'systems' : 'aiml') as ProjectCategory,
        span: (proj?.span === 'span-2' || proj?.span === 'span-3' || proj?.span === 'span-4'
          ? proj.span
          : 'span-3') as ProjectSpan,
        desc: stripDangerousSequences(sanitizeProseText(proj?.desc, 500)).trim(),
        stack: sanitizeTechText(proj?.stack, 180).trim(),
        link: upgradeLegacyProjectUrl(String(proj?.link || '')),
        highlights: Array.isArray(proj?.highlights)
          ? proj.highlights
              .slice(0, 6)
              .map((h) => stripDangerousSequences(sanitizeProseText(h, 300)).trim())
              .filter(Boolean)
          : []
      }))
    : dp.projects;

  const allowedNodes = new Set(['●', '◎', '○', '·']);
  const timelineIn = Array.isArray(src.timeline)
    ? src.timeline.slice(0, 12).map((item) => {
        const rawNode = typeof item?.node === 'string' ? item.node.trim() : '●';
        return {
          date: sanitizeDateRange(item?.date, 48).trim() || '2026',
          node: allowedNodes.has(rawNode) ? rawNode : '●',
          role: sanitizeHeadingOrLabel(item?.role, 120).trim() || 'Role',
          org: sanitizeHeadingOrLabel(item?.org, 140).trim() || 'Organization',
          desc: stripDangerousSequences(sanitizeProseText(item?.desc, 500)).trim()
        };
      })
    : dp.timeline;

  const contactIn = (src.contact || dp.contact) as Partial<PortfolioContact>;
  const resumeIn = src.resume || dp.resume;

  const rawGithub = sanitizeHttpUrl(contactIn.githubUrl, 240);
  const githubUrl =
    !('githubUrl' in contactIn) || /^https?:\/\/(www\.)?github\.com\/mohanrathod\/?$/i.test(rawGithub)
      ? dp.contact.githubUrl
      : rawGithub;

  const rawLinkedin = sanitizeHttpUrl(contactIn.linkedinUrl, 240);
  const linkedinUrl =
    !('linkedinUrl' in contactIn) ||
    /^https?:\/\/(www\.)?linkedin\.com\/in\/mohanrathod\/?$/i.test(rawLinkedin)
      ? dp.contact.linkedinUrl
      : rawLinkedin;

  const youtubeUrl = !('youtubeUrl' in contactIn)
    ? dp.contact.youtubeUrl
    : sanitizeHttpUrl(contactIn.youtubeUrl, 240);

  return {
    profile: {
      fullName: sanitizePersonName(profileIn.fullName, 80).trim() || dp.profile.fullName,
      kicker: sanitizeHeadingOrLabel(profileIn.kicker, 160).trim() || dp.profile.kicker,
      role: sanitizeHeadingOrLabel(profileIn.role, 140).trim() || dp.profile.role,
      tagline: stripDangerousSequences(sanitizeProseText(profileIn.tagline, 500)).trim(),
      availability: sanitizeHeadingOrLabel(profileIn.availability, 80).trim(),
      location: sanitizeLocationText(profileIn.location, 80).trim(),
      idRole: sanitizeHeadingOrLabel(profileIn.idRole, 80).trim(),
      idCode: sanitizeIdCode(profileIn.idCode, 40).trim(),
      institution: sanitizeHeadingOrLabel(profileIn.institution, 100).trim(),
      idDegree: sanitizeHeadingOrLabel(profileIn.idDegree, 100).trim(),
      idCampus: sanitizeHeadingOrLabel(profileIn.idCampus, 100).trim(),
      idValidity: sanitizeDateRange(profileIn.idValidity, 60).trim(),
      idAccess: sanitizeHeadingOrLabel(profileIn.idAccess, 60).trim(),
      metrics: metricsIn.map((m) => ({
        label: sanitizeHeadingOrLabel(m?.label, 48).trim() || 'METRIC',
        value: sanitizeHeadingOrLabel(m?.value, 80).trim() || '-',
        accent: Boolean(m?.accent)
      }))
    },
    workSection: {
      kicker: sanitizeHeadingOrLabel(workSectionIn.kicker, 80).trim(),
      title: sanitizeHeadingOrLabel(workSectionIn.title, 140).trim() || dp.workSection.title
    },
    about: {
      kicker: sanitizeHeadingOrLabel(aboutIn.kicker, 80).trim(),
      title: sanitizeHeadingOrLabel(aboutIn.title, 160).trim() || dp.about.title,
      subtitle: stripDangerousSequences(sanitizeProseText(aboutIn.subtitle, 400)).trim(),
      paragraphs: paragraphsIn.length > 0 ? paragraphsIn : dp.about.paragraphs,
      details: detailsIn,
      mlSkillsTitle:
        sanitizeHeadingOrLabel(aboutIn.mlSkillsTitle, 80).trim() || dp.about.mlSkillsTitle,
      mlSkills: mlSkillsIn,
      systemsSkillsTitle:
        sanitizeHeadingOrLabel(aboutIn.systemsSkillsTitle, 80).trim() ||
        dp.about.systemsSkillsTitle,
      systemsSkills: sysSkillsIn
    },
    projects: projectsIn,
    timelineSection: {
      kicker: sanitizeHeadingOrLabel(timelineSectionIn.kicker, 80).trim(),
      title: sanitizeHeadingOrLabel(timelineSectionIn.title, 140).trim() || dp.timelineSection.title,
      subtitle: stripDangerousSequences(sanitizeProseText(timelineSectionIn.subtitle, 400)).trim()
    },
    timeline: timelineIn,
    contact: {
      kicker: sanitizeHeadingOrLabel(contactIn.kicker, 80).trim(),
      title: sanitizeHeadingOrLabel(contactIn.title, 140).trim() || dp.contact.title,
      subtitle: stripDangerousSequences(sanitizeProseText(contactIn.subtitle, 400)).trim(),
      email: (() => {
        const rawEmail = sanitizeEmailChars(contactIn.email, 160).trim();
        if (!rawEmail || !isValidEmailAddress(rawEmail) || rawEmail.toLowerCase() === 'mohan.rathod@sit.ac.in') {
          return dp.contact.email;
        }
        return rawEmail;
      })(),
      githubUrl,
      linkedinUrl,
      youtubeUrl,
      portfolioUrl: sanitizeHttpUrl(contactIn.portfolioUrl, 240),
      formspreeId: sanitizeFormspreeId(contactIn.formspreeId, 80).trim() || dp.contact.formspreeId
    },
    resume: {
      tagline: stripDangerousSequences(sanitizeProseText(resumeIn.tagline, 240)).trim(),
      availability: stripDangerousSequences(sanitizeProseText(resumeIn.availability, 240)).trim(),
      bioSummary: stripDangerousSequences(sanitizeProseText(resumeIn.bioSummary, 1200, true)).trim()
    }
  };
}

export const DEFAULT_PORTFOLIO_DATA: PortfolioData = {
  profile: {
    fullName: 'MOHAN RATHOD',
    kicker: 'B.E. CSE (AI & ML) · SIDDAGANGA INSTITUTE OF TECHNOLOGY',
    role: 'AI & ML Engineer · Full-Stack Systems Developer',
    tagline:
      'Building edge computer vision pipelines, retrieval-augmented intelligence, and tactile web interfaces engineered from first principles.',
    availability: 'AVAILABLE FOR WORK',
    location: 'TUMKUR, IN',
    idRole: 'CSE AIML ENGINEER',
    idCode: 'ID // 24AI061',
    institution: 'SIDDAGANGA INST. TECH',
    idDegree: 'B.E. CSE (AI & ML)',
    idCampus: 'SIT TUMKUR, IN',
    idValidity: '2024 — 2028',
    idAccess: 'OPEN · LABS',
    metrics: [
      { label: 'DEGREE & TRACK', value: 'B.E. CSE (AI & ML)', accent: false },
      { label: 'INSTITUTE', value: 'SIT TUMKUR', accent: false },
      { label: 'FEATURED BUILDS', value: '06 SYSTEMS', accent: false },
      { label: 'COLLABORATION', value: 'OPEN · 2026', accent: true }
    ]
  },
  workSection: {
    kicker: '01 · SELECTED WORK',
    title: 'Applied AI & Systems Architecture'
  },
  about: {
    kicker: '02 · ABOUT & CAPABILITIES',
    title: 'Bridging Neural Models & Clean Software',
    subtitle:
      'Undergraduate researcher and software builder in Tumkur focused on practical machine learning, fast inference, and expressive minimal interfaces.',
    paragraphs: [
      'I am Mohan Rathod, pursuing my Bachelor of Engineering in Computer Science & Engineering (AI & ML) at Siddaganga Institute of Technology, Tumkur.',
      'My work lives at the intersection of deep learning and production systems engineering. Rather than leaving models inside notebooks, I focus on quantization, vector indexing, API latency, and deterministic interfaces that make complex AI pipelines feel immediate and dependable.',
      'Outside coursework, I lead peer AI study sprints, build open-source developer tools, and experiment with computational typography and terminal aesthetics.'
    ],
    details: [
      { label: 'INSTITUTION', value: 'SIT, Tumkur (CSE AIML)' },
      { label: 'PRIMARY FOCUS', value: 'Computer Vision & RAG' },
      { label: 'LANGUAGES', value: 'English · Kannada · Hindi' },
      { label: 'STATUS', value: 'Open to Internships & Collabs' }
    ],
    mlSkillsTitle: '· MACHINE LEARNING & VISION',
    mlSkills: [
      { name: 'Python / PyTorch', pct: 92 },
      { name: 'Computer Vision / OpenCV', pct: 88 },
      { name: 'LangChain / FAISS / RAG', pct: 86 },
      { name: 'TensorFlow / ONNX', pct: 82 }
    ],
    systemsSkillsTitle: '· FULL-STACK & SYSTEMS',
    systemsSkills: [
      { name: 'TypeScript / JavaScript', pct: 90 },
      { name: 'FastAPI / Node.js', pct: 85 },
      { name: 'React / HTML5 Canvas', pct: 84 },
      { name: 'PostgreSQL / Docker / Linux', pct: 80 }
    ]
  },
  projects: [
    {
      id: 'neuralsight',
      meta: '01 · COMPUTER VISION · 2025',
      title: 'NeuralSight Edge Vision',
      category: 'aiml',
      span: 'span-4',
      desc: 'Low-latency multi-object detection and skeletal pose estimation pipeline engineered for embedded robotics and campus security feeds.',
      stack: 'Python · PyTorch · ONNX Runtime · OpenCV · FastAPI',
      link: 'https://github.com/mohan-rathod-git/neuralsight',
      highlights: [
        'Exported custom YOLOv8 + pose heads to FP16 ONNX Runtime, achieving 42 FPS on edge GPU.',
        'Built asynchronous FastAPI frame-queue workers with deterministic bounding-box smoothing.',
        'Reduced memory footprint by 38% via structured channel pruning without mAP degradation.'
      ]
    },
    {
      id: 'kisanrag',
      meta: '02 · MULTILINGUAL RAG · 2025',
      title: 'KisanRAG Advisory',
      category: 'aiml',
      span: 'span-2',
      desc: 'Retrieval-augmented agricultural question-answering system indexing regional crop pathology manuals across Kannada, Hindi, and English.',
      stack: 'Python · LangChain · FAISS · Sentence-Transformers · React',
      link: 'https://github.com/mohan-rathod-git/kisanrag',
      highlights: [
        'Combined dense multilingual embeddings with BM25 lexical retrieval inside FAISS.',
        'Designed citation-grounded prompt templates to eliminate unverified dosage hallucinations.',
        'Delivered an accessible low-bandwidth React interface tailored for rural mobile networks.'
      ]
    },
    {
      id: 'pulsegrad',
      meta: '03 · ML INFRASTRUCTURE · 2025',
      title: 'PulseGrad Profiler',
      category: 'aiml',
      span: 'span-2',
      desc: 'Minimal terminal-first training telemetry monitor visualizing GPU VRAM pressure, gradient norms, and learning-rate schedules in real time.',
      stack: 'Python · PyTorch · CUDA · TypeScript · WebSockets',
      link: 'https://github.com/mohan-rathod-git/pulsegrad',
      highlights: [
        'Hooks directly into PyTorch training loops with sub-0.8% step overhead.',
        'Streams compressed metrics over WebSockets to an ASCII sparkline dashboard.',
        'Flags vanishing or exploding layer gradients automatically with checkpoint alerts.'
      ]
    },
    {
      id: 'docuscribe',
      meta: '04 · VISION TRANSFORMER · 2024',
      title: 'DocuScribe Math OCR',
      category: 'aiml',
      span: 'span-4',
      desc: 'Document understanding pipeline turning handwritten classroom whiteboards and notebook pages into clean Markdown and LaTeX.',
      stack: 'PyTorch · TrOCR · OpenCV · FastAPI · Docker',
      link: 'https://github.com/mohan-rathod-git/docuscribe',
      highlights: [
        'Adaptive perspective unwarping and contrast normalization in OpenCV prior to inference.',
        'Paired layout segmentation with TrOCR fine-tuned on STEM equation datasets.',
        'Containerized batch worker deployed with Docker and FastAPI.'
      ]
    },
    {
      id: 'campusgrid',
      meta: '05 · FULL-STACK SYSTEMS · 2024',
      title: 'CampusGrid SIT Hub',
      category: 'systems',
      span: 'span-3',
      desc: 'Centralized academic knowledge base, question-paper archive, and peer study-group coordinator built for SIT Tumkur students.',
      stack: 'TypeScript · Node.js · PostgreSQL · Express · Docker',
      link: 'https://github.com/mohan-rathod-git/campusgrid',
      highlights: [
        'Indexed 400+ semester notes, lab manuals, and previous papers by department and subject code.',
        'Implemented role-based moderation and full-text PostgreSQL search with instant filtering.',
        'Maintained sub-60ms API p95 response times under peak pre-exam traffic.'
      ]
    },
    {
      id: 'dotmatrix',
      meta: '06 · CREATIVE TECHNOLOGY · 2026',
      title: 'DotMatrix UI Engine',
      category: 'systems',
      span: 'span-3',
      desc: 'Zero-dependency typography and particle engine exploring Sobel edge detection, luminance ramps, and damped spring physics in pure JS.',
      stack: 'HTML5 · Canvas 2D · Vanilla JavaScript · CSS Custom Properties',
      link: 'https://github.com/mohan-rathod-git/dotmatrix-ui',
      highlights: [
        'Flood-fill studio background isolation paired with Sobel contour emphasis.',
        'Single-string <pre> buffer rasterization sustaining 60fps interaction on desktop and mobile.',
        'Strict accessibility support with prefers-reduced-motion and semantic ARIA labeling.'
      ]
    }
  ],
  timelineSection: {
    kicker: '02B · CHRONOLOGY',
    title: 'Education & Engineering Timeline',
    subtitle:
      'Academic foundation at Siddaganga Institute of Technology paired with hands-on research and campus leadership.'
  },
  timeline: [
    {
      date: '2024 — PRESENT',
      node: '●',
      role: 'B.E. Computer Science & Engineering (AI & ML)',
      org: 'Siddaganga Institute of Technology (SIT) · Tumkur',
      desc: 'Core coursework in neural networks, statistical learning, algorithms, database systems, and operating systems while building applied vision and NLP prototypes.'
    },
    {
      date: '2025',
      node: '◎',
      role: 'AI / ML Engineering Intern',
      org: 'Applied Vision Lab · Remote',
      desc: 'Engineered ONNX model quantization and dynamic batching services for multi-camera object tracking, reducing edge inference latency by 42%.'
    },
    {
      date: '2024 — 2025',
      node: '○',
      role: 'Technical Lead · AI & Open Source Chapter',
      org: 'SIT Tumkur Student Developer Community',
      desc: 'Organized hands-on PyTorch workshops, code review clinics, and 24-hour campus hackathons mentoring 80+ junior CSE and AIML engineers.'
    },
    {
      date: '2023 — 2024',
      node: '·',
      role: 'Full-Stack & Hackathon Builder',
      org: 'Independent Projects · Karnataka',
      desc: 'Shipped end-to-end web utilities, OCR converters, and real-time telemetry dashboards with a focus on clean architecture and zero bloat.'
    }
  ],
  contact: {
    kicker: '03 · CONTACT',
    title: 'Initiate a Conversation',
    subtitle:
      'Available for AI/ML internships, research collaborations, and full-stack product engineering in Bengaluru, Tumkur, or remote.',
    email: 'mohanrathod7486@gmail.com',
    githubUrl: 'https://github.com/mohan-rathod-git',
    linkedinUrl: 'https://www.linkedin.com/in/-mohanrathod/',
    youtubeUrl: 'https://www.youtube.com/@MOHANRATHOD555',
    portfolioUrl: 'https://mohanrathod.dev',
    formspreeId: 'YOUR_FORMSPREE_ID'
  },
  resume: {
    tagline: 'AI & ML Engineer · Full-Stack Systems Developer · B.E. CSE (AI & ML), SIT Tumkur',
    availability: 'Available for AI/ML internships, research collaborations, and freelance work · Tumkur, India',
    bioSummary:
      'Pursuing a Bachelor of Engineering in Computer Science & Engineering (AI & ML) at Siddaganga Institute of Technology, Tumkur. My work sits at the intersection of deep learning and production systems engineering — focusing on model quantization, vector indexing, low-latency APIs, and deterministic web interfaces. Languages: English, Kannada, Hindi.'
  }
};
