import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { validatePortfolioPayload } from './inputSanitizers';
import {
  DEFAULT_PORTFOLIO_DATA,
  DEFAULT_PORTRAIT_SRC,
  normalizePortfolioData,
  sanitizePhotoUrl,
  type PortfolioData
} from '../types/portfolio';

export interface LoadedPortfolioState {
  data: PortfolioData;
  photoUrl: string;
  hasRemote: boolean;
  updatedAtLabel: string;
}

function formatUpdatedAt(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '';
  const maybeTs = raw as { toDate?: () => Date };
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  return '';
}

export async function fetchPublishedPortfolio(): Promise<LoadedPortfolioState> {
  const docPath = 'portfolio/published';
  const mediaPath = 'portfolio_media/published_portrait';
  try {
    const [pubSnap, mediaSnap] = await Promise.all([
      getDoc(doc(db, 'portfolio', 'published')),
      getDoc(doc(db, 'portfolio_media', 'published_portrait'))
    ]);

    const data = pubSnap.exists()
      ? normalizePortfolioData(pubSnap.data() as Partial<PortfolioData>)
      : DEFAULT_PORTFOLIO_DATA;
    const photoUrl = mediaSnap.exists()
      ? sanitizePhotoUrl(mediaSnap.data()?.photoUrl)
      : DEFAULT_PORTRAIT_SRC;

    return {
      data,
      photoUrl,
      hasRemote: pubSnap.exists(),
      updatedAtLabel: pubSnap.exists() ? formatUpdatedAt(pubSnap.data()?.updatedAt) : ''
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath + ' | ' + mediaPath);
  }
}

export async function fetchDraftPortfolio(): Promise<LoadedPortfolioState> {
  const draftPath = 'portfolio/draft';
  try {
    const [draftSnap, draftMediaSnap, pubSnap, pubMediaSnap] = await Promise.all([
      getDoc(doc(db, 'portfolio', 'draft')),
      getDoc(doc(db, 'portfolio_media', 'draft_portrait')),
      getDoc(doc(db, 'portfolio', 'published')),
      getDoc(doc(db, 'portfolio_media', 'published_portrait'))
    ]);

    const sourceSnap = draftSnap.exists() ? draftSnap : pubSnap;
    const mediaSnap = draftMediaSnap.exists() ? draftMediaSnap : pubMediaSnap;

    const data = sourceSnap.exists()
      ? normalizePortfolioData(sourceSnap.data() as Partial<PortfolioData>)
      : DEFAULT_PORTFOLIO_DATA;
    const photoUrl = mediaSnap.exists()
      ? sanitizePhotoUrl(mediaSnap.data()?.photoUrl)
      : DEFAULT_PORTRAIT_SRC;

    return {
      data,
      photoUrl,
      hasRemote: sourceSnap.exists(),
      updatedAtLabel: sourceSnap.exists() ? formatUpdatedAt(sourceSnap.data()?.updatedAt) : ''
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, draftPath);
  }
}

export async function saveDraftPortfolio(
  ownerUid: string,
  draftData: PortfolioData,
  draftPhotoUrl: string
): Promise<void> {
  const preCheck = validatePortfolioPayload(draftData, draftPhotoUrl);
  if (preCheck) {
    throw new Error(preCheck);
  }
  const cleanData = normalizePortfolioData(draftData);
  const cleanPhoto = sanitizePhotoUrl(draftPhotoUrl);
  const postCheck = validatePortfolioPayload(cleanData, cleanPhoto);
  if (postCheck) {
    throw new Error(postCheck);
  }

  const draftRef = doc(db, 'portfolio', 'draft');
  const mediaRef = doc(db, 'portfolio_media', 'draft_portrait');

  try {
    const [existingDraft, existingMedia] = await Promise.all([
      getDoc(draftRef),
      getDoc(mediaRef)
    ]);

    const batch = writeBatch(db);

    if (existingDraft.exists()) {
      batch.update(draftRef, {
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    } else {
      batch.set(draftRef, {
        ownerId: ownerUid,
        status: 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    }

    if (existingMedia.exists()) {
      batch.update(mediaRef, {
        photoUrl: cleanPhoto,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(mediaRef, {
        ownerId: ownerUid,
        kind: 'draft_portrait',
        photoUrl: cleanPhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portfolio/draft');
  }
}

export async function publishPortfolio(
  ownerUid: string,
  draftData: PortfolioData,
  draftPhotoUrl: string
): Promise<void> {
  const preCheck = validatePortfolioPayload(draftData, draftPhotoUrl);
  if (preCheck) {
    throw new Error(preCheck);
  }
  const cleanData = normalizePortfolioData(draftData);
  const cleanPhoto = sanitizePhotoUrl(draftPhotoUrl);
  const postCheck = validatePortfolioPayload(cleanData, cleanPhoto);
  if (postCheck) {
    throw new Error(postCheck);
  }

  const draftRef = doc(db, 'portfolio', 'draft');
  const pubRef = doc(db, 'portfolio', 'published');
  const draftMediaRef = doc(db, 'portfolio_media', 'draft_portrait');
  const pubMediaRef = doc(db, 'portfolio_media', 'published_portrait');

  try {
    const [exDraft, exPub, exDraftMedia, exPubMedia] = await Promise.all([
      getDoc(draftRef),
      getDoc(pubRef),
      getDoc(draftMediaRef),
      getDoc(pubMediaRef)
    ]);

    const batch = writeBatch(db);

    if (exDraft.exists()) {
      batch.update(draftRef, {
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    } else {
      batch.set(draftRef, {
        ownerId: ownerUid,
        status: 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    }

    if (exPub.exists()) {
      batch.update(pubRef, {
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    } else {
      batch.set(pubRef, {
        ownerId: ownerUid,
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...cleanData
      });
    }

    if (exDraftMedia.exists()) {
      batch.update(draftMediaRef, {
        photoUrl: cleanPhoto,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(draftMediaRef, {
        ownerId: ownerUid,
        kind: 'draft_portrait',
        photoUrl: cleanPhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    if (exPubMedia.exists()) {
      batch.update(pubMediaRef, {
        photoUrl: cleanPhoto,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(pubMediaRef, {
        ownerId: ownerUid,
        kind: 'published_portrait',
        photoUrl: cleanPhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portfolio/published');
  }
}

export async function compressPortraitImage(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP portrait image.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image file is too large (max 12 MB before compression).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    el.src = dataUrl;
  });

  const targetW = 420;
  const targetH = 500;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas compression unavailable in this browser.');
  }

  // Center-crop cover fit biased slightly upward toward face
  const srcRatio = img.width / img.height;
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) * 0.5;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) * 0.16;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  let quality = 0.84;
  let out = canvas.toDataURL('image/jpeg', quality);
  while (out.length > 220000 && quality > 0.45) {
    quality -= 0.1;
    out = canvas.toDataURL('image/jpeg', quality);
  }

  if (out.length > 255000) {
    throw new Error('Compressed portrait exceeds limit. Please try a simpler image.');
  }

  return out;
}
