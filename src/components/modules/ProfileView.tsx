import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, LogIn, LogOut, Plus, Shield, Upload } from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { UserRole } from '../../types/campus.ts';
import { compressImageFile } from '../../utils/schedule.ts';

export function ProfileView() {
  const {
    isPreviewMode,
    profile,
    colleges,
    managedUsers,
    updateProfile,
    createCollege,
    signInWithGoogle,
    logout,
    triggerPasswordReset,
    updateUserRole,
    pushToast,
  } = useCampus();

  const [fullName, setFullName] = useState(profile.fullName);
  const [collegeId, setCollegeId] = useState(profile.collegeId);
  const [course, setCourse] = useState(profile.course);
  const [department, setDepartment] = useState(profile.department);
  const [semester, setSemester] = useState(profile.semester);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [prefs, setPrefs] = useState(profile.notificationPreferences);
  const [saving, setSaving] = useState(false);

  const [addingCollege, setAddingCollege] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newDomain, setNewDomain] = useState('');

  useEffect(() => {
    setFullName(profile.fullName);
    setCollegeId(profile.collegeId);
    setCourse(profile.course);
    setDepartment(profile.department);
    setSemester(profile.semester);
    setAvatarUrl(profile.avatarUrl);
    setPrefs(profile.notificationPreferences);
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 360, 120000);
      setAvatarUrl(dataUrl);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : 'Unable to process photo.',
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      const selectedCollege = colleges.find((c) => c.id === collegeId);
      await updateProfile({
        fullName: fullName.trim(),
        collegeId: selectedCollege?.id || profile.collegeId,
        collegeName: selectedCollege?.name || profile.collegeName,
        course: course.trim(),
        department: department.trim(),
        semester: semester.trim(),
        avatarUrl,
        notificationPreferences: prefs,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCode.trim() || !newCity.trim() || !newDomain.trim()) return;
    const created = await createCollege({
      name: newName,
      shortCode: newCode,
      city: newCity,
      domain: newDomain,
    });
    setCollegeId(created.id);
    setNewName('');
    setNewCode('');
    setNewCity('');
    setNewDomain('');
    setAddingCollege(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">Profile & Account Settings</h2>
        <p className="text-sm text-[#94A3B8] mt-0.5">
          Manage your academic identity, institution affiliation, notification preferences, and session security.
        </p>
      </div>

      {/* Main Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-6"
      >
        {/* Photo & Identity */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#232838]">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-cover border border-[#232838]"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[#181C28] border border-[#232838] flex items-center justify-center text-lg font-semibold text-[#818CF8]">
              {fullName
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C28] border border-[#2A3147] text-xs font-medium text-white cursor-pointer hover:border-[#6366F1]">
                <Upload className="w-3.5 h-3.5 text-[#818CF8]" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white"
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-xs text-[#64748B]">
              Role: <span className="text-[#CBD5E1] capitalize">{profile.role}</span> · Email:{' '}
              <span className="font-mono">{profile.email}</span>
            </p>
          </div>
        </div>

        {/* Academic Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Account Email (Read-only)
            </label>
            <input
              type="email"
              readOnly
              value={profile.email}
              className="w-full bg-[#0B0D12]/60 border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-[#64748B] font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#94A3B8]">College / University</label>
              <button
                type="button"
                onClick={() => setAddingCollege((v) => !v)}
                className="text-xs font-medium text-[#818CF8] hover:text-white flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingCollege ? 'Cancel new college' : 'Register new college'}</span>
              </button>
            </div>
            <select
              value={collegeId}
              onChange={(e) => setCollegeId(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-white"
            >
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Course</label>
            <input
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Department</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Semester</label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="pt-4 border-t border-[#232838] space-y-3">
          <h3 className="text-sm font-semibold text-white">Notification Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'classReminders', label: 'Upcoming class reminders' },
                { key: 'eventUpdates', label: 'Campus event updates & confirmations' },
                { key: 'lostFoundUpdates', label: 'Lost & found claim status alerts' },
                { key: 'announcements', label: 'Official college announcements' },
              ] as const
            ).map((pref) => (
              <label
                key={pref.key}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0D12] border border-[#232838] cursor-pointer"
              >
                <span className="text-xs text-[#CBD5E1]">{pref.label}</span>
                <input
                  type="checkbox"
                  checked={prefs[pref.key]}
                  onChange={(e) =>
                    setPrefs((prev) => ({ ...prev, [pref.key]: e.target.checked }))
                  }
                  className="accent-[#6366F1]"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>

      {/* Register New College Form */}
      {addingCollege && (
        <form
          onSubmit={handleAddCollege}
          className="bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#818CF8]" />
            <h3 className="text-base font-semibold text-white">Register New College</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Institution Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="Short Code (e.g. PTU)"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              className="bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="City, State"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="Academic Domain (e.g. university.edu)"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              className="bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
            >
              Create & Switch to College
            </button>
          </div>
        </form>
      )}

      {/* Account & Session Security */}
      <section className="bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#818CF8]" />
          <h3 className="text-base font-semibold text-white">Account Security & Session</h3>
        </div>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          {isPreviewMode
            ? 'You are currently exploring Campus Buddy in interactive preview mode. Sign in with Google to persist your timetable, events, claims, and AI study threads.'
            : 'Signed in via verified Google OAuth session. Your personal timetable, tasks, and AI threads are scoped exclusively to your account.'}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {isPreviewMode ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={triggerPasswordReset}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1] hover:bg-[#181C28]"
              >
                Send Account Recovery Email
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Admin Member Role Management (Authenticated Admins only) */}
      {!isPreviewMode && profile.role === 'admin' && managedUsers.length > 0 && (
        <section className="bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#818CF8]" />
            <h3 className="text-base font-semibold text-white">Campus Role Directory</h3>
          </div>
          <div className="divide-y divide-[#232838]">
            {managedUsers.map((member) => (
              <div
                key={member.uid}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{member.fullName}</p>
                  <p className="text-xs text-[#64748B] truncate font-mono">
                    {member.email} · {member.collegeName}
                  </p>
                </div>
                <select
                  value={member.role}
                  onChange={(e) => updateUserRole(member.uid, e.target.value as UserRole)}
                  className="bg-[#0B0D12] border border-[#232838] rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="student">Student</option>
                  <option value="organizer">Organizer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
