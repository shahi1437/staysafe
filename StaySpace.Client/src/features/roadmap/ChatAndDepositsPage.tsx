import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MessageSquare, Wallet, Send, AlertTriangle, Calendar, Download, Loader2 } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

interface ChatConversation {
  id: string;
  propertyTitle: string;
  ownerName: string;
  participantName: string;
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageAt: string;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

interface DepositLedger {
  id: string;
  propertyTitle: string;
  ownerName: string;
  tenantName: string;
  originalAmount: number;
  currentHeldAmount: number;
  totalDeducted: number;
  totalRefunded: number;
  status: string;
  disclaimer: string;
  entries: { id: string; entryType: string; amount: number; reason: string; createdAt: string }[];
  disputes: { id: string; reason: string; status: string; resolutionNote?: string }[];
}

interface VisitSchedule {
  id: string;
  propertyTitle: string;
  propertyArea: string;
  scheduledStartUtc: string;
  durationMinutes: number;
  status: string;
}

export const ChatAndDepositsPage: React.FC = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const [tab, setTab] = useState<'chat' | 'deposits' | 'visits'>(() =>
    location.pathname.includes('/deposits') ? 'deposits' : 'chat',
  );
  const [convs, setConvs] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgText, setMsgText] = useState('');
  const [ledgers, setLedgers] = useState<DepositLedger[]>([]);
  const [visits, setVisits] = useState<VisitSchedule[]>([]);
  const [disputeReason, setDisputeReason] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (location.pathname.includes('/deposits')) {
      setTab('deposits');
    } else if (location.pathname.includes('/chat')) {
      setTab('chat');
    }
  }, [location.pathname]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [cRes, dRes, vRes] = await Promise.all([
        apiClient.get('/client/chat/conversations'),
        apiClient.get('/client/deposits/my'),
        apiClient.get('/client/visits/my'),
      ]);
      const cList: ChatConversation[] = cRes.data?.data ?? [];
      setConvs(cList);
      setLedgers(dRes.data?.data ?? []);
      setVisits(vRes.data?.data ?? []);
      if (cList.length > 0) {
        setActiveConvId((prev) => prev ?? cList[0].id);
      }
    } catch {
      toast.error('Failed to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!activeConvId) return;
    apiClient
      .get(`/client/chat/conversations/${activeConvId}/messages`)
      .then((res) => setMessages(res.data?.data ?? []))
      .catch(() => {});
  }, [activeConvId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !msgText.trim()) return;
    try {
      const res = await apiClient.post(`/client/chat/conversations/${activeConvId}/messages`, { body: msgText.trim() });
      setMessages((prev) => [...prev, res.data?.data ?? res.data]);
      setMsgText('');
    } catch {
      toast.error('Failed to send message.');
    }
  };

  const handleOpenDispute = async (ledgerId: string) => {
    if (!disputeReason.trim()) {
      toast.error('Enter a dispute reason first.');
      return;
    }
    try {
      await apiClient.post(`/client/deposits/${ledgerId}/disputes`, { reason: disputeReason.trim() });
      toast.success('Deposit dispute opened for SuperAdmin mediation.');
      setDisputeReason('');
      await loadAll();
    } catch {
      toast.error('Could not open dispute.');
    }
  };

  const handleDownloadIcs = async (visitId: string) => {
    try {
      const res = await apiClient.get(`/client/visits/${visitId}/ics`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stayspace-visit-${visitId.slice(0, 8)}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download calendar file.');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button variant={tab === 'chat' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('chat')}>
          <MessageSquare className="h-4 w-4" /> Messages ({convs.length})
        </Button>
        <Button variant={tab === 'deposits' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('deposits')}>
          <Wallet className="h-4 w-4" /> Deposit Tracker ({ledgers.length})
        </Button>
        <Button variant={tab === 'visits' ? 'primary' : 'outline'} size="sm" onClick={() => setTab('visits')}>
          <Calendar className="h-4 w-4" /> Scheduled Visits ({visits.length})
        </Button>
      </div>

      {tab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-2">
            {convs.length === 0 ? (
              <Card><CardBody className="py-10 text-center text-xs text-slate-500">No chat conversations yet.</CardBody></Card>
            ) : (
              convs.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setActiveConvId(c.id)}
                  className={`cursor-pointer rounded-xl border p-3 bg-white ${activeConvId === c.id ? 'border-teal-600 ring-1 ring-teal-500/30' : 'border-slate-200'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-800 truncate">{c.propertyTitle}</span>
                    {c.unreadCount > 0 && <Badge variant="teal">{c.unreadCount}</Badge>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">{c.lastMessagePreview || 'No messages yet'}</p>
                </div>
              ))
            )}
          </div>
          <div className="lg:col-span-8">
            <Card>
              <CardHeader className="text-xs text-slate-500">
                Real-time chat · Bangladesh mobile numbers are automatically masked for anti-scam safety.
              </CardHeader>
              <CardBody className="space-y-4">
                <div className="h-72 overflow-y-auto space-y-2 pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[80%] rounded-xl px-3.5 py-2 text-xs ${
                        m.senderId === user?.id ? 'ml-auto bg-teal-600 text-white' : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      <p className="font-semibold text-[10px] opacity-80">{m.senderName}</p>
                      <p>{m.body}</p>
                    </div>
                  ))}
                </div>
                {activeConvId && (
                  <form onSubmit={handleSend} className="flex gap-2">
                    <input
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                    <Button type="submit" size="sm">
                      <Send className="h-3.5 w-3.5" /> Send
                    </Button>
                  </form>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      {tab === 'deposits' && (
        <div className="space-y-4">
          {ledgers.length === 0 ? (
            <Card><CardBody className="py-10 text-center text-xs text-slate-500">No security deposit ledgers recorded yet.</CardBody></Card>
          ) : (
            ledgers.map((l) => (
              <Card key={l.id}>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">{l.propertyTitle}</h3>
                    <p className="text-xs text-slate-500">Owner: {l.ownerName} · Tenant: {l.tenantName}</p>
                  </div>
                  <Badge variant={l.status === 'Disputed' ? 'danger' : l.status === 'Refunded' ? 'success' : 'warning'}>{l.status}</Badge>
                </CardHeader>
                <CardBody className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-400 block">Original</span><strong>৳{l.originalAmount.toLocaleString()}</strong></div>
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-400 block">Held</span><strong>৳{l.currentHeldAmount.toLocaleString()}</strong></div>
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-400 block">Deducted</span><strong>৳{l.totalDeducted.toLocaleString()}</strong></div>
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-400 block">Refunded</span><strong>৳{l.totalRefunded.toLocaleString()}</strong></div>
                  </div>
                  <p className="text-[11px] text-slate-500 italic">{l.disclaimer}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <input
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Describe deduction/refund dispute..."
                      className="flex-1 min-w-52 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                    />
                    <Button variant="danger" size="sm" onClick={() => handleOpenDispute(l.id)}>
                      <AlertTriangle className="h-3.5 w-3.5" /> Open Dispute
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'visits' && (
        <div className="space-y-3">
          {visits.length === 0 ? (
            <Card><CardBody className="py-10 text-center text-xs text-slate-500">No scheduled property visits yet.</CardBody></Card>
          ) : (
            visits.map((v) => (
              <Card key={v.id}>
                <CardBody className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-800">{v.propertyTitle} ({v.propertyArea})</p>
                    <p className="text-slate-500">{new Date(v.scheduledStartUtc).toLocaleString()} · {v.durationMinutes} min</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={v.status === 'Confirmed' ? 'success' : 'warning'}>{v.status}</Badge>
                    <Button variant="outline" size="sm" onClick={() => handleDownloadIcs(v.id)}>
                      <Download className="h-3.5 w-3.5" /> .ICS
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default ChatAndDepositsPage;
