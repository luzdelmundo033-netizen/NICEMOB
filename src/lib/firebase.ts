import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
  setDoc,
  updateDoc,
  orderBy,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppListing, AppStatsRecord, ReportReason, ReviewItem } from '../types';
import { generateSafeId } from './format';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function fetchRemoteApps(): Promise<AppListing[]> {
  const path = 'apps';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        kind: data.kind === 'app' ? 'app' : 'game',
        category: String(data.category || 'Acción'),
        company: String(data.company || 'Estudio Independiente'),
        originalVersion: String(data.originalVersion || 'v1.0.0'),
        sizeLabel: String(data.sizeLabel || '0 MB'),
        sizeBytesMB: Number(data.sizeBytesMB || 0),
        apkFileName: String(data.apkFileName || ''),
        apkSizeBytes: Number(data.apkSizeBytes || 0),
        baseDownloads: Number(data.baseDownloads || 0),
        baseReviews: Number(data.baseReviews || 0),
        baseRating: Number(data.baseRating || 4.5),
        ageRating: String(data.ageRating || 'Todos'),
        summary: String(data.summary || ''),
        description: String(data.description || ''),
        downloadUrl: String(data.downloadUrl || ''),
        iconUrl: String(data.iconUrl || ''),
        iconBg: String(data.iconBg || '#0B63F6'),
        screenshots: Array.isArray(data.screenshots)
          ? data.screenshots.map((s) => String(s)).slice(0, 6)
          : [],
        isCustom: Boolean(data.isCustom),
        deleted: Boolean(data.deleted),
        createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRemoteStats(): Promise<Record<string, AppStatsRecord>> {
  const path = 'appStats';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    const map: Record<string, AppStatsRecord> = {};
    for (const d of snap.docs) {
      const data = d.data();
      const appId = String(data.appId || d.id);
      map[appId] = {
        appId,
        extraDownloads: Number(data.extraDownloads || 0),
        extraReviews: Number(data.extraReviews || 0),
        extraRatingSum: Number(data.extraRatingSum || 0),
      };
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReviewsForApp(appId: string): Promise<ReviewItem[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('appId', '==', appId),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        appId: String(data.appId),
        authorName: String(data.authorName || 'Usuario'),
        rating: Number(data.rating || 5),
        comment: String(data.comment || ''),
        reportCount: Number(data.reportCount || 0),
        reported: Boolean(data.reported),
        createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        isLive: true,
      };
    });
  } catch (err) {
    // Fallback without orderBy if composite index is still building
    try {
      const qFallback = query(collection(db, path), where('appId', '==', appId), limit(100));
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            appId: String(data.appId),
            authorName: String(data.authorName || 'Usuario'),
            rating: Number(data.rating || 5),
            comment: String(data.comment || ''),
            reportCount: Number(data.reportCount || 0),
            reported: Boolean(data.reported),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            isLive: true,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
}

export async function fetchReportedReviews(): Promise<ReviewItem[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('reported', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          appId: String(data.appId),
          authorName: String(data.authorName || 'Usuario'),
          rating: Number(data.rating || 5),
          comment: String(data.comment || ''),
          reportCount: Number(data.reportCount || 1),
          reported: Boolean(data.reported),
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          isLive: true,
        };
      })
      .sort((a, b) => b.reportCount - a.reportCount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function incrementAppDownload(appId: string): Promise<void> {
  const path = `appStats/${appId}`;
  try {
    const ref = doc(db, 'appStats', appId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        appId,
        extraDownloads: 1,
        extraReviews: 0,
        extraRatingSum: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        extraDownloads: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitAppReview(params: {
  appId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<ReviewItem> {
  const reviewId = generateSafeId('rev');
  const clampedRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const cleanAuthor = params.authorName.trim().slice(0, 60) || 'Usuario NICEMOB';
  const cleanComment = params.comment.trim().slice(0, 800);
  const path = `reviews/${reviewId}`;

  try {
    const statsRef = doc(db, 'appStats', params.appId);
    const statsSnap = await getDoc(statsRef);
    const batch = writeBatch(db);
    const reviewRef = doc(db, 'reviews', reviewId);

    batch.set(reviewRef, {
      appId: params.appId,
      authorName: cleanAuthor,
      rating: clampedRating,
      comment: cleanComment,
      reportCount: 0,
      reported: false,
      createdAt: serverTimestamp(),
    });

    if (!statsSnap.exists()) {
      batch.set(statsRef, {
        appId: params.appId,
        extraDownloads: 0,
        extraReviews: 1,
        extraRatingSum: clampedRating,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(statsRef, {
        extraReviews: increment(1),
        extraRatingSum: increment(clampedRating),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      id: reviewId,
      appId: params.appId,
      authorName: cleanAuthor,
      rating: clampedRating,
      comment: cleanComment,
      reportCount: 0,
      reported: false,
      createdAtMs: Date.now(),
      isLive: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reportReview(params: {
  reviewId: string;
  appId: string;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const reportId = generateSafeId('rep');
  const path = `reports/${reportId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reports', reportId), {
      reviewId: params.reviewId,
      appId: params.appId,
      reason: params.reason,
      details: params.details.trim().slice(0, 300),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reviews', params.reviewId), {
      reportCount: increment(1),
      reported: true,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAppWithPassword(
  appData: Omit<AppListing, 'createdAtMs' | 'updatedAtMs'>,
  publisherToken: string,
  isUpdate: boolean,
): Promise<void> {
  const appId = appData.id;
  const path = `apps/${appId}`;
  try {
    const appRef = doc(db, 'apps', appId);
    const proofRef = doc(db, 'publishProofs', appId);
    const existingSnap = await getDoc(appRef);
    const batch = writeBatch(db);

    batch.set(proofRef, {
      token: publisherToken,
      action: isUpdate ? 'update' : 'publish',
      targetId: appId,
      createdAt: serverTimestamp(),
    });

    const payload = {
      id: appId,
      name: appData.name.trim().slice(0, 80),
      kind: appData.kind,
      category: appData.category.trim().slice(0, 40),
      company: appData.company.trim().slice(0, 80),
      originalVersion: appData.originalVersion.trim().slice(0, 32),
      sizeLabel: appData.sizeLabel.trim().slice(0, 24),
      sizeBytesMB: Math.min(104857600, Math.max(0, Number(appData.sizeBytesMB) || 0)),
      apkFileName: (appData.apkFileName || '').trim().slice(0, 180),
      apkSizeBytes: Math.min(109951162777600, Math.max(0, Math.round(appData.apkSizeBytes || 0))),
      baseDownloads: Math.min(10000000000, Math.max(0, Math.round(appData.baseDownloads || 0))),
      baseReviews: Math.min(500000000, Math.max(0, Math.round(appData.baseReviews || 0))),
      baseRating: Math.min(5, Math.max(1, Number(appData.baseRating) || 4.5)),
      ageRating: appData.ageRating.trim().slice(0, 20) || 'Todos',
      summary: appData.summary.trim().slice(0, 180),
      description: appData.description.trim().slice(0, 2500),
      downloadUrl: appData.downloadUrl.trim().slice(0, 1000),
      iconUrl: appData.iconUrl.slice(0, 65000),
      iconBg: appData.iconBg.slice(0, 40) || '#0B63F6',
      screenshots: appData.screenshots.slice(0, 6).map((s) => s.slice(0, 120000)),
      isCustom: appData.isCustom,
      deleted: appData.deleted,
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      batch.set(appRef, {
        ...payload,
        createdAt: existingData.createdAt || serverTimestamp(),
      });
    } else {
      batch.set(appRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAppWithPassword(
  appItem: AppListing,
  publisherToken: string,
): Promise<void> {
  const path = `apps/${appItem.id}`;
  try {
    const batch = writeBatch(db);
    const proofRef = doc(db, 'publishProofs', appItem.id);
    const appRef = doc(db, 'apps', appItem.id);

    batch.set(proofRef, {
      token: publisherToken,
      action: 'delete',
      targetId: appItem.id,
      createdAt: serverTimestamp(),
    });

    if (appItem.isCustom) {
      batch.delete(appRef);
    } else {
      const existingSnap = await getDoc(appRef);
      batch.set(appRef, {
        id: appItem.id,
        name: appItem.name.slice(0, 80),
        kind: appItem.kind,
        category: appItem.category.slice(0, 40),
        company: appItem.company.slice(0, 80),
        originalVersion: appItem.originalVersion.slice(0, 32),
        sizeLabel: appItem.sizeLabel.slice(0, 24),
        sizeBytesMB: Math.min(104857600, Math.max(0, appItem.sizeBytesMB)),
        apkFileName: (appItem.apkFileName || '').slice(0, 180),
        apkSizeBytes: Math.min(109951162777600, Math.max(0, appItem.apkSizeBytes || 0)),
        baseDownloads: appItem.baseDownloads,
        baseReviews: appItem.baseReviews,
        baseRating: appItem.baseRating,
        ageRating: appItem.ageRating.slice(0, 20),
        summary: appItem.summary.slice(0, 180),
        description: appItem.description.slice(0, 2500),
        downloadUrl: appItem.downloadUrl.slice(0, 1000),
        iconUrl: appItem.iconUrl.slice(0, 65000),
        iconBg: appItem.iconBg.slice(0, 40),
        screenshots: appItem.screenshots.slice(0, 6),
        isCustom: false,
        deleted: true,
        createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function dismissReviewReport(reviewId: string, publisherToken: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'publishProofs', reviewId), {
      token: publisherToken,
      action: 'moderate',
      targetId: reviewId,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reviews', reviewId), {
      reportCount: 0,
      reported: false,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewWithPassword(
  reviewId: string,
  publisherToken: string,
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'publishProofs', reviewId), {
      token: publisherToken,
      action: 'delete',
      targetId: reviewId,
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'reviews', reviewId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
