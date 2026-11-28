import { CampusProvider, useCampus } from './context/CampusContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { OnboardingModal } from './components/OnboardingModal.tsx';
import { ToastContainer } from './components/ui/ToastContainer.tsx';
import { DashboardView } from './components/modules/DashboardView.tsx';
import { TimetableView } from './components/modules/TimetableView.tsx';
import { EventsView } from './components/modules/EventsView.tsx';
import { LostFoundView } from './components/modules/LostFoundView.tsx';
import { AiStudyView } from './components/modules/AiStudyView.tsx';
import { NotificationsView } from './components/modules/NotificationsView.tsx';
import { ProfileView } from './components/modules/ProfileView.tsx';

function WorkspaceContent() {
  const { activeModule, loadingData, toasts, dismissToast } = useCampus();

  return (
    <>
      <AppShell>
        {loadingData ? (
          <div className="space-y-4">
            <div className="h-28 rounded-xl bg-[#12151E] border border-[#232838] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="h-64 rounded-xl bg-[#12151E] border border-[#232838] animate-pulse" />
              <div className="h-64 rounded-xl bg-[#12151E] border border-[#232838] animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {activeModule === 'dashboard' && <DashboardView />}
            {activeModule === 'timetable' && <TimetableView />}
            {activeModule === 'events' && <EventsView />}
            {activeModule === 'lost-found' && <LostFoundView />}
            {activeModule === 'ai-study' && <AiStudyView />}
            {activeModule === 'notifications' && <NotificationsView />}
            {activeModule === 'profile' && <ProfileView />}
          </>
        )}
      </AppShell>
      <OnboardingModal />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CampusProvider>
        <WorkspaceContent />
      </CampusProvider>
    </ErrorBoundary>
  );
}
