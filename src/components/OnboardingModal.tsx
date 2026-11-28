import React, { useState } from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import { useCampus } from '../context/CampusContext.tsx';

export function OnboardingModal() {
  const { needsOnboarding, profile, colleges, completeOnboarding, createCollege } = useCampus();

  const [fullName, setFullName] = useState(profile.fullName || '');
  const [collegeId, setCollegeId] = useState(profile.collegeId || colleges[0]?.id || '');
  const [course, setCourse] = useState(profile.course || 'B.S. Computer Science');
  const [department, setDepartment] = useState(profile.department || 'Computer Science');
  const [semester, setSemester] = useState(profile.semester || 'Semester 1');
  const [addingCollege, setAddingCollege] = useState(false);
  const [newCollegeName, setNewCollegeName] = useState('');
  const [newCollegeCode, setNewCollegeCode] = useState('');
  const [newCollegeCity, setNewCollegeCity] = useState('');
  const [newCollegeDomain, setNewCollegeDomain] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!needsOnboarding) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setSaving(true);
    try {
      let targetCollegeId = collegeId;
      if (addingCollege) {
        if (!newCollegeName.trim() || !newCollegeCode.trim() || !newCollegeCity.trim() || !newCollegeDomain.trim()) {
          setError('Please complete all new institution fields.');
          setSaving(false);
          return;
        }
        const created = await createCollege({
          name: newCollegeName,
          shortCode: newCollegeCode,
          city: newCollegeCity,
          domain: newCollegeDomain,
        });
        targetCollegeId = created.id;
      }

      await completeOnboarding({
        fullName: fullName.trim(),
        collegeId: targetCollegeId,
        course: course.trim() || 'Undergraduate',
        department: department.trim() || 'General Studies',
        semester: semester.trim() || 'Semester 1',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save academic profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-[#818CF8]" />
          </div>
          <div>
            <h2 id="onboarding-title" className="text-lg font-semibold text-white">
              Set Up Your Campus Profile
            </h2>
            <p className="text-sm text-[#94A3B8] mt-0.5">
              Connect to your college so events, announcements, and lost & found listings match your campus.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          {!addingCollege ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#94A3B8]">College / University</label>
                <button
                  type="button"
                  onClick={() => setAddingCollege(true)}
                  className="text-xs font-medium text-[#818CF8] hover:text-white flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add institution</span>
                </button>
              </div>
              <select
                value={collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#6366F1]"
              >
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-[#0B0D12] border border-[#232838] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white">Register New College</span>
                <button
                  type="button"
                  onClick={() => setAddingCollege(false)}
                  className="text-xs text-[#94A3B8] hover:text-white"
                >
                  Choose existing
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="College Name"
                  value={newCollegeName}
                  onChange={(e) => setNewCollegeName(e.target.value)}
                  className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Short Code (e.g. MIT)"
                  value={newCollegeCode}
                  onChange={(e) => setNewCollegeCode(e.target.value)}
                  className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="City, State"
                  value={newCollegeCity}
                  onChange={(e) => setNewCollegeCity(e.target.value)}
                  className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Domain (e.g. college.edu)"
                  value={newCollegeDomain}
                  onChange={(e) => setNewCollegeDomain(e.target.value)}
                  className="bg-[#12151E] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Course</label>
              <input
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Semester</label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6366F1]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Enter Workspace'}
          </button>
        </div>
      </form>
    </div>
  );
}
