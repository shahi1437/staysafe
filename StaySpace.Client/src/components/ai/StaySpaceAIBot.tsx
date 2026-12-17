import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  RotateCcw,
  Heart,
  MapPin,
  BedDouble,
  CheckCircle2,
  BellPlus,
  ExternalLink,
  Loader2,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  LocateFixed,
} from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import {
  createEmptyMemory,
  type CopilotMemory,
} from '../../lib/nlu/conversationMemory';
import {
  runChipRemovalTurn,
  runCopilotTurn,
  type CopilotResponse,
} from '../../lib/nlu/copilotExecutor';
import { useVoiceInput } from '../../lib/nlu/useVoiceInput';
import { useI18nStore } from '../../store/i18nStore';
import { useSearchStore } from '../../store/searchStore';
import { useAuthStore } from '../../store/authStore';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  response?: CopilotResponse;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&q=60';

export const StaySpaceAIBot: React.FC = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [isThinking, setIsThinking] = React.useState(false);
  const [thinkingStep, setThinkingStep] = React.useState('');
  const [memory, setMemory] = React.useState<CopilotMemory>(createEmptyMemory);
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>([]);

  const { lang, t } = useI18nStore();
  const { isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();
  // The chat page has its own Send button in this corner.
  const onChatPage = useLocation().pathname.endsWith('/messages');
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const canBookmark =
    isAuthenticated && (user?.role === 'Seeker' || user?.role === 'Tenant');

  const roleBadgeLabel = !isAuthenticated
    ? lang === 'bn'
      ? 'গেস্ট সার্চ মোড'
      : 'Discovery Copilot'
    : user?.role === 'Owner'
      ? lang === 'bn'
        ? 'ওনার কোপাইলট'
        : 'Owner Copilot'
      : user?.role === 'Tenant'
        ? lang === 'bn'
          ? 'টেন্যান্ট কোপাইলট'
          : 'Tenant Copilot'
        : lang === 'bn'
          ? 'সিকার কোপাইলট'
          : 'Seeker Copilot';

  const initialGreeting =
    lang === 'bn'
      ? 'স্বাগতম! আমি StaySpace AI। বাংলা, ইংরেজি বা Banglish-এ টাইপ বা ভয়েসে বলুন (যেমন: "bachelor room in dhanmondi under 5000tk")—আমি লাইভ রুম দেখাচ্ছি, ম্যাপ খুলব, এবং পোর্টাল ডেটাও জানাতে পারব।'
      : 'Welcome! I am StaySpace AI. Type or speak naturally (e.g. "room need in dhanmondi" or "my bookings")—I can find live rooms, open listings, compare options, and check your portal status.';

  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: initialGreeting,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);

  React.useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            sender: 'bot',
            text: initialGreeting,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ];
      }
      return prev;
    });
  }, [lang, initialGreeting]);

  React.useEffect(() => {
    if (!isOpen || !canBookmark) return;
    apiClient
      .get('/client/engagement/favorites/ids')
      .then((res) => setFavoriteIds(res.data?.data ?? res.data ?? []))
      .catch(() => {});
  }, [isOpen, canBookmark]);

  // Close cleanly on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    if (isOpen) scrollToBottom();
  }, [messages, isOpen, isThinking]);

  const handleSend = React.useCallback(
    async (textToSend?: string) => {
      const q = (textToSend ?? input).trim();
      if (!q || isThinking) return;

      const userMsg: Message = {
        id: `user-${Date.now()}`,
        sender: 'user',
        text: q,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsThinking(true);
      setThinkingStep(
        lang === 'bn'
          ? 'প্রশ্ন ও লোকেশন বিশ্লেষণ হচ্ছে...'
          : 'Understanding intent & filters...',
      );

      const stepTimer = window.setTimeout(() => {
        setThinkingStep(
          lang === 'bn'
            ? 'লাইভ StaySpace তথ্য যাচাই হচ্ছে...'
            : 'Querying live StaySpace data...',
        );
      }, 280);

      try {
        const turn = await runCopilotTurn(q, memory, lang, {
          isAuthenticated,
          userId: user?.id,
          role: user?.role,
          fullName: user?.fullName,
        });

        setMemory(turn.nextMemory);

        const botMsg: Message = {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: turn.response.answer,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          response: turn.response,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (turn.autoNavigateRoute) {
          const target = turn.autoNavigateRoute;
          setTimeout(() => {
            navigate(target);
            setIsOpen(false);
          }, 320);
        }
      } finally {
        window.clearTimeout(stepTimer);
        setIsThinking(false);
        setThinkingStep('');
      }
    },
    [input, isThinking, lang, memory, isAuthenticated, user?.id, user?.role, user?.fullName, navigate],
  );

  const handleRemoveChip = async (chipKey: string, chipLabel: string) => {
    if (isThinking) return;
    setIsThinking(true);
    setThinkingStep(
      lang === 'bn'
        ? `"${chipLabel}" সরিয়ে আবার খোঁজা হচ্ছে...`
        : `Removing "${chipLabel}" and updating matches...`,
    );
    try {
      const turn = await runChipRemovalTurn(chipKey, memory, lang);
      setMemory(turn.nextMemory);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-chip-${Date.now()}`,
          sender: 'bot',
          text: turn.response.answer,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          response: turn.response,
        },
      ]);
    } finally {
      setIsThinking(false);
      setThinkingStep('');
    }
  };

  const handleVoiceTranscript = React.useCallback(
    (transcript: string) => {
      setInput(transcript);
      void handleSend(transcript);
    },
    [handleSend],
  );

  const voice = useVoiceInput(
    lang,
    handleVoiceTranscript,
    (errMsg) => toast.error(errMsg),
  );

  const handleActionNavigate = (res: CopilotResponse) => {
    if (res.searchFilter) {
      const { resetFilter, setFilter } = useSearchStore.getState();
      resetFilter();
      setFilter(res.searchFilter);
    }
    if (res.route) {
      navigate(res.route);
      setIsOpen(false);
    }
  };

  const handleOpenRoom = (propertyId: string) => {
    navigate(`/property/${propertyId}`);
    setIsOpen(false);
  };

  const handleToggleFav = async (
    e: React.MouseEvent,
    propertyId: string,
  ) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.error(
        lang === 'bn'
          ? 'সেভ করতে সাইন ইন করুন।'
          : 'Sign in as Seeker/Tenant to bookmark.',
      );
      return;
    }
    if (!canBookmark) {
      toast.error(
        lang === 'bn'
          ? 'শুধু Seeker ও Tenant-রা বুকমার্ক করতে পারবেন।'
          : 'Only Seeker or Tenant accounts can save Favorites.',
      );
      return;
    }
    try {
      const res = await apiClient.post(
        `/client/engagement/favorites/${propertyId}/toggle`,
      );
      const isFav = res.data?.data?.isFavorited;
      setFavoriteIds((prev) =>
        isFav
          ? [...new Set([...prev, propertyId])]
          : prev.filter((id) => id !== propertyId),
      );
      toast.success(isFav ? 'Saved to Favorites' : 'Removed from Favorites');
    } catch {
      toast.error('Could not update favorite.');
    }
  };

  const resetChat = () => {
    setMemory(createEmptyMemory());
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        text: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
  };

  const quickPrompts = React.useMemo(() => {
    if (isAuthenticated && user?.role === 'Owner') {
      return lang === 'bn'
        ? [
            'আমার প্রোপার্টি ওভারভিউ',
            'আমার বুস্ট স্ট্যাটাস',
            'পেন্ডিং বুকিং আবেদন',
            'আমার ভাড়া বিল',
            '৳299 Boost ও রিফান্ড কী?',
          ]
        : [
            'My properties overview',
            'My boost status',
            'Pending booking requests',
            'Due rent & invoices',
            'Explain ৳299 Boost & Refunds',
          ];
    }
    if (
      isAuthenticated &&
      (user?.role === 'Seeker' || user?.role === 'Tenant')
    ) {
      return lang === 'bn'
        ? [
            'আমার বুকিং স্ট্যাটাস কী?',
            'আমার বকেয়া ভাড়া কত?',
            'আমার NID ও চুক্তি স্ট্যাটাস',
            'ধানমন্ডিতে রুম লাগবে',
            'near me mess',
          ]
        : [
            'My bookings & status',
            'Due rent & invoices',
            'My NID & agreement status',
            'room need in dhanmondi',
            'bachelor room under 5000tk',
          ];
    }
    return lang === 'bn'
      ? [
          'ধানমন্ডিতে রুম লাগবে',
          'bachelor room under 5000tk',
          'near me mess',
          '৳299 Boost ও রিফান্ড কী?',
          'ভাড়া দেব কীভাবে?',
        ]
      : [
          'room need in dhanmondi',
          'bachelor room under 5000tk',
          'near me cheapest mess',
          'Explain ৳299 Boost & Refunds',
          'How does Police verification work?',
        ];
  }, [isAuthenticated, user?.role, lang]);

  return (
    <>
      {/* Sleek Floating Launcher: below the z-50 drawers and dialogs, so it never covers their buttons */}
      <div className="fixed bottom-20 right-3 sm:right-5 lg:bottom-5 z-40">
        {!isOpen && !onChatPage && (
          <button
            onClick={() => setIsOpen(true)}
            className="group relative inline-flex items-center gap-2.5 h-11 w-11 sm:h-13 sm:w-auto sm:px-4 justify-center rounded-full bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 text-white shadow-xl hover:shadow-2xl hover:scale-[1.03] transition-all duration-200 focus:outline-none cursor-pointer border border-teal-400/30"
            aria-label="Open StaySpace AI Assistant"
          >
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full sm:bg-white/15">
              <Bot className="h-4 w-4 transition-transform group-hover:rotate-12" />
            </span>
            <span className="hidden sm:inline text-xs font-bold tracking-wide">
              {lang === 'bn' ? 'AI সহায়তা' : 'Ask StaySpace AI'}
            </span>
            <span className="relative hidden sm:flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-300" />
            </span>
          </button>
        )}
      </div>

      {/* Adaptive Copilot Window (Compact Popup <-> Expanded Drawer) */}
      {isOpen && (
        <div
          className={`fixed z-50 flex flex-col rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden transition-all duration-200 ${
            isExpanded
              ? 'bottom-3 right-3 sm:bottom-5 sm:right-5 w-[96vw] sm:w-[600px] lg:w-[680px] h-[86vh] max-h-[860px]'
              : 'bottom-4 right-3 sm:bottom-6 sm:right-6 w-[94vw] sm:w-[430px] h-[620px] max-h-[86vh]'
          }`}
          role="dialog"
          aria-label="StaySpace AI Copilot"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-300">
                <Bot className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm tracking-wide flex items-center gap-1.5 truncate">
                  StaySpace AI
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <Sparkles className="h-2.5 w-2.5" /> {roleBadgeLabel}
                  </span>
                </h3>
                <p className="text-[11px] text-teal-200/80 truncate">
                  {lang === 'bn'
                    ? 'লাইভ রুম, ম্যাপ ও পোর্টাল কোপাইলট'
                    : 'Live Search, Compare & Portal Actions'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleSend('near me')}
                disabled={isThinking}
                title={lang === 'bn' ? 'কাছাকাছি GPS সার্চ' : 'Near Me (GPS)'}
                className="p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? 'Compact view' : 'Expand Copilot drawer'}
                aria-label={isExpanded ? 'Compact view' : 'Expand Copilot drawer'}
                className="hidden sm:inline-flex p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={resetChat}
                title={lang === 'bn' ? 'রিসেট করুন' : 'Reset conversation & filters'}
                className="p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Copilot"
                className="p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-slate-50/70">
            {messages.map((m) => {
              const res = m.response;
              const isWide =
                Boolean(res?.propertyCards?.length) ||
                Boolean(res?.compareCards?.length) ||
                Boolean(res?.portalCard);

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`${
                      isWide ? 'w-full' : 'max-w-[88%]'
                    } rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                      m.sender === 'user'
                        ? 'bg-teal-600 text-white rounded-br-none'
                        : res?.isRefused
                          ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-none'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
                    }`}
                  >
                    {res?.isRefused && (
                      <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600 mb-1">
                        <ShieldAlert className="h-3 w-3 shrink-0" />
                        {lang === 'bn' ? 'ডোমেন সীমাবদ্ধতা' : 'Domain Guardrail'}
                      </div>
                    )}

                    <p>{m.text}</p>

                    {/* Understood Filter Pills */}
                    {res?.extractedChips && res.extractedChips.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {res.extractedChips.map((chip) => (
                          <span
                            key={`${chip.key}-${chip.label}`}
                            className="inline-flex items-center rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 border border-teal-200"
                          >
                            {lang === 'bn' ? chip.labelBn : chip.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Relaxed Fallback Notice */}
                    {res?.isRelaxedMatch && res.relaxedNote && (
                      <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[10px] font-medium text-amber-800">
                        {res.relaxedNote}
                      </div>
                    )}

                    {/* Live Property Cards (Adaptive 1-col in compact, 2-col grid in expanded drawer) */}
                    {res?.propertyCards && res.propertyCards.length > 0 && (
                      <div
                        className={`mt-2.5 ${
                          isExpanded
                            ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                            : 'space-y-2'
                        }`}
                      >
                        {res.propertyCards.map((p, idx) => {
                          const isFav = favoriteIds.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              onClick={() => handleOpenRoom(p.id)}
                              className="group flex gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/50 hover:border-teal-300 p-2 transition-all cursor-pointer"
                            >
                              <div className="relative h-16 w-20 shrink-0 rounded-lg overflow-hidden bg-slate-200">
                                <img
                                  src={
                                    resolveMediaUrl(p.coverImageUrl) ||
                                    FALLBACK_IMG
                                  }
                                  alt={p.title}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src =
                                      FALLBACK_IMG;
                                  }}
                                />
                                <span className="absolute top-1 left-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                  #{idx + 1}
                                </span>
                              </div>

                              <div className="min-w-0 flex-1 flex flex-col justify-between">
                                <div className="flex items-start justify-between gap-1">
                                  <h4 className="font-bold text-[11px] text-slate-800 group-hover:text-teal-700 line-clamp-1">
                                    {p.title}
                                  </h4>
                                  {canBookmark && (
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleFav(e, p.id)}
                                      title="Bookmark"
                                      className="p-0.5 text-slate-400 hover:text-rose-500 shrink-0 cursor-pointer"
                                    >
                                      <Heart
                                        className={`h-3.5 w-3.5 ${
                                          isFav
                                            ? 'fill-rose-500 text-rose-500'
                                            : ''
                                        }`}
                                      />
                                    </button>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                                  <MapPin className="h-2.5 w-2.5 text-teal-600 shrink-0" />
                                  <span className="truncate">
                                    {p.area}, {p.city}
                                  </span>
                                  {p.distanceKm != null && (
                                    <span className="shrink-0 font-semibold text-teal-700">
                                      · {p.distanceKm.toFixed(1)} km
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-1 mt-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-extrabold text-[11px] text-teal-700">
                                      ৳{p.baseRent.toLocaleString()}
                                      <span className="font-normal text-slate-400">
                                        /mo
                                      </span>
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                                      <BedDouble className="h-2.5 w-2.5" />
                                      {p.availableSeatCount}
                                    </span>
                                    {p.isVerified && (
                                      <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                                    )}
                                  </div>
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-teal-700">
                                    {lang === 'bn' ? 'খুলুন' : 'Open'}{' '}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Inline Side-by-Side Compare Card */}
                    {res?.compareCards && res.compareCards.length >= 2 && (
                      <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/70">
                        <table className="w-full text-[10px] text-left">
                          <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                            <tr>
                              <th className="py-1.5 px-2 font-bold">Metric</th>
                              {res.compareCards.map((c, idx) => (
                                <th key={c.id} className="py-1.5 px-2 font-bold">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRoom(c.id)}
                                    className="text-teal-700 hover:underline text-left line-clamp-1 cursor-pointer"
                                  >
                                    #{idx + 1} {c.title.split(' ').slice(0, 2).join(' ')}
                                  </button>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70 text-slate-700">
                            <tr>
                              <td className="py-1 px-2 font-semibold">Rent</td>
                              {res.compareCards.map((c) => (
                                <td
                                  key={c.id}
                                  className="py-1 px-2 font-bold text-teal-700"
                                >
                                  ৳{c.baseRent.toLocaleString()}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-1 px-2 font-semibold">Area</td>
                              {res.compareCards.map((c) => (
                                <td key={c.id} className="py-1 px-2">
                                  {c.area}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-1 px-2 font-semibold">Type</td>
                              {res.compareCards.map((c) => (
                                <td key={c.id} className="py-1 px-2">
                                  {c.propertyType} · {c.genderTarget}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="py-1 px-2 font-semibold">Avail</td>
                              {res.compareCards.map((c) => (
                                <td key={c.id} className="py-1 px-2">
                                  {c.availableSeatCount}
                                </td>
                              ))}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Role-Aware Live Portal Snapshot Card */}
                    {res?.portalCard && (
                      <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[11px] text-slate-800">
                              {res.portalCard.title}
                            </p>
                            {res.portalCard.subtitle && (
                              <p className="text-[10px] text-slate-500">
                                {res.portalCard.subtitle}
                              </p>
                            )}
                          </div>
                          {res.portalCard.badgeText && (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                                res.portalCard.badgeTone === 'emerald'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : res.portalCard.badgeTone === 'amber'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : res.portalCard.badgeTone === 'rose'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-teal-50 text-teal-800 border-teal-200'
                              }`}
                            >
                              {res.portalCard.badgeText}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {res.portalCard.stats.map((st) => (
                            <div
                              key={st.label}
                              className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5"
                            >
                              <p className="text-[9px] uppercase tracking-wider text-slate-400">
                                {st.label}
                              </p>
                              <p
                                className={`text-[11px] font-extrabold mt-0.5 ${
                                  st.tone === 'emerald'
                                    ? 'text-emerald-700'
                                    : st.tone === 'amber'
                                      ? 'text-amber-700'
                                      : st.tone === 'rose'
                                        ? 'text-rose-600'
                                        : st.tone === 'teal'
                                          ? 'text-teal-700'
                                          : 'text-slate-800'
                                }`}
                              >
                                {st.value}
                              </p>
                            </div>
                          ))}
                        </div>

                        {res.portalCard.highlights &&
                          res.portalCard.highlights.length > 0 && (
                            <ul className="space-y-1 text-[10px] text-slate-600 pt-1 border-t border-slate-200/60">
                              {res.portalCard.highlights.map((h) => (
                                <li key={h} className="truncate">
                                  • {h}
                                </li>
                              ))}
                            </ul>
                          )}
                      </div>
                    )}

                    {/* Clickable Suggested Queries */}
                    {res?.suggestedPrompts &&
                      res.suggestedPrompts.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {res.suggestedPrompts.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => handleSend(sug)}
                              className="text-left rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}

                    {/* Deep-link / Map Handoff / Save Alert Buttons */}
                    {(res?.route || res?.portalCard?.secondaryRoute) &&
                      !res?.isRefused && (
                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5">
                          {res.intent === 'property_search' && (
                            <button
                              type="button"
                              onClick={() => handleSend('save alert')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold border border-slate-200 transition-colors cursor-pointer"
                            >
                              <BellPlus className="h-3 w-3 text-teal-600" />
                              {lang === 'bn' ? 'অ্যালার্ট সেভ' : 'Save Alert'}
                            </button>
                          )}
                          {res.portalCard?.secondaryRoute && (
                            <button
                              type="button"
                              onClick={() => {
                                if (res.portalCard?.secondaryRoute) {
                                  navigate(res.portalCard.secondaryRoute);
                                  setIsOpen(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold border border-slate-200 transition-colors cursor-pointer"
                            >
                              {res.portalCard.secondaryLabel || 'Open'}
                            </button>
                          )}
                          {res.route && (
                            <button
                              type="button"
                              onClick={() => handleActionNavigate(res)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-[11px] font-semibold border border-teal-200 transition-colors cursor-pointer"
                            >
                              {(
                                res.actionLabel ||
                                (lang === 'bn' ? 'পেজে যান' : 'Open Page')
                              ).replace(/(?:\s*(?:→|->)\s*)+$/, '')}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {m.timestamp}
                  </span>
                </div>
              );
            })}

            {isThinking && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2 text-[11px] text-slate-600 shadow-2xs">
                <Loader2 className="h-3.5 w-3.5 text-teal-600 animate-spin shrink-0" />
                <span>{thinkingStep || (lang === 'bn' ? 'তথ্য খোঁজা হচ্ছে...' : 'Processing...')}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Interactive Removable Filter Memory Strip */}
          {memory.activeChips.length > 0 && (
            <div className="px-3 py-1.5 bg-teal-50/70 border-t border-teal-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <SlidersHorizontal className="h-3 w-3 text-teal-700 shrink-0" />
              <div className="flex items-center gap-1 flex-1 overflow-x-auto whitespace-nowrap">
                {memory.activeChips.map((c) => {
                  const chipLabel = lang === 'bn' ? c.labelBn : c.label;
                  return (
                    <span
                      key={`mem-${c.key}-${c.label}`}
                      className="inline-flex items-center gap-1 rounded-full bg-white pl-2 pr-1 py-0.5 text-[10px] font-semibold text-teal-800 border border-teal-200"
                    >
                      <span>{chipLabel}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveChip(c.key, chipLabel)}
                        title={`Remove ${chipLabel}`}
                        className="rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => handleSend('reset')}
                className="shrink-0 text-[10px] font-bold text-rose-600 hover:underline px-1 cursor-pointer"
              >
                {lang === 'bn' ? 'সব মুছুন' : 'Clear'}
              </button>
            </div>
          )}

          {/* Quick Suggestion Pills */}
          <div className="px-3 py-2 bg-white border-t border-slate-100 overflow-x-auto whitespace-nowrap flex gap-1.5 shrink-0">
            {quickPrompts.map((p) => (
              <button
                key={p}
                onClick={() => handleSend(p)}
                className="shrink-0 text-[11px] bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200/60 transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Bar + Bangla/English Voice Search Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0"
          >
            {voice.isSupported && (
              <button
                type="button"
                onClick={voice.startListening}
                title={
                  voice.isListening
                    ? 'Stop voice input'
                    : lang === 'bn'
                      ? 'বাংলায় কথা বলে সার্চ করুন'
                      : 'Speak your search (Voice Mic)'
                }
                aria-label="Voice search microphone"
                className={`p-2 rounded-xl border transition-all shrink-0 cursor-pointer ${
                  voice.isListening
                    ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-teal-400 hover:text-teal-700'
                }`}
              >
                {voice.isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}
            <input
              value={voice.isListening && voice.interimText ? voice.interimText : input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                voice.isListening
                  ? lang === 'bn'
                    ? 'শুনছি... কথা বলুন'
                    : 'Listening... speak now'
                  : t(
                      'ai.placeholder',
                      lang === 'bn'
                        ? 'যেমন: ধানমন্ডি ৫০০০ টাকার মধ্যে রুম...'
                        : 'Ask: room in dhanmondi under 5000tk, compare, open #1...',
                    )
              }
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="p-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
