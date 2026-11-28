export type UserRole = 'student' | 'organizer' | 'admin';

export type NavModule =
  | 'dashboard'
  | 'timetable'
  | 'events'
  | 'lost-found'
  | 'ai-study'
  | 'notifications'
  | 'profile';

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export type ClassAccent = 'indigo' | 'sky' | 'emerald' | 'amber' | 'violet';

export type EventCategory = 'Technical' | 'Cultural' | 'Career' | 'Workshop' | 'Sports';

export type LostFoundCategory =
  | 'Electronics'
  | 'Books & Notes'
  | 'ID & Keys'
  | 'Accessories'
  | 'Other';

export type StudyMode = 'tutor' | 'explain' | 'summarize' | 'quiz' | 'exam_prep';

export interface NotificationPreferences {
  classReminders: boolean;
  eventUpdates: boolean;
  lostFoundUpdates: boolean;
  announcements: boolean;
}

export interface College {
  id: string;
  name: string;
  shortCode: string;
  city: string;
  domain: string;
  createdBy: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  collegeId: string;
  collegeName: string;
  course: string;
  department: string;
  semester: string;
  avatarUrl: string;
  notificationPreferences: NotificationPreferences;
}

export interface TimetableClass {
  id: string;
  userId: string;
  collegeId: string;
  subject: string;
  courseCode?: string;
  faculty: string;
  room: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  colorAccent: ClassAccent;
}

export interface StudyTask {
  id: string;
  userId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
}

export interface CampusEvent {
  id: string;
  collegeId: string;
  organizerId: string;
  organizerName: string;
  title: string;
  category: EventCategory;
  description: string;
  eventDate: string;
  venue: string;
  capacity: number;
  registeredCount: number;
  imageUrl?: string;
  status: 'upcoming' | 'cancelled' | 'completed';
}

export interface LostFoundItem {
  id: string;
  collegeId: string;
  reporterId: string;
  reporterDisplayName: string;
  type: 'lost' | 'found';
  title: string;
  category: LostFoundCategory;
  description: string;
  location: string;
  itemDate: string;
  imageUrl?: string;
  status: 'open' | 'claimed' | 'resolved';
}

export interface ItemClaim {
  id: string;
  itemId: string;
  itemTitle?: string;
  collegeId: string;
  claimantId: string;
  claimantName: string;
  verificationDetails: string;
  status: 'pending' | 'approved' | 'rejected';
  moderatorNote?: string;
  createdAtLabel?: string;
}

export interface Announcement {
  id: string;
  collegeId: string;
  authorId: string;
  authorName: string;
  title: string;
  content: string;
  priority: 'normal' | 'important' | 'urgent';
  createdAtLabel: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'class' | 'event' | 'lost_found' | 'announcement';
  title: string;
  message: string;
  isRead: boolean;
  createdAtLabel: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizPayload {
  title: string;
  topic: string;
  questions: QuizQuestion[];
}

export interface AiStudyThread {
  id: string;
  userId: string;
  title: string;
  subject: string;
  mode: StudyMode;
  updatedAtLabel: string;
}

export interface AiStudyMessage {
  id: string;
  userId: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  quizData?: QuizPayload | null;
  createdAtLabel: string;
}

export interface ActivityEntry {
  id: string;
  label: string;
  detail: string;
  timestamp: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
