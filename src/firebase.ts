import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ROOT_ADMIN_EMAIL = 'rajalihassan59@gmail.com';
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  referenceCodeMin: 5,
  referenceCodeMax: 64,
  displayNameMax: 120,
  fullNameMax: 140,
  companyNameMax: 160,
  emailMax: 160,
  phoneMax: 40,
  countryMax: 100,
  productNameMax: 160,
  categorySlugMax: 80,
  categoryNameMax: 120,
  shortDescriptionMax: 600,
  fullDescriptionMax: 5000,
  moqMax: 120,
  originMax: 160,
  primaryImageMax: 250000,
  imageUrlMax: 120000,
  categoryImageUrlMax: 250000,
  fileUrlMax: 500,
  skuMax: 60,
  subcategoryMax: 100,
  seoKeywordsMax: 300,
  textureMax: 500,
  ingredientsMax: 700,
  wholesaleMax: 1200,
  storageMax: 600,
  shelfLifeMax: 240,
  qaDocMax: 800,
  productGradeMax: 120,
  quantityMax: 120,
  packagingMax: 240,
  destinationMax: 160,
  messageMax: 2000,
  titleMax: 200,
  excerptMax: 600,
  blogContentMax: 20000,
  authorNameMax: 100,
  seoTitleMax: 160,
  seoDescMax: 400,
  siteNameMax: 120,
  announcementMax: 300,
  contactPhoneMax: 60,
  addressMax: 500,
  analyticsMax: 60,
  statMax: 30,
  currencyMax: 10,
  incotermsMax: 80,
  notesMax: 1000,
} as const;

export function sanitizeId(raw: string, maxLen: number = BLUEPRINT_LIMITS.idMax): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const trimmed = cleaned.slice(0, maxLen);
  return trimmed.length >= 2 ? trimmed : `${trimmed || 'id'}-doc`.slice(0, maxLen);
}

export function clampStr(raw: string | undefined | null, maxLen: number): string {
  return (raw ?? '').trim().slice(0, maxLen);
}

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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export { firebaseConfig };
