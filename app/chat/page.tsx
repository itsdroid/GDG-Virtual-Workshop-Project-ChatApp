"use client";

import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { insforge } from '@/lib/insforge';
import { Search, Sparkles, Send, UserRound, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface Profile {
  id: string;
  name?: string;
  username?: string;
  avatar_url?: string;
  last_seen?: string;
}

const formatLastSeen = (isoString?: string) => {
  if (!isoString) return 'Offline';
  const diff = Date.now() - new Date(isoString).getTime();
  if (diff < 0) return 'Just now';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

interface Message {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_name?: string;
  content: string;
  created_at: string;
}

export default function ChatPage() {
  const { user, signOut } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [activeChat, setActiveChat] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [onlineTimestamps, setOnlineTimestamps] = useState<Record<string, number>>({});
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Presence heartbeat interval
  const pingInterval = useRef<NodeJS.Timeout | null>(null);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Request notification permissions
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }
  }, []);

  // Load profiles
  useEffect(() => {
    const loadProfiles = async () => {
      const { data, error } = await insforge.database
        .from('profiles')
        .select('*');
      if (data) {
        setProfiles(data as Profile[]);
      }
    };
    loadProfiles();
  }, []);

  // Presence logic
  useEffect(() => {
    if (!user) return;

    let mounted = true;
    const channelName = 'global:presence';
    
    insforge.realtime.connect().then(() => {
      if (!mounted) return;
      insforge.realtime.subscribe(channelName);
      
      insforge.realtime.on('presence_ping', (payload: { userId: string } | unknown) => {
        const userId = (payload as { userId?: string })?.userId;
        if (userId) {
          setOnlineTimestamps(prev => ({ ...prev, [userId]: Date.now() }));
        }
      });
      
      // Start pinging
      const ping = () => {
        insforge.realtime.publish(channelName, 'presence_ping', { userId: user.id });
      };
      
      ping(); // Initial ping
      pingInterval.current = setInterval(ping, 5000);
    });

    const updateDbInterval = setInterval(() => {
      insforge.auth.setProfile({ last_seen: new Date().toISOString() });
    }, 60000);
    
    insforge.auth.setProfile({ last_seen: new Date().toISOString() });

    const cleanupStaleInterval = setInterval(() => {
      setOnlineTimestamps(prev => {
        const now = Date.now();
        const next = { ...prev };
        let changed = false;
        Object.keys(next).forEach(uid => {
          if (now - next[uid] > 15000) {
            delete next[uid];
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 10000);

    return () => {
      mounted = false;
      if (pingInterval.current) clearInterval(pingInterval.current);
      clearInterval(updateDbInterval);
      clearInterval(cleanupStaleInterval);
      insforge.realtime.unsubscribe(channelName);
    };
  }, [user]);

  const isOnline = (uid: string) => !!onlineTimestamps[uid];

  // Calculate generic room ID for 1-to-1 chat
  const roomId = useMemo(() => {
    if (!user || !activeChat) return null;
    return `chat:${[user.id, activeChat.id].sort().join('_')}`;
  }, [user, activeChat]);

  // Load active chat
  useEffect(() => {
    if (!roomId) return;
    
    let mounted = true;

    const loadMessages = async () => {
      const { data, error } = await insforge.database
        .from('messages')
        .select('*')
        .eq('channel_id', roomId)
        .order('created_at', { ascending: true });
        
      if (error) console.error("Load msgs err:", error);
        
      if (mounted && data) {
        setMessages(data as Message[]);
      }
    };
    
    loadMessages();

    const handleNewMessage = (payload: Message | unknown) => {
      const msg = payload as Message;
      if (msg.channel_id !== roomId) return;
      
      if (msg.sender_id !== user?.id && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        if (document.hidden) {
          new Notification(`${msg.sender_name || 'User'}`, { body: msg.content });
        }
      }

      setMessages(prev => {
        const isDuplicate = prev.some(m => m.id === msg.id);
        if (isDuplicate) return prev;
        return [...prev, msg];
      });
    };

    // Subscribe to new messages
    insforge.realtime.connect().then(async () => {
      if (!mounted) return;
      await insforge.realtime.subscribe(roomId);
      insforge.realtime.on('new_message', handleNewMessage);
    });

    return () => {
      mounted = false;
      insforge.realtime.unsubscribe(roomId);
      insforge.realtime.off('new_message', handleNewMessage);
    };
  }, [roomId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !roomId) return;

    const content = newMessage.trim();
    setNewMessage('');

    // Optimistic insert could go here, but let's just wait for DB/WS for simplicity
    const payload = {
      channel_id: roomId,
      sender_id: user.id,
      sender_name: user.username || user.name || 'Anonymous',
      content: content,
    };

    const { data, error } = await insforge.database.from('messages').insert([payload]).select();
    if (error) console.error("Insert err:", error);
    
    if (data && data[0]) {
      setMessages(prev => {
         const isDuplicate = prev.some(m => m.id === data[0].id);
         if (isDuplicate) return prev;
         return [...prev, data[0]];
      });
      await insforge.realtime.publish(roomId, 'new_message', data[0]);
    }
  };

  const filteredProfiles = profiles.filter(p => 
    p.id !== user?.id && // Exclude self
    ((p.username || '').toLowerCase().includes(search.toLowerCase()) ||
    (p.name || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="flex h-screen bg-neutral-950 text-white overflow-hidden">
      
      {/* Sidebar - Contacts */}
      <aside className={`w-full md:w-80 border-r border-white/5 bg-black/50 backdrop-blur-xl flex flex-col transition-transform ${activeChat ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-white/5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight text-white hover:opacity-80">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span>ChatApp</span>
          </Link>
          <div className="flex items-center gap-3">
             <span className="text-xs font-medium text-neutral-400 bg-white/5 px-2 py-1 rounded-full border border-white/5">
                @{user?.username}
             </span>
             <button onClick={signOut} className="text-xs hover:text-red-400 transition-colors">Sign Out</button>
          </div>
        </div>
        
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input 
              type="text" 
              placeholder="Search users..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-indigo-500/50 transition-all font-light"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {filteredProfiles.length === 0 ? (
            <div className="text-center text-sm text-neutral-500 py-8">No users found.</div>
          ) : (
            filteredProfiles.map(p => (
              <button 
                key={p.id} 
                onClick={() => setActiveChat(p)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${activeChat?.id === p.id ? 'bg-indigo-500/20 border border-indigo-500/30' : 'hover:bg-white/5 border border-transparent'}`}
              >
                <div className="relative">
                  {p.avatar_url ? (
                    <img src={p.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-neutral-800 flex items-center justify-center">
                      <UserRound className="w-5 h-5 text-neutral-400" />
                    </div>
                  )}
                  {isOnline(p.id) && (
                     <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-neutral-900"></div>
                  )}
                </div>
                <div className="flex text-left flex-col items-start overflow-hidden flex-1">
                  <div className="font-semibold text-sm truncate w-full">{p.name || p.username || 'Anonymous User'}</div>
                  <div className="text-xs text-neutral-400 truncate w-full">@{p.username || p.id.substring(0,6)}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className={`flex-1 flex flex-col relative bg-neutral-900/50 ${!activeChat ? 'hidden md:flex items-center justify-center' : ''}`}>
        
        {!activeChat ? (
           <div className="text-center text-neutral-500 flex flex-col items-center">
             <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/5">
                <Sparkles className="w-6 h-6 text-neutral-400" />
             </div>
             <p className="font-light">Select a user to start messaging.</p>
           </div>
        ) : (
          <>
            {/* Chat header */}
            <header className="h-16 border-b border-white/5 bg-black/30 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-10 w-full">
               <div className="flex items-center gap-3">
                 <button onClick={() => setActiveChat(null)} className="md:hidden p-2 -ml-2 rounded-lg hover:bg-white/10 text-neutral-400">
                   <ArrowLeft className="w-5 h-5" />
                 </button>
                 <div className="flex flex-col">
                   <div className="font-semibold">{activeChat.name || activeChat.username || 'Anonymous User'}</div>
                   <div className="flex items-center gap-2">
                     <span className={`w-2 h-2 rounded-full ${isOnline(activeChat.id) ? 'bg-emerald-500' : 'bg-neutral-600'}`}></span>
                     <span className="text-xs text-neutral-400">
                       {isOnline(activeChat.id) ? 'Online' : formatLastSeen(activeChat.last_seen)}
                     </span>
                   </div>
                 </div>
               </div>
            </header>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-neutral-500 text-sm font-light">
                  No messages yet. Send a message to start the conversation!
                </div>
              ) : (
                messages.map((msg, i) => {
                  const isMe = msg.sender_id === user?.id;
                  const showHeader = i === 0 || messages[i-1].sender_id !== msg.sender_id;
                  
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      {showHeader && !isMe && (
                         <span className="text-xs text-neutral-500 mb-1 ml-1">{msg.sender_name}</span>
                      )}
                      <div className={`px-4 py-2.5 max-w-[70%] text-sm rounded-2xl ${isMe ? 'bg-indigo-500 text-white rounded-br-sm shadow-[0_4px_10px_rgba(99,102,241,0.2)]' : 'bg-white/10 text-neutral-200 rounded-bl-sm border border-white/5'}`}>
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input area */}
            <div className="p-4 border-t border-white/5 bg-black/40 backdrop-blur-md">
              <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex items-end gap-2 relative">
                <input 
                  type="text" 
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 bg-white/5 border border-white/10 text-white placeholder-neutral-500 rounded-full pl-6 pr-12 py-3 focus:outline-none focus:border-indigo-500/50 shadow-inner font-light text-sm"
                />
                <button 
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="absolute right-2 bottom-1.5 p-2 rounded-full bg-indigo-500 hover:bg-indigo-600 disabled:bg-neutral-800 disabled:text-neutral-600 text-white transition-colors"
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </form>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
