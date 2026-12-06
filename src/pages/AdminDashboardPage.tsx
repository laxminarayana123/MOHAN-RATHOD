import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderGit2,
  ImagePlus,
  LogOut,
  Mail,
  Moon,
  Plus,
  Rocket,
  Save,
  Sliders,
  Sun,
  Trash2,
  User
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  guardDigitsKeyDown,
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
  validatePortfolioPayload
} from '../lib/inputSanitizers';
import {
  compressPortraitImage,
  fetchDraftPortfolio,
  publishPortfolio,
  saveDraftPortfolio
} from '../lib/portfolioService';
import {
  DEFAULT_PORTFOLIO_DATA,
  DEFAULT_PORTRAIT_SRC,
  OWNER_EMAIL,
  sanitizePhotoUrl,
  type PortfolioData,
  type ProjectSpan
} from '../types/portfolio';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onPublishedChange: () => Promise<void>;
}

type AdminTab = 'profile' | 'projects' | 'about' | 'skills' | 'timeline' | 'contact';
type ProfileSubTab = 'hero' | 'badge' | 'metrics' | 'photo';
type ContactSubTab = 'channels' | 'resume';
type SkillsGroupKey = 'mlSkills' | 'systemsSkills';

export function AdminDashboardPage({
  onNavigate,
  theme,
  onToggleTheme,
  onPublishedChange
}: AdminDashboardPageProps) {
  const { authReady, user, isVerifiedOwner, signOutOwner } = useFirebase();

  const [tab, setTab] = useState<AdminTab>('profile');
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('hero');
  const [contactSubTab, setContactSubTab] = useState<ContactSubTab>('channels');
  const [skillsGroup, setSkillsGroup] = useState<SkillsGroupKey>('mlSkills');
  const [selectedProjectIdx, setSelectedProjectIdx] = useState<number>(0);
  const [selectedTimelineIdx, setSelectedTimelineIdx] = useState<number>(0);

  const [draft, setDraft] = useState<PortfolioData>(DEFAULT_PORTFOLIO_DATA);
  const [photoUrl, setPhotoUrl] = useState<string>(DEFAULT_PORTRAIT_SRC);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authReady && !isVerifiedOwner) {
      onNavigate('/admin/login');
    }
  }, [authReady, isVerifiedOwner, onNavigate]);

  const loadDraft = useCallback(async () => {
    if (!authReady || !isVerifiedOwner) return;
    setLoadingDraft(true);
    try {
      const loaded = await fetchDraftPortfolio();
      setDraft(loaded.data);
      setPhotoUrl(loaded.photoUrl);
      setLastUpdatedLabel(loaded.updatedAtLabel);
      setSelectedProjectIdx(0);
      setSelectedTimelineIdx(0);
      setDirty(false);
    } catch (error) {
      setStatusMsg({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Unable to load private draft.'
      });
    } finally {
      setLoadingDraft(false);
    }
  }, [authReady, isVerifiedOwner]);

  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  const safePreviewPhoto = useMemo(() => sanitizePhotoUrl(photoUrl), [photoUrl]);

  const updateDraft = (updater: (prev: PortfolioData) => PortfolioData) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setStatusMsg(null);
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    try {
      const compressed = await compressPortraitImage(file);
      setPhotoUrl(compressed);
      setDirty(true);
      setStatusMsg({ kind: 'ok', text: 'Portrait compressed and staged in draft.' });
    } catch (error) {
      setStatusMsg({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Failed to process image.'
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveDraft = async () => {
    if (!user || !isVerifiedOwner || saving || publishing) return;
    const validationErr = validatePortfolioPayload(draft, photoUrl);
    if (validationErr) {
      setStatusMsg({ kind: 'err', text: validationErr });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveDraftPortfolio(user.uid, draft, photoUrl);
      setDirty(false);
      setLastUpdatedLabel(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      setStatusMsg({
        kind: 'ok',
        text: 'Private draft saved. Public visitors on / still see the previous live version until you publish.'
      });
    } catch (error) {
      setStatusMsg({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Could not save draft.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!user || !isVerifiedOwner || saving || publishing) return;
    const validationErr = validatePortfolioPayload(draft, photoUrl);
    if (validationErr) {
      setStatusMsg({ kind: 'err', text: validationErr });
      return;
    }
    setPublishing(true);
    setStatusMsg(null);
    try {
      await publishPortfolio(user.uid, draft, photoUrl);
      setDirty(false);
      setLastUpdatedLabel(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      await onPublishedChange();
      setStatusMsg({
        kind: 'ok',
        text: 'Published live to /. All portfolio sections and portrait updates are now public.'
      });
    } catch (error) {
      setStatusMsg({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Publish failed.'
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleSignOut = async () => {
    await signOutOwner();
    onNavigate('/admin/login');
  };

  const addProject = () => {
    if (draft.projects.length >= 16) return;
    const nextIdx = draft.projects.length;
    updateDraft((d) => ({
      ...d,
      projects: [
        ...d.projects,
        {
          id: `project-${Date.now().toString(36)}`,
          meta: `${String(d.projects.length + 1).padStart(2, '0')} · NEW BUILD · 2026`,
          title: 'New Project',
          category: 'aiml',
          span: 'span-3',
          desc: 'Brief summary of architecture and measurable outcome.',
          stack: 'Python · TypeScript',
          link: 'https://github.com/mohan-rathod-git',
          highlights: ['Key engineering milestone']
        }
      ]
    }));
    setSelectedProjectIdx(nextIdx);
  };

  const deleteProject = (idx: number) => {
    updateDraft((d) => ({
      ...d,
      projects: d.projects.filter((_, i) => i !== idx)
    }));
    setSelectedProjectIdx((prev) => {
      if (idx < prev) return prev - 1;
      if (idx === prev) return Math.max(0, prev - 1);
      return prev;
    });
  };

  const moveProject = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.projects.length) return;
    updateDraft((d) => {
      const arr = [...d.projects];
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...d, projects: arr };
    });
    if (selectedProjectIdx === idx) setSelectedProjectIdx(target);
    else if (selectedProjectIdx === target) setSelectedProjectIdx(idx);
  };

  const addTimelineEntry = () => {
    if (draft.timeline.length >= 12) return;
    const nextIdx = draft.timeline.length;
    updateDraft((d) => ({
      ...d,
      timeline: [
        ...d.timeline,
        {
          date: '2026',
          node: '●',
          role: 'New Role / Degree',
          org: 'Institution / Organization · Location',
          desc: 'Summary of coursework, research, or measurable impact.'
        }
      ]
    }));
    setSelectedTimelineIdx(nextIdx);
  };

  const deleteTimelineEntry = (idx: number) => {
    updateDraft((d) => ({
      ...d,
      timeline: d.timeline.filter((_, i) => i !== idx)
    }));
    setSelectedTimelineIdx((prev) => {
      if (idx < prev) return prev - 1;
      if (idx === prev) return Math.max(0, prev - 1);
      return prev;
    });
  };

  const moveTimelineEntry = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.timeline.length) return;
    updateDraft((d) => {
      const arr = [...d.timeline];
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...d, timeline: arr };
    });
    if (selectedTimelineIdx === idx) setSelectedTimelineIdx(target);
    else if (selectedTimelineIdx === target) setSelectedTimelineIdx(idx);
  };

  if (!authReady || !isVerifiedOwner) {
    return (
      <div className="admin-shell flex items-center justify-center p-6 text-xs tracking-widest uppercase text-[var(--text-muted)]">
        VERIFYING OWNER SESSION...
      </div>
    );
  }

  const activeProject = draft.projects[selectedProjectIdx] ?? draft.projects[0] ?? null;
  const safeProjectIdx = activeProject ? Math.min(selectedProjectIdx, draft.projects.length - 1) : 0;

  const activeTimeline = draft.timeline[selectedTimelineIdx] ?? draft.timeline[0] ?? null;
  const safeTimelineIdx = activeTimeline ? Math.min(selectedTimelineIdx, draft.timeline.length - 1) : 0;

  const navItems: Array<{
    id: AdminTab;
    label: string;
    subtitle: string;
    count?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'profile',
      label: 'Profile & ID',
      subtitle: 'Hero, badge, photo',
      icon: <User className="w-4 h-4" />
    },
    {
      id: 'projects',
      label: 'Selected Work',
      subtitle: 'Add, edit, delete',
      count: draft.projects.length,
      icon: <FolderGit2 className="w-4 h-4" />
    },
    {
      id: 'about',
      label: 'About & Bio',
      subtitle: 'Narrative & details',
      count: draft.about.paragraphs.length,
      icon: <Briefcase className="w-4 h-4" />
    },
    {
      id: 'skills',
      label: 'Skills Matrix',
      subtitle: 'ML & full-stack bars',
      count: draft.about.mlSkills.length + draft.about.systemsSkills.length,
      icon: <Sliders className="w-4 h-4" />
    },
    {
      id: 'timeline',
      label: 'Timeline',
      subtitle: 'Education & roles',
      count: draft.timeline.length,
      icon: <Clock className="w-4 h-4" />
    },
    {
      id: 'contact',
      label: 'Contact & Résumé',
      subtitle: 'Links & print bio',
      icon: <Mail className="w-4 h-4" />
    }
  ];

  const skillTitleKey = skillsGroup === 'mlSkills' ? 'mlSkillsTitle' : 'systemsSkillsTitle';
  const currentSkills = draft.about[skillsGroup];

  return (
    <div className="admin-shell pb-20">
      {/* Sticky Top Studio Bar */}
      <header className="admin-header">
        <div className="mx-auto max-w-[1380px] px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span
              className="text-sm font-bold tracking-[0.08em] whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display, var(--font-mono))' }}
            >
              MOHAN<span className="text-[var(--accent)]">.</span>R / STUDIO
            </span>
            <span className="hidden md:inline-flex items-center gap-2 text-xs px-2.5 py-1 border border-dotted border-[var(--border-strong)] text-[var(--text-muted)]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dirty ? 'bg-[var(--accent)]' : 'bg-emerald-400'
                }`}
              />
              {dirty
                ? 'UNSAVED DRAFT EDITS'
                : lastUpdatedLabel
                  ? `SYNCED ${lastUpdatedLabel}`
                  : 'DRAFT READY'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>VIEW LIVE</span>
            </button>

            <button
              type="button"
              disabled={saving || publishing || loadingDraft}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? 'SAVING...' : 'SAVE DRAFT'}</span>
            </button>

            <button
              type="button"
              disabled={saving || publishing || loadingDraft}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold tracking-wider disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-fill, var(--accent))',
                color: 'var(--accent-fg, #0a0a0a)',
                border: '1px solid var(--accent-fill, var(--accent))'
              }}
            >
              <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{publishing ? 'PUBLISHING...' : 'PUBLISH LIVE'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center justify-center p-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 cursor-pointer"
            >
              {theme === 'light' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">SIGN OUT</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1380px] px-5 pt-7">
        {/* Status Banner */}
        {statusMsg && (
          <div
            role="status"
            className={`mb-6 px-4 py-3 border border-dotted text-xs flex items-center gap-2.5 leading-relaxed ${
              statusMsg.kind === 'err'
                ? 'border-red-500 text-red-400 bg-red-950/10'
                : 'border-[var(--accent)] text-[var(--accent)]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {loadingDraft ? (
          <div className="admin-panel p-14 text-center text-xs tracking-widest uppercase text-[var(--text-muted)]">
            LOADING PORTFOLIO STUDIO...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-7 items-start">
            {/* Left Sidebar Navigation */}
            <aside className="space-y-4 lg:sticky lg:top-20">
              <nav
                className="admin-panel p-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5"
                role="tablist"
                aria-label="Portfolio sections"
              >
                {navItems.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(item.id)}
                      className={`w-full text-left px-3.5 py-3 border border-dotted transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--text)]'
                          : 'border-transparent hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={active ? 'text-[var(--accent)]' : ''}>{item.icon}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold tracking-wide truncate">
                            {item.label}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate hidden lg:block">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      {typeof item.count === 'number' && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 border border-dotted shrink-0 ${
                            active
                              ? 'border-[var(--accent)] text-[var(--accent)]'
                              : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="admin-panel p-4 space-y-2 hidden lg:block">
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--text-muted)]">
                  OWNER SESSION
                </p>
                <p className="text-xs truncate">{user?.email || OWNER_EMAIL}</p>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  Edits stay private in draft until you click <strong>PUBLISH LIVE</strong>.
                </p>
              </div>
            </aside>

            {/* Right Spacious Editor Canvas */}
            <main className="min-w-0 space-y-6">
              {/* ===============================================================
                  SECTION 1: PROFILE, ID CARD, METRICS & PHOTO
                  =============================================================== */}
              {tab === 'profile' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dotted border-[var(--border-strong)] pb-4">
                    <div>
                      <h1 className="text-base font-bold tracking-wide">Profile, Hero &amp; ID Badge</h1>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Edit everything above the fold, your hanging magnetic ID card, and your portrait.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['hero', 'Hero Copy'],
                          ['badge', 'ID Badge'],
                          ['metrics', 'Metrics Strip'],
                          ['photo', 'Portrait Photo']
                        ] as const
                      ).map(([subId, subLabel]) => (
                        <button
                          key={subId}
                          type="button"
                          onClick={() => setProfileSubTab(subId)}
                          className={`px-3 py-1.5 text-xs border border-dotted cursor-pointer transition-colors ${
                            profileSubTab === subId
                              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] font-bold'
                              : 'border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {subLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {profileSubTab === 'hero' && (
                    <div className="admin-panel p-7 space-y-5 max-w-4xl">
                      <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                        HERO IDENTITY &amp; HEADLINE COPY
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="admin-label">Display Name (Letters Only)</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.profile.fullName}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, fullName: sanitizePersonName(e.target.value, 80) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Primary Role Headline</label>
                          <input
                            className="admin-input"
                            maxLength={140}
                            value={draft.profile.role}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, role: sanitizeHeadingOrLabel(e.target.value, 140) }
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <label className="admin-label">Hero Kicker (Degree &amp; Institution)</label>
                        <input
                          className="admin-input"
                          maxLength={160}
                          value={draft.profile.kicker}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              profile: { ...d.profile, kicker: sanitizeHeadingOrLabel(e.target.value, 160) }
                            }))
                          }
                        />
                      </div>

                      <div>
                        <label className="admin-label">Hero Tagline</label>
                        <textarea
                          className="admin-textarea"
                          rows={3}
                          maxLength={500}
                          value={draft.profile.tagline}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              profile: { ...d.profile, tagline: sanitizeProseText(e.target.value, 500) }
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="admin-label">Availability Badge</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.profile.availability}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: {
                                  ...d.profile,
                                  availability: sanitizeHeadingOrLabel(e.target.value, 80)
                                }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Location (Letters Only)</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.profile.location}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: {
                                  ...d.profile,
                                  location: sanitizeLocationText(e.target.value, 80)
                                }
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {profileSubTab === 'badge' && (
                    <div className="admin-panel p-7 space-y-5 max-w-4xl">
                      <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                        MAGNETIC ID CARD METADATA (FRONT &amp; BACK)
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="admin-label">Badge Role</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.profile.idRole}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, idRole: sanitizeHeadingOrLabel(e.target.value, 80) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">ID Code</label>
                          <input
                            className="admin-input"
                            maxLength={40}
                            value={draft.profile.idCode}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, idCode: sanitizeIdCode(e.target.value, 40) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Institution Name</label>
                          <input
                            className="admin-input"
                            maxLength={100}
                            value={draft.profile.institution}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: {
                                  ...d.profile,
                                  institution: sanitizeHeadingOrLabel(e.target.value, 100)
                                }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Degree Line</label>
                          <input
                            className="admin-input"
                            maxLength={100}
                            value={draft.profile.idDegree}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, idDegree: sanitizeHeadingOrLabel(e.target.value, 100) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Campus</label>
                          <input
                            className="admin-input"
                            maxLength={100}
                            value={draft.profile.idCampus}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, idCampus: sanitizeHeadingOrLabel(e.target.value, 100) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Validity</label>
                          <input
                            className="admin-input"
                            maxLength={60}
                            value={draft.profile.idValidity}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: { ...d.profile, idValidity: sanitizeDateRange(e.target.value, 60) }
                              }))
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label className="admin-label">Access Clearance</label>
                        <input
                          className="admin-input"
                          maxLength={60}
                          value={draft.profile.idAccess}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              profile: { ...d.profile, idAccess: sanitizeHeadingOrLabel(e.target.value, 60) }
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {profileSubTab === 'metrics' && (
                    <div className="admin-panel p-7 space-y-5 max-w-4xl">
                      <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                        4-COLUMN HERO METRIC STRIP
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {draft.profile.metrics.map((metric, idx) => (
                          <div key={idx} className="admin-subcard p-4 space-y-3">
                            <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)]">
                              METRIC #{idx + 1}
                            </span>
                            <input
                              className="admin-input"
                              maxLength={48}
                              placeholder="Label"
                              value={metric.label}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  const next = [...d.profile.metrics];
                                  next[idx] = { ...next[idx], label: sanitizeHeadingOrLabel(e.target.value, 48) };
                                  return { ...d, profile: { ...d.profile, metrics: next } };
                                })
                              }
                            />
                            <div className="flex items-center gap-3">
                              <input
                                className="admin-input"
                                maxLength={80}
                                placeholder="Value"
                                value={metric.value}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const next = [...d.profile.metrics];
                                    next[idx] = { ...next[idx], value: sanitizeHeadingOrLabel(e.target.value, 80) };
                                    return { ...d, profile: { ...d.profile, metrics: next } };
                                  })
                                }
                              />
                              <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={metric.accent}
                                  onChange={(e) =>
                                    updateDraft((d) => {
                                      const next = [...d.profile.metrics];
                                      next[idx] = { ...next[idx], accent: e.target.checked };
                                      return { ...d, profile: { ...d.profile, metrics: next } };
                                    })
                                  }
                                />
                                Accent
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {profileSubTab === 'photo' && (
                    <div className="admin-panel p-7 max-w-3xl">
                      <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-7 items-center">
                        <div className="admin-subcard p-4 flex flex-col items-center text-center">
                          <div className="w-[170px] aspect-[4/5] overflow-hidden border border-dotted border-[var(--border-strong)] mb-3">
                            <img
                              src={safePreviewPhoto}
                              alt="Draft portrait preview"
                              className="w-full h-full object-cover object-[center_14%]"
                            />
                          </div>
                          <p className="font-bold tracking-wider text-xs">{draft.profile.fullName}</p>
                          <p className="text-[10px] tracking-widest uppercase text-[var(--accent)] mt-0.5">
                            {draft.profile.idRole}
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div>
                            <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                              ID BADGE PORTRAIT PHOTO
                            </h2>
                            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                              Upload a JPG, PNG, or WebP portrait (automatically compressed for fast loading) or paste an HTTPS URL.
                            </p>
                          </div>

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handlePhotoFile}
                            className="hidden"
                          />

                          <div className="flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] hover:opacity-85 cursor-pointer"
                            >
                              <ImagePlus className="w-4 h-4" aria-hidden="true" />
                              <span>UPLOAD PHOTO</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPhotoUrl(DEFAULT_PORTRAIT_SRC);
                                setDirty(true);
                              }}
                              className="px-4 py-2.5 text-xs border border-dotted border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                            >
                              RESET DEFAULT
                            </button>
                          </div>

                          <div>
                            <label className="admin-label">Or HTTPS / Asset Photo URL</label>
                            <input
                              className="admin-input"
                              type="url"
                              maxLength={240}
                              value={photoUrl.startsWith('data:image/') ? '' : photoUrl}
                              placeholder={
                                photoUrl.startsWith('data:image/')
                                  ? 'Uploaded portrait staged (paste URL to replace)'
                                  : 'https://...'
                              }
                              onChange={(e) => {
                                setPhotoUrl(sanitizeUrlChars(e.target.value, 240));
                                setDirty(true);
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ===============================================================
                  SECTION 2: SELECTED WORK (MASTER-DETAIL PROJECT STUDIO)
                  =============================================================== */}
              {tab === 'projects' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dotted border-[var(--border-strong)] pb-4">
                    <div>
                      <h1 className="text-base font-bold tracking-wide">Selected Work &amp; Projects</h1>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Select a project on the left to edit, or add/delete projects (up to 16).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={draft.projects.length >= 16}
                      onClick={addProject}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border border-dotted border-[var(--accent)] text-[var(--accent)] hover:opacity-85 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>NEW PROJECT</span>
                    </button>
                  </div>

                  {/* Section Heading Compact Bar */}
                  <div className="admin-panel p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="admin-label">Section Kicker</label>
                      <input
                        className="admin-input"
                        maxLength={80}
                        value={draft.workSection.kicker}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            workSection: {
                              ...d.workSection,
                              kicker: sanitizeHeadingOrLabel(e.target.value, 80)
                            }
                          }))
                        }
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="admin-label">Section Heading</label>
                      <input
                        className="admin-input"
                        maxLength={140}
                        value={draft.workSection.title}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            workSection: {
                              ...d.workSection,
                              title: sanitizeHeadingOrLabel(e.target.value, 140)
                            }
                          }))
                        }
                      />
                    </div>
                  </div>

                  {/* Master-Detail Split */}
                  {draft.projects.length === 0 ? (
                    <div className="admin-panel p-10 text-center space-y-4">
                      <p className="text-xs text-[var(--text-muted)]">
                        No projects yet. Create your first project card to display in Selected Work.
                      </p>
                      <button
                        type="button"
                        onClick={addProject}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>ADD FIRST PROJECT</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-6 items-start">
                      {/* Project List */}
                      <div className="admin-panel p-3 space-y-2">
                        <div className="px-2 py-1 text-[10px] tracking-[0.14em] uppercase text-[var(--text-muted)]">
                          PROJECTS ({draft.projects.length}/16)
                        </div>
                        {draft.projects.map((proj, idx) => {
                          const selected = idx === safeProjectIdx;
                          return (
                            <div
                              key={proj.id + idx}
                              className={`border border-dotted p-3 transition-colors ${
                                selected
                                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)]'
                                  : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedProjectIdx(idx)}
                                  className="text-left flex-1 min-w-0 cursor-pointer"
                                >
                                  <div className="text-xs font-bold truncate">
                                    #{String(idx + 1).padStart(2, '0')} · {proj.title || 'Untitled'}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)] mt-1 flex items-center gap-2">
                                    <span className="uppercase">{proj.category === 'systems' ? 'Full-Stack' : 'AI/ML'}</span>
                                    <span>·</span>
                                    <span>{proj.span}</span>
                                  </div>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveProject(idx, -1)}
                                    aria-label="Move project up"
                                    className="p-1 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === draft.projects.length - 1}
                                    onClick={() => moveProject(idx, 1)}
                                    aria-label="Move project down"
                                    className="p-1 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteProject(idx)}
                                    aria-label={`Delete ${proj.title || 'project'}`}
                                    className="p-1 border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Focused Single-Project Editor */}
                      {activeProject && (
                        <div className="admin-panel p-7 space-y-6">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dotted border-[var(--border)] pb-4">
                            <div>
                              <span className="text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                                EDITING PROJECT #{String(safeProjectIdx + 1).padStart(2, '0')}
                              </span>
                              <h2 className="text-sm font-bold mt-0.5">
                                {activeProject.title || 'Untitled Project'}
                              </h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteProject(safeProjectIdx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-dotted border-red-500/60 text-red-400 hover:bg-red-950/20 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>DELETE PROJECT</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                              <label className="admin-label">Project Title</label>
                              <input
                                className="admin-input"
                                maxLength={120}
                                value={activeProject.title}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      title: sanitizeHeadingOrLabel(e.target.value, 120)
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className="admin-label">Meta Badge (e.g. 01 · VISION · 2026)</label>
                              <input
                                className="admin-input"
                                maxLength={96}
                                value={activeProject.meta}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      meta: sanitizeHeadingOrLabel(e.target.value, 96)
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className="admin-label">Category Filter</label>
                              <select
                                className="admin-select"
                                value={activeProject.category}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      category: e.target.value === 'systems' ? 'systems' : 'aiml'
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              >
                                <option value="aiml">AI / ML</option>
                                <option value="systems">Full-Stack / Systems</option>
                              </select>
                            </div>
                            <div>
                              <label className="admin-label">Bento Grid Width</label>
                              <select
                                className="admin-select"
                                value={activeProject.span}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    const val = e.target.value as ProjectSpan;
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      span: val === 'span-2' || val === 'span-4' ? val : 'span-3'
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              >
                                <option value="span-4">Wide (4/6 cols)</option>
                                <option value="span-3">Half (3/6 cols)</option>
                                <option value="span-2">Compact (2/6 cols)</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="admin-label">Project Description</label>
                            <textarea
                              className="admin-textarea"
                              rows={3}
                              maxLength={500}
                              value={activeProject.desc}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  const arr = [...d.projects];
                                  arr[safeProjectIdx] = {
                                    ...arr[safeProjectIdx],
                                    desc: sanitizeProseText(e.target.value, 500)
                                  };
                                  return { ...d, projects: arr };
                                })
                              }
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                              <label className="admin-label">Tech Stack (e.g. PyTorch · FastAPI)</label>
                              <input
                                className="admin-input"
                                maxLength={180}
                                value={activeProject.stack}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      stack: sanitizeTechText(e.target.value, 180)
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className="admin-label">GitHub / Live URL</label>
                              <input
                                className="admin-input"
                                type="url"
                                maxLength={240}
                                value={activeProject.link}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      link: sanitizeUrlChars(e.target.value, 240)
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <label className="admin-label mb-0">
                                Inspector Modal Highlights ({activeProject.highlights.length}/6)
                              </label>
                              <button
                                type="button"
                                disabled={activeProject.highlights.length >= 6}
                                onClick={() =>
                                  updateDraft((d) => {
                                    const arr = [...d.projects];
                                    arr[safeProjectIdx] = {
                                      ...arr[safeProjectIdx],
                                      highlights: [...arr[safeProjectIdx].highlights, 'New highlight']
                                    };
                                    return { ...d, projects: arr };
                                  })
                                }
                                className="text-xs text-[var(--accent)] disabled:opacity-40 cursor-pointer"
                              >
                                [ + ADD HIGHLIGHT ]
                              </button>
                            </div>
                            <div className="space-y-2.5">
                              {activeProject.highlights.map((hl, hIdx) => (
                                <div key={hIdx} className="flex items-center gap-2">
                                  <input
                                    className="admin-input"
                                    maxLength={300}
                                    value={hl}
                                    onChange={(e) =>
                                      updateDraft((d) => {
                                        const arr = [...d.projects];
                                        const nextHl = [...arr[safeProjectIdx].highlights];
                                        nextHl[hIdx] = sanitizeProseText(e.target.value, 300);
                                        arr[safeProjectIdx] = { ...arr[safeProjectIdx], highlights: nextHl };
                                        return { ...d, projects: arr };
                                      })
                                    }
                                  />
                                  <button
                                    type="button"
                                    aria-label="Remove highlight"
                                    onClick={() =>
                                      updateDraft((d) => {
                                        const arr = [...d.projects];
                                        arr[safeProjectIdx] = {
                                          ...arr[safeProjectIdx],
                                          highlights: arr[safeProjectIdx].highlights.filter(
                                            (_, i) => i !== hIdx
                                          )
                                        };
                                        return { ...d, projects: arr };
                                      })
                                    }
                                    className="p-2 border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ===============================================================
                  SECTION 3: ABOUT NARRATIVE & QUICK DETAILS
                  =============================================================== */}
              {tab === 'about' && (
                <div className="space-y-6 max-w-4xl">
                  <div className="border-b border-dotted border-[var(--border-strong)] pb-4">
                    <h1 className="text-base font-bold tracking-wide">About Narrative &amp; Quick Details</h1>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Edit your bio copy and the 4-row quick facts box.
                    </p>
                  </div>

                  <div className="admin-panel p-7 space-y-5">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      SECTION HEADING &amp; BIO PARAGRAPHS
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="admin-label">Section Kicker</label>
                        <input
                          className="admin-input"
                          maxLength={80}
                          value={draft.about.kicker}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              about: { ...d.about, kicker: sanitizeHeadingOrLabel(e.target.value, 80) }
                            }))
                          }
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="admin-label">Section Heading</label>
                        <input
                          className="admin-input"
                          maxLength={160}
                          value={draft.about.title}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              about: { ...d.about, title: sanitizeHeadingOrLabel(e.target.value, 160) }
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="admin-label">Section Subtitle</label>
                      <textarea
                        className="admin-textarea"
                        rows={2}
                        maxLength={400}
                        value={draft.about.subtitle}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            about: { ...d.about, subtitle: sanitizeProseText(e.target.value, 400) }
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <label className="admin-label mb-0">
                          Bio Paragraphs ({draft.about.paragraphs.length}/6)
                        </label>
                        <button
                          type="button"
                          disabled={draft.about.paragraphs.length >= 6}
                          onClick={() =>
                            updateDraft((d) => ({
                              ...d,
                              about: {
                                ...d.about,
                                paragraphs: [...d.about.paragraphs, 'New bio paragraph...']
                              }
                            }))
                          }
                          className="text-xs text-[var(--accent)] cursor-pointer disabled:opacity-40"
                        >
                          [ + PARAGRAPH ]
                        </button>
                      </div>
                      {draft.about.paragraphs.map((para, idx) => (
                        <div key={idx} className="flex gap-2.5 items-start">
                          <textarea
                            className="admin-textarea"
                            rows={3}
                            maxLength={1200}
                            value={para}
                            onChange={(e) =>
                              updateDraft((d) => {
                                const next = [...d.about.paragraphs];
                                next[idx] = sanitizeProseText(e.target.value, 1200, true);
                                return { ...d, about: { ...d.about, paragraphs: next } };
                              })
                            }
                          />
                          {draft.about.paragraphs.length > 1 && (
                            <button
                              type="button"
                              aria-label="Remove bio paragraph"
                              onClick={() =>
                                updateDraft((d) => ({
                                  ...d,
                                  about: {
                                    ...d.about,
                                    paragraphs: d.about.paragraphs.filter((_, i) => i !== idx)
                                  }
                                }))
                              }
                              className="p-2 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="admin-panel p-7 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                        QUICK FACTS / DETAILS ({draft.about.details.length}/6)
                      </h2>
                      <button
                        type="button"
                        disabled={draft.about.details.length >= 6}
                        onClick={() =>
                          updateDraft((d) => ({
                            ...d,
                            about: {
                              ...d.about,
                              details: [...d.about.details, { label: 'FOCUS', value: 'New Detail' }]
                            }
                          }))
                        }
                        className="text-xs text-[var(--accent)] cursor-pointer disabled:opacity-40"
                      >
                        [ + DETAIL ]
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {draft.about.details.map((item, idx) => (
                        <div key={idx} className="admin-subcard p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)]">
                              DETAIL #{String(idx + 1).padStart(2, '0')}
                            </span>
                            {draft.about.details.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove detail"
                                onClick={() =>
                                  updateDraft((d) => ({
                                    ...d,
                                    about: {
                                      ...d.about,
                                      details: d.about.details.filter((_, i) => i !== idx)
                                    }
                                  }))
                                }
                                className="text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <input
                            className="admin-input"
                            maxLength={48}
                            placeholder="Label (e.g. INSTITUTION)"
                            value={item.label}
                            onChange={(e) =>
                              updateDraft((d) => {
                                const next = [...d.about.details];
                                next[idx] = {
                                  ...next[idx],
                                  label: sanitizeHeadingOrLabel(e.target.value, 48)
                                };
                                return { ...d, about: { ...d.about, details: next } };
                              })
                            }
                          />
                          <input
                            className="admin-input"
                            maxLength={140}
                            placeholder="Value"
                            value={item.value}
                            onChange={(e) =>
                              updateDraft((d) => {
                                const next = [...d.about.details];
                                next[idx] = { ...next[idx], value: sanitizeProseText(e.target.value, 140) };
                                return { ...d, about: { ...d.about, details: next } };
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ===============================================================
                  SECTION 4: SKILLS MATRIX
                  =============================================================== */}
              {tab === 'skills' && (
                <div className="space-y-6 max-w-4xl">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dotted border-[var(--border-strong)] pb-4">
                    <div>
                      <h1 className="text-base font-bold tracking-wide">ASCII Dot-Bar Skills Matrix</h1>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Manage your ML &amp; Vision and Full-Stack &amp; Systems skill groups.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSkillsGroup('mlSkills')}
                        className={`px-3 py-1.5 text-xs border border-dotted cursor-pointer ${
                          skillsGroup === 'mlSkills'
                            ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] font-bold'
                            : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                        }`}
                      >
                        ML &amp; Vision ({draft.about.mlSkills.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkillsGroup('systemsSkills')}
                        className={`px-3 py-1.5 text-xs border border-dotted cursor-pointer ${
                          skillsGroup === 'systemsSkills'
                            ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] font-bold'
                            : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                        }`}
                      >
                        Full-Stack &amp; Systems ({draft.about.systemsSkills.length})
                      </button>
                    </div>
                  </div>

                  <div className="admin-panel p-7 space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="flex-1 min-w-[240px]">
                        <label className="admin-label">Group Heading</label>
                        <input
                          className="admin-input"
                          maxLength={80}
                          value={draft.about[skillTitleKey]}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              about: {
                                ...d.about,
                                [skillTitleKey]: sanitizeHeadingOrLabel(e.target.value, 80)
                              }
                            }))
                          }
                        />
                      </div>
                      <button
                        type="button"
                        disabled={currentSkills.length >= 12}
                        onClick={() =>
                          updateDraft((d) => ({
                            ...d,
                            about: {
                              ...d.about,
                              [skillsGroup]: [...d.about[skillsGroup], { name: 'New Skill', pct: 80 }]
                            }
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ADD SKILL</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {currentSkills.map((skill, idx) => {
                        const filled = Math.max(0, Math.min(10, Math.round(skill.pct / 10)));
                        const dots = `${'●'.repeat(filled)}${'○'.repeat(10 - filled)}`;
                        return (
                          <div
                            key={idx}
                            className="admin-subcard p-4 grid grid-cols-1 sm:grid-cols-[1fr_190px_auto] gap-3 items-center"
                          >
                            <input
                              className="admin-input"
                              maxLength={80}
                              value={skill.name}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  const arr = [...d.about[skillsGroup]];
                                  arr[idx] = { ...arr[idx], name: sanitizeTechText(e.target.value, 80) };
                                  return { ...d, about: { ...d.about, [skillsGroup]: arr } };
                                })
                              }
                            />
                            <div className="flex items-center gap-2.5">
                              <span className="text-xs text-[var(--accent)] tracking-tight whitespace-nowrap">
                                {dots}
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                className="admin-input w-[72px] text-center"
                                value={skill.pct}
                                onKeyDown={guardDigitsKeyDown}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.about[skillsGroup]];
                                    arr[idx] = {
                                      ...arr[idx],
                                      pct: sanitizePercentageInt(e.target.value)
                                    };
                                    return { ...d, about: { ...d.about, [skillsGroup]: arr } };
                                  })
                                }
                              />
                            </div>
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                type="button"
                                disabled={idx === 0}
                                aria-label="Move skill up"
                                onClick={() =>
                                  updateDraft((d) => {
                                    const arr = [...d.about[skillsGroup]];
                                    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                    return { ...d, about: { ...d.about, [skillsGroup]: arr } };
                                  })
                                }
                                className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === currentSkills.length - 1}
                                aria-label="Move skill down"
                                onClick={() =>
                                  updateDraft((d) => {
                                    const arr = [...d.about[skillsGroup]];
                                    [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                                    return { ...d, about: { ...d.about, [skillsGroup]: arr } };
                                  })
                                }
                                className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              {currentSkills.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Delete skill"
                                  onClick={() =>
                                    updateDraft((d) => ({
                                      ...d,
                                      about: {
                                        ...d.about,
                                        [skillsGroup]: d.about[skillsGroup].filter((_, i) => i !== idx)
                                      }
                                    }))
                                  }
                                  className="p-1.5 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ===============================================================
                  SECTION 5: EDUCATION & TIMELINE (MASTER-DETAIL)
                  =============================================================== */}
              {tab === 'timeline' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dotted border-[var(--border-strong)] pb-4">
                    <div>
                      <h1 className="text-base font-bold tracking-wide">Education &amp; Engineering Timeline</h1>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Select an entry to edit, reorder, or remove (up to 12 entries).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={draft.timeline.length >= 12}
                      onClick={addTimelineEntry}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border border-dotted border-[var(--accent)] text-[var(--accent)] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>ADD ENTRY</span>
                    </button>
                  </div>

                  <div className="admin-panel p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="admin-label">Section Kicker</label>
                      <input
                        className="admin-input"
                        maxLength={80}
                        value={draft.timelineSection.kicker}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            timelineSection: {
                              ...d.timelineSection,
                              kicker: sanitizeHeadingOrLabel(e.target.value, 80)
                            }
                          }))
                        }
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="admin-label">Section Heading</label>
                      <input
                        className="admin-input"
                        maxLength={140}
                        value={draft.timelineSection.title}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            timelineSection: {
                              ...d.timelineSection,
                              title: sanitizeHeadingOrLabel(e.target.value, 140)
                            }
                          }))
                        }
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="admin-label">Section Subtitle</label>
                      <input
                        className="admin-input"
                        maxLength={400}
                        value={draft.timelineSection.subtitle}
                        onChange={(e) =>
                          updateDraft((d) => ({
                            ...d,
                            timelineSection: {
                              ...d.timelineSection,
                              subtitle: sanitizeProseText(e.target.value, 400)
                            }
                          }))
                        }
                      />
                    </div>
                  </div>

                  {draft.timeline.length === 0 ? (
                    <div className="admin-panel p-10 text-center space-y-4">
                      <p className="text-xs text-[var(--text-muted)]">No timeline entries yet.</p>
                      <button
                        type="button"
                        onClick={addTimelineEntry}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>ADD FIRST ENTRY</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-6 items-start">
                      <div className="admin-panel p-3 space-y-2">
                        <div className="px-2 py-1 text-[10px] tracking-[0.14em] uppercase text-[var(--text-muted)]">
                          ENTRIES ({draft.timeline.length}/12)
                        </div>
                        {draft.timeline.map((item, idx) => {
                          const selected = idx === safeTimelineIdx;
                          return (
                            <div
                              key={idx}
                              className={`border border-dotted p-3 transition-colors ${
                                selected
                                  ? 'border-[var(--accent)] bg-[var(--surface-elevated)]'
                                  : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedTimelineIdx(idx)}
                                  className="text-left flex-1 min-w-0 cursor-pointer"
                                >
                                  <div className="text-xs font-bold truncate">
                                    {item.node} {item.role || 'Untitled Role'}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)] mt-1 truncate">
                                    {item.date} · {item.org}
                                  </div>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveTimelineEntry(idx, -1)}
                                    aria-label="Move entry up"
                                    className="p-1 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === draft.timeline.length - 1}
                                    onClick={() => moveTimelineEntry(idx, 1)}
                                    aria-label="Move entry down"
                                    className="p-1 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteTimelineEntry(idx)}
                                    aria-label="Delete timeline entry"
                                    className="p-1 border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {activeTimeline && (
                        <div className="admin-panel p-7 space-y-5">
                          <div className="flex items-center justify-between border-b border-dotted border-[var(--border)] pb-4">
                            <div>
                              <span className="text-[10px] tracking-[0.14em] uppercase text-[var(--accent)]">
                                EDITING ENTRY #{String(safeTimelineIdx + 1).padStart(2, '0')}
                              </span>
                              <h2 className="text-sm font-bold mt-0.5">{activeTimeline.role}</h2>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteTimelineEntry(safeTimelineIdx)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-dotted border-red-500/60 text-red-400 hover:bg-red-950/20 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>DELETE ENTRY</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                              <label className="admin-label">Date Range</label>
                              <input
                                className="admin-input"
                                maxLength={48}
                                value={activeTimeline.date}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.timeline];
                                    arr[safeTimelineIdx] = {
                                      ...arr[safeTimelineIdx],
                                      date: sanitizeDateRange(e.target.value, 48)
                                    };
                                    return { ...d, timeline: arr };
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className="admin-label">Timeline Marker</label>
                              <select
                                className="admin-select"
                                value={activeTimeline.node}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.timeline];
                                    arr[safeTimelineIdx] = { ...arr[safeTimelineIdx], node: e.target.value };
                                    return { ...d, timeline: arr };
                                  })
                                }
                              >
                                <option value="●">● Solid (Active / Primary)</option>
                                <option value="◎">◎ Target (Internship)</option>
                                <option value="○">○ Ring (Leadership)</option>
                                <option value="·">· Dot (Earlier)</option>
                              </select>
                            </div>
                            <div>
                              <label className="admin-label">Role / Degree Title</label>
                              <input
                                className="admin-input"
                                maxLength={120}
                                value={activeTimeline.role}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.timeline];
                                    arr[safeTimelineIdx] = {
                                      ...arr[safeTimelineIdx],
                                      role: sanitizeHeadingOrLabel(e.target.value, 120)
                                    };
                                    return { ...d, timeline: arr };
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className="admin-label">Organization / Institution</label>
                              <input
                                className="admin-input"
                                maxLength={140}
                                value={activeTimeline.org}
                                onChange={(e) =>
                                  updateDraft((d) => {
                                    const arr = [...d.timeline];
                                    arr[safeTimelineIdx] = {
                                      ...arr[safeTimelineIdx],
                                      org: sanitizeHeadingOrLabel(e.target.value, 140)
                                    };
                                    return { ...d, timeline: arr };
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div>
                            <label className="admin-label">Summary</label>
                            <textarea
                              className="admin-textarea"
                              rows={3}
                              maxLength={500}
                              value={activeTimeline.desc}
                              onChange={(e) =>
                                updateDraft((d) => {
                                  const arr = [...d.timeline];
                                  arr[safeTimelineIdx] = {
                                    ...arr[safeTimelineIdx],
                                    desc: sanitizeProseText(e.target.value, 500)
                                  };
                                  return { ...d, timeline: arr };
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ===============================================================
                  SECTION 6: CONTACT CHANNELS & A4 PRINT RÉSUMÉ
                  =============================================================== */}
              {tab === 'contact' && (
                <div className="space-y-6 max-w-4xl">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dotted border-[var(--border-strong)] pb-4">
                    <div>
                      <h1 className="text-base font-bold tracking-wide">Contact Channels &amp; Print Résumé</h1>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        Configure your public links, contact form inbox, and A4 résumé header.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setContactSubTab('channels')}
                        className={`px-3 py-1.5 text-xs border border-dotted cursor-pointer ${
                          contactSubTab === 'channels'
                            ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] font-bold'
                            : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                        }`}
                      >
                        Contact &amp; Socials
                      </button>
                      <button
                        type="button"
                        onClick={() => setContactSubTab('resume')}
                        className={`px-3 py-1.5 text-xs border border-dotted cursor-pointer ${
                          contactSubTab === 'resume'
                            ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] font-bold'
                            : 'border-[var(--border-strong)] text-[var(--text-muted)]'
                        }`}
                      >
                        A4 Print Résumé
                      </button>
                    </div>
                  </div>

                  {contactSubTab === 'channels' && (
                    <div className="admin-panel p-7 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="admin-label">Section Kicker</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.contact.kicker}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: { ...d.contact, kicker: sanitizeHeadingOrLabel(e.target.value, 80) }
                              }))
                            }
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="admin-label">Section Heading</label>
                          <input
                            className="admin-input"
                            maxLength={140}
                            value={draft.contact.title}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: { ...d.contact, title: sanitizeHeadingOrLabel(e.target.value, 140) }
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <label className="admin-label">Section Subtitle</label>
                        <textarea
                          className="admin-textarea"
                          rows={2}
                          maxLength={400}
                          value={draft.contact.subtitle}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              contact: { ...d.contact, subtitle: sanitizeProseText(e.target.value, 400) }
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="admin-label">Public Email &amp; Form Inbox</label>
                          <input
                            className="admin-input"
                            type="email"
                            maxLength={160}
                            value={draft.contact.email}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: { ...d.contact, email: sanitizeEmailChars(e.target.value, 160) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Optional Formspree ID Override</label>
                          <input
                            className="admin-input"
                            maxLength={80}
                            value={draft.contact.formspreeId}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: {
                                  ...d.contact,
                                  formspreeId: sanitizeFormspreeId(e.target.value, 80)
                                }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">GitHub URL</label>
                          <input
                            className="admin-input"
                            type="url"
                            maxLength={240}
                            value={draft.contact.githubUrl}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: { ...d.contact, githubUrl: sanitizeUrlChars(e.target.value, 240) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">LinkedIn URL</label>
                          <input
                            className="admin-input"
                            type="url"
                            maxLength={240}
                            value={draft.contact.linkedinUrl}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: {
                                  ...d.contact,
                                  linkedinUrl: sanitizeUrlChars(e.target.value, 240)
                                }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">YouTube URL</label>
                          <input
                            className="admin-input"
                            type="url"
                            maxLength={240}
                            value={draft.contact.youtubeUrl}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: { ...d.contact, youtubeUrl: sanitizeUrlChars(e.target.value, 240) }
                              }))
                            }
                          />
                        </div>
                        <div>
                          <label className="admin-label">Portfolio Canonical URL</label>
                          <input
                            className="admin-input"
                            type="url"
                            maxLength={240}
                            value={draft.contact.portfolioUrl}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                contact: {
                                  ...d.contact,
                                  portfolioUrl: sanitizeUrlChars(e.target.value, 240)
                                }
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {contactSubTab === 'resume' && (
                    <div className="admin-panel p-7 space-y-5">
                      <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                        A4 PRINT RÉSUMÉ EXPORT COPY
                      </h2>
                      <div>
                        <label className="admin-label">Résumé Header Tagline</label>
                        <input
                          className="admin-input"
                          maxLength={240}
                          value={draft.resume.tagline}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              resume: { ...d.resume, tagline: sanitizeProseText(e.target.value, 240) }
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Résumé Availability Line</label>
                        <input
                          className="admin-input"
                          maxLength={240}
                          value={draft.resume.availability}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              resume: { ...d.resume, availability: sanitizeProseText(e.target.value, 240) }
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Résumé Bio Summary</label>
                        <textarea
                          className="admin-textarea"
                          rows={5}
                          maxLength={1200}
                          value={draft.resume.bioSummary}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              resume: {
                                ...d.resume,
                                bioSummary: sanitizeProseText(e.target.value, 1200, true)
                              }
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
