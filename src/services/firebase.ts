import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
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
  path: string | null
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client appears offline.');
    }
  }
}
void testConnection();

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  preferredLanguage: string;
  voiceAutoPlay: boolean;
  reducedMotion: boolean;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  languageCode: string;
  lastSummary: string;
  messageCount: number;
  updatedAtMs: number;
}

export interface MessageRecord {
  id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  languageCode: string;
  structuredPayload?: string;
  createdAtMs: number;
}

export interface SavedDraftRecord {
  id: string;
  userId: string;
  draftType: 'problem' | 'complaint';
  title: string;
  summary: string;
  location: string;
  authority: string;
  officialUrl: string;
  status: 'draft' | 'ready';
  updatedAtMs: number;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function mapAuthError(err: unknown): { code: string; message: string; isProviderDisabled: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  const codeMatch = raw.match(/\((auth\/[^)]+)\)/);
  const code = codeMatch ? codeMatch[1] : 'auth/unknown';

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      isProviderDisabled: true,
      message:
        'Email/Password sign-in is not yet enabled in this Firebase project. Use Google Sign-In below, or enable Email/Password under Firebase Console > Authentication > Sign-in method.',
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      isProviderDisabled: false,
      message: 'Sign-in window was closed before completion. Please try again.',
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      isProviderDisabled: false,
      message: 'Browser blocked the sign-in popup. Please allow popups for this site and retry.',
    };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return {
      code,
      isProviderDisabled: false,
      message: 'Incorrect email or password. Please verify your credentials or reset your password.',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      code,
      isProviderDisabled: false,
      message: 'An account with this email already exists. Switch to Sign In instead.',
    };
  }
  if (code === 'auth/weak-password') {
    return {
      code,
      isProviderDisabled: false,
      message: 'Please choose a stronger password (at least 6 characters).',
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      code,
      isProviderDisabled: false,
      message: 'Too many authentication attempts. Please wait briefly and try again.',
    };
  }
  return {
    code,
    isProviderDisabled: false,
    message: raw.replace(/^Firebase:\s*/i, ''),
  };
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(displayName: string, email: string, password: string): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 120) });
  }
  await sendEmailVerification(result.user);
  return result.user;
}

export async function resetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerification(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(
  user: User,
  fallbackLanguage = 'en'
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: String(d.uid ?? user.uid),
        displayName: String(d.displayName ?? user.displayName ?? 'Citizen'),
        email: String(d.email ?? user.email ?? ''),
        preferredLanguage: String(d.preferredLanguage ?? fallbackLanguage),
        voiceAutoPlay: Boolean(d.voiceAutoPlay ?? true),
        reducedMotion: Boolean(d.reducedMotion ?? false),
      };
    }

    const profile: UserProfileRecord = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Citizen').slice(0, 120),
      email: (user.email || 'citizen@kalam.local').slice(0, 254),
      preferredLanguage: fallbackLanguage.slice(0, 16),
      voiceAutoPlay: true,
      reducedMotion: false,
    };

    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  currentProfile: UserProfileRecord,
  patch: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredLanguage' | 'voiceAutoPlay' | 'reducedMotion'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: (patch.displayName ?? currentProfile.displayName).slice(0, 120),
      preferredLanguage: (patch.preferredLanguage ?? currentProfile.preferredLanguage).slice(0, 16),
      voiceAutoPlay: patch.voiceAutoPlay ?? currentProfile.voiceAutoPlay,
      reducedMotion: patch.reducedMotion ?? currentProfile.reducedMotion,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createConversation(
  userId: string,
  title: string,
  languageCode: string
): Promise<string> {
  const id = makeSafeDocId('conv');
  const path = `users/${userId}/conversations/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'conversations', id), {
      id,
      userId,
      title: title.slice(0, 200) || 'Citizen Inquiry',
      languageCode: languageCode.slice(0, 16),
      lastSummary: '',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationMeta(
  userId: string,
  conversationId: string,
  patch: { title: string; languageCode: string; lastSummary: string; messageCount: number }
): Promise<void> {
  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'conversations', conversationId), {
      title: patch.title.slice(0, 200),
      languageCode: patch.languageCode.slice(0, 16),
      lastSummary: patch.lastSummary.slice(0, 500),
      messageCount: Math.min(Math.max(0, patch.messageCount), 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversation(userId: string, conversationId: string): Promise<void> {
  const path = `users/${userId}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeConversations(
  userId: string,
  onData: (items: ConversationRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/conversations`;
  const q = query(
    collection(db, 'users', userId, 'conversations'),
    where('userId', '==', userId),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: ConversationRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? userId),
          title: String(data.title ?? 'Citizen Inquiry'),
          languageCode: String(data.languageCode ?? 'en'),
          lastSummary: String(data.lastSummary ?? ''),
          messageCount: Number(data.messageCount ?? 0),
          updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now(),
        };
      });
      onData(rows);
    },
    (err) => {
      onError(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function addMessage(
  userId: string,
  conversationId: string,
  msg: { role: 'user' | 'assistant'; text: string; languageCode: string; structuredPayload?: string }
): Promise<string> {
  const id = makeSafeDocId('msg');
  const path = `users/${userId}/conversations/${conversationId}/messages/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      userId,
      conversationId,
      role: msg.role,
      text: msg.text.slice(0, 15000) || ' ',
      languageCode: msg.languageCode.slice(0, 16),
      createdAt: serverTimestamp(),
    };
    if (msg.structuredPayload) {
      payload.structuredPayload = msg.structuredPayload.slice(0, 20000);
    }
    await setDoc(doc(db, 'users', userId, 'conversations', conversationId, 'messages', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeMessages(
  userId: string,
  conversationId: string,
  onData: (items: MessageRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'users', userId, 'conversations', conversationId, 'messages'),
    where('userId', '==', userId),
    where('conversationId', '==', conversationId),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: MessageRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? userId),
          conversationId: String(data.conversationId ?? conversationId),
          role: data.role === 'assistant' ? 'assistant' : 'user',
          text: String(data.text ?? ''),
          languageCode: String(data.languageCode ?? 'en'),
          structuredPayload: typeof data.structuredPayload === 'string' ? data.structuredPayload : undefined,
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
        };
      });
      onData(rows);
    },
    (err) => {
      onError(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveDraft(
  userId: string,
  draft: Omit<SavedDraftRecord, 'id' | 'userId' | 'updatedAtMs'>
): Promise<string> {
  const id = makeSafeDocId('draft');
  const path = `users/${userId}/drafts/${id}`;
  try {
    await setDoc(doc(db, 'users', userId, 'drafts', id), {
      id,
      userId,
      draftType: draft.draftType,
      title: draft.title.slice(0, 200) || 'Draft',
      summary: draft.summary.slice(0, 4000) || ' ',
      location: draft.location.slice(0, 300),
      authority: draft.authority.slice(0, 300),
      officialUrl: draft.officialUrl.slice(0, 500),
      status: draft.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDraft(userId: string, draftId: string): Promise<void> {
  const path = `users/${userId}/drafts/${draftId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'drafts', draftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeDrafts(
  userId: string,
  onData: (items: SavedDraftRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/drafts`;
  const q = query(
    collection(db, 'users', userId, 'drafts'),
    where('userId', '==', userId),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: SavedDraftRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          userId: String(data.userId ?? userId),
          draftType: data.draftType === 'complaint' ? 'complaint' : 'problem',
          title: String(data.title ?? 'Draft'),
          summary: String(data.summary ?? ''),
          location: String(data.location ?? ''),
          authority: String(data.authority ?? ''),
          officialUrl: String(data.officialUrl ?? ''),
          status: data.status === 'ready' ? 'ready' : 'draft',
          updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now(),
        };
      });
      onData(rows);
    },
    (err) => {
      onError(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}
