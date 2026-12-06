import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

interface AdminPrivacyShieldProps {
  children: React.ReactNode;
  suppressFocusBlur?: boolean;
}

type PrivacyReason = 'focus' | 'devtools' | 'capture' | null;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function isTopLevelDockedDevtoolsOpen(): boolean {
  try {
    if (window.self !== window.top) return false;
    if (window.innerWidth <= 640) return false;
    const widthDelta = window.outerWidth - window.innerWidth;
    const heightDelta = window.outerHeight - window.innerHeight;
    return widthDelta > 180 || heightDelta > 180;
  } catch {
    return false;
  }
}

export function AdminPrivacyShield({
  children,
  suppressFocusBlur = false
}: AdminPrivacyShieldProps) {
  const [reason, setReason] = useState<PrivacyReason>(() =>
    isTopLevelDockedDevtoolsOpen() ? 'devtools' : null
  );
  const captureTimerRef = useRef<number | null>(null);

  const triggerCaptureVeil = useCallback(() => {
    setReason('capture');
    if (captureTimerRef.current !== null) {
      window.clearTimeout(captureTimerRef.current);
    }
    captureTimerRef.current = window.setTimeout(() => {
      setReason((prev) => {
        if (prev !== 'capture') return prev;
        return isTopLevelDockedDevtoolsOpen() ? 'devtools' : null;
      });
      captureTimerRef.current = null;
    }, 1600);
  }, []);

  useEffect(() => {
    if (suppressFocusBlur && reason === 'focus') {
      setReason(isTopLevelDockedDevtoolsOpen() ? 'devtools' : null);
    }
  }, [suppressFocusBlur, reason]);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      const isInspectShortcut =
        key === 'f12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(key)) ||
        (ctrlOrMeta && ['u', 's', 'p'].includes(key)) ||
        (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key));

      const isScreenshotShortcut =
        key === 'printscreen' ||
        e.keyCode === 44 ||
        (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key));

      if (isInspectShortcut || isScreenshotShortcut) {
        e.preventDefault();
        e.stopPropagation();
        triggerCaptureVeil();
        if (isScreenshotShortcut) {
          navigator.clipboard?.writeText('')?.catch(() => {});
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
      if (key === 'printscreen' || e.keyCode === 44) {
        triggerCaptureVeil();
        navigator.clipboard?.writeText('')?.catch(() => {});
      }
    };

    const onWindowBlur = () => {
      if (!suppressFocusBlur) {
        setReason((prev) => (prev === 'capture' || prev === 'devtools' ? prev : 'focus'));
      }
    };

    const onWindowFocus = () => {
      setReason((prev) => {
        if (prev === 'focus') {
          return isTopLevelDockedDevtoolsOpen() ? 'devtools' : null;
        }
        return prev;
      });
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (!suppressFocusBlur) {
          setReason((prev) => (prev === 'capture' || prev === 'devtools' ? prev : 'focus'));
        }
      } else {
        setReason((prev) => {
          if (prev === 'focus') {
            return isTopLevelDockedDevtoolsOpen() ? 'devtools' : null;
          }
          return prev;
        });
      }
    };

    const checkDevtools = () => {
      const open = isTopLevelDockedDevtoolsOpen();
      setReason((prev) => {
        if (open) return 'devtools';
        if (prev === 'devtools') return null;
        return prev;
      });
    };

    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('copy', onCopyOrCut, true);
    window.addEventListener('cut', onCopyOrCut, true);
    window.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('resize', checkDevtools);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intervalId = window.setInterval(checkDevtools, 1000);

    return () => {
      if (captureTimerRef.current !== null) {
        window.clearTimeout(captureTimerRef.current);
      }
      window.clearInterval(intervalId);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('copy', onCopyOrCut, true);
      window.removeEventListener('cut', onCopyOrCut, true);
      window.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('resize', checkDevtools);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [suppressFocusBlur, triggerCaptureVeil]);

  const reasonText =
    reason === 'devtools'
      ? 'Close developer tools to continue.'
      : reason === 'capture'
        ? 'Inspect, print, and screen capture shortcuts are disabled.'
        : 'Window focus required to display protected view.';

  return (
    <div className={`admin-protected-root ${reason ? 'admin-screen-masked' : ''}`}>
      {children}

      {reason && (
        <div
          className="admin-privacy-curtain fixed inset-0 z-[9999] flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Screen Protected"
          style={{ backgroundColor: 'var(--bg, #0a0a0a)' }}
        >
          <div className="admin-panel max-w-[360px] w-full p-7 text-center space-y-3">
            <div className="mx-auto w-10 h-10 flex items-center justify-center border border-dotted border-[var(--border-strong)] text-[var(--accent)]">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold tracking-[0.08em] uppercase">Screen Protected</p>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">{reasonText}</p>
          </div>
        </div>
      )}
    </div>
  );
}
