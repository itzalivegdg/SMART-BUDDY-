import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { QuizPayload, StudyMode } from '../../types/campus.ts';

const MODE_LABELS: Array<{ id: StudyMode; label: string; hint: string }> = [
  { id: 'tutor', label: 'Study Tutor', hint: 'Ask academic questions' },
  { id: 'explain', label: 'Explain Concept', hint: 'Break down tough topics' },
  { id: 'summarize', label: 'Summarize', hint: 'Structured revision notes' },
  { id: 'quiz', label: 'Practice Quiz', hint: 'Interactive graded quiz' },
  { id: 'exam_prep', label: 'Exam Prep', hint: 'Schedule-aware cram plan' },
];

function InteractiveQuizCard({ quiz }: { quiz: QuizPayload }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const score = useMemo(() => {
    if (!submitted) return 0;
    return quiz.questions.reduce(
      (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
      0
    );
  }, [quiz.questions, answers, submitted]);

  return (
    <div className="mt-3 bg-[#0B0D12] border border-[#232838] rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-[#232838] pb-3">
        <div>
          <h4 className="text-sm font-semibold text-white">{quiz.title}</h4>
          <p className="text-xs text-[#94A3B8]">{quiz.topic}</p>
        </div>
        {submitted && (
          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-400">
            {score}/{quiz.questions.length} Correct
          </span>
        )}
      </div>

      <div className="space-y-4">
        {quiz.questions.map((q, idx) => {
          const picked = answers[q.id];
          return (
            <div key={q.id} className="space-y-2">
              <p className="text-sm font-medium text-[#F8FAFC]">
                {idx + 1}. {q.prompt}
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isCorrect = q.correctIndex === optIdx;
                  let style =
                    'bg-[#12151E] border-[#232838] text-[#CBD5E1] hover:border-[#333A52]';
                  if (submitted) {
                    if (isCorrect) {
                      style = 'bg-emerald-500/12 border-emerald-500/40 text-emerald-200';
                    } else if (isPicked && !isCorrect) {
                      style = 'bg-rose-500/12 border-rose-500/40 text-rose-200';
                    }
                  } else if (isPicked) {
                    style = 'bg-[#6366F1]/15 border-[#6366F1] text-white';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <p className="text-xs text-[#94A3B8] leading-relaxed pt-1">
                  <strong className="text-[#CBD5E1]">Explanation:</strong> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#232838]">
        {submitted ? (
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setSubmitted(false);
            }}
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1]"
          >
            Retake Quiz
          </button>
        ) : (
          <button
            type="button"
            disabled={Object.keys(answers).length < quiz.questions.length}
            onClick={() => setSubmitted(true)}
            className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-40"
          >
            Check Answers
          </button>
        )}
      </div>
    </div>
  );
}

function FormattedProse({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#E2E8F0]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1.5" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="text-sm font-semibold text-white pt-1">
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className="text-base font-semibold text-white pt-1">
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <p key={i} className="pl-3 flex gap-2">
              <span className="text-[#818CF8]" aria-hidden="true">
                •
              </span>
              <span>{trimmed.slice(2).replace(/\*\*/g, '')}</span>
            </p>
          );
        }
        return <p key={i}>{trimmed.replace(/\*\*/g, '')}</p>;
      })}
    </div>
  );
}

export function AiStudyView() {
  const {
    activeCollege,
    timetable,
    tasks,
    aiThreads,
    aiMessages,
    aiConfigured,
    getIdToken,
    createAiThread,
    deleteAiThread,
    appendAiMessage,
    pushToast,
  } = useCampus();

  const [selectedThreadId, setSelectedThreadId] = useState<string>(aiThreads[0]?.id || '');
  const [mode, setMode] = useState<StudyMode>('tutor');
  const [subject, setSubject] = useState<string>('');
  const [includeContext, setIncludeContext] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedThreadId && aiThreads.length > 0) {
      setSelectedThreadId(aiThreads[0].id);
    }
  }, [aiThreads, selectedThreadId]);

  const subjectOptions = useMemo(() => {
    const unique = Array.from(new Set(timetable.map((c) => c.subject)));
    return unique;
  }, [timetable]);

  const activeThread = useMemo(
    () => aiThreads.find((t) => t.id === selectedThreadId) || null,
    [aiThreads, selectedThreadId]
  );

  const currentMessages = activeThread ? aiMessages[activeThread.id] || [] : [];

  const handleNewThread = async () => {
    const newThread = await createAiThread({
      title: subject ? `${subject} Study Session` : 'New Study Session',
      subject: subject || subjectOptions[0] || 'General Studies',
      mode,
    });
    setSelectedThreadId(newThread.id);
    setConfigError(null);
  };

  const handleSend = async (e?: React.FormEvent, overridePrompt?: string) => {
    if (e) e.preventDefault();
    const messageText = (overridePrompt ?? prompt).trim();
    if (!messageText || sending) return;

    setSending(true);
    setConfigError(null);

    try {
      let threadId = activeThread?.id;
      if (!threadId) {
        const created = await createAiThread({
          title: messageText.slice(0, 48),
          subject: subject || subjectOptions[0] || 'General Studies',
          mode,
        });
        threadId = created.id;
        setSelectedThreadId(created.id);
      }

      const historyPayload = (aiMessages[threadId] || []).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      await appendAiMessage({
        threadId,
        role: 'user',
        content: messageText,
      });

      if (!overridePrompt) setPrompt('');

      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/ai/study', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode,
          message: messageText,
          subject: subject || activeThread?.subject || '',
          collegeName: activeCollege.name,
          history: historyPayload,
          includeScheduleContext: includeContext,
          timetable: includeContext
            ? timetable.map((c) => ({
                subject: c.subject,
                courseCode: c.courseCode,
                dayOfWeek: c.dayOfWeek,
                startTime: c.startTime,
                endTime: c.endTime,
              }))
            : [],
          tasks: includeContext
            ? tasks
                .filter((t) => !t.completed)
                .map((t) => ({
                  title: t.title,
                  subject: t.subject,
                  dueDate: t.dueDate,
                  priority: t.priority,
                }))
            : [],
        }),
      });

      const data = (await res.json()) as {
        content?: string;
        quizData?: QuizPayload | null;
        error?: string;
        errorCode?: string;
      };

      if (!res.ok) {
        if (data.errorCode === 'GEMINI_NOT_CONFIGURED' || data.errorCode === 'GEMINI_KEY_INVALID') {
          setConfigError(
            data.error ||
              'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
          );
        } else {
          pushToast({
            type: 'error',
            title: 'Study Assistant Error',
            description: data.error || 'Unable to reach Gemini study service.',
          });
        }
        return;
      }

      await appendAiMessage({
        threadId,
        role: 'assistant',
        content: data.content || 'Response ready.',
        quizData: data.quizData || null,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Request failed',
        description: err instanceof Error ? err.message : 'Network error.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Saved Study Threads Sidebar */}
      <aside className="lg:col-span-4 bg-[#12151E] border border-[#232838] rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Saved Study Threads</h2>
          <button
            type="button"
            onClick={handleNewThread}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        {aiThreads.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">
            Start a thread to save your study notes and practice quizzes.
          </p>
        ) : (
          <div className="space-y-1.5">
            {aiThreads.map((thr) => {
              const active = thr.id === selectedThreadId;
              return (
                <div
                  key={thr.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 border transition-colors ${
                    active
                      ? 'bg-[#6366F1]/12 border-[#6366F1]/35 text-white'
                      : 'bg-[#0B0D12] border-[#232838] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedThreadId(thr.id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-xs font-medium truncate">{thr.title}</p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      {thr.subject || 'General'} · {thr.updatedAtLabel}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteAiThread(thr.id);
                      if (selectedThreadId === thr.id) setSelectedThreadId('');
                    }}
                    aria-label={`Delete thread ${thr.title}`}
                    className="p-1 text-[#475569] hover:text-rose-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Exam & Schedule Context Toggle */}
        <div className="pt-3 border-t border-[#232838] space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Subject Focus
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232838] rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="">All Enrolled Courses</option>
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="mt-0.5 accent-[#6366F1]"
            />
            <span className="text-xs text-[#94A3B8] leading-relaxed">
              Include my timetable ({timetable.length} classes) and pending exams/tasks (
              {tasks.filter((t) => !t.completed).length})
            </span>
          </label>
        </div>
      </aside>

      {/* Conversational Workspace */}
      <section className="lg:col-span-8 bg-[#12151E] border border-[#232838] rounded-xl flex flex-col min-h-[560px]">
        {/* Mode Selector Bar */}
        <div className="p-4 border-b border-[#232838] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {MODE_LABELS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors ${
                  mode === m.id
                    ? 'bg-[#6366F1] border-[#6366F1] text-white'
                    : 'bg-[#0B0D12] border-[#232838] text-[#94A3B8] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#64748B] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#818CF8]" />
            <span>Gemini Study Engine</span>
          </span>
        </div>

        {/* Configuration Notice if API key unavailable */}
        {(aiConfigured === false || configError) && (
          <div className="m-4 mb-0 rounded-lg bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-100 leading-relaxed">
              <p className="font-semibold">Gemini API Configuration Required</p>
              <p className="mt-0.5 opacity-90">
                {configError ||
                  'GEMINI_API_KEY is not configured on the server yet. Add your key in Settings > Secrets to generate live explanations, summaries, and practice quizzes.'}
              </p>
            </div>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[520px]">
          {currentMessages.length === 0 ? (
            <div className="py-10 text-center space-y-4">
              <BookOpen className="w-8 h-8 text-[#6366F1] mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">Ask anything about your coursework</h3>
                <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
                  Generate interactive practice quizzes, break down complex theorems, or build a targeted exam study guide.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'Create a 4-question practice quiz on Raft consensus',
                  'Build an exam prep plan from my upcoming tasks',
                  'Explain backpropagation with a simple intuition',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleSend(undefined, sample)}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[#0B0D12] border border-[#232838] text-[#CBD5E1] hover:border-[#6366F1]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            currentMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#6366F1] text-white'
                      : 'bg-[#181C28] border border-[#232838] text-[#E2E8F0] w-full'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                  ) : (
                    <>
                      <FormattedProse text={msg.content} />
                      {msg.quizData && <InteractiveQuizCard quiz={msg.quizData} />}
                    </>
                  )}
                </div>
                <span className="text-[11px] text-[#64748B] mt-1 px-1">{msg.createdAtLabel}</span>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#818CF8]" />
              <span>Preparing study response...</span>
            </div>
          )}
        </div>

        {/* Prompt Input */}
        <form
          onSubmit={(e) => handleSend(e)}
          className="p-4 border-t border-[#232838] flex items-end gap-2.5"
        >
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              mode === 'quiz'
                ? 'Enter a topic to generate a graded 4-question practice quiz...'
                : 'Ask a study question, paste lecture notes to summarize, or request exam prep...'
            }
            className="flex-1 bg-[#0B0D12] border border-[#232838] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#6366F1] resize-none"
          />
          <button
            type="submit"
            disabled={sending || !prompt.trim()}
            className="px-4 py-2.5 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-40 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
