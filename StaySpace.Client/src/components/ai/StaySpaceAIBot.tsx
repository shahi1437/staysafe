import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import { queryStaySpaceAI, type AIResponse } from '../../lib/aiAssistantEngine';
import { useI18nStore } from '../../store/i18nStore';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  response?: AIResponse;
}

export const StaySpaceAIBot: React.FC = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [isTyping, setIsTyping] = React.useState(false);
  const { lang, t } = useI18nStore();
  const navigate = useNavigate();
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const initialGreeting =
    lang === 'bn'
      ? 'স্বাগতম! আমি StaySpace-এর সিস্টেম অ্যাসিস্ট্যান্ট। বাসা বা সিট খোঁজা, বুকিং, ডিজিটাল পেমেন্টে ভাড়া পরিশোধ বা মেসের সমস্যা সমাধান সংক্রান্ত যেকোনো প্রশ্ন আমাকে করতে পারেন।'
      : 'Welcome! I am the StaySpace System Assistant. Ask me anything about accommodation discovery, bookings, digital rent payments, or maintenance tickets.';

  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: initialGreeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Update initial message if language changes and only welcome exists
  React.useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            sender: 'bot',
            text: initialGreeting,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev;
    });
  }, [lang, initialGreeting]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  React.useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Simulate snappy AI response (150ms)
    setTimeout(() => {
      const res = queryStaySpaceAI(q, lang);
      const botMsg: Message = {
        id: `bot-${Date.now()}`,
        sender: 'bot',
        text: res.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        response: res,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 180);
  };

  const handleQuickPrompt = (prompt: string) => {
    handleSend(prompt);
  };

  const resetChat = () => {
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        text: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const quickPrompts =
    lang === 'bn'
      ? [
          'রুম বা সিট খুঁজব কীভাবে?',
          'ডিজিটাল পেমেন্টে ভাড়া দেব কীভাবে?',
          'মেসের সমস্যা বা কমপ্লেইন জানাব কীভাবে?',
          'ডিজিটাল চুক্তিপত্র কোথায় পাব?',
          'মালিক কীভাবে নতুন প্রোপার্টি যোগ করবে?',
        ]
      : [
          'How do I search for a room?',
          'How do I pay rent online?',
          'How to submit a maintenance complaint?',
          'Where is my rental agreement?',
          'How does an owner list property?',
        ];

  return (
    <>
      {/* Floating Toggle Button */}
      <div className="fixed bottom-6 right-6 z-50">
        {!isOpen && (
          <button
            onClick={() => setIsOpen(true)}
            className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-teal-700 to-emerald-500 text-white shadow-xl hover:scale-105 hover:shadow-2xl transition-all duration-200 focus:outline-none"
            aria-label="Open StaySpace AI Assistant"
          >
            <Bot className="h-7 w-7 transition-transform group-hover:rotate-12" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-white"></span>
            </span>
          </button>
        )}
      </div>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-4 sm:right-6 z-50 w-[92vw] sm:w-[400px] h-[560px] max-h-[85vh] flex flex-col rounded-2xl bg-white border border-slate-200/80 shadow-2xl overflow-hidden transition-all duration-200 animate-in fade-in slide-in-from-bottom-5">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm tracking-wide flex items-center gap-1.5">
                  StaySpace AI
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    <Sparkles className="h-2.5 w-2.5" /> System Only
                  </span>
                </h3>
                <p className="text-[11px] text-teal-200/80">
                  {lang === 'bn' ? 'সিস্টেম-বাউন্ড স্মার্ট সহায়তা' : 'Strict Domain-Locked Support'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={resetChat}
                title="Reset conversation"
                className="p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-teal-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    m.sender === 'user'
                      ? 'bg-teal-600 text-white rounded-br-none'
                      : m.response?.isRefused
                      ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-none'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
                  }`}
                >
                  {m.response?.isRefused && (
                    <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600 mb-1">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      {lang === 'bn' ? 'ডোমেন সীমাবদ্ধতা' : 'Domain Guardrail'}
                    </div>
                  )}
                  <p>{m.text}</p>

                  {/* Deep-link Action Button */}
                  {m.response?.route && !m.response?.isRefused && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        onClick={() => {
                          if (m.response?.route) {
                            navigate(m.response.route);
                            setIsOpen(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-[11px] font-semibold border border-teal-200 transition-colors"
                      >
                        {m.response.actionLabel || 'পেজে যান'}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1">{m.timestamp}</span>
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-1.5 text-xs text-slate-400 p-2">
                <Bot className="h-3.5 w-3.5 text-teal-600 animate-bounce" />
                <span>StaySpace AI typing...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestion Pills */}
          <div className="px-3 py-2 bg-white border-t border-slate-100 overflow-x-auto whitespace-nowrap flex gap-1.5">
            {quickPrompts.map((p) => (
              <button
                key={p}
                onClick={() => handleQuickPrompt(p)}
                className="shrink-0 text-[11px] bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200/60 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-slate-100 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('ai.placeholder', 'StaySpace নিয়ে যেকোনো প্রশ্ন লিখুন...')}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white transition-colors"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
