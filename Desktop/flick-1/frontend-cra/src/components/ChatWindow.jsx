import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000';
let socket;

export default function ChatWindow({ activeChat }) {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [typingUser, setTypingUser] = useState(null);
  const { token, user } = useAuth();
  const bottomRef = useRef(null);
  const typingTimeout = useRef();

  useEffect(() => {
    if (!token) return;
    socket = io(SOCKET_URL, { auth: { token } });
    return () => { socket.disconnect(); };
  }, [token]);

  useEffect(() => {
    if (!activeChat || !socket) return;
    const room = activeChat.type + '-' + activeChat.id;
    socket.emit('join', room);
    socket.on('message', msg => {
      if ((activeChat.type === 'private' && ((msg.sender_id === user.id && msg.receiver_id === activeChat.id) || (msg.sender_id === activeChat.id && msg.receiver_id === user.id))) ||
          (activeChat.type === 'group' && msg.receiver_id === activeChat.id && msg.is_group)) {
        setMessages(prev => [...prev, msg]);
      }
    });
    socket.on('typing', ({ username }) => {
      setTypingUser(username);
      clearTimeout(typingTimeout.current);
      typingTimeout.current = setTimeout(() => setTypingUser(null), 2000);
    });
    return () => {
      socket.off('message');
      socket.off('typing');
      socket.emit('leave', room);
    };
  }, [activeChat, user]);

  useEffect(() => {
    if (!activeChat) return;
    let url = '';
    if (activeChat.type === 'private') {
      url = `/api/chat/history?user1=${user?.id}&user2=${activeChat.id}`;
    } else {
      url = `/api/chat/history?group_id=${activeChat.id}`;
    }
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => {
        setMessages(data.messages || []);
        // Emit read event for unread messages
        const unread = (data.messages || []).filter(m => !m.is_read && m.sender_id !== user.id).map(m => m.id);
        if (unread.length && socket) {
          socket.emit('read', { messageIds: unread, readerId: user.id });
        }
      });
  }, [activeChat, token, user]);

  useEffect(() => {
    if (!socket) return;
    socket.on('read', ({ messageId, readerId }) => {
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, is_read: true } : m));
    });
    return () => {
      socket.off('read');
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async e => {
    e.preventDefault();
    if (!message || !activeChat) return;
    const payload = {
      sender_id: user.id,
      receiver_id: activeChat.id,
      message,
      is_group: activeChat.type === 'group',
    };
    const res = await fetch('/api/chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setMessages(prev => [...prev, { ...payload, sender_id: user.id, timestamp: new Date().toISOString() }]);
      if (socket) socket.emit('message', { ...payload, timestamp: new Date().toISOString() });
      setMessage('');
    }
  };

  const handleTyping = () => {
    if (socket && activeChat) {
      socket.emit('typing', {
        room: activeChat.type + '-' + activeChat.id,
        username: user?.username || 'Someone',
      });
    }
  };

  if (!activeChat) {
    return <div className="flex-1 flex items-center justify-center text-gray-400">Select a user or group to start chatting.</div>;
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      <div className="border-b border-blue-800 p-4 bg-gray-900">
        <span className="text-lg font-semibold text-blue-400">
          {activeChat.type === 'private' ? `Chat with ${activeChat.name}` : `Group: ${activeChat.name}`}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-black">
        {messages.length === 0 && <div className="text-gray-400">No messages yet.</div>}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.sender_id === user.id ? 'justify-end' : 'justify-start'}`}> 
            <div className={`relative max-w-xs p-3 rounded-2xl shadow flex items-end gap-2 ${msg.sender_id === user.id ? 'bg-blue-600 text-white rounded-br-sm' : 'bg-gray-800 text-gray-100 rounded-bl-sm'}`}> 
              {activeChat.type === 'group' && msg.sender_id !== user.id && (
                <span className="w-7 h-7 flex items-center justify-center rounded-full bg-blue-700 text-white font-bold text-xs absolute -left-9 top-0">{msg.sender_name?.[0]?.toUpperCase() || '?'}</span>
              )}
              <div>
                {activeChat.type === 'group' && msg.sender_id !== user.id && (
                  <div className="text-xs text-blue-300 font-bold mb-1">{msg.sender_name}</div>
                )}
                <span>{msg.message}</span>
                <div className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {msg.sender_id === user.id && msg.is_read && <span className="ml-1 text-green-400 text-xs">✔</span>}
                </div>
              </div>
            </div>
          </div>
        ))}
        {typingUser && <div className="text-blue-400 italic text-sm">{typingUser} is typing...</div>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} className="p-4 bg-gray-900 flex gap-2">
        <input
          className="flex-1 p-2 rounded bg-gray-800 text-white focus:outline-none"
          placeholder="Type a message..."
          value={message}
          onChange={e => { setMessage(e.target.value); handleTyping(); }}
        />
        <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">Send</button>
      </form>
    </div>
  );
} 