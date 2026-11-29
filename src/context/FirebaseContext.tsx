import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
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
  isRootAdmin: boolean;
  isFirebaseAdmin: boolean;
  myInquiries: CloudInquiry[];
  myQuotations: CloudQuotation[];
  signInWithGoogle: () => Promise<User | null>;
  signOutFirebase: () => Promise<void>;
  saveInquiryToFirestore: (input: InquirySyncInput) => Promise<void>;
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
    }
  ) => Promise<{ productsSynced: number; postsSynced: number }>;
  listAllFirestoreInquiries: () => Promise<CloudInquiry[]>;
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
    status: 'Draft' | 'Sent';
  }) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

async function syncSignedInUserProfile(currentUser: User): Promise<void> {
  if (!currentUser.emailVerified || !currentUser.email) return;

  const uid = sanitizeId(currentUser.uid, BLUEPRINT_LIMITS.idMax);
  const displayName = clampStr(currentUser.displayName || currentUser.email.split('@')[0] || 'Buyer', BLUEPRINT_LIMITS.displayNameMax);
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

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [myInquiries, setMyInquiries] = useState<CloudInquiry[]>([]);
  const [myQuotations, setMyQuotations] = useState<CloudQuotation[]>([]);

  const isRootAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.emailVerified) {
        try {
          await syncSignedInUserProfile(nextUser);
        } catch (err) {
          console.error('Profile sync warning:', err);
        }

        if (nextUser.email?.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()) {
          setIsFirebaseAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', sanitizeId(nextUser.uid)));
            setIsFirebaseAdmin(adminSnap.exists());
          } catch {
            setIsFirebaseAdmin(false);
          }
        }
      } else {
        setIsFirebaseAdmin(false);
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

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  }, []);

  const signOutFirebase = useCallback(async () => {
    await signOut(auth);
  }, []);

  const saveInquiryToFirestore = useCallback(
    async (input: InquirySyncInput) => {
      if (!user || !user.emailVerified) return;
      const uid = sanitizeId(user.uid, BLUEPRINT_LIMITS.idMax);
      let refCode = sanitizeId(input.referenceCode, BLUEPRINT_LIMITS.referenceCodeMax);
      if (refCode.length < BLUEPRINT_LIMITS.referenceCodeMin) {
        refCode = `RAYA-${Date.now()}`;
      }

      const payload: Record<string, unknown> = {
        referenceCode: refCode,
        ownerUid: uid,
        fullName: clampStr(input.fullName, BLUEPRINT_LIMITS.fullNameMax) || 'Buyer',
        businessEmail: clampStr(input.businessEmail, BLUEPRINT_LIMITS.emailMax) || clampStr(user.email, BLUEPRINT_LIMITS.emailMax),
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
      if (input.packagingRequirements?.trim()) payload.packagingRequirements = clampStr(input.packagingRequirements, BLUEPRINT_LIMITS.packagingMax);
      if (typeof input.privateLabelRequired === 'boolean') payload.privateLabelRequired = input.privateLabelRequired;
      if (input.shippingDestination?.trim()) payload.shippingDestination = clampStr(input.shippingDestination, BLUEPRINT_LIMITS.destinationMax);
      if (input.additionalMessage?.trim()) payload.additionalMessage = clampStr(input.additionalMessage, BLUEPRINT_LIMITS.messageMax);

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
      }
    ) => {
      let productsSynced = 0;
      let postsSynced = 0;

      for (const p of products) {
        let slug = sanitizeId(p.slug, BLUEPRINT_LIMITS.idMax);
        if (slug.length < 2) slug = `p-${slug}`;
        const docPayload: Record<string, unknown> = {
          slug,
          name: clampStr(p.name, BLUEPRINT_LIMITS.productNameMax) || slug,
          isPublished: p.isPublished !== false,
          updatedAt: serverTimestamp(),
        };
        if (p.categorySlug) docPayload.categorySlug = clampStr(p.categorySlug, BLUEPRINT_LIMITS.categorySlugMax);
        if (p.shortDescription) docPayload.shortDescription = clampStr(p.shortDescription, BLUEPRINT_LIMITS.shortDescriptionMax);
        if (p.moq) docPayload.moq = clampStr(p.moq, BLUEPRINT_LIMITS.moqMax);
        if (p.origin) docPayload.origin = clampStr(p.origin, BLUEPRINT_LIMITS.originMax);
        if (p.primaryImage) docPayload.primaryImage = clampStr(p.primaryImage, BLUEPRINT_LIMITS.primaryImageMax);
        if (typeof p.sortOrder === 'number') docPayload.sortOrder = Math.trunc(p.sortOrder);

        try {
          await setDoc(doc(db, 'products', slug), docPayload);
          productsSynced += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `products/${slug}`);
        }
      }

      for (const post of blogPosts) {
        let slug = sanitizeId(post.slug, BLUEPRINT_LIMITS.idMax);
        if (slug.length < 2) slug = `post-${slug}`;
        const status = post.status === 'draft' || post.status === 'scheduled' ? post.status : 'published';
        const postPayload: Record<string, unknown> = {
          slug,
          title: clampStr(post.title, BLUEPRINT_LIMITS.titleMax) || slug,
          status,
          updatedAt: serverTimestamp(),
        };
        if (post.excerpt) postPayload.excerpt = clampStr(post.excerpt, BLUEPRINT_LIMITS.excerptMax);
        if (post.authorName) postPayload.authorName = clampStr(post.authorName, BLUEPRINT_LIMITS.authorNameMax);

        try {
          await setDoc(doc(db, 'blogPosts', slug), postPayload);
          postsSynced += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `blogPosts/${slug}`);
        }
      }

      const cfgPayload: Record<string, unknown> = {
        siteName: clampStr(siteConfig.siteName, BLUEPRINT_LIMITS.siteNameMax) || 'THE RAYA',
        updatedAt: serverTimestamp(),
      };
      if (siteConfig.announcementText) cfgPayload.announcementText = clampStr(siteConfig.announcementText, BLUEPRINT_LIMITS.announcementMax);
      if (siteConfig.contactEmail) cfgPayload.contactEmail = clampStr(siteConfig.contactEmail, BLUEPRINT_LIMITS.emailMax);
      if (siteConfig.contactPhone) cfgPayload.contactPhone = clampStr(siteConfig.contactPhone, BLUEPRINT_LIMITS.contactPhoneMax);
      if (siteConfig.whatsappNumber) cfgPayload.whatsappNumber = clampStr(siteConfig.whatsappNumber, BLUEPRINT_LIMITS.phoneMax);

      try {
        await setDoc(doc(db, 'siteConfig', 'public'), cfgPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteConfig/public');
      }

      return { productsSynced, postsSynced };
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
      status: 'Draft' | 'Sent';
    }) => {
      let quoteNumber = sanitizeId(payload.quoteNumber, BLUEPRINT_LIMITS.referenceCodeMax);
      if (quoteNumber.length < BLUEPRINT_LIMITS.referenceCodeMin) {
        quoteNumber = `QT-${Date.now()}`;
      }
      const docData: Record<string, unknown> = {
        quoteNumber,
        buyerUid: sanitizeId(payload.buyerUid, BLUEPRINT_LIMITS.idMax),
        buyerName: clampStr(payload.buyerName, BLUEPRINT_LIMITS.fullNameMax) || 'Buyer',
        buyerEmail: clampStr(payload.buyerEmail, BLUEPRINT_LIMITS.emailMax),
        currency: clampStr(payload.currency, BLUEPRINT_LIMITS.currencyMax) || 'USD',
        totalAmount: Math.max(0, Number(payload.totalAmount) || 0),
        status: payload.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.buyerCompany?.trim()) docData.buyerCompany = clampStr(payload.buyerCompany, BLUEPRINT_LIMITS.companyNameMax);
      if (payload.incoterms?.trim()) docData.incoterms = clampStr(payload.incoterms, BLUEPRINT_LIMITS.incotermsMax);

      try {
        await setDoc(doc(db, 'quotations', quoteNumber), docData);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `quotations/${quoteNumber}`);
      }
    },
    []
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        isRootAdmin,
        isFirebaseAdmin,
        myInquiries,
        myQuotations,
        signInWithGoogle,
        signOutFirebase,
        saveInquiryToFirestore,
        acceptQuotationInFirestore,
        syncCatalogToFirestore,
        listAllFirestoreInquiries,
        updateInquiryStatusInFirestore,
        issueQuotationInFirestore,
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
