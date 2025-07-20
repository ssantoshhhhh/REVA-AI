import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';

export default function ChatDashboard() {
  const [activeChat, setActiveChat] = useState(null); // { type: 'private'|'group', id: ... }

  return (
    <div className="min-h-screen flex bg-black text-white">
      <Sidebar setActiveChat={setActiveChat} activeChat={activeChat} />
      <div className="flex-1 flex flex-col">
        <ChatWindow activeChat={activeChat} />
      </div>
    </div>
  );
} 