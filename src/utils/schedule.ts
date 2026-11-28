import type { DayOfWeek, TimetableClass } from '../types/campus.ts';

export const DAYS_OF_WEEK: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
};

export function parseTimeToMinutes(timeStr: string): number {
  const [hoursStr, minsStr] = timeStr.split(':');
  const hours = Number(hoursStr);
  const mins = Number(minsStr);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return 0;
  return hours * 60 + mins;
}

export function formatTime12h(timeStr: string): string {
  const [hoursStr, minsStr] = timeStr.split(':');
  const hours = Number(hoursStr);
  const mins = Number(minsStr);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return timeStr;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const normalizedHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${normalizedHour}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function detectTimeConflicts(
  candidate: Pick<TimetableClass, 'dayOfWeek' | 'startTime' | 'endTime'> & { id?: string },
  existing: TimetableClass[]
): TimetableClass[] {
  const candStart = parseTimeToMinutes(candidate.startTime);
  const candEnd = parseTimeToMinutes(candidate.endTime);
  if (candEnd <= candStart) return [];

  return existing.filter((item) => {
    if (candidate.id && item.id === candidate.id) return false;
    if (item.dayOfWeek !== candidate.dayOfWeek) return false;
    const itemStart = parseTimeToMinutes(item.startTime);
    const itemEnd = parseTimeToMinutes(item.endTime);
    return candStart < itemEnd && candEnd > itemStart;
  });
}

export function getTodayDayKey(now = new Date()): DayOfWeek {
  const dayMap: Record<number, DayOfWeek> = {
    0: 'Mon',
    1: 'Mon',
    2: 'Tue',
    3: 'Wed',
    4: 'Thu',
    5: 'Fri',
    6: 'Sat',
  };
  return dayMap[now.getDay()] ?? 'Mon';
}

export interface UpcomingClassStatus {
  status: 'in-progress' | 'upcoming-today' | 'next-day';
  entry: TimetableClass;
  minutesRemaining: number;
}

export function getUpcomingAndActiveClass(
  classes: TimetableClass[],
  now = new Date()
): UpcomingClassStatus | null {
  if (classes.length === 0) return null;

  const currentDayIndex = now.getDay(); // 0=Sun..6=Sat
  const jsDayToOrder: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
  const todayOrder = jsDayToOrder[currentDayIndex] ?? 0;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const todayKey = DAYS_OF_WEEK[todayOrder] ?? 'Mon';
  const todaysClasses = classes
    .filter((c) => c.dayOfWeek === todayKey)
    .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

  for (const cls of todaysClasses) {
    const start = parseTimeToMinutes(cls.startTime);
    const end = parseTimeToMinutes(cls.endTime);
    if (nowMinutes >= start && nowMinutes < end) {
      return {
        status: 'in-progress',
        entry: cls,
        minutesRemaining: end - nowMinutes,
      };
    }
    if (start > nowMinutes) {
      return {
        status: 'upcoming-today',
        entry: cls,
        minutesRemaining: start - nowMinutes,
      };
    }
  }

  for (let offset = 1; offset <= 6; offset++) {
    const nextOrder = (todayOrder + offset) % 6;
    const nextKey = DAYS_OF_WEEK[nextOrder];
    const nextDayClasses = classes
      .filter((c) => c.dayOfWeek === nextKey)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
    if (nextDayClasses.length > 0) {
      return {
        status: 'next-day',
        entry: nextDayClasses[0],
        minutesRemaining: offset * 24 * 60,
      };
    }
  }

  return null;
}

export async function compressImageFile(
  file: File,
  maxWidth = 720,
  maxDataUrlLength = 150000
): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image file.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Image must be smaller than 6 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Invalid image file.'));
    element.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process image in this browser.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let quality = 0.82;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > maxDataUrlLength && quality > 0.35) {
    quality -= 0.12;
    result = canvas.toDataURL('image/jpeg', quality);
  }

  if (result.length > maxDataUrlLength) {
    throw new Error('Image is too complex to compress under the upload limit. Please try a simpler image.');
  }
  return result;
}
