import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  Clock,
  Compass,
  Megaphone,
  PackageSearch,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import {
  DAY_LABELS,
  formatTime12h,
  getTodayDayKey,
  getUpcomingAndActiveClass,
  parseTimeToMinutes,
} from '../../utils/schedule.ts';

export function DashboardView() {
  const {
    profile,
    activeCollege,
    timetable,
    tasks,
    events,
    registeredEventIds,
    announcements,
    notifications,
    activities,
    setActiveModule,
    addTask,
    toggleTask,
    deleteTask,
    registerForEvent,
    publishAnnouncement,
    deleteAnnouncement,
    markNotificationRead,
  } = useCampus();

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDue, setTaskDue] = useState('2026-12-04');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'important' | 'urgent'>('important');

  const todayKey = getTodayDayKey();
  const todaysClasses = useMemo(
    () =>
      timetable
        .filter((c) => c.dayOfWeek === todayKey)
        .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime)),
    [timetable, todayKey]
  );

  const nextClass = useMemo(() => getUpcomingAndActiveClass(timetable), [timetable]);
  const pendingTasks = tasks.filter((t) => !t.completed);
  const unreadNotifications = notifications.filter((n) => !n.isRead);
  const firstName = profile.fullName.split(' ')[0] || 'Student';

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskSubject.trim()) return;
    await addTask({
      title: taskTitle.trim(),
      subject: taskSubject.trim(),
      dueDate: taskDue,
      priority: taskPriority,
    });
    setTaskTitle('');
    setTaskSubject('');
    setShowTaskForm(false);
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    await publishAnnouncement({
      title: annTitle.trim(),
      content: annContent.trim(),
      priority: annPriority,
    });
    setAnnTitle('');
    setAnnContent('');
    setShowAnnouncementModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Student Summary Strip */}
      <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-white">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[#E2E8F0] font-medium">{activeCollege.name}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.course}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.semester}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{profile.role}</span>
          </p>
        </div>

        {/* Next Class Spotlight */}
        <div className="bg-[#0B0D12] border border-[#232838] rounded-lg px-4 py-3 flex items-center justify-between gap-4 shrink-0 lg:min-w-[300px]">
          {nextClass ? (
            <>
              <div className="min-w-0">
                <p className="text-xs text-[#818CF8] font-medium">
                  {nextClass.status === 'in-progress'
                    ? 'In progress now'
                    : nextClass.status === 'upcoming-today'
                      ? `Next today in ${nextClass.minutesRemaining}m`
                      : `Next on ${DAY_LABELS[nextClass.entry.dayOfWeek]}`}
                </p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  {nextClass.entry.subject}
                </p>
                <p className="text-xs text-[#64748B] font-mono tabular-nums mt-0.5">
                  {formatTime12h(nextClass.entry.startTime)} · {nextClass.entry.room}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('timetable')}
                className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#181C28] transition-colors shrink-0"
                aria-label="Open timetable"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between w-full gap-3">
              <div>
                <p className="text-xs text-[#64748B]">Schedule</p>
                <p className="text-sm text-[#CBD5E1]">No classes scheduled yet</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('timetable')}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] text-white whitespace-nowrap"
              >
                Add Class
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Quick-Access Shortcuts */}
      <section aria-label="Quick shortcuts" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Manage Timetable',
            meta: `${timetable.length} weekly classes`,
            icon: Calendar,
            mod: 'timetable' as const,
          },
          {
            label: 'Campus Events',
            meta: `${events.length} upcoming`,
            icon: Compass,
            mod: 'events' as const,
          },
          {
            label: 'Lost & Found Hub',
            meta: 'Report or claim item',
            icon: PackageSearch,
            mod: 'lost-found' as const,
          },
          {
            label: 'AI Study Tutor',
            meta: 'Quizzes & exam prep',
            icon: Sparkles,
            mod: 'ai-study' as const,
          },
        ].map((shortcut) => {
          const Icon = shortcut.icon;
          return (
            <button
              key={shortcut.mod}
              type="button"
              onClick={() => setActiveModule(shortcut.mod)}
              className="text-left bg-[#12151E] hover:bg-[#181C28] border border-[#232838] hover:border-[#333A52] rounded-xl p-4 transition-colors group"
            >
              <div className="flex items-center justify-between mb-2.5">
                <Icon className="w-4 h-4 text-[#818CF8]" />
                <ArrowUpRight className="w-3.5 h-3.5 text-[#475569] group-hover:text-[#94A3B8] transition-colors" />
              </div>
              <p className="text-sm font-medium text-white">{shortcut.label}</p>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">{shortcut.meta}</p>
            </button>
          );
        })}
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Today's Classes + Pending Tasks */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Class Schedule */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {DAY_LABELS[todayKey]} Schedule
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                  {todaysClasses.length} {todaysClasses.length === 1 ? 'class' : 'classes'} scheduled
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('timetable')}
                className="text-xs font-medium text-[#818CF8] hover:text-white transition-colors whitespace-nowrap"
              >
                Full timetable
              </button>
            </div>

            {todaysClasses.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-[#232838] rounded-lg space-y-2.5">
                <Clock className="w-5 h-5 text-[#475569] mx-auto" />
                <p className="text-sm text-[#94A3B8]">No classes scheduled for {DAY_LABELS[todayKey]}.</p>
                <button
                  type="button"
                  onClick={() => setActiveModule('timetable')}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#181C28] hover:bg-[#232838] text-white border border-[#2A3147]"
                >
                  Open Smart Timetable
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#232838]">
                {todaysClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {cls.subject}
                        {cls.courseCode ? (
                          <span className="text-xs text-[#64748B] font-mono ml-2">
                            {cls.courseCode}
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {cls.faculty} <span aria-hidden="true">·</span> {cls.room}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap shrink-0">
                      {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pending Tasks */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">Pending Coursework & Tasks</h3>
                <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                  {pendingTasks.length} remaining of {tasks.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTaskForm((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>

            {showTaskForm && (
              <form
                onSubmit={handleCreateTask}
                className="p-3.5 rounded-lg bg-[#0B0D12] border border-[#232838] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Task or exam topic"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Subject (e.g. CS 441)"
                    value={taskSubject}
                    onChange={(e) => setTaskSubject(e.target.value)}
                    className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={taskDue}
                      onChange={(e) => setTaskDue(e.target.value)}
                      className="bg-[#12151E] border border-[#232838] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                    <select
                      value={taskPriority}
                      onChange={(e) =>
                        setTaskPriority(e.target.value as 'low' | 'medium' | 'high')
                      }
                      className="bg-[#12151E] border border-[#232838] rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="high">High priority</option>
                      <option value="medium">Medium priority</option>
                      <option value="low">Low priority</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTaskForm(false)}
                      className="px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>
            )}

            {tasks.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4 text-center">
                No study tasks yet. Add an assignment or exam milestone above.
              </p>
            ) : (
              <div className="divide-y divide-[#232838]">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1 group"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          task.completed
                            ? 'bg-[#6366F1] border-[#6366F1] text-white'
                            : 'border-[#333A52] group-hover:border-[#6366F1]'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            task.completed ? 'line-through text-[#64748B]' : 'text-white'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                          {task.subject} <span aria-hidden="true">·</span> Due{' '}
                          <span className="font-mono tabular-nums">{task.dueDate}</span>{' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span
                            className={
                              task.priority === 'high'
                                ? 'text-amber-400'
                                : task.priority === 'medium'
                                  ? 'text-[#818CF8]'
                                  : 'text-[#64748B]'
                            }
                          >
                            {task.priority} priority
                          </span>
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="p-1.5 text-[#475569] hover:text-rose-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Events Summary */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-base font-semibold text-white">Upcoming Campus Events</h3>
              <button
                type="button"
                onClick={() => setActiveModule('events')}
                className="text-xs font-medium text-[#818CF8] hover:text-white whitespace-nowrap"
              >
                Browse all
              </button>
            </div>
            {events.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4 text-center">
                No events posted yet for {activeCollege.name}.
              </p>
            ) : (
              <div className="divide-y divide-[#232838]">
                {events.slice(0, 3).map((evt) => {
                  const isReg = registeredEventIds.includes(evt.id);
                  return (
                    <div
                      key={evt.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{evt.title}</p>
                        <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
                          {evt.category} <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono tabular-nums">{evt.eventDate}</span>{' '}
                          <span aria-hidden="true">·</span> {evt.venue}
                        </p>
                      </div>
                      {isReg ? (
                        <button
                          type="button"
                          onClick={() => setActiveModule('events')}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-500/30 text-emerald-400 whitespace-nowrap shrink-0"
                        >
                          Registered
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => registerForEvent(evt)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#181C28] hover:bg-[#6366F1] text-white border border-[#2A3147] transition-colors whitespace-nowrap shrink-0"
                        >
                          Register
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Announcements, Notifications & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Announcements */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#818CF8]" />
                <h3 className="text-base font-semibold text-white">Campus Announcements</h3>
              </div>
              {profile.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => setShowAnnouncementModal(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              )}
            </div>

            {announcements.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4 text-center">
                No announcements published for {activeCollege.name}.
              </p>
            ) : (
              <div className="divide-y divide-[#232838]">
                {announcements.map((ann) => (
                  <article key={ann.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-medium text-white leading-snug">{ann.title}</h4>
                      {profile.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(ann.id)}
                          aria-label={`Delete announcement ${ann.title}`}
                          className="text-[#475569] hover:text-rose-400 p-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{ann.content}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {ann.authorName} <span aria-hidden="true">·</span> {ann.createdAtLabel}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span
                        className={
                          ann.priority === 'urgent'
                            ? 'text-rose-400 font-medium'
                            : ann.priority === 'important'
                              ? 'text-amber-400 font-medium'
                              : 'text-[#64748B]'
                        }
                      >
                        {ann.priority}
                      </span>
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Unread Notifications */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#818CF8]" />
                <h3 className="text-base font-semibold text-white">Unread Alerts</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('notifications')}
                className="text-xs font-medium text-[#818CF8] hover:text-white whitespace-nowrap"
              >
                Open inbox
              </button>
            </div>

            {unreadNotifications.length === 0 ? (
              <p className="text-sm text-[#64748B] py-3 text-center">You are all caught up.</p>
            ) : (
              <div className="divide-y divide-[#232838]">
                {unreadNotifications.slice(0, 3).map((ntf) => (
                  <div key={ntf.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{ntf.title}</p>
                      <p className="text-xs text-[#94A3B8] mt-0.5 line-clamp-2">{ntf.message}</p>
                      <p className="text-[11px] text-[#64748B] mt-1">{ntf.createdAtLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => markNotificationRead(ntf.id)}
                      className="text-xs text-[#818CF8] hover:text-white whitespace-nowrap shrink-0"
                    >
                      Mark read
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Activity */}
          <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-3.5">
            <h3 className="text-base font-semibold text-white">Recent Activity</h3>
            <div className="divide-y divide-[#232838]">
              {activities.slice(0, 4).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm text-[#E2E8F0]">{act.label}</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {act.detail} <span aria-hidden="true">·</span> {act.timestamp}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Admin Announcement Modal */}
      {showAnnouncementModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handlePublishAnnouncement}
            className="w-full max-w-md bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Publish Campus Announcement</h3>
              <button
                type="button"
                onClick={() => setShowAnnouncementModal(false)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement headline"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Priority</label>
                <select
                  value={annPriority}
                  onChange={(e) =>
                    setAnnPriority(e.target.value as 'normal' | 'important' | 'urgent')
                  }
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Details</label>
                <textarea
                  required
                  rows={4}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Write the official notice for students at this college..."
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAnnouncementModal(false)}
                className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
              >
                Publish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
