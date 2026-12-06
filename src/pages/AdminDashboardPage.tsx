import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  LogOut,
  Moon,
  Plus,
  Rocket,
  Save,
  Sun,
  Trash2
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
  type PortfolioData
} from '../types/portfolio';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onPublishedChange: () => Promise<void>;
}

type AdminTab = 'profile' | 'projects' | 'about' | 'skills' | 'timeline' | 'contact';

export function AdminDashboardPage({
  onNavigate,
  theme,
  onToggleTheme,
  onPublishedChange
}: AdminDashboardPageProps) {
  const { authReady, user, isVerifiedOwner, signOutOwner } = useFirebase();

  const [tab, setTab] = useState<AdminTab>('profile');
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

  if (!authReady || !isVerifiedOwner) {
    return (
      <div className="admin-shell flex items-center justify-center p-6 text-xs tracking-widest uppercase text-[var(--text-muted)]">
        VERIFYING OWNER SESSION...
      </div>
    );
  }

  return (
    <div className="admin-shell pb-16">
      {/* Top Studio Header */}
      <header className="admin-header">
        <div className="mx-auto max-w-[1260px] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <span
              className="text-sm font-bold tracking-[0.08em] whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display, var(--font-mono))' }}
            >
              MOHAN<span className="text-[var(--accent)]">.</span>R / ADMIN
            </span>
            <span className="text-xs text-[var(--text-muted)] truncate hidden sm:inline">
              {user?.email || OWNER_EMAIL} ·{' '}
              <span className={dirty ? 'text-[var(--accent)]' : ''}>
                {dirty ? 'UNSAVED DRAFT EDITS' : lastUpdatedLabel ? `SYNCED ${lastUpdatedLabel}` : 'PRIVATE DRAFT'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>[ VIEW LIVE / ]</span>
            </button>

            <button
              type="button"
              disabled={saving || publishing || loadingDraft}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? '[ SAVING... ]' : '[ SAVE DRAFT ]'}</span>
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
              <span>{publishing ? '[ PUBLISHING... ]' : '[ PUBLISH LIVE ]'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 cursor-pointer"
            >
              {theme === 'light' ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>[ SIGN OUT ]</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1260px] px-5 pt-7">
        {/* Status notice */}
        {statusMsg && (
          <div
            role="status"
            className={`mb-5 p-3.5 border border-dotted text-xs leading-relaxed ${
              statusMsg.kind === 'err'
                ? 'border-red-500 text-red-400 bg-red-950/10'
                : 'border-[var(--accent)] text-[var(--accent)]'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Navigation Tabs */}
        <div
          className="flex flex-wrap gap-2 mb-6 border-b border-dotted border-[var(--border-strong)] pb-4"
          role="tablist"
          aria-label="Portfolio sections"
        >
          {(
            [
              ['profile', '01 PROFILE & ID'],
              ['projects', `02 SELECTED WORK (${draft.projects.length})`],
              ['about', '03 ABOUT & BIO'],
              ['skills', `04 SKILLS MATRIX (${draft.about.mlSkills.length + draft.about.systemsSkills.length})`],
              ['timeline', `05 EDUCATION & TIMELINE (${draft.timeline.length})`],
              ['contact', '06 CONTACT & RÉSUMÉ']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs tracking-[0.08em] uppercase border border-dotted whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === id
                  ? 'border-[var(--accent)] text-[var(--accent)] font-bold bg-[var(--surface)]'
                  : 'border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              [ {label} ]
            </button>
          ))}
        </div>

        {loadingDraft ? (
          <div className="admin-panel p-10 text-center text-xs tracking-widest uppercase text-[var(--text-muted)]">
            LOADING PRIVATE DRAFT FROM FIRESTORE...
          </div>
        ) : (
          <>
            {/* =================================================================
                TAB 1: PROFILE, HERO, METRICS & PORTRAIT PHOTO
                ================================================================= */}
            {tab === 'profile' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-6">
                  <div className="admin-panel p-6 space-y-4">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      HERO IDENTITY &amp; COPY
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        <label className="admin-label">Role Subtitle</label>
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
                      <label className="admin-label">Hero Kicker</label>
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
                      <label className="admin-label">Hero Bio / Tagline</label>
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="admin-label">Live Status Text</label>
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
                              profile: { ...d.profile, location: sanitizeLocationText(e.target.value, 80) }
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="admin-panel p-6 space-y-4">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      MAGNETIC ID CARD DETAILS (FRONT &amp; BACK)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                        <label className="admin-label">Institution Short</label>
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
                        <label className="admin-label">Back Degree</label>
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
                        <label className="admin-label">Back Campus</label>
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
                        <label className="admin-label">Validity &amp; Access</label>
                        <div className="grid grid-cols-2 gap-2">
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
                          <input
                            className="admin-input"
                            maxLength={60}
                            value={draft.profile.idAccess}
                            onChange={(e) =>
                              updateDraft((d) => ({
                                ...d,
                                profile: {
                                  ...d.profile,
                                  idAccess: sanitizeHeadingOrLabel(e.target.value, 60)
                                }
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="admin-panel p-6 space-y-4">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      4-COLUMN HERO METRIC STRIP
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {draft.profile.metrics.map((metric, idx) => (
                        <div key={idx} className="admin-subcard p-3 space-y-2">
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
                          <div className="flex items-center gap-2">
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
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] shrink-0 cursor-pointer">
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
                </div>

                {/* Portrait Photo Replacement & Live Card Preview */}
                <div className="lg:col-span-4 space-y-6">
                  <div className="admin-panel p-6 space-y-4">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      PORTRAIT PHOTO &amp; ID PREVIEW
                    </h2>

                    <div className="admin-subcard p-4 flex flex-col items-center text-center">
                      <div className="w-[190px] aspect-[4/5] overflow-hidden border border-dotted border-[var(--border-strong)] mb-3">
                        <img
                          src={safePreviewPhoto}
                          alt="Draft portrait preview"
                          className="w-full h-full object-cover object-[center_14%]"
                        />
                      </div>
                      <p className="font-bold tracking-wider text-sm">{draft.profile.fullName}</p>
                      <p className="text-[11px] tracking-widest uppercase text-[var(--accent)] mt-0.5">
                        {draft.profile.idRole}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] mt-2">
                        {draft.profile.institution} · {draft.profile.idCode}
                      </p>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoFile}
                      className="hidden"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] hover:opacity-85 whitespace-nowrap cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>[ UPLOAD PHOTO ]</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoUrl(DEFAULT_PORTRAIT_SRC);
                          setDirty(true);
                        }}
                        className="px-3 py-2.5 text-xs border border-dotted border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)] whitespace-nowrap cursor-pointer"
                      >
                        [ RESET ]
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
                            ? 'Uploaded compressed portrait staged (paste URL to replace)'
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

            {/* =================================================================
                TAB 2: SELECTED WORK & PROJECTS BENTO CRUD
                ================================================================= */}
            {tab === 'projects' && (
              <div className="space-y-4">
                <div className="admin-panel p-5 space-y-4">
                  <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                    SELECTED WORK SECTION HEADING
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Add, reorder, edit, or delete up to 16 Selected Work bento projects displayed on `/` and inspectable in the terminal.
                  </p>
                  <button
                    type="button"
                    disabled={draft.projects.length >= 16}
                    onClick={() =>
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
                            desc: 'Brief summary of architecture and outcome.',
                            stack: 'Python · TypeScript',
                            link: 'https://github.com/mohan-rathod-git',
                            highlights: ['Key engineering milestone']
                          }
                        ]
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>[ ADD PROJECT ]</span>
                  </button>
                </div>

                {draft.projects.map((proj, idx) => (
                  <div key={proj.id + idx} className="admin-panel p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dotted border-[var(--border)] pb-3">
                      <span className="text-xs font-bold text-[var(--accent)]">
                        #{String(idx + 1).padStart(2, '0')} · {proj.title || 'Untitled'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return { ...d, projects: arr };
                            })
                          }
                          aria-label="Move project up"
                          className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.projects.length - 1}
                          onClick={() =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                              return { ...d, projects: arr };
                            })
                          }
                          aria-label="Move project down"
                          className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((d) => ({
                              ...d,
                              projects: d.projects.filter((_, i) => i !== idx)
                            }))
                          }
                          aria-label="Remove project"
                          className="p-1.5 border border-dotted border-[var(--border-strong)] hover:border-red-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div>
                        <label className="admin-label">Title</label>
                        <input
                          className="admin-input"
                          maxLength={120}
                          value={proj.title}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              arr[idx] = { ...arr[idx], title: sanitizeHeadingOrLabel(e.target.value, 120) };
                              return { ...d, projects: arr };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Meta Line</label>
                        <input
                          className="admin-input"
                          maxLength={96}
                          value={proj.meta}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              arr[idx] = { ...arr[idx], meta: sanitizeHeadingOrLabel(e.target.value, 96) };
                              return { ...d, projects: arr };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Category</label>
                        <select
                          className="admin-select"
                          value={proj.category}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              arr[idx] = {
                                ...arr[idx],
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
                        <label className="admin-label">Bento Span</label>
                        <select
                          className="admin-select"
                          value={proj.span}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              const nextSpan =
                                e.target.value === 'span-2' || e.target.value === 'span-4'
                                  ? e.target.value
                                  : 'span-3';
                              arr[idx] = {
                                ...arr[idx],
                                span: nextSpan
                              };
                              return { ...d, projects: arr };
                            })
                          }
                        >
                          <option value="span-4">Wide (4 cols)</option>
                          <option value="span-3">Half (3 cols)</option>
                          <option value="span-2">Compact (2 cols)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="admin-label">Description</label>
                      <textarea
                        className="admin-textarea"
                        rows={2}
                        maxLength={500}
                        value={proj.desc}
                        onChange={(e) =>
                          updateDraft((d) => {
                            const arr = [...d.projects];
                            arr[idx] = { ...arr[idx], desc: sanitizeProseText(e.target.value, 500) };
                            return { ...d, projects: arr };
                          })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="admin-label">Tech Stack (dot separated)</label>
                        <input
                          className="admin-input"
                          maxLength={180}
                          value={proj.stack}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              arr[idx] = { ...arr[idx], stack: sanitizeTechText(e.target.value, 180) };
                              return { ...d, projects: arr };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Repository / Live URL</label>
                        <input
                          className="admin-input"
                          type="url"
                          maxLength={240}
                          value={proj.link}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.projects];
                              arr[idx] = { ...arr[idx], link: sanitizeUrlChars(e.target.value, 240) };
                              return { ...d, projects: arr };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="admin-label">Inspector Highlights (one per line, max 6)</label>
                      <textarea
                        className="admin-textarea"
                        rows={3}
                        maxLength={1800}
                        value={proj.highlights.join('\n')}
                        onChange={(e) =>
                          updateDraft((d) => {
                            const arr = [...d.projects];
                            arr[idx] = {
                              ...arr[idx],
                              highlights: e.target.value
                                .split('\n')
                                .slice(0, 6)
                                .map((line) => sanitizeProseText(line, 300))
                            };
                            return { ...d, projects: arr };
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* =================================================================
                TAB 3: ABOUT NARRATIVE & QUICK DETAILS
                ================================================================= */}
            {tab === 'about' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 admin-panel p-6 space-y-4">
                  <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                    ABOUT NARRATIVE &amp; HEADING
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="admin-label mb-0">Bio Paragraphs (max 6)</label>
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
                    <div className="space-y-2.5">
                      {draft.about.paragraphs.map((para, idx) => (
                        <div key={idx} className="flex gap-2 items-start">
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
                              className="p-2 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 admin-panel p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                      KEY QUICK DETAILS (MAX 6)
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
                  <div className="space-y-2.5">
                    {draft.about.details.map((item, idx) => (
                      <div key={idx} className="admin-subcard p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] tracking-widest uppercase text-[var(--text-muted)]">
                            DETAIL #{String(idx + 1).padStart(2, '0')}
                          </span>
                          {draft.about.details.length > 1 && (
                            <button
                              type="button"
                              aria-label="Remove detail item"
                              onClick={() =>
                                updateDraft((d) => ({
                                  ...d,
                                  about: {
                                    ...d.about,
                                    details: d.about.details.filter((_, i) => i !== idx)
                                  }
                                }))
                              }
                              className="p-1 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <input
                          className="admin-input"
                          maxLength={48}
                          value={item.label}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const next = [...d.about.details];
                              next[idx] = { ...next[idx], label: sanitizeHeadingOrLabel(e.target.value, 48) };
                              return { ...d, about: { ...d.about, details: next } };
                            })
                          }
                        />
                        <input
                          className="admin-input"
                          maxLength={140}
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

            {/* =================================================================
                TAB 4: DEDICATED SKILLS MATRIX EDITOR
                ================================================================= */}
            {tab === 'skills' && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-muted)]">
                  Rename skill tracks, reorder skills with Up/Down controls, add or delete up to 12 skills per track, and adjust proficiency percentages reflected on `/` and the print résumé.
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {(
                    [
                      {
                        field: 'mlSkills' as const,
                        titleField: 'mlSkillsTitle' as const,
                        label: 'TRACK 01 · PRIMARY DOMAIN'
                      },
                      {
                        field: 'systemsSkills' as const,
                        titleField: 'systemsSkillsTitle' as const,
                        label: 'TRACK 02 · SYSTEMS & STACK'
                      }
                    ] as const
                  ).map(({ field, titleField, label }) => (
                    <div key={field} className="admin-panel p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                          {label}
                        </h2>
                        <button
                          type="button"
                          disabled={draft.about[field].length >= 12}
                          onClick={() =>
                            updateDraft((d) => ({
                              ...d,
                              about: {
                                ...d.about,
                                [field]: [...d.about[field], { name: 'New Skill', pct: 80 }]
                              }
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          <span>[ ADD SKILL ]</span>
                        </button>
                      </div>

                      <div>
                        <label className="admin-label">Track Heading</label>
                        <input
                          className="admin-input"
                          maxLength={80}
                          value={draft.about[titleField]}
                          onChange={(e) =>
                            updateDraft((d) => ({
                              ...d,
                              about: {
                                ...d.about,
                                [titleField]: sanitizeHeadingOrLabel(e.target.value, 80)
                              }
                            }))
                          }
                        />
                      </div>

                      <div className="space-y-2.5 pt-1">
                        {draft.about[field].map((sk, idx) => {
                          const filledDots = Math.max(0, Math.min(10, Math.round(sk.pct / 10)));
                          const dotBar = '●'.repeat(filledDots) + '○'.repeat(10 - filledDots);
                          return (
                            <div key={idx} className="admin-subcard p-2.5 space-y-2">
                              <div className="flex items-center gap-2">
                                <input
                                  className="admin-input flex-1"
                                  maxLength={80}
                                  aria-label="Skill name"
                                  value={sk.name}
                                  onChange={(e) =>
                                    updateDraft((d) => {
                                      const next = [...d.about[field]];
                                      next[idx] = { ...next[idx], name: sanitizeTechText(e.target.value, 80) };
                                      return { ...d, about: { ...d.about, [field]: next } };
                                    })
                                  }
                                />
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  maxLength={3}
                                  aria-label="Skill proficiency percentage (0 to 100 digits only)"
                                  className="admin-input w-[76px] text-right tabular-nums"
                                  value={String(sk.pct)}
                                  onKeyDown={guardDigitsKeyDown}
                                  onChange={(e) =>
                                    updateDraft((d) => {
                                      const next = [...d.about[field]];
                                      next[idx] = {
                                        ...next[idx],
                                        pct: sanitizePercentageInt(e.target.value)
                                      };
                                      return { ...d, about: { ...d.about, [field]: next } };
                                    })
                                  }
                                />
                              </div>

                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-mono tracking-[0.12em] text-[var(--accent)] tabular-nums">
                                  {dotBar} {sk.pct}%
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    aria-label="Move skill up"
                                    onClick={() =>
                                      updateDraft((d) => {
                                        const arr = [...d.about[field]];
                                        [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                        return { ...d, about: { ...d.about, [field]: arr } };
                                      })
                                    }
                                    className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === draft.about[field].length - 1}
                                    aria-label="Move skill down"
                                    onClick={() =>
                                      updateDraft((d) => {
                                        const arr = [...d.about[field]];
                                        [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                                        return { ...d, about: { ...d.about, [field]: arr } };
                                      })
                                    }
                                    className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  {draft.about[field].length > 1 && (
                                    <button
                                      type="button"
                                      aria-label="Delete skill"
                                      onClick={() =>
                                        updateDraft((d) => ({
                                          ...d,
                                          about: {
                                            ...d.about,
                                            [field]: d.about[field].filter((_, i) => i !== idx)
                                          }
                                        }))
                                      }
                                      className="p-1.5 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* =================================================================
                TAB 5: EDUCATION & CHRONOLOGY TIMELINE
                ================================================================= */}
            {tab === 'timeline' && (
              <div className="space-y-4">
                <div className="admin-panel p-5 space-y-4">
                  <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                    EDUCATION &amp; TIMELINE SECTION HEADING
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                  </div>
                  <div>
                    <label className="admin-label">Section Subtitle</label>
                    <textarea
                      className="admin-textarea"
                      rows={2}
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

                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Add, reorder, edit, or remove up to 12 education, internship, and leadership entries displayed on `/` and print résumé.
                  </p>
                  <button
                    type="button"
                    disabled={draft.timeline.length >= 12}
                    onClick={() =>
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
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-dotted border-[var(--accent)] text-[var(--accent)] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>[ ADD ENTRY ]</span>
                  </button>
                </div>

                {draft.timeline.map((item, idx) => (
                  <div key={idx} className="admin-panel p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--accent)]">
                        ENTRY #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return { ...d, timeline: arr };
                            })
                          }
                          className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.timeline.length - 1}
                          onClick={() =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                              return { ...d, timeline: arr };
                            })
                          }
                          className="p-1.5 border border-dotted border-[var(--border-strong)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((d) => ({
                              ...d,
                              timeline: d.timeline.filter((_, i) => i !== idx)
                            }))
                          }
                          className="p-1.5 border border-dotted border-[var(--border-strong)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="admin-label">Date Range</label>
                        <input
                          className="admin-input"
                          maxLength={48}
                          value={item.date}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              arr[idx] = { ...arr[idx], date: sanitizeDateRange(e.target.value, 48) };
                              return { ...d, timeline: arr };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Node Glyph</label>
                        <select
                          className="admin-select"
                          value={item.node}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              const nextNode = ['●', '◎', '○', '·'].includes(e.target.value)
                                ? e.target.value
                                : '●';
                              arr[idx] = {
                                ...arr[idx],
                                node: nextNode
                              };
                              return { ...d, timeline: arr };
                            })
                          }
                        >
                          <option value="●">● Solid</option>
                          <option value="◎">◎ Target</option>
                          <option value="○">○ Ring</option>
                          <option value="·">· Dot</option>
                        </select>
                      </div>
                      <div>
                        <label className="admin-label">Role / Degree</label>
                        <input
                          className="admin-input"
                          maxLength={120}
                          value={item.role}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              arr[idx] = { ...arr[idx], role: sanitizeHeadingOrLabel(e.target.value, 120) };
                              return { ...d, timeline: arr };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="admin-label">Organization</label>
                        <input
                          className="admin-input"
                          maxLength={140}
                          value={item.org}
                          onChange={(e) =>
                            updateDraft((d) => {
                              const arr = [...d.timeline];
                              arr[idx] = { ...arr[idx], org: sanitizeHeadingOrLabel(e.target.value, 140) };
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
                        rows={2}
                        maxLength={500}
                        value={item.desc}
                        onChange={(e) =>
                          updateDraft((d) => {
                            const arr = [...d.timeline];
                            arr[idx] = { ...arr[idx], desc: sanitizeProseText(e.target.value, 500) };
                            return { ...d, timeline: arr };
                          })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* =================================================================
                TAB 5: CONTACT CHANNELS & PRINT RÉSUMÉ
                ================================================================= */}
            {tab === 'contact' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 admin-panel p-6 space-y-4">
                  <h2 className="text-xs tracking-[0.14em] uppercase text-[var(--accent)]">
                    CONTACT CHANNELS &amp; FORM ENDPOINT
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            contact: { ...d.contact, formspreeId: sanitizeFormspreeId(e.target.value, 80) }
                          }))
                        }
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Visitor messages send directly to your Public Email via FormSubmit unless you replace <span className="text-[var(--accent)]">YOUR_FORMSPREE_ID</span> with a custom Formspree ID.
                  </p>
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
                          contact: { ...d.contact, linkedinUrl: sanitizeUrlChars(e.target.value, 240) }
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            contact: { ...d.contact, portfolioUrl: sanitizeUrlChars(e.target.value, 240) }
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 admin-panel p-6 space-y-4">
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
                          resume: { ...d.resume, bioSummary: sanitizeProseText(e.target.value, 1200, true) }
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
