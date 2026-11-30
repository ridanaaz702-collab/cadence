import { useMemo, useState } from 'react';
import { InsightsView } from './components/InsightsView';
import { ReviewSessionView } from './components/ReviewSessionView';
import { ScheduleView } from './components/ScheduleView';
import { SubjectModal } from './components/SubjectModal';
import { SubjectsView } from './components/SubjectsView';
import { TodayView } from './components/TodayView';
import { TopBar } from './components/TopBar';
import { TopicModal } from './components/TopicModal';
import { useStudyStore } from './hooks/useStudyStore';
import { StudyItem, Subject, ViewTab } from './types/study';
import { buildDueReviewQueue, getTodayISO } from './utils/sm2';

export default function App() {
  const store = useStudyStore();
  const [activeTab, setActiveTab] = useState<ViewTab>('today');
  const [sessionQueueIds, setSessionQueueIds] = useState<string[]>([]);

  // Modal states
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<StudyItem | null>(null);
  const [topicDefaultSubjectId, setTopicDefaultSubjectId] = useState<
    string | undefined
  >(undefined);

  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const today = getTodayISO();

  const dueQueue = useMemo(() => {
    return buildDueReviewQueue(store.items, today);
  }, [store.items, today]);

  const handleStartSession = (customIds?: string[]) => {
    const ids =
      customIds && customIds.length > 0
        ? customIds
        : dueQueue.map((item) => item.id);
    if (ids.length === 0) return;
    setSessionQueueIds(ids);
    setActiveTab('session');
  };

  const handleOpenAddTopic = (defaultSubjectId?: string) => {
    setEditingTopic(null);
    setTopicDefaultSubjectId(defaultSubjectId);
    setIsTopicModalOpen(true);
  };

  const handleOpenEditTopic = (item: StudyItem) => {
    setEditingTopic(item);
    setTopicDefaultSubjectId(item.subjectId);
    setIsTopicModalOpen(true);
  };

  const handleOpenAddSubject = () => {
    setEditingSubject(null);
    setIsSubjectModalOpen(true);
  };

  const handleOpenEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setIsSubjectModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        dueCount={dueQueue.length}
        onStartSession={() => handleStartSession()}
        onExitSession={() => setActiveTab('today')}
      />

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'today' && (
          <TodayView
            subjects={store.subjects}
            items={store.items}
            reviewLogs={store.reviewLogs}
            settings={store.settings}
            onUpdateSettings={store.updateSettings}
            onStartSession={handleStartSession}
            onAddTopic={() => handleOpenAddTopic()}
            onEditTopic={handleOpenEditTopic}
            onDeleteTopic={store.deleteItem}
            onAddSubject={handleOpenAddSubject}
          />
        )}

        {activeTab === 'subjects' && (
          <SubjectsView
            subjects={store.subjects}
            items={store.items}
            onAddSubject={handleOpenAddSubject}
            onEditSubject={handleOpenEditSubject}
            onDeleteSubject={store.deleteSubject}
            onAddTopic={handleOpenAddTopic}
            onEditTopic={handleOpenEditTopic}
            onDeleteTopic={store.deleteItem}
            onStartSession={handleStartSession}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            subjects={store.subjects}
            items={store.items}
            settings={store.settings}
            onPullForward={store.pullForwardToToday}
            onStartSession={handleStartSession}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsView
            subjects={store.subjects}
            items={store.items}
            reviewLogs={store.reviewLogs}
            fullState={{
              subjects: store.subjects,
              items: store.items,
              reviewLogs: store.reviewLogs,
              settings: store.settings,
            }}
            onImportState={store.importState}
            onResetSampleData={store.resetToSampleData}
            onClearAllData={store.clearAllData}
          />
        )}

        {activeTab === 'session' && (
          <ReviewSessionView
            queueIds={sessionQueueIds}
            items={store.items}
            subjects={store.subjects}
            maxIntervalDays={store.settings.maximumIntervalDays}
            onRecordReview={store.recordReview}
            onFinish={() => setActiveTab('today')}
            onGoToSchedule={() => setActiveTab('schedule')}
          />
        )}
      </main>

      <TopicModal
        isOpen={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        subjects={store.subjects}
        initialItem={editingTopic}
        defaultSubjectId={topicDefaultSubjectId}
        onSave={(data) => {
          if (editingTopic) {
            store.updateItem(editingTopic.id, data);
          } else {
            store.addItem(data);
          }
        }}
      />

      <SubjectModal
        isOpen={isSubjectModalOpen}
        onClose={() => setIsSubjectModalOpen(false)}
        initialSubject={editingSubject}
        onSave={(data) => {
          if (editingSubject) {
            store.updateSubject(editingSubject.id, data);
          } else {
            store.addSubject(data);
          }
        }}
      />
    </div>
  );
}
