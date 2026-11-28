import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Compass, Edit3, MapPin, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { CampusEvent, EventCategory } from '../../types/campus.ts';
import { compressImageFile } from '../../utils/schedule.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const CATEGORIES: Array<'All' | EventCategory> = [
  'All',
  'Technical',
  'Workshop',
  'Career',
  'Cultural',
  'Sports',
];

export function EventsView() {
  const {
    profile,
    activeCollege,
    events,
    registeredEventIds,
    registerForEvent,
    cancelEventRegistration,
    saveEvent,
    deleteEvent,
    pushToast,
  } = useCampus();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | EventCategory>('All');
  const [scope, setScope] = useState<'all' | 'registered'>('all');
  const [selectedEvent, setSelectedEvent] = useState<CampusEvent | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CampusEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CampusEvent | null>(null);

  // Organizer / Admin Event Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [evtCategory, setEvtCategory] = useState<EventCategory>('Technical');
  const [eventDate, setEventDate] = useState('2026-12-15 15:00');
  const [venue, setVenue] = useState('');
  const [capacity, setCapacity] = useState(120);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<'upcoming' | 'cancelled' | 'completed'>('upcoming');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const canManageEvents = profile.role === 'organizer' || profile.role === 'admin';

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((evt) => {
      if (scope === 'registered' && !registeredEventIds.includes(evt.id)) return false;
      if (category !== 'All' && evt.category !== category) return false;
      if (
        q &&
        !evt.title.toLowerCase().includes(q) &&
        !evt.venue.toLowerCase().includes(q) &&
        !evt.organizerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, scope, registeredEventIds, category, search]);

  const openCreateModal = () => {
    setEditingId(undefined);
    setTitle('');
    setEvtCategory('Technical');
    setEventDate('2026-12-15 15:00');
    setVenue('');
    setCapacity(120);
    setDescription('');
    setImageUrl('');
    setStatus('upcoming');
    setEditorOpen(true);
  };

  const openEditModal = (evt: CampusEvent) => {
    setEditingId(evt.id);
    setTitle(evt.title);
    setEvtCategory(evt.category);
    setEventDate(evt.eventDate);
    setVenue(evt.venue);
    setCapacity(evt.capacity);
    setDescription(evt.description);
    setImageUrl(evt.imageUrl || '');
    setStatus(evt.status);
    setEditorOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 800, 140000);
      setImageUrl(compressed);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Image upload failed',
        description: err instanceof Error ? err.message : 'Unable to process image.',
      });
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !venue.trim() || !description.trim()) return;
    await saveEvent({
      id: editingId,
      title: title.trim(),
      category: evtCategory,
      eventDate: eventDate.trim(),
      venue: venue.trim(),
      capacity: Math.max(1, Number(capacity) || 50),
      description: description.trim(),
      imageUrl: imageUrl || '/src/assets/images/event_design_symposium_1795837675282.jpg',
      status,
    });
    setEditorOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            {activeCollege.name} Events
          </h2>
          <p className="text-sm text-[#94A3B8] mt-0.5 tabular-nums">
            {registeredEventIds.length} registered <span aria-hidden="true">·</span> {events.length}{' '}
            total listings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#12151E] border border-[#232838] rounded-lg">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'all' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              All Events
            </button>
            <button
              type="button"
              onClick={() => setScope('registered')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'registered'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              My Registrations ({registeredEventIds.length})
            </button>
          </div>

          {canManageEvents && (
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, venues, or organizers..."
            className="w-full bg-[#12151E] border border-[#232838] rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#6366F1]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#181C28] border-[#6366F1] text-white'
                  : 'bg-[#12151E] border-[#232838] text-[#94A3B8] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Event Grid */}
      {filteredEvents.length === 0 ? (
        <div className="bg-[#12151E] border border-[#232838] rounded-xl p-12 text-center space-y-3">
          <Compass className="w-8 h-8 text-[#6366F1] mx-auto" />
          <h3 className="text-base font-semibold text-white">No matching events</h3>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            {scope === 'registered'
              ? 'You have not registered for any upcoming events yet.'
              : 'Try clearing your search or category filter, or check back as organizers publish new sessions.'}
          </p>
          {scope === 'registered' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#6366F1] text-white"
            >
              Browse All Events
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents.map((evt) => {
            const isRegistered = registeredEventIds.includes(evt.id);
            const isFull = evt.registeredCount >= evt.capacity;
            const canEditThis =
              profile.role === 'admin' ||
              (profile.role === 'organizer' && evt.organizerId === profile.uid);

            return (
              <article
                key={evt.id}
                className="bg-[#12151E] border border-[#232838] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-video bg-[#0B0D12] relative overflow-hidden border-b border-[#232838]">
                  {evt.imageUrl && !failedImages[evt.id] ? (
                    <img
                      src={evt.imageUrl}
                      alt={evt.title}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [evt.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#181C28] to-[#0B0D12] text-[#64748B] p-4">
                      <Compass className="w-7 h-7 text-[#6366F1] mb-1.5" />
                      <span className="text-xs font-medium text-[#CBD5E1] text-center">
                        {evt.category} Event
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-[#818CF8] font-medium">
                      {evt.category} <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono tabular-nums text-[#94A3B8]">{evt.eventDate}</span>
                    </p>
                    <h3 className="text-base font-semibold text-white leading-snug">{evt.title}</h3>
                    <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {evt.description}
                    </p>
                    <p className="text-xs text-[#64748B] pt-1">
                      {evt.venue} <span aria-hidden="true">·</span> By {evt.organizerName}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#232838] flex items-center justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-[#94A3B8] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#64748B]" />
                      {evt.registeredCount}/{evt.capacity}
                    </span>

                    <div className="flex items-center gap-2">
                      {canEditThis && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(evt)}
                            aria-label={`Edit ${evt.title}`}
                            className="p-1.5 rounded-lg border border-[#232838] text-[#94A3B8] hover:text-white"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(evt)}
                            aria-label={`Delete ${evt.title}`}
                            className="p-1.5 rounded-lg border border-[#232838] text-[#94A3B8] hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedEvent(evt)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1] hover:bg-[#181C28]"
                      >
                        Details
                      </button>

                      {isRegistered ? (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(evt)}
                          className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registered</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isFull || evt.status !== 'upcoming'}
                          onClick={() => registerForEvent(evt)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-40"
                        >
                          {isFull ? 'Full' : 'Register'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg bg-[#12151E] border border-[#232838] rounded-xl overflow-hidden shadow-2xl">
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#818CF8]">
                    {selectedEvent.category} <span aria-hidden="true">·</span> {selectedEvent.status}
                  </p>
                  <h3 className="text-lg font-semibold text-white mt-1">{selectedEvent.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="text-[#64748B] hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-[#CBD5E1] leading-relaxed">{selectedEvent.description}</p>

              <div className="bg-[#0B0D12] border border-[#232838] rounded-lg p-3.5 space-y-2 text-xs text-[#94A3B8]">
                <p className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span className="font-mono tabular-nums">{selectedEvent.eventDate}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span>{selectedEvent.venue}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span>
                    Organized by {selectedEvent.organizerName} ·{' '}
                    <span className="font-mono tabular-nums">
                      {selectedEvent.registeredCount}/{selectedEvent.capacity} seats filled
                    </span>
                  </span>
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
                >
                  Close
                </button>
                {registeredEventIds.includes(selectedEvent.id) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelTarget(selectedEvent);
                      setSelectedEvent(null);
                    }}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-rose-500/30 text-rose-300"
                  >
                    Cancel Registration
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await registerForEvent(selectedEvent);
                      setSelectedEvent(null);
                    }}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
                  >
                    Confirm Registration
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Organizer / Admin Event Editor Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSaveEvent}
            className="w-full max-w-lg bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Edit Campus Event' : 'Create Campus Event'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Category</label>
                  <select
                    value={evtCategory}
                    onChange={(e) => setEvtCategory(e.target.value as EventCategory)}
                    className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Date & Time</label>
                  <input
                    type="text"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="YYYY-MM-DD HH:MM"
                    className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Venue</label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Seat Capacity</label>
                  <input
                    type="number"
                    min={1}
                    max={50000}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Cover Photo (optional)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="text-xs text-[#94A3B8] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#181C28] file:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
              >
                {editingId ? 'Save Event' : 'Publish Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel event registration?"
        description={
          cancelTarget
            ? `Release your seat for ${cancelTarget.title} (${cancelTarget.eventDate})?`
            : ''
        }
        confirmLabel="Cancel Seat"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (cancelTarget) await cancelEventRegistration(cancelTarget);
          setCancelTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete campus event?"
        description={deleteTarget ? `Permanently delete "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete Event"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteEvent(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
