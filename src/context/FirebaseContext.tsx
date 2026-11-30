import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BLUEPRINT_LIMITS,
  clampStr,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  ROOT_ADMIN_EMAIL,
  sanitizeId,
} from '../firebase';
import {
  saveBlogPostToFirestore,
  saveProductToFirestore,
  saveSiteConfigToFirestore,
  seedAllDefaultsToFirestore,
} from '../services/firestoreBackend';

export interface CloudInquiry {
  id: string;
  referenceCode: string;
  ownerUid: string;
  fullName: string;
  companyName?: string;
  businessEmail: string;
  phoneWhatsapp?: string;
  country: string;
  productName: string;
  productGrade?: string;
  quantityRequired: string;
  packagingRequirements?: string;
  privateLabelRequired?: boolean;
  shippingDestination?: string;
  additionalMessage?: string;
  status: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudQuotation {
  id: string;
  quoteNumber: string;
  buyerUid: string;
  buyerName: string;
  buyerCompany?: string;
  buyerEmail: string;
  currency: string;
  incoterms?: string;
  totalAmount: number;
  items?: Array<Record<string, unknown>>;
  notes?: string;
  validUntil?: string;
  status: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InquirySyncInput {
  referenceCode: string;
  fullName: string;
  companyName?: string;
  businessEmail: string;
  phoneWhatsapp?: string;
  country: string;
  productName: string;
  productGrade?: string;
  quantityRequired: string;
  packagingRequirements?: string;
  privateLabelRequired?: boolean;
  shippingDestination?: string;
  additionalMessage?: string;
}

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  adminChecking: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isRootAdmin: boolean;
  isFirebaseAdmin: boolean;
  myInquiries: CloudInquiry[];
  myQuotations: CloudQuotation[];
  signInWithGoogle: () => Promise<User | null>;
  signOutFirebase: () => Promise<void>;
  saveInquiryToFirestore: (input: InquirySyncInput, userOverride?: User | null) => Promise<void>;
  acceptQuotationInFirestore: (quotationId: string) => Promise<void>;
  syncCatalogToFirestore: (
    products: Array<{
      slug: string;
      name: string;
      categorySlug?: string;
      shortDescription?: string;
      moq?: string;
      origin?: string;
      primaryImage?: string;
      isPublished?: boolean;
      sortOrder?: number;
    }>,
    blogPosts: Array<{
      slug: string;
      title: string;
      excerpt?: string;
      authorName?: string;
      status?: string;
    }>,
    siteConfig: {
      siteName: string;
      announcementText?: string;
      contactEmail?: string;
      contactPhone?: string;
      whatsappNumber?: string;
      businessAddress?: string;
    }
  ) => Promise<{ productsSynced: number; postsSynced: number }>;
  syncSiteConfigToFirestore: (siteConfig: {
    siteName: string;
    announcementText?: string;
    contactEmail?: string;
    contactPhone?: string;
    whatsappNumber?: string;
    businessAddress?: string;
  }) => Promise<void>;
  listAllFirestoreInquiries: () => Promise<CloudInquiry[]>;
  listAllFirestoreQuotations: () => Promise<CloudQuotation[]>;
  updateInquiryStatusInFirestore: (inquiryId: string, status: string, additionalMessage?: string) => Promise<void>;
  issueQuotationInFirestore: (payload: {
    quoteNumber: string;
    buyerUid: string;
    buyerName: string;
    buyerCompany?: string;
    buyerEmail: string;
    currency: string;
    incoterms?: string;
    totalAmount: number;
    items?: Array<Record<string, unknown>>;
    notes?: string;
    validUntil?: string;
    status: 'Draft' | 'Sent';
  }) => Promise<void>;
  updateQuotationStatusInFirestore: (quotationId: string, status: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

async function syncSignedInUserProfile(currentUser: User): Promise<void> {
  if (!currentUser.emailVerified || !currentUser.email) return;

  const uid = sanitizeId(currentUser.uid, BLUEPRINT_LIMITS.idMax);
  const displayName = clampStr(
    currentUser.displayName || currentUser.email.split('@')[0] || 'Buyer',
    BLUEPRINT_LIMITS.displayNameMax
  );
  const email = clampStr(currentUser.email, BLUEPRINT_LIMITS.emailMax);

  const profileRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  const privateRef = doc(db, 'users', uid, 'private', 'contact');
  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/contact`);
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    return `Domain "${host}" is not authorized in Firebase Authentication. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, then try again.`;
  }
  if (code === 'auth/popup-blocked' || msg.includes('auth/popup-blocked')) {
    return 'Google sign-in popup was blocked by your browser. Allow popups for this site and tap Sign in with Google again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in window was closed before completing login. Please try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is disabled in Firebase Console. Enable the Google provider under Authentication → Sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Google Sign-In. Check your internet connection and retry.';
  }
  return msg || 'Google sign-in failed. Please try again.';
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [myInquiries, setMyInquiries] = useState<CloudInquiry[]>([]);
  const [myQuotations, setMyQuotations] = useState<CloudQuotation[]>([]);

  const isRootAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()
  );

  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code && code !== 'auth/no-auth-event') {
        setAuthError(formatFirebaseAuthError(err));
      }
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);

      if (nextUser && nextUser.emailVerified) {
        const rootMatch = nextUser.email?.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();

        if (rootMatch) {
          setIsFirebaseAdmin(true);
          setAdminChecking(false);
          setAuthReady(true);
        } else {
          setAdminChecking(true);
          setAuthReady(true);
          try {
            const adminSnap = await getDoc(doc(db, 'admins', sanitizeId(nextUser.uid)));
            setIsFirebaseAdmin(adminSnap.exists());
          } catch {
            setIsFirebaseAdmin(false);
          } finally {
            setAdminChecking(false);
          }
        }

        // Non-blocking profile sync & initial seed so login never stalls
        void syncSignedInUserProfile(nextUser).catch((err) => {
          console.error('Profile sync warning:', err);
        });

        if (rootMatch) {
          void seedAllDefaultsToFirestore(false).catch((seedErr) => {
            console.error('Initial Firestore seed warning:', seedErr);
          });
        }
      } else {
        setIsFirebaseAdmin(false);
        setAdminChecking(false);
        setAuthReady(true);
        setMyInquiries([]);
        setMyQuotations([]);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setMyInquiries([]);
      setMyQuotations([]);
      return;
    }

    const uid = sanitizeId(user.uid);
    const inqQuery = query(collection(db, 'inquiries'), where('ownerUid', '==', uid));
    const unsubInq = onSnapshot(
      inqQuery,
      (snapshot) => {
        const rows: CloudInquiry[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CloudInquiry, 'id'>),
        }));
        setMyInquiries(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'inquiries');
      }
    );

    const quoteQuery = query(collection(db, 'quotations'), where('buyerUid', '==', uid));
    const unsubQuote = onSnapshot(
      quoteQuery,
      (snapshot) => {
        const rows: CloudQuotation[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CloudQuotation, 'id'>),
        }));
        setMyQuotations(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'quotations');
      }
    );

    return () => {
      unsubInq();
      unsubQuote();
    };
  }, [authReady, user]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
      if (code === 'auth/popup-blocked' && isTopLevelWindow) {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      const friendly = formatFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  }, []);

  const signOutFirebase = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const saveInquiryToFirestore = useCallback(
    async (input: InquirySyncInput, userOverride?: User | null) => {
      const activeUser = userOverride || auth.currentUser || user;
      if (!activeUser || !activeUser.emailVerified) {
        throw new Error('Please sign in with Google to submit your inquiry.');
      }
      const uid = sanitizeId(activeUser.uid, BLUEPRINT_LIMITS.idMax);
      let refCode = sanitizeId(input.referenceCode, BLUEPRINT_LIMITS.referenceCodeMax);
      if (refCode.length < BLUEPRINT_LIMITS.referenceCodeMin) {
        refCode = `RAYA-${Date.now()}`;
      }

      const payload: Record<string, unknown> = {
        referenceCode: refCode,
        ownerUid: uid,
        fullName: clampStr(input.fullName, BLUEPRINT_LIMITS.fullNameMax) || 'Buyer',
        businessEmail:
          clampStr(input.businessEmail, BLUEPRINT_LIMITS.emailMax) ||
          clampStr(activeUser.email, BLUEPRINT_LIMITS.emailMax),
        country: clampStr(input.country, BLUEPRINT_LIMITS.countryMax) || 'Global',
        productName: clampStr(input.productName, BLUEPRINT_LIMITS.productNameMax) || 'Himalayan Pink Salt',
        quantityRequired: clampStr(input.quantityRequired, BLUEPRINT_LIMITS.quantityMax) || '1 FCL',
        status: 'New',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.companyName?.trim()) payload.companyName = clampStr(input.companyName, BLUEPRINT_LIMITS.companyNameMax);
      if (input.phoneWhatsapp?.trim()) payload.phoneWhatsapp = clampStr(input.phoneWhatsapp, BLUEPRINT_LIMITS.phoneMax);
      if (input.productGrade?.trim()) payload.productGrade = clampStr(input.productGrade, BLUEPRINT_LIMITS.productGradeMax);
      if (input.packagingRequirements?.trim()) {
        payload.packagingRequirements = clampStr(input.packagingRequirements, BLUEPRINT_LIMITS.packagingMax);
      }
      if (typeof input.privateLabelRequired === 'boolean') payload.privateLabelRequired = input.privateLabelRequired;
      if (input.shippingDestination?.trim()) {
        payload.shippingDestination = clampStr(input.shippingDestination, BLUEPRINT_LIMITS.destinationMax);
      }
      if (input.additionalMessage?.trim()) {
        payload.additionalMessage = clampStr(input.additionalMessage, BLUEPRINT_LIMITS.messageMax);
      }

      try {
        await setDoc(doc(db, 'inquiries', refCode), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `inquiries/${refCode}`);
      }
    },
    [user]
  );

  const acceptQuotationInFirestore = useCallback(
    async (quotationId: string) => {
      if (!user || !user.emailVerified) return;
      const safeId = sanitizeId(quotationId);
      try {
        await updateDoc(doc(db, 'quotations', safeId), {
          status: 'Accepted',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `quotations/${safeId}`);
      }
    },
    [user]
  );

  const syncCatalogToFirestore = useCallback(
    async (
      products: Array<{
        slug: string;
        name: string;
        categorySlug?: string;
        shortDescription?: string;
        moq?: string;
        origin?: string;
        primaryImage?: string;
        isPublished?: boolean;
        sortOrder?: number;
      }>,
      blogPosts: Array<{
        slug: string;
        title: string;
        excerpt?: string;
        authorName?: string;
        status?: string;
      }>,
      siteConfig: {
        siteName: string;
        announcementText?: string;
        contactEmail?: string;
        contactPhone?: string;
        whatsappNumber?: string;
        businessAddress?: string;
      }
    ) => {
      let productsSynced = 0;
      let postsSynced = 0;

      for (const p of products) {
        await saveProductToFirestore({
          slug: p.slug,
          name: p.name,
          categorySlug: p.categorySlug,
          shortDescription: p.shortDescription,
          moq: p.moq,
          origin: p.origin,
          primaryImage: p.primaryImage,
          isPublished: p.isPublished,
          sortOrder: p.sortOrder,
        });
        productsSynced += 1;
      }

      for (const post of blogPosts) {
        await saveBlogPostToFirestore({
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt,
          authorName: post.authorName,
          status: post.status === 'draft' || post.status === 'scheduled' ? post.status : 'published',
        });
        postsSynced += 1;
      }

      await saveSiteConfigToFirestore({
        site_name: siteConfig.siteName,
        announcement_text: siteConfig.announcementText || '',
        contact_email: siteConfig.contactEmail || '',
        contact_phone: siteConfig.contactPhone || '',
        whatsapp_number: siteConfig.whatsappNumber || '',
        business_address: siteConfig.businessAddress || '',
      });

      return { productsSynced, postsSynced };
    },
    []
  );

  const syncSiteConfigToFirestore = useCallback(
    async (siteConfig: {
      siteName: string;
      announcementText?: string;
      contactEmail?: string;
      contactPhone?: string;
      whatsappNumber?: string;
      businessAddress?: string;
    }) => {
      await saveSiteConfigToFirestore({
        site_name: siteConfig.siteName,
        announcement_text: siteConfig.announcementText || '',
        contact_email: siteConfig.contactEmail || '',
        contact_phone: siteConfig.contactPhone || '',
        whatsapp_number: siteConfig.whatsappNumber || '',
        business_address: siteConfig.businessAddress || '',
      });
    },
    []
  );

  const listAllFirestoreInquiries = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'inquiries'));
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CloudInquiry, 'id'>),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'inquiries');
    }
  }, []);

  const listAllFirestoreQuotations = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'quotations'));
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CloudQuotation, 'id'>),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'quotations');
    }
  }, []);

  const updateInquiryStatusInFirestore = useCallback(
    async (inquiryId: string, status: string, additionalMessage?: string) => {
      const safeId = sanitizeId(inquiryId);
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (typeof additionalMessage === 'string') {
        updatePayload.additionalMessage = clampStr(additionalMessage, BLUEPRINT_LIMITS.messageMax);
      }
      try {
        await updateDoc(doc(db, 'inquiries', safeId), updatePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `inquiries/${safeId}`);
      }
    },
    []
  );

  const issueQuotationInFirestore = useCallback(
    async (payload: {
      quoteNumber: string;
      buyerUid: string;
      buyerName: string;
      buyerCompany?: string;
      buyerEmail: string;
      currency: string;
      incoterms?: string;
      totalAmount: number;
      items?: Array<Record<string, unknown>>;
      notes?: string;
      validUntil?: string;
      status: 'Draft' | 'Sent';
    }) => {
      let quoteNumber = sanitizeId(payload.quoteNumber, BLUEPRINT_LIMITS.referenceCodeMax);
      if (quoteNumber.length < BLUEPRINT_LIMITS.referenceCodeMin) {
        quoteNumber = `QT-${Date.now()}`;
      }
      const docData: Record<string, unknown> = {
        quoteNumber,
        buyerUid: sanitizeId(payload.buyerUid || 'guest', BLUEPRINT_LIMITS.idMax),
        buyerName: clampStr(payload.buyerName, BLUEPRINT_LIMITS.fullNameMax) || 'Buyer',
        buyerEmail: clampStr(payload.buyerEmail, BLUEPRINT_LIMITS.emailMax),
        currency: clampStr(payload.currency, BLUEPRINT_LIMITS.currencyMax) || 'USD',
        totalAmount: Math.max(0, Number(payload.totalAmount) || 0),
        status: payload.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.buyerCompany?.trim()) {
        docData.buyerCompany = clampStr(payload.buyerCompany, BLUEPRINT_LIMITS.companyNameMax);
      }
      if (payload.incoterms?.trim()) {
        docData.incoterms = clampStr(payload.incoterms, BLUEPRINT_LIMITS.incotermsMax);
      }
      if (Array.isArray(payload.items)) {
        docData.items = payload.items.slice(0, 20);
      }
      if (payload.notes?.trim()) {
        docData.notes = clampStr(payload.notes, BLUEPRINT_LIMITS.notesMax);
      }
      if (payload.validUntil?.trim()) {
        docData.validUntil = clampStr(payload.validUntil, 40);
      }

      try {
        await setDoc(doc(db, 'quotations', quoteNumber), docData);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `quotations/${quoteNumber}`);
      }
    },
    []
  );

  const updateQuotationStatusInFirestore = useCallback(async (quotationId: string, status: string) => {
    const safeId = sanitizeId(quotationId);
    try {
      await updateDoc(doc(db, 'quotations', safeId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotations/${safeId}`);
    }
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        adminChecking,
        authError,
        clearAuthError,
        isRootAdmin,
        isFirebaseAdmin,
        myInquiries,
        myQuotations,
        signInWithGoogle,
        signOutFirebase,
        saveInquiryToFirestore,
        acceptQuotationInFirestore,
        syncCatalogToFirestore,
        syncSiteConfigToFirestore,
        listAllFirestoreInquiries,
        listAllFirestoreQuotations,
        updateInquiryStatusInFirestore,
        issueQuotationInFirestore,
        updateQuotationStatusInFirestore,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used within FirebaseProvider');
  return ctx;
}
