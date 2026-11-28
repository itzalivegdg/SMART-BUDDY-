import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  PackageSearch,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { ItemClaim, LostFoundCategory, LostFoundItem } from '../../types/campus.ts';
import { compressImageFile } from '../../utils/schedule.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';

const CATEGORIES: Array<'All' | LostFoundCategory> = [
  'All',
  'Electronics',
  'Books & Notes',
  'ID & Keys',
  'Accessories',
  'Other',
];

export function LostFoundView() {
  const {
    profile,
    activeCollege,
    lostFoundItems,
    claims,
    createLostFoundItem,
    submitClaim,
    moderateClaim,
    updateItemStatus,
    deleteLostFoundItem,
    pushToast,
  } = useCampus();

  const [tab, setTab] = useState<'browse' | 'my-claims' | 'moderation'>('browse');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | LostFoundCategory>('All');
  const [search, setSearch] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [repType, setRepType] = useState<'lost' | 'found'>('lost');
  const [repTitle, setRepTitle] = useState('');
  const [repCategory, setRepCategory] = useState<LostFoundCategory>('Electronics');
  const [repLocation, setRepLocation] = useState('');
  const [repDate, setRepDate] = useState('2026-11-27');
  const [repDesc, setRepDesc] = useState('');
  const [repImage, setRepImage] = useState('');

  // Claim Modal
  const [claimTarget, setClaimTarget] = useState<LostFoundItem | null>(null);
  const [claimDetails, setClaimDetails] = useState('');

  // Moderation notes
  const [modNotes, setModNotes] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<LostFoundItem | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lostFoundItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.location.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [lostFoundItems, typeFilter, categoryFilter, search]);

  const myClaims = useMemo(
    () => claims.filter((c) => c.claimantId === profile.uid),
    [claims, profile.uid]
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 720, 140000);
      setRepImage(dataUrl);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : 'Unable to process image.',
      });
    }
  };

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repTitle.trim() || !repLocation.trim() || !repDesc.trim()) return;
    await createLostFoundItem({
      type: repType,
      title: repTitle.trim(),
      category: repCategory,
      location: repLocation.trim(),
      itemDate: repDate,
      description: repDesc.trim(),
      imageUrl: repImage || undefined,
    });
    setRepTitle('');
    setRepLocation('');
    setRepDesc('');
    setRepImage('');
    setReportOpen(false);
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimTarget || !claimDetails.trim()) return;
    await submitClaim(claimTarget, claimDetails.trim());
    setClaimDetails('');
    setClaimTarget(null);
  };

  const itemTitleLookup = (claim: ItemClaim) =>
    claim.itemTitle ||
    lostFoundItems.find((i) => i.id === claim.itemId)?.title ||
    'Campus Item';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Lost & Found Hub · {activeCollege.shortCode}
          </h2>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Private contact details stay protected. Ownership verification is handled through moderation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#12151E] border border-[#232838] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('browse')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === 'browse' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Browse Listings
            </button>
            <button
              type="button"
              onClick={() => setTab('my-claims')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === 'my-claims' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              My Claims ({myClaims.length})
            </button>
            {profile.role === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('moderation')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  tab === 'moderation'
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Moderation ({claims.filter((c) => c.status === 'pending').length})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Report Item</span>
          </button>
        </div>
      </div>

      {tab === 'browse' && (
        <>
          {/* Filter Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#12151E] border border-[#232838] rounded-lg">
                {(['all', 'lost', 'found'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                      typeFilter === t
                        ? 'bg-[#181C28] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search items or buildings..."
                  className="w-full bg-[#12151E] border border-[#232838] rounded-lg pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-[#64748B]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-[#181C28] border-[#6366F1] text-white'
                      : 'bg-[#12151E] border-[#232838] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="bg-[#12151E] border border-[#232838] rounded-xl p-12 text-center space-y-3">
              <PackageSearch className="w-8 h-8 text-[#6366F1] mx-auto" />
              <h3 className="text-base font-semibold text-white">No items match your filters</h3>
              <p className="text-sm text-[#94A3B8]">
                Report a lost or found item on campus to help reunite it with its owner.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item) => {
                const canModerateItem =
                  profile.role === 'admin' || item.reporterId === profile.uid;
                return (
                  <article
                    key={item.id}
                    className="bg-[#12151E] border border-[#232838] rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-[#0B0D12] border-b border-[#232838] overflow-hidden">
                      {item.imageUrl && !failedImages[item.id] ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#181C28] to-[#0B0D12] p-4">
                          <PackageSearch className="w-7 h-7 text-[#6366F1] mb-1.5" />
                          <span className="text-xs text-[#94A3B8]">{item.category}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <p className="text-xs font-medium">
                          <span
                            className={
                              item.type === 'found' ? 'text-emerald-400' : 'text-amber-400'
                            }
                          >
                            {item.type === 'found' ? 'Found Item' : 'Lost Item'}
                          </span>
                          <span className="text-[#475569] mx-1.5">·</span>
                          <span className="text-[#94A3B8]">{item.category}</span>
                          <span className="text-[#475569] mx-1.5">·</span>
                          <span className="font-mono text-[#64748B]">{item.itemDate}</span>
                        </p>
                        <h3 className="text-base font-semibold text-white">{item.title}</h3>
                        <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                        <p className="text-xs text-[#CBD5E1] flex items-center gap-1.5 pt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#818CF8]" />
                          <span>{item.location}</span>
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#232838] flex items-center justify-between gap-2">
                        <span className="text-xs text-[#94A3B8] capitalize">
                          Status: <strong className="text-white font-medium">{item.status}</strong>
                        </span>

                        <div className="flex items-center gap-2">
                          {canModerateItem && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Remove ${item.title}`}
                              className="p-1.5 rounded-lg border border-[#232838] text-[#94A3B8] hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {item.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => setClaimTarget(item)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white whitespace-nowrap"
                            >
                              {item.type === 'found' ? 'Claim Item' : 'I Found This'}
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
        </>
      )}

      {tab === 'my-claims' && (
        <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-white">Your Claim & Handover Requests</h3>
          {myClaims.length === 0 ? (
            <p className="text-sm text-[#64748B] py-8 text-center">
              You have not submitted any lost-and-found claims yet.
            </p>
          ) : (
            <div className="divide-y divide-[#232838]">
              {myClaims.map((claim) => (
                <div key={claim.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-4">
                    <h4 className="text-sm font-semibold text-white">{itemTitleLookup(claim)}</h4>
                    <span
                      className={`text-xs font-medium capitalize ${
                        claim.status === 'approved'
                          ? 'text-emerald-400'
                          : claim.status === 'rejected'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {claim.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8]">{claim.verificationDetails}</p>
                  {claim.moderatorNote && (
                    <p className="text-xs text-[#818CF8]">Moderator note: {claim.moderatorNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'moderation' && profile.role === 'admin' && (
        <section className="bg-[#12151E] border border-[#232838] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#818CF8]" />
            <h3 className="text-base font-semibold text-white">
              Administrator Claim Moderation Queue
            </h3>
          </div>

          {claims.length === 0 ? (
            <p className="text-sm text-[#64748B] py-8 text-center">No claim requests pending review.</p>
          ) : (
            <div className="divide-y divide-[#232838]">
              {claims.map((claim) => (
                <div key={claim.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">{itemTitleLookup(claim)}</p>
                      <p className="text-xs text-[#94A3B8]">
                        Claimant: {claim.claimantName} <span aria-hidden="true">·</span>{' '}
                        {claim.createdAtLabel}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium capitalize ${
                        claim.status === 'approved'
                          ? 'text-emerald-400'
                          : claim.status === 'rejected'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {claim.status}
                    </span>
                  </div>

                  <p className="text-xs text-[#CBD5E1] bg-[#0B0D12] border border-[#232838] rounded-lg p-3">
                    {claim.verificationDetails}
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      placeholder="Optional pickup desk or rejection note..."
                      value={modNotes[claim.id] || ''}
                      onChange={(e) =>
                        setModNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                      }
                      className="flex-1 bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          moderateClaim(claim, 'approved', modNotes[claim.id] || 'Approved for desk pickup')
                        }
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          moderateClaim(claim, 'rejected', modNotes[claim.id] || 'Verification details did not match')
                        }
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => updateItemStatus(claim.itemId, 'resolved')}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1] hover:bg-[#181C28]"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Report Item Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCreateReport}
            className="w-full max-w-lg bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Report Lost or Found Item</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0D12] border border-[#232838] rounded-lg">
              <button
                type="button"
                onClick={() => setRepType('lost')}
                className={`py-1.5 text-xs font-medium rounded-md ${
                  repType === 'lost' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8]'
                }`}
              >
                I Lost an Item
              </button>
              <button
                type="button"
                onClick={() => setRepType('found')}
                className={`py-1.5 text-xs font-medium rounded-md ${
                  repType === 'found' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8]'
                }`}
              >
                I Found an Item
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={repTitle}
                  onChange={(e) => setRepTitle(e.target.value)}
                  placeholder="e.g. Silver Calculator TI-84"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Category</label>
                  <select
                    value={repCategory}
                    onChange={(e) => setRepCategory(e.target.value as LostFoundCategory)}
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
                  <label className="block text-xs text-[#94A3B8] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={repDate}
                    onChange={(e) => setRepDate(e.target.value)}
                    className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">Campus Location</label>
                <input
                  type="text"
                  required
                  value={repLocation}
                  onChange={(e) => setRepLocation(e.target.value)}
                  placeholder="e.g. Science Building Room 204"
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Description (omit private email or phone numbers)
                </label>
                <textarea
                  rows={3}
                  required
                  value={repDesc}
                  onChange={(e) => setRepDesc(e.target.value)}
                  placeholder="Describe color, brand, or where it was turned in..."
                  className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1.5">Item Photograph (optional)</label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B0D12] border border-[#232838] text-xs text-[#CBD5E1] cursor-pointer hover:border-[#6366F1]">
                  <Upload className="w-3.5 h-3.5 text-[#818CF8]" />
                  <span>{repImage ? 'Replace Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
                {repImage && (
                  <img
                    src={repImage}
                    alt="Uploaded item preview"
                    className="mt-2 h-24 rounded-lg object-cover border border-[#232838]"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
              >
                Publish Listing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Claim Verification Modal */}
      {claimTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handleClaimSubmit}
            className="w-full max-w-md bg-[#12151E] border border-[#232838] rounded-xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Submit Ownership Verification</h3>
              <button
                type="button"
                onClick={() => setClaimTarget(null)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Your verification note for <strong className="text-white">{claimTarget.title}</strong> is shared privately with campus moderators—never posted publicly.
            </p>
            <textarea
              required
              rows={4}
              value={claimDetails}
              onChange={(e) => setClaimDetails(e.target.value)}
              placeholder="Provide identifying marks, stickers, serial suffix, or contents..."
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClaimTarget(null)}
                className="px-4 py-2 text-sm rounded-lg border border-[#232838] text-[#94A3B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
              >
                Submit Claim
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Lost & Found listing?"
        description={deleteTarget ? `Delete "${deleteTarget.title}" from the hub?` : ''}
        confirmLabel="Remove Listing"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) await deleteLostFoundItem(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
