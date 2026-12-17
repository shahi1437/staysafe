import React from 'react';
import { useTr } from '../../lib/tr';
import { useSearchParams } from 'react-router-dom';
import { Loader2, MessageSquare, Send, ShieldCheck, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { ChatAttach, ChatAttachment } from './ChatAttach';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { useI18nStore } from '../../store/i18nStore';
import { useIsLive, useLiveNotifications } from '../../lib/liveUpdates';

interface ChatConversation {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  otherUserId: string;
  otherUserName: string;
  otherUserMaskedPhone: string;
  allowContactReveal: boolean;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
}

interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  isMine: boolean;
  body: string;
  attachmentUrl?: string;
  containsMaskedContact: boolean;
  sentAt: string;
  isRead: boolean;
}

export const MessagesPage: React.FC = () => {
  const tr = useTr();
  const { lang } = useI18nStore();
  const [searchParams] = useSearchParams();
  const requestedConvId = searchParams.get('conv');

  const [conversations, setConversations] = React.useState<ChatConversation[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(requestedConvId);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [draft, setDraft] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const isLive = useIsLive();

  const loadConversations = React.useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await apiClient.get('/client/chat/conversations');
      const list: ChatConversation[] = res.data?.data ?? res.data ?? [];
      setConversations(list);
      setActiveId((prev) => prev || requestedConvId || list[0]?.id || null);
    } catch {
      if (!silent) toast.error(tr("Could not load chat conversations."));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [requestedConvId]);

  const loadMessages = React.useCallback(async (convId: string) => {
    try {
      const res = await apiClient.get(`/client/chat/conversations/${convId}/messages`);
      setMessages(res.data?.data ?? res.data ?? []);
    } catch {
      // Silent during polling
    }
  }, []);

  React.useEffect(() => {
    loadConversations(false);
  }, [loadConversations]);

  React.useEffect(() => {
    if (!activeId) return;
    loadMessages(activeId);

    // With a live connection this is only a safety net; without one it keeps the chat moving.
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadMessages(activeId);
      loadConversations(true);
    }, isLive ? 30_000 : 4000);

    return () => clearInterval(interval);
  }, [activeId, loadMessages, loadConversations, isLive]);

  const refreshNow = React.useCallback(() => {
    if (activeId) loadMessages(activeId);
    loadConversations(true);
  }, [activeId, loadMessages, loadConversations]);
  useLiveNotifications(refreshNow);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  const post = async (message: { body: string; attachmentUrl?: string }) => {
    const res = await apiClient.post(`/client/chat/conversations/${activeId}/messages`, message);
    const created: ChatMessage = res.data?.data;
    if (created) setMessages((prev) => [...prev, created]);
    await loadConversations(true);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    try {
      setSending(true);
      await post({ body: draft.trim() });
      setDraft('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Message could not be sent."));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600 mb-3" />
        <p className="text-sm text-slate-500">{tr("Loading inbox...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {lang === 'bn' ? 'মেসেজ ও প্রপার্টি চ্যাট' : 'Property Chat & Messages'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
            {tr("Semi-real-time inbox • Automatic phone privacy masking before booking approval")}
          </p>
        </div>
        <Badge variant="info">{tr("Auto Sync · 4s")}</Badge>
      </div>

      {conversations.length === 0 ? (
        <Card>
          <CardBody className="py-16 text-center space-y-2">
            <MessageSquare className="h-10 w-10 text-slate-300 mx-auto" />
            <h2 className="font-bold text-slate-700">
              {lang === 'bn' ? 'এখনো কোনো চ্যাট নেই' : 'No Conversations Yet'}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {lang === 'bn'
                ? 'চ্যাট শুরু করতে যেকোনো বাসার পেজ খুলে “Message Owner” বাটনে চাপুন। আপনার ফোন নম্বর লুকানো থাকবে।'
                : 'Open any property listing and tap “Message Owner” to inquire safely with masked phone protection.'}
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[520px]">
          {/* Left Thread List */}
          <Card className="lg:col-span-1">
            <CardBody className="p-2 space-y-1.5 max-h-[560px] overflow-y-auto">
              {conversations.map((c) => {
                const isSel = c.id === activeId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left rounded-xl p-3 border transition-all ${
                      isSel
                        ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500'
                        : 'bg-white border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-800 truncate">{c.otherUserName}</span>
                      {c.unreadCount > 0 && <Badge variant="danger">{c.unreadCount}</Badge>}
                    </div>
                    <p className="text-[11px] font-medium text-teal-700 truncate">{c.propertyTitle}</p>
                    <p className="text-xs text-slate-500 truncate mt-1">
                      {c.lastMessagePreview || tr("Conversation started")}
                    </p>
                  </button>
                );
              })}
            </CardBody>
          </Card>

          {/* Active Chat Pane */}
          <Card className="lg:col-span-2 flex flex-col">
            {activeConv ? (
              <div className="flex flex-col h-[560px]">
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-800">{activeConv.otherUserName}</h3>
                    <p className="text-xs text-slate-500">
                      {activeConv.propertyTitle} ({activeConv.propertyArea})
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-mono text-slate-700">
                    <Lock className="h-3 w-3 text-teal-600" />
                    {activeConv.allowContactReveal ? activeConv.otherUserMaskedPhone : `Masked: ${activeConv.otherUserMaskedPhone}`}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                  {messages.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-10">
                      {tr("Say hello! Phone numbers shared inside messages are automatically masked until booking approval.")}
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className={`flex ${m.isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                            m.isMine
                              ? 'bg-teal-600 text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                          }`}
                        >
                          {m.attachmentUrl && <ChatAttachment url={m.attachmentUrl} />}
                          {!(m.attachmentUrl && (m.body === '📷' || m.body === '🎤')) && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                          <div
                            className={`mt-1 flex items-center gap-2 text-[10px] ${
                              m.isMine ? 'text-teal-100' : 'text-slate-400'
                            }`}
                          >
                            <span>{new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {m.containsMaskedContact && <span>{tr("· Contact Masked")}</span>}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSend} className="p-3 border-t border-slate-100 bg-white flex gap-2">
                  <ChatAttach onSend={(url) => post({ body: '', attachmentUrl: url })} />
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={tr("Write a message about rent, room facilities, or visit schedule...")}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <Button type="submit" loading={sending} disabled={!draft.trim()}>
                    <Send className="h-4 w-4" /> {' '}{tr("Send")}
                  </Button>
                </form>
              </div>
            ) : (
              <CardBody className="flex items-center justify-center h-full text-sm text-slate-400">
                {tr("Select a conversation to view messages.")}
              </CardBody>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
