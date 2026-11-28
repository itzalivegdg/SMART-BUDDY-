import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Clock, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { ClassAccent, DayOfWeek, TimetableClass } from '../../types/campus.ts';
import {
  DAY_LABELS,
  DAYS_OF_WEEK,
  detectTimeConflicts,
  formatTime12h,
  getTodayDayKey,
  getUpcomingAndActiveClass,
  parseTimeToMinutes,
} from '../../utils/schedule.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const ACCENT_SURFACE: Record<ClassAccent, string> = {
  indigo: 'bg-[#6366F1]/12 border-[#6366F1]/30 text-[#C7D2FE]',
  sky: 'bg-sky-500/12 border-sky-500/30 text-sky-200',
  emerald: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200',
  amber: 'bg-amber-500/12 border-amber-500/30 text-amber-200',
  violet: 'bg-violet-500/12 border-violet-500/30 text-violet-200',
};

export function TimetableView() {
  const { timetable, saveClass, deleteClass } = useCampus();

  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(getTodayDayKey());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [subject, setSubject] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [faculty, setFaculty] = useState('');
  const [room, setRoom] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('Mon');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [colorAccent, setColorAccent] = useState<ClassAccent>('indigo');
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<TimetableClass | null>(null);

  const nextClass = useMemo(() => getUpcomingAndActiveClass(timetable), [timetable]);

  const conflicts = useMemo(() => {
    if (!modalOpen) return [];
    return detectTimeConflicts(
      { id: editingId, dayOfWeek, startTime, endTime },
      timetable
    );
  }, [modalOpen, editingId, dayOfWeek, startTime, endTime, timetable]);

  const openAddModal = (presetDay?: DayOfWeek) => {
    setEditingId(undefined);
    setSubject('');
    setCourseCode('');
    setFaculty('');
    setRoom('');
    setDayOfWeek(presetDay || selectedDay);
    setStartTime('09:00');
    setEndTime('10:30');
    setColorAccent('indigo');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cls: TimetableClass) => {
    setEditingId(cls.id);
    setSubject(cls.subject);
    setCourseCode(cls.courseCode || '');
    setFaculty(cls.faculty);
    setRoom(cls.room);
    setDayOfWeek(cls.dayOfWeek);
    setStartTime(cls.startTime);
    setEndTime(cls.endTime);
    setColorAccent(cls.colorAccent || 'indigo');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!subject.trim() || !faculty.trim() || !room.trim()) {
      setFormError('Subject, faculty name, and classroom are required.');
      return;
    }
    if (parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime)) {
      setFormError('End time must be later than start time.');
      return;
    }
    if (conflicts.length > 0) {
      setFormError(
        `Time conflict with ${conflicts.map((c) => `${c.subject} (${c.startTime}-${c.endTime})`).join(', ')}. Adjust times before saving.`
      );
      return;
    }

    await saveClass({
      id: editingId,
      subject: subject.trim(),
      courseCode: courseCode.trim(),
      faculty: faculty.trim(),
      room: room.trim(),
      dayOfWeek,
      startTime,
      endTime,
      colorAccent,
    });
    setModalOpen(false);
  };

  const classesForDay = (day: DayOfWeek) =>
    timetable
      .filter((c) => c.dayOfWeek === day)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Weekly Class Schedule</h2>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            {nextClass
              ? nextClass.status === 'in-progress'
                ? `Active now: ${nextClass.entry.subject} in ${nextClass.entry.room} (${nextClass.minutesRemaining}m left)`
                : `Next upcoming: ${nextClass.entry.subject} · ${DAY_LABELS[nextClass.entry.dayOfWeek]} ${formatTime12h(nextClass.entry.startTime)}`
              : 'Add your recurring classes with automatic overlap conflict detection.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#12151E] border border-[#232838] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'weekly' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Weekly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'daily' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Daily View
            </button>
          </div>

          <button
            type="button"
            onClick={() => openAddModal()}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Class</span>
          </button>
        </div>
      </div>

      {timetable.length === 0 ? (
        <div className="bg-[#12151E] border border-[#232838] rounded-xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[#6366F1] mx-auto" />
          <h3 className="text-base font-semibold text-white">Your timetable is empty</h3>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            Add your courses, instructors, and rooms. Campus Buddy automatically highlights upcoming lectures and prevents overlapping time slots.
          </p>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
          >
            Add First Class
          </button>
        </div>
      ) : viewMode === 'weekly' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
          {DAYS_OF_WEEK.map((day) => {
            const items = classesForDay(day);
            const isToday = day === getTodayDayKey();
            return (
              <div
                key={day}
                className="bg-[#12151E] border border-[#232838] rounded-xl p-3.5 flex flex-col gap-3 min-h-[240px]"
              >
                <div className="flex items-center justify-between border-b border-[#232838] pb-2.5">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {DAY_LABELS[day]}
                      {isToday && (
                        <span className="ml-2 text-[11px] font-medium text-[#818CF8]">Today</span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">
                      {items.length} {items.length === 1 ? 'session' : 'sessions'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddModal(day)}
                    aria-label={`Add class on ${DAY_LABELS[day]}`}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-white hover:bg-[#181C28]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-[#475569] py-6 text-center">No classes</p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((cls) => (
                      <div
                        key={cls.id}
                        className={`rounded-lg border p-3 space-y-1.5 ${
                          ACCENT_SURFACE[cls.colorAccent || 'indigo']
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-mono tabular-nums opacity-90">
                            {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(cls)}
                              aria-label={`Edit ${cls.subject}`}
                              className="p-1 rounded hover:bg-white/10"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(cls)}
                              aria-label={`Delete ${cls.subject}`}
                              className="p-1 rounded hover:bg-white/10"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-white leading-snug">
                          {cls.subject}
                        </p>
                        <p className="text-xs opacity-80">
                          {cls.room} <span aria-hidden="true">·</span> {cls.faculty}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-5">
          {/* Day selector */}
          <div className="flex flex-wrap items-center gap-2">
            {DAYS_OF_WEEK.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  selectedDay === day
                    ? 'bg-[#6366F1] border-[#6366F1] text-white'
                    : 'bg-[#0B0D12] border-[#232838] text-[#94A3B8] hover:text-white'
                }`}
              >
                {DAY_LABELS[day]}
              </button>
            ))}
          </div>

          {classesForDay(selectedDay).length === 0 ? (
            <div className="py-10 text-center space-y-2.5 border border-dashed border-[#232838] rounded-lg">
              <Clock className="w-6 h-6 text-[#475569] mx-auto" />
              <p className="text-sm text-[#94A3B8]">
                No classes scheduled on {DAY_LABELS[selectedDay]}.
              </p>
              <button
                type="button"
                onClick={() => openAddModal(selectedDay)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] text-white"
              >
                Add {DAY_LABELS[selectedDay]} Class
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#232838]">
              {classesForDay(selectedDay).map((cls) => (
                <div
                  key={cls.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-xs text-[#818CF8]">
                        {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                      </span>
                      {cls.courseCode && (
                        <>
                          <span className="text-[#475569]">·</span>
                          <span className="font-mono text-xs text-[#94A3B8]">{cls.courseCode}</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-base font-semibold text-white">{cls.subject}</h4>
                    <p className="text-xs text-[#94A3B8]">
                      Instructor: {cls.faculty} <span aria-hidden="true">·</span> Classroom: {cls.room}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(cls)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1] hover:bg-[#181C28]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cls)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/25 text-rose-400 hover:bg-rose-500/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Class Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Edit Scheduled Class' : 'Add Class to Timetable'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {conflicts.length > 0 && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-200 leading-relaxed">
                  <p className="font-semibold">Schedule Conflict Detected</p>
                  <p>
                    Overlaps with{' '}
                    {conflicts
                      .map((c) => `${c.subject} (${formatTime12h(c.startTime)}–${formatTime12h(c.endTime)})`)
                      .join(', ')}
                    .
                  </p>
                </div>
              </div>
            )}

            {formError && (
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-300">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#94A3B8] mb-1">Subject Name</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Distributed Systems"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Course Code</label>
                <input
                  type="text"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="CS 441"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Faculty Name</label>
                <input
                  type="text"
                  required
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder="Dr. Elena Rostova"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Classroom Number</label>
                <input
                  type="text"
                  required
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Engg Hall 304"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Day of Week</label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {DAY_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Color Accent</label>
              <div className="flex items-center gap-2">
                {(['indigo', 'sky', 'emerald', 'amber', 'violet'] as ClassAccent[]).map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => setColorAccent(acc)}
                    className={`px-3 py-1.5 text-xs rounded-lg border capitalize ${
                      colorAccent === acc
                        ? 'border-white bg-[#181C28] text-white'
                        : 'border-[#232838] text-[#94A3B8]'
                    }`}
                  >
                    {acc}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={conflicts.length > 0}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-40"
              >
                {editingId ? 'Save Changes' : 'Add Class'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove class from timetable?"
        description={
          deleteTarget
            ? `This will remove ${deleteTarget.subject} (${DAY_LABELS[deleteTarget.dayOfWeek]} ${formatTime12h(deleteTarget.startTime)}) from your schedule.`
            : ''
        }
        confirmLabel="Remove Class"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteClass(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
