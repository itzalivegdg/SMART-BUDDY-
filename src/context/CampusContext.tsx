import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase.ts';
import {
  PREVIEW_PROFILE_BASE,
  SEED_ACTIVITIES,
  SEED_AI_MESSAGES,
  SEED_AI_THREADS,
  SEED_ANNOUNCEMENTS,
  SEED_CLAIMS,
  SEED_COLLEGES,
  SEED_EVENTS,
  SEED_LOST_FOUND,
  SEED_NOTIFICATIONS,
  SEED_TASKS,
  SEED_TIMETABLE,
} from '../data/previewSeed.ts';
import type {
  ActivityEntry,
  AiStudyMessage,
  AiStudyThread,
  Announcement,
  CampusEvent,
  College,
  ItemClaim,
  LostFoundItem,
  NavModule,
  NotificationItem,
  QuizPayload,
  StudyMode,
  StudyTask,
  TimetableClass,
  ToastMessage,
  UserProfile,
  UserRole,
} from '../types/campus.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'itzfakexalive@gmail.com';

function formatTimestampLabel(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') return ts;
  const maybeTs = ts as Timestamp;
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

interface CampusContextValue {
  activeModule: NavModule;
  setActiveModule: (mod: NavModule) => void;
  authUser: FirebaseUser | null;
  authReady: boolean;
  isPreviewMode: boolean;
  loadingData: boolean;
  needsOnboarding: boolean;
  setNeedsOnboarding: (v: boolean) => void;
  profile: UserProfile;
  colleges: College[];
  activeCollege: College;
  timetable: TimetableClass[];
  tasks: StudyTask[];
  events: CampusEvent[];
  registeredEventIds: string[];
  lostFoundItems: LostFoundItem[];
  claims: ItemClaim[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  aiThreads: AiStudyThread[];
  aiMessages: Record<string, AiStudyMessage[]>;
  activities: ActivityEntry[];
  toasts: ToastMessage[];
  aiConfigured: boolean | null;
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  triggerPasswordReset: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  setPreviewRole: (role: UserRole) => void;
  switchCollege: (collegeId: string) => Promise<void>;
  createCollege: (input: { name: string; shortCode: string; city: string; domain: string }) => Promise<College>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  completeOnboarding: (input: {
    fullName: string;
    collegeId: string;
    course: string;
    department: string;
    semester: string;
  }) => Promise<void>;
  // Timetable & Tasks
  saveClass: (cls: Omit<TimetableClass, 'id' | 'userId' | 'collegeId'> & { id?: string }) => Promise<void>;
  deleteClass: (classId: string) => Promise<void>;
  addTask: (task: Omit<StudyTask, 'id' | 'userId' | 'completed'>) => Promise<void>;
  toggleTask: (taskId: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  // Events
  registerForEvent: (event: CampusEvent) => Promise<void>;
  cancelEventRegistration: (event: CampusEvent) => Promise<void>;
  saveEvent: (
    event: Omit<CampusEvent, 'id' | 'collegeId' | 'organizerId' | 'organizerName' | 'registeredCount'> & {
      id?: string;
    }
  ) => Promise<void>;
  deleteEvent: (eventId: string) => Promise<void>;
  // Lost & Found
  createLostFoundItem: (
    item: Omit<LostFoundItem, 'id' | 'collegeId' | 'reporterId' | 'reporterDisplayName' | 'status'>
  ) => Promise<void>;
  submitClaim: (item: LostFoundItem, verificationDetails: string) => Promise<void>;
  moderateClaim: (claim: ItemClaim, decision: 'approved' | 'rejected', moderatorNote: string) => Promise<void>;
  updateItemStatus: (itemId: string, status: 'open' | 'claimed' | 'resolved') => Promise<void>;
  deleteLostFoundItem: (itemId: string) => Promise<void>;
  // Announcements & Notifications
  publishAnnouncement: (input: { title: string; content: string; priority: 'normal' | 'important' | 'urgent' }) => Promise<void>;
  deleteAnnouncement: (announcementId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  // AI Study Threads
  createAiThread: (input: { title: string; subject: string; mode: StudyMode }) => Promise<AiStudyThread>;
  deleteAiThread: (threadId: string) => Promise<void>;
  appendAiMessage: (input: {
    threadId: string;
    role: 'user' | 'assistant';
    content: string;
    quizData?: QuizPayload | null;
  }) => Promise<void>;
  // Admin management
  managedUsers: UserProfile[];
  updateUserRole: (uid: string, role: UserRole) => Promise<void>;
}

const CampusContext = createContext<CampusContextValue | null>(null);

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [activeModule, setActiveModule] = useState<NavModule>('dashboard');
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  // Preview state (active whenever authUser === null)
  const [previewProfile, setPreviewProfile] = useState<UserProfile>(PREVIEW_PROFILE_BASE);
  const [previewColleges, setPreviewColleges] = useState<College[]>(SEED_COLLEGES);
  const [previewTimetable, setPreviewTimetable] = useState<TimetableClass[]>(SEED_TIMETABLE);
  const [previewTasks, setPreviewTasks] = useState<StudyTask[]>(SEED_TASKS);
  const [previewEvents, setPreviewEvents] = useState<CampusEvent[]>(SEED_EVENTS);
  const [previewRegisteredIds, setPreviewRegisteredIds] = useState<string[]>(['evt-1']);
  const [previewItems, setPreviewItems] = useState<LostFoundItem[]>(SEED_LOST_FOUND);
  const [previewClaims, setPreviewClaims] = useState<ItemClaim[]>(SEED_CLAIMS);
  const [previewAnnouncements, setPreviewAnnouncements] = useState<Announcement[]>(SEED_ANNOUNCEMENTS);
  const [previewNotifications, setPreviewNotifications] = useState<NotificationItem[]>(SEED_NOTIFICATIONS);
  const [previewAiThreads, setPreviewAiThreads] = useState<AiStudyThread[]>(SEED_AI_THREADS);
  const [previewAiMessages, setPreviewAiMessages] =
    useState<Record<string, AiStudyMessage[]>>(SEED_AI_MESSAGES);

  // Live Firestore state (active when authUser !== null)
  const [liveProfile, setLiveProfile] = useState<UserProfile | null>(null);
  const [liveColleges, setLiveColleges] = useState<College[]>([]);
  const [liveTimetable, setLiveTimetable] = useState<TimetableClass[]>([]);
  const [liveTasks, setLiveTasks] = useState<StudyTask[]>([]);
  const [liveEvents, setLiveEvents] = useState<CampusEvent[]>([]);
  const [liveRegisteredIds, setLiveRegisteredIds] = useState<string[]>([]);
  const [liveItems, setLiveItems] = useState<LostFoundItem[]>([]);
  const [liveClaims, setLiveClaims] = useState<ItemClaim[]>([]);
  const [liveAnnouncements, setLiveAnnouncements] = useState<Announcement[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<NotificationItem[]>([]);
  const [liveAiThreads, setLiveAiThreads] = useState<AiStudyThread[]>([]);
  const [liveAiMessages, setLiveAiMessages] = useState<Record<string, AiStudyMessage[]>>({});
  const [managedUsers, setManagedUsers] = useState<UserProfile[]>([]);

  const [activities, setActivities] = useState<ActivityEntry[]>(SEED_ACTIVITIES);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isPreviewMode = authUser === null;

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const recordActivity = useCallback((label: string, detail: string) => {
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        label,
        detail,
        timestamp: 'Just now',
      },
      ...prev.slice(0, 7),
    ]);
  }, []);

  // Check server AI availability + Firestore connectivity once on mount
  useEffect(() => {
    testConnection().catch(() => {});
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean } | null) => {
        if (data && typeof data.aiConfigured === 'boolean') {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => setAiConfigured(null));
  }, []);

  // Seed default colleges & sample campus data when signed in if Firestore is fresh
  const bootstrapFirestoreWorkspace = useCallback(async (user: FirebaseUser) => {
    try {
      const collegesSnap = await getDocs(query(collection(db, 'colleges'), where('name', '>=', '')));
      if (collegesSnap.empty) {
        const batch = writeBatch(db);
        for (const col of SEED_COLLEGES) {
          batch.set(doc(db, 'colleges', col.id), {
            name: col.name,
            shortCode: col.shortCode,
            city: col.city,
            domain: col.domain,
            createdBy: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch {
      // Non-fatal if another user already seeded or permission rule blocked
    }
  }, []);

  const seedStarterUserContent = useCallback(async (user: FirebaseUser, collegeId: string) => {
    const batch = writeBatch(db);
    for (const cls of SEED_TIMETABLE.slice(0, 4)) {
      batch.set(doc(db, 'users', user.uid, 'timetables', `${cls.id}-${Date.now().toString(36)}`), {
        userId: user.uid,
        collegeId,
        subject: cls.subject,
        courseCode: cls.courseCode || '',
        faculty: cls.faculty,
        room: cls.room,
        dayOfWeek: cls.dayOfWeek,
        startTime: cls.startTime,
        endTime: cls.endTime,
        colorAccent: cls.colorAccent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const tsk of SEED_TASKS.slice(0, 2)) {
      batch.set(doc(db, 'users', user.uid, 'tasks', `${tsk.id}-${Date.now().toString(36)}`), {
        userId: user.uid,
        title: tsk.title,
        subject: tsk.subject,
        dueDate: tsk.dueDate,
        priority: tsk.priority,
        completed: tsk.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'users', user.uid, 'notifications', `welcome-${Date.now().toString(36)}`), {
      userId: user.uid,
      type: 'announcement',
      title: 'Welcome to Campus Buddy',
      message: 'Your personal timetable, tasks, and AI study threads are now synced.',
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }, []);

  // Auth listener & User Profile bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setLiveProfile(null);
        setNeedsOnboarding(false);
        setAuthReady(true);
        return;
      }

      setLoadingData(true);
      try {
        await bootstrapFirestoreWorkspace(user);
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);

        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setLiveProfile(data);
          setNeedsOnboarding(false);
        } else {
          const defaultCollege = SEED_COLLEGES[0];
          const isInitialAdmin = user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            fullName: user.displayName || 'Campus Student',
            role: isInitialAdmin ? 'admin' : 'student',
            collegeId: defaultCollege.id,
            collegeName: defaultCollege.name,
            course: 'B.S. Computer Science',
            department: 'Computer Science',
            semester: 'Semester 1',
            avatarUrl: user.photoURL || '',
            notificationPreferences: {
              classReminders: true,
              eventUpdates: true,
              lostFoundUpdates: true,
              announcements: true,
            },
          };

          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await seedStarterUserContent(user, defaultCollege.id);
          setLiveProfile(newProfile);
          setNeedsOnboarding(true);
        }
      } catch (error) {
        console.error('Auth profile sync error:', error);
      } finally {
        setLoadingData(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [bootstrapFirestoreWorkspace, seedStarterUserContent]);

  // Live Firestore subscriptions when authenticated
  useEffect(() => {
    if (!authUser || !liveProfile) return;

    const uid = authUser.uid;
    const collegeId = liveProfile.collegeId;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'colleges'), where('name', '>=', '')),
        (snapshot) => {
          const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<College, 'id'>) }));
          setLiveColleges(rows.length > 0 ? rows : SEED_COLLEGES);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'colleges')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setLiveProfile(snap.data() as UserProfile);
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'timetables'), where('userId', '==', uid)),
        (snapshot) => {
          setLiveTimetable(
            snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimetableClass, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/timetables`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid)),
        (snapshot) => {
          setLiveTasks(
            snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/tasks`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'events'), where('collegeId', '==', collegeId)),
        (snapshot) => {
          setLiveEvents(
            snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampusEvent, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'events')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collectionGroup(db, 'registrations'), where('userId', '==', uid)),
        (snapshot) => {
          setLiveRegisteredIds(
            snapshot.docs.map((d) => String((d.data() as { eventId: string }).eventId))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'registrations')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'lost_found_items'), where('collegeId', '==', collegeId)),
        (snapshot) => {
          setLiveItems(
            snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LostFoundItem, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'lost_found_items')
      )
    );

    const claimsQuery =
      liveProfile.role === 'admin'
        ? query(collectionGroup(db, 'claims'))
        : query(collectionGroup(db, 'claims'), where('claimantId', '==', uid));

    unsubs.push(
      onSnapshot(
        claimsQuery,
        (snapshot) => {
          setLiveClaims(
            snapshot.docs.map((d) => {
              const raw = d.data() as Omit<ItemClaim, 'id' | 'createdAtLabel'> & { createdAt?: unknown };
              return {
                id: d.id,
                ...raw,
                createdAtLabel: formatTimestampLabel(raw.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'claims')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), where('collegeId', '==', collegeId)),
        (snapshot) => {
          setLiveAnnouncements(
            snapshot.docs.map((d) => {
              const raw = d.data() as Omit<Announcement, 'id' | 'createdAtLabel'> & {
                createdAt?: unknown;
              };
              return {
                id: d.id,
                ...raw,
                createdAtLabel: formatTimestampLabel(raw.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'announcements')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'notifications'), where('userId', '==', uid)),
        (snapshot) => {
          setLiveNotifications(
            snapshot.docs.map((d) => {
              const raw = d.data() as Omit<NotificationItem, 'id' | 'createdAtLabel'> & {
                createdAt?: unknown;
              };
              return {
                id: d.id,
                ...raw,
                createdAtLabel: formatTimestampLabel(raw.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/notifications`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'ai_threads'), where('userId', '==', uid)),
        (snapshot) => {
          setLiveAiThreads(
            snapshot.docs.map((d) => {
              const raw = d.data() as Omit<AiStudyThread, 'id' | 'updatedAtLabel'> & {
                updatedAt?: unknown;
              };
              return {
                id: d.id,
                ...raw,
                updatedAtLabel: formatTimestampLabel(raw.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/ai_threads`)
      )
    );

    if (liveProfile.role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), where('uid', '!=', '')),
          (snapshot) => {
            setManagedUsers(snapshot.docs.map((d) => d.data() as UserProfile));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
    } else {
      setManagedUsers([]);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authUser, liveProfile?.uid, liveProfile?.collegeId, liveProfile?.role]);

  // Subscribe to messages for live AI threads
  useEffect(() => {
    if (!authUser || liveAiThreads.length === 0) return;
    const uid = authUser.uid;
    const unsubs = liveAiThreads.map((thr) =>
      onSnapshot(
        query(
          collection(db, 'users', uid, 'ai_threads', thr.id, 'messages'),
          where('userId', '==', uid),
          where('threadId', '==', thr.id),
          orderBy('createdAt', 'asc')
        ),
        (snapshot) => {
          setLiveAiMessages((prev) => ({
            ...prev,
            [thr.id]: snapshot.docs.map((d) => {
              const raw = d.data() as Omit<AiStudyMessage, 'id' | 'createdAtLabel'> & {
                createdAt?: unknown;
              };
              return {
                id: d.id,
                ...raw,
                createdAtLabel: formatTimestampLabel(raw.createdAt),
              };
            }),
          }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/ai_threads/${thr.id}/messages`)
      )
    );
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authUser, liveAiThreads]);

  // Derived active datasets (Preview Mode vs Authenticated Mode)
  const profile = isPreviewMode ? previewProfile : liveProfile || previewProfile;
  const colleges = isPreviewMode ? previewColleges : liveColleges.length ? liveColleges : SEED_COLLEGES;

  const activeCollege = useMemo(
    () => colleges.find((c) => c.id === profile.collegeId) || colleges[0] || SEED_COLLEGES[0],
    [colleges, profile.collegeId]
  );

  const timetable = useMemo(
    () =>
      isPreviewMode
        ? previewTimetable.filter((c) => c.collegeId === activeCollege.id || c.collegeId === 'pacific-tech')
        : liveTimetable,
    [isPreviewMode, previewTimetable, liveTimetable, activeCollege.id]
  );

  const tasks = isPreviewMode ? previewTasks : liveTasks;
  const events = useMemo(
    () =>
      isPreviewMode
        ? previewEvents.filter((e) => e.collegeId === activeCollege.id)
        : liveEvents,
    [isPreviewMode, previewEvents, liveEvents, activeCollege.id]
  );
  const registeredEventIds = isPreviewMode ? previewRegisteredIds : liveRegisteredIds;
  const lostFoundItems = useMemo(
    () =>
      isPreviewMode
        ? previewItems.filter((item) => item.collegeId === activeCollege.id)
        : liveItems,
    [isPreviewMode, previewItems, liveItems, activeCollege.id]
  );
  const claims = useMemo(
    () =>
      isPreviewMode
        ? previewClaims.filter((c) => c.collegeId === activeCollege.id)
        : liveClaims,
    [isPreviewMode, previewClaims, liveClaims, activeCollege.id]
  );
  const announcements = useMemo(
    () =>
      isPreviewMode
        ? previewAnnouncements.filter((a) => a.collegeId === activeCollege.id)
        : liveAnnouncements,
    [isPreviewMode, previewAnnouncements, liveAnnouncements, activeCollege.id]
  );
  const notifications = isPreviewMode ? previewNotifications : liveNotifications;
  const aiThreads = isPreviewMode ? previewAiThreads : liveAiThreads;
  const aiMessages = isPreviewMode ? previewAiMessages : liveAiMessages;

  // Actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      pushToast({
        type: 'success',
        title: 'Signed in with Google',
        description: 'Your Campus Buddy workspace is synced.',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to complete sign-in.';
      pushToast({ type: 'error', title: 'Sign-in failed', description: msg });
    }
  }, [pushToast]);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      setActiveModule('dashboard');
      pushToast({
        type: 'info',
        title: 'Signed out',
        description: 'Returned to interactive preview mode.',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-out failed.';
      pushToast({ type: 'error', title: 'Sign-out error', description: msg });
    }
  }, [pushToast]);

  const triggerPasswordReset = useCallback(async () => {
    if (!authUser?.email) {
      pushToast({
        type: 'info',
        title: 'Preview Mode Active',
        description: 'Sign in with Google first to manage account security settings.',
      });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, authUser.email);
      pushToast({
        type: 'success',
        title: 'Account recovery email sent',
        description: `Sent instructions to ${authUser.email}.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to send recovery email.';
      pushToast({ type: 'error', title: 'Recovery failed', description: msg });
    }
  }, [authUser, pushToast]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!authUser) return null;
    try {
      return await authUser.getIdToken();
    } catch {
      return null;
    }
  }, [authUser]);

  const setPreviewRole = useCallback(
    (role: UserRole) => {
      if (!isPreviewMode) return;
      setPreviewProfile((prev) => ({ ...prev, role }));
      const label = role === 'admin' ? 'Administrator' : role === 'organizer' ? 'Event Organizer' : 'Student';
      pushToast({
        type: 'info',
        title: `Previewing as ${label}`,
        description: 'Role-gated controls updated immediately.',
      });
    },
    [isPreviewMode, pushToast]
  );

  const switchCollege = useCallback(
    async (collegeId: string) => {
      const target = colleges.find((c) => c.id === collegeId);
      if (!target) return;
      if (isPreviewMode) {
        setPreviewProfile((prev) => ({
          ...prev,
          collegeId: target.id,
          collegeName: target.name,
        }));
        pushToast({ type: 'info', title: `Switched to ${target.name}` });
        return;
      }
      if (!authUser) return;
      try {
        await updateDoc(doc(db, 'users', authUser.uid), {
          collegeId: target.id,
          collegeName: target.name,
          updatedAt: serverTimestamp(),
        });
        pushToast({ type: 'success', title: `Switched campus to ${target.name}` });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}`);
      }
    },
    [colleges, isPreviewMode, authUser, pushToast]
  );

  const createCollege = useCallback(
    async (input: { name: string; shortCode: string; city: string; domain: string }): Promise<College> => {
      const slug = input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      const id = `${slug || 'college'}-${Date.now().toString(36)}`;
      const newCollege: College = {
        id,
        name: input.name.trim(),
        shortCode: input.shortCode.trim().toUpperCase(),
        city: input.city.trim(),
        domain: input.domain.trim().toLowerCase(),
        createdBy: authUser?.uid || 'preview-user',
      };

      if (isPreviewMode) {
        setPreviewColleges((prev) => [...prev, newCollege]);
        setPreviewProfile((prev) => ({
          ...prev,
          collegeId: newCollege.id,
          collegeName: newCollege.name,
        }));
        pushToast({ type: 'success', title: `Added ${newCollege.name}` });
        return newCollege;
      }

      try {
        await setDoc(doc(db, 'colleges', id), {
          ...newCollege,
          createdAt: serverTimestamp(),
        });
        if (authUser) {
          await updateDoc(doc(db, 'users', authUser.uid), {
            collegeId: newCollege.id,
            collegeName: newCollege.name,
            updatedAt: serverTimestamp(),
          });
        }
        pushToast({ type: 'success', title: `Registered ${newCollege.name}` });
        return newCollege;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `colleges/${id}`);
      }
    },
    [authUser, isPreviewMode, pushToast]
  );

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (isPreviewMode) {
        setPreviewProfile((prev) => ({ ...prev, ...updates }));
        pushToast({ type: 'success', title: 'Profile updated (Preview)' });
        return;
      }
      if (!authUser) return;
      const allowedUpdates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (typeof updates.fullName === 'string') allowedUpdates.fullName = updates.fullName.trim();
      if (typeof updates.collegeId === 'string') allowedUpdates.collegeId = updates.collegeId;
      if (typeof updates.collegeName === 'string') allowedUpdates.collegeName = updates.collegeName;
      if (typeof updates.course === 'string') allowedUpdates.course = updates.course.trim();
      if (typeof updates.department === 'string') allowedUpdates.department = updates.department.trim();
      if (typeof updates.semester === 'string') allowedUpdates.semester = updates.semester.trim();
      if (typeof updates.avatarUrl === 'string') allowedUpdates.avatarUrl = updates.avatarUrl;
      if (updates.notificationPreferences) {
        allowedUpdates.notificationPreferences = updates.notificationPreferences;
      }

      try {
        await updateDoc(doc(db, 'users', authUser.uid), allowedUpdates);
        pushToast({ type: 'success', title: 'Profile saved' });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}`);
      }
    },
    [isPreviewMode, authUser, pushToast]
  );

  const completeOnboarding = useCallback(
    async (input: {
      fullName: string;
      collegeId: string;
      course: string;
      department: string;
      semester: string;
    }) => {
      const targetCollege = colleges.find((c) => c.id === input.collegeId) || colleges[0];
      await updateProfile({
        fullName: input.fullName,
        collegeId: targetCollege.id,
        collegeName: targetCollege.name,
        course: input.course,
        department: input.department,
        semester: input.semester,
      });
      setNeedsOnboarding(false);
    },
    [colleges, updateProfile]
  );

  const saveClass = useCallback(
    async (cls: Omit<TimetableClass, 'id' | 'userId' | 'collegeId'> & { id?: string }) => {
      const id = cls.id || `cls-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        const entry: TimetableClass = {
          ...cls,
          id,
          userId: 'preview-user',
          collegeId: activeCollege.id,
        };
        setPreviewTimetable((prev) =>
          cls.id ? prev.map((item) => (item.id === cls.id ? entry : item)) : [...prev, entry]
        );
        recordActivity(cls.id ? `Updated ${cls.subject}` : `Added ${cls.subject}`, `${cls.dayOfWeek} · ${cls.startTime}`);
        pushToast({ type: 'success', title: cls.id ? 'Class updated' : 'Class added to timetable' });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'timetables', id);
      try {
        if (cls.id) {
          await updateDoc(ref, {
            collegeId: activeCollege.id,
            subject: cls.subject,
            courseCode: cls.courseCode || '',
            faculty: cls.faculty,
            room: cls.room,
            dayOfWeek: cls.dayOfWeek,
            startTime: cls.startTime,
            endTime: cls.endTime,
            colorAccent: cls.colorAccent,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            userId: authUser.uid,
            collegeId: activeCollege.id,
            subject: cls.subject,
            courseCode: cls.courseCode || '',
            faculty: cls.faculty,
            room: cls.room,
            dayOfWeek: cls.dayOfWeek,
            startTime: cls.startTime,
            endTime: cls.endTime,
            colorAccent: cls.colorAccent,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        recordActivity(cls.id ? `Updated ${cls.subject}` : `Added ${cls.subject}`, `${cls.dayOfWeek} · ${cls.startTime}`);
        pushToast({ type: 'success', title: cls.id ? 'Class updated' : 'Class saved' });
      } catch (error) {
        handleFirestoreError(error, cls.id ? OperationType.UPDATE : OperationType.CREATE, ref.path);
      }
    },
    [isPreviewMode, activeCollege.id, authUser, pushToast, recordActivity]
  );

  const deleteClass = useCallback(
    async (classId: string) => {
      if (isPreviewMode) {
        setPreviewTimetable((prev) => prev.filter((c) => c.id !== classId));
        pushToast({ type: 'info', title: 'Class removed' });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'timetables', classId);
      try {
        await deleteDoc(ref);
        pushToast({ type: 'info', title: 'Class removed' });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, authUser, pushToast]
  );

  const addTask = useCallback(
    async (task: Omit<StudyTask, 'id' | 'userId' | 'completed'>) => {
      const id = `tsk-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        setPreviewTasks((prev) => [{ ...task, id, userId: 'preview-user', completed: false }, ...prev]);
        recordActivity(`Added task: ${task.title}`, task.subject);
        pushToast({ type: 'success', title: 'Task added' });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'tasks', id);
      try {
        await setDoc(ref, {
          userId: authUser.uid,
          title: task.title,
          subject: task.subject,
          dueDate: task.dueDate,
          priority: task.priority,
          completed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        recordActivity(`Added task: ${task.title}`, task.subject);
        pushToast({ type: 'success', title: 'Task saved' });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, ref.path);
      }
    },
    [isPreviewMode, authUser, pushToast, recordActivity]
  );

  const toggleTask = useCallback(
    async (taskId: string) => {
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;
      const nextState = !existing.completed;
      if (isPreviewMode) {
        setPreviewTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, completed: nextState } : t))
        );
        if (nextState) {
          recordActivity(`Completed ${existing.title}`, existing.subject);
        }
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'tasks', taskId);
      try {
        await updateDoc(ref, { completed: nextState, updatedAt: serverTimestamp() });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, ref.path);
      }
    },
    [tasks, isPreviewMode, authUser, recordActivity]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (isPreviewMode) {
        setPreviewTasks((prev) => prev.filter((t) => t.id !== taskId));
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'tasks', taskId);
      try {
        await deleteDoc(ref);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, authUser]
  );

  const registerForEvent = useCallback(
    async (event: CampusEvent) => {
      if (registeredEventIds.includes(event.id)) return;
      if (event.registeredCount >= event.capacity) {
        pushToast({ type: 'error', title: 'Event at capacity' });
        return;
      }
      if (isPreviewMode) {
        setPreviewRegisteredIds((prev) => [...prev, event.id]);
        setPreviewEvents((prev) =>
          prev.map((e) => (e.id === event.id ? { ...e, registeredCount: e.registeredCount + 1 } : e))
        );
        setPreviewNotifications((prev) => [
          {
            id: `ntf-${Date.now()}`,
            userId: 'preview-user',
            type: 'event',
            title: `Registration Confirmed: ${event.title}`,
            message: `Reserved your spot at ${event.venue} on ${event.eventDate}.`,
            isRead: false,
            createdAtLabel: 'Just now',
          },
          ...prev,
        ]);
        recordActivity(`Registered for ${event.title}`, event.venue);
        pushToast({
          type: 'success',
          title: 'Registration confirmed',
          description: `You are registered for ${event.title}.`,
        });
        return;
      }
      if (!authUser) return;
      const batch = writeBatch(db);
      const regRef = doc(db, 'events', event.id, 'registrations', authUser.uid);
      const eventRef = doc(db, 'events', event.id);
      const ntfRef = doc(db, 'users', authUser.uid, 'notifications', `evt-${event.id}-${Date.now().toString(36)}`);
      batch.set(regRef, {
        eventId: event.id,
        userId: authUser.uid,
        collegeId: event.collegeId,
        attendeeName: profile.fullName,
        registeredAt: serverTimestamp(),
      });
      batch.update(eventRef, {
        registeredCount: event.registeredCount + 1,
        updatedAt: serverTimestamp(),
      });
      batch.set(ntfRef, {
        userId: authUser.uid,
        type: 'event',
        title: `Registration Confirmed: ${event.title}`,
        message: `Spot reserved at ${event.venue} (${event.eventDate}).`,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        recordActivity(`Registered for ${event.title}`, event.venue);
        pushToast({ type: 'success', title: 'Registration confirmed' });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `events/${event.id}`);
      }
    },
    [registeredEventIds, isPreviewMode, authUser, profile.fullName, pushToast, recordActivity]
  );

  const cancelEventRegistration = useCallback(
    async (event: CampusEvent) => {
      if (!registeredEventIds.includes(event.id)) return;
      if (isPreviewMode) {
        setPreviewRegisteredIds((prev) => prev.filter((id) => id !== event.id));
        setPreviewEvents((prev) =>
          prev.map((e) =>
            e.id === event.id ? { ...e, registeredCount: Math.max(0, e.registeredCount - 1) } : e
          )
        );
        pushToast({ type: 'info', title: 'Registration cancelled' });
        return;
      }
      if (!authUser) return;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'events', event.id, 'registrations', authUser.uid));
      batch.update(doc(db, 'events', event.id), {
        registeredCount: Math.max(0, event.registeredCount - 1),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        pushToast({ type: 'info', title: 'Registration cancelled' });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `events/${event.id}/registrations/${authUser.uid}`);
      }
    },
    [registeredEventIds, isPreviewMode, authUser, pushToast]
  );

  const saveEvent = useCallback(
    async (
      eventInput: Omit<CampusEvent, 'id' | 'collegeId' | 'organizerId' | 'organizerName' | 'registeredCount'> & {
        id?: string;
      }
    ) => {
      if (profile.role !== 'organizer' && profile.role !== 'admin') {
        pushToast({ type: 'error', title: 'Organizer or Administrator access required' });
        return;
      }
      const id = eventInput.id || `evt-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        if (eventInput.id) {
          setPreviewEvents((prev) =>
            prev.map((e) => (e.id === eventInput.id ? { ...e, ...eventInput } : e))
          );
          pushToast({ type: 'success', title: 'Event updated' });
        } else {
          const created: CampusEvent = {
            ...eventInput,
            id,
            collegeId: activeCollege.id,
            organizerId: profile.uid,
            organizerName: profile.fullName,
            registeredCount: 0,
          };
          setPreviewEvents((prev) => [created, ...prev]);
          pushToast({ type: 'success', title: 'Event published' });
        }
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'events', id);
      try {
        if (eventInput.id) {
          await updateDoc(ref, {
            title: eventInput.title,
            category: eventInput.category,
            description: eventInput.description,
            eventDate: eventInput.eventDate,
            venue: eventInput.venue,
            capacity: eventInput.capacity,
            imageUrl: eventInput.imageUrl || '',
            status: eventInput.status,
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Event updated' });
        } else {
          await setDoc(ref, {
            collegeId: activeCollege.id,
            organizerId: authUser.uid,
            organizerName: profile.fullName,
            title: eventInput.title,
            category: eventInput.category,
            description: eventInput.description,
            eventDate: eventInput.eventDate,
            venue: eventInput.venue,
            capacity: eventInput.capacity,
            registeredCount: 0,
            imageUrl: eventInput.imageUrl || '/src/assets/images/event_design_symposium_1795837675282.jpg',
            status: 'upcoming',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast({ type: 'success', title: 'Event published' });
        }
      } catch (error) {
        handleFirestoreError(error, eventInput.id ? OperationType.UPDATE : OperationType.CREATE, ref.path);
      }
    },
    [profile.role, profile.uid, profile.fullName, isPreviewMode, activeCollege.id, authUser, pushToast]
  );

  const deleteEvent = useCallback(
    async (eventId: string) => {
      if (isPreviewMode) {
        setPreviewEvents((prev) => prev.filter((e) => e.id !== eventId));
        pushToast({ type: 'info', title: 'Event deleted' });
        return;
      }
      const ref = doc(db, 'events', eventId);
      try {
        await deleteDoc(ref);
        pushToast({ type: 'info', title: 'Event deleted' });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, pushToast]
  );

  const createLostFoundItem = useCallback(
    async (
      item: Omit<LostFoundItem, 'id' | 'collegeId' | 'reporterId' | 'reporterDisplayName' | 'status'>
    ) => {
      const id = `lf-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        const created: LostFoundItem = {
          ...item,
          id,
          collegeId: activeCollege.id,
          reporterId: profile.uid,
          reporterDisplayName: profile.fullName.split(' ')[0] + ' ' + (profile.fullName.split(' ')[1]?.[0] || '') + '.',
          status: 'open',
        };
        setPreviewItems((prev) => [created, ...prev]);
        recordActivity(`Reported ${item.type} item: ${item.title}`, item.location);
        pushToast({ type: 'success', title: 'Listing published', description: 'Private contact details remain hidden.' });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'lost_found_items', id);
      const shortName =
        profile.fullName.split(' ').length > 1
          ? `${profile.fullName.split(' ')[0]} ${profile.fullName.split(' ')[1][0]}.`
          : profile.fullName;
      try {
        await setDoc(ref, {
          collegeId: activeCollege.id,
          reporterId: authUser.uid,
          reporterDisplayName: shortName,
          type: item.type,
          title: item.title,
          category: item.category,
          description: item.description,
          location: item.location,
          itemDate: item.itemDate,
          imageUrl: item.imageUrl || '',
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        recordActivity(`Reported ${item.type} item: ${item.title}`, item.location);
        pushToast({ type: 'success', title: 'Listing published' });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, ref.path);
      }
    },
    [isPreviewMode, activeCollege.id, profile.uid, profile.fullName, authUser, pushToast, recordActivity]
  );

  const submitClaim = useCallback(
    async (item: LostFoundItem, verificationDetails: string) => {
      const claimId = `clm-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        const created: ItemClaim = {
          id: claimId,
          itemId: item.id,
          itemTitle: item.title,
          collegeId: item.collegeId,
          claimantId: profile.uid,
          claimantName: profile.fullName,
          verificationDetails,
          status: 'pending',
          createdAtLabel: 'Just now',
        };
        setPreviewClaims((prev) => [created, ...prev]);
        setPreviewNotifications((prev) => [
          {
            id: `ntf-${Date.now()}`,
            userId: profile.uid,
            type: 'lost_found',
            title: `Claim Submitted: ${item.title}`,
            message: 'Moderators will review your ownership verification note privately.',
            isRead: false,
            createdAtLabel: 'Just now',
          },
          ...prev,
        ]);
        recordActivity(`Submitted claim for ${item.title}`, item.location);
        pushToast({ type: 'success', title: 'Claim submitted for review' });
        return;
      }
      if (!authUser) return;
      const claimRef = doc(db, 'lost_found_items', item.id, 'claims', claimId);
      try {
        await setDoc(claimRef, {
          itemId: item.id,
          collegeId: item.collegeId,
          claimantId: authUser.uid,
          claimantName: profile.fullName,
          verificationDetails,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        recordActivity(`Submitted claim for ${item.title}`, item.location);
        pushToast({ type: 'success', title: 'Claim submitted for moderation' });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, claimRef.path);
      }
    },
    [isPreviewMode, profile.uid, profile.fullName, authUser, pushToast, recordActivity]
  );

  const moderateClaim = useCallback(
    async (claim: ItemClaim, decision: 'approved' | 'rejected', moderatorNote: string) => {
      if (profile.role !== 'admin') {
        pushToast({ type: 'error', title: 'Administrator role required' });
        return;
      }
      if (isPreviewMode) {
        setPreviewClaims((prev) =>
          prev.map((c) =>
            c.id === claim.id ? { ...c, status: decision, moderatorNote } : c
          )
        );
        if (decision === 'approved') {
          setPreviewItems((prev) =>
            prev.map((it) => (it.id === claim.itemId ? { ...it, status: 'claimed' } : it))
          );
        }
        pushToast({
          type: 'success',
          title: decision === 'approved' ? 'Claim approved' : 'Claim rejected',
        });
        return;
      }
      const batch = writeBatch(db);
      batch.update(doc(db, 'lost_found_items', claim.itemId, 'claims', claim.id), {
        status: decision,
        moderatorNote,
        updatedAt: serverTimestamp(),
      });
      if (decision === 'approved') {
        batch.update(doc(db, 'lost_found_items', claim.itemId), {
          status: 'claimed',
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        pushToast({
          type: 'success',
          title: decision === 'approved' ? 'Claim approved' : 'Claim rejected',
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `lost_found_items/${claim.itemId}/claims/${claim.id}`
        );
      }
    },
    [profile.role, isPreviewMode, pushToast]
  );

  const updateItemStatus = useCallback(
    async (itemId: string, status: 'open' | 'claimed' | 'resolved') => {
      if (isPreviewMode) {
        setPreviewItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, status } : it)));
        pushToast({ type: 'success', title: `Listing marked as ${status}` });
        return;
      }
      const ref = doc(db, 'lost_found_items', itemId);
      try {
        await updateDoc(ref, { status, updatedAt: serverTimestamp() });
        pushToast({ type: 'success', title: `Listing marked as ${status}` });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, ref.path);
      }
    },
    [isPreviewMode, pushToast]
  );

  const deleteLostFoundItem = useCallback(
    async (itemId: string) => {
      if (isPreviewMode) {
        setPreviewItems((prev) => prev.filter((it) => it.id !== itemId));
        pushToast({ type: 'info', title: 'Listing removed' });
        return;
      }
      const ref = doc(db, 'lost_found_items', itemId);
      try {
        await deleteDoc(ref);
        pushToast({ type: 'info', title: 'Listing removed' });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, pushToast]
  );

  const publishAnnouncement = useCallback(
    async (input: { title: string; content: string; priority: 'normal' | 'important' | 'urgent' }) => {
      if (profile.role !== 'admin') {
        pushToast({ type: 'error', title: 'Administrator role required' });
        return;
      }
      const id = `ann-${Date.now().toString(36)}`;
      if (isPreviewMode) {
        const created: Announcement = {
          id,
          collegeId: activeCollege.id,
          authorId: profile.uid,
          authorName: profile.fullName,
          title: input.title,
          content: input.content,
          priority: input.priority,
          createdAtLabel: 'Just now',
        };
        setPreviewAnnouncements((prev) => [created, ...prev]);
        setPreviewNotifications((prev) => [
          {
            id: `ntf-${Date.now()}`,
            userId: profile.uid,
            type: 'announcement',
            title: input.title,
            message: input.content.slice(0, 140),
            isRead: false,
            createdAtLabel: 'Just now',
          },
          ...prev,
        ]);
        pushToast({ type: 'success', title: 'Announcement published' });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'announcements', id);
      try {
        await setDoc(ref, {
          collegeId: activeCollege.id,
          authorId: authUser.uid,
          authorName: profile.fullName,
          title: input.title,
          content: input.content,
          priority: input.priority,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast({ type: 'success', title: 'Announcement published' });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, ref.path);
      }
    },
    [profile.role, profile.uid, profile.fullName, isPreviewMode, activeCollege.id, authUser, pushToast]
  );

  const deleteAnnouncement = useCallback(
    async (announcementId: string) => {
      if (isPreviewMode) {
        setPreviewAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
        pushToast({ type: 'info', title: 'Announcement removed' });
        return;
      }
      const ref = doc(db, 'announcements', announcementId);
      try {
        await deleteDoc(ref);
        pushToast({ type: 'info', title: 'Announcement removed' });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, pushToast]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (isPreviewMode) {
        setPreviewNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
        );
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'notifications', notificationId);
      try {
        await updateDoc(ref, { isRead: true, updatedAt: serverTimestamp() });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, ref.path);
      }
    },
    [isPreviewMode, authUser]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (isPreviewMode) {
      setPreviewNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      pushToast({ type: 'success', title: 'All notifications marked read' });
      return;
    }
    if (!authUser) return;
    const unread = liveNotifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'users', authUser.uid, 'notifications', n.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      pushToast({ type: 'success', title: 'All notifications marked read' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}/notifications`);
    }
  }, [isPreviewMode, authUser, liveNotifications, pushToast]);

  const createAiThread = useCallback(
    async (input: { title: string; subject: string; mode: StudyMode }): Promise<AiStudyThread> => {
      const id = `thr-${Date.now().toString(36)}`;
      const thread: AiStudyThread = {
        id,
        userId: authUser?.uid || 'preview-user',
        title: input.title,
        subject: input.subject,
        mode: input.mode,
        updatedAtLabel: 'Just now',
      };
      if (isPreviewMode) {
        setPreviewAiThreads((prev) => [thread, ...prev]);
        setPreviewAiMessages((prev) => ({ ...prev, [id]: [] }));
        return thread;
      }
      if (!authUser) return thread;
      const ref = doc(db, 'users', authUser.uid, 'ai_threads', id);
      try {
        await setDoc(ref, {
          userId: authUser.uid,
          title: input.title,
          subject: input.subject,
          mode: input.mode,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return thread;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, ref.path);
      }
    },
    [authUser, isPreviewMode]
  );

  const deleteAiThread = useCallback(
    async (threadId: string) => {
      if (isPreviewMode) {
        setPreviewAiThreads((prev) => prev.filter((t) => t.id !== threadId));
        setPreviewAiMessages((prev) => {
          const copy = { ...prev };
          delete copy[threadId];
          return copy;
        });
        return;
      }
      if (!authUser) return;
      const ref = doc(db, 'users', authUser.uid, 'ai_threads', threadId);
      try {
        await deleteDoc(ref);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, ref.path);
      }
    },
    [isPreviewMode, authUser]
  );

  const appendAiMessage = useCallback(
    async (input: {
      threadId: string;
      role: 'user' | 'assistant';
      content: string;
      quizData?: QuizPayload | null;
    }) => {
      const msgId = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const msg: AiStudyMessage = {
        id: msgId,
        userId: authUser?.uid || 'preview-user',
        threadId: input.threadId,
        role: input.role,
        content: input.content,
        quizData: input.quizData || null,
        createdAtLabel: 'Just now',
      };

      if (isPreviewMode) {
        setPreviewAiMessages((prev) => ({
          ...prev,
          [input.threadId]: [...(prev[input.threadId] || []), msg],
        }));
        return;
      }
      if (!authUser) return;
      const msgRef = doc(db, 'users', authUser.uid, 'ai_threads', input.threadId, 'messages', msgId);
      const threadRef = doc(db, 'users', authUser.uid, 'ai_threads', input.threadId);
      try {
        const batch = writeBatch(db);
        const payload: Record<string, unknown> = {
          userId: authUser.uid,
          threadId: input.threadId,
          role: input.role,
          content: input.content,
          createdAt: serverTimestamp(),
        };
        if (input.quizData) {
          payload.quizData = input.quizData;
        }
        batch.set(msgRef, payload);
        batch.update(threadRef, { updatedAt: serverTimestamp() });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, msgRef.path);
      }
    },
    [authUser, isPreviewMode]
  );

  const updateUserRole = useCallback(
    async (uid: string, role: UserRole) => {
      if (isPreviewMode || profile.role !== 'admin') return;
      const ref = doc(db, 'users', uid);
      try {
        await updateDoc(ref, { role, updatedAt: serverTimestamp() });
        pushToast({ type: 'success', title: `Updated member role to ${role}` });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, ref.path);
      }
    },
    [isPreviewMode, profile.role, pushToast]
  );

  const value: CampusContextValue = {
    activeModule,
    setActiveModule,
    authUser,
    authReady,
    isPreviewMode,
    loadingData,
    needsOnboarding,
    setNeedsOnboarding,
    profile,
    colleges,
    activeCollege,
    timetable,
    tasks,
    events,
    registeredEventIds,
    lostFoundItems,
    claims,
    announcements,
    notifications,
    aiThreads,
    aiMessages,
    activities,
    toasts,
    aiConfigured,
    dismissToast,
    pushToast,
    signInWithGoogle,
    logout,
    triggerPasswordReset,
    getIdToken,
    setPreviewRole,
    switchCollege,
    createCollege,
    updateProfile,
    completeOnboarding,
    saveClass,
    deleteClass,
    addTask,
    toggleTask,
    deleteTask,
    registerForEvent,
    cancelEventRegistration,
    saveEvent,
    deleteEvent,
    createLostFoundItem,
    submitClaim,
    moderateClaim,
    updateItemStatus,
    deleteLostFoundItem,
    publishAnnouncement,
    deleteAnnouncement,
    markNotificationRead,
    markAllNotificationsRead,
    createAiThread,
    deleteAiThread,
    appendAiMessage,
    managedUsers,
    updateUserRole,
  };

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    throw new Error('useCampus must be used inside CampusProvider');
  }
  return ctx;
}
