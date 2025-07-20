import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:5000';
let socket;

export default function Sidebar({ setActiveChat, activeChat }) {
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [manageGroup, setManageGroup] = useState(null);
  const [rename, setRename] = useState('');
  const [groupMembers, setGroupMembers] = useState([]);
  const { token, user } = useAuth();

  useEffect(() => {
    fetch('/api/auth/users', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setUsers(data.users || []));
    fetch('/api/chat/groups', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setGroups(data.groups || []));
  }, [token]);

  useEffect(() => {
    if (!token) return;
    socket = io(SOCKET_URL, { auth: { token } });
    socket.on('status', ({ userId, status, last_seen }) => {
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, status, last_seen } : u));
    });
    return () => { socket.disconnect(); };
  }, [token]);

  const handleCreateGroup = async e => {
    e.preventDefault();
    if (!groupName || selectedUsers.length === 0) return;
    await fetch('/api/chat/group', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: groupName, admin_id: user.id, members: [user.id, ...selectedUsers] }),
    });
    setShowModal(false);
    setGroupName('');
    setSelectedUsers([]);
    // Refresh group list
    fetch('/api/chat/groups', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setGroups(data.groups || []));
  };

  const openManageModal = async (group) => {
    setManageGroup(group);
    setRename(group.name);
    // Fetch group members
    const res = await fetch(`/api/chat/group-members?group_id=${group.id}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setGroupMembers(data.members || []);
  };

  const handleRename = async (e) => {
    e.preventDefault();
    await fetch('/api/chat/group/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ group_id: manageGroup.id, name: rename }),
    });
    setManageGroup(null);
    // Refresh group list
    fetch('/api/chat/groups', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => setGroups(data.groups || []));
  };

  const handleRemove = async (userId) => {
    await fetch('/api/chat/group/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ group_id: manageGroup.id, user_id: userId }),
    });
    setGroupMembers(groupMembers.filter(m => m.id !== userId));
  };

  const handleAdd = async (userId) => {
    await fetch('/api/chat/group/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ group_id: manageGroup.id, user_id: userId }),
    });
    setGroupMembers([...groupMembers, users.find(u => u.id === userId)]);
  };

  return (
    <div className="w-72 bg-gray-900 border-r border-blue-800 flex flex-col p-4">
      <h2 className="text-xl font-bold text-blue-500 mb-4">Flick</h2>
      <button className="mb-4 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded" onClick={() => setShowModal(true)}>+ Create Group</button>
      <div className="mb-6">
        <h3 className="text-blue-400 mb-2">Users</h3>
        <div className="space-y-2">
          {users.map(u => (
            <button key={u.id} className="w-full text-left px-2 py-1 rounded hover:bg-blue-800 flex items-center gap-2" onClick={() => setActiveChat({ type: 'private', id: u.id, name: u.username })}>
              <span className={`inline-block w-2 h-2 rounded-full ${u.status === 'online' ? 'bg-green-400' : 'bg-gray-500'}`}></span>
              <span className="w-7 h-7 flex items-center justify-center rounded-full bg-blue-700 text-white font-bold text-sm">{u.username?.[0]?.toUpperCase() || '?'}</span>
              <span>{u.username}</span>
              {u.status === 'offline' && u.last_seen && <span className="ml-auto text-xs text-gray-400">Last seen: {new Date(u.last_seen).toLocaleTimeString()}</span>}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-blue-400 mb-2">Groups</h3>
        <div className="space-y-2">
          {groups.map(group => (
            <div key={group.id} className="flex items-center gap-2">
              <button className="flex-1 text-left px-2 py-1 rounded hover:bg-blue-800" onClick={() => setActiveChat({ type: 'group', id: group.id, name: group.name })}>{group.name}</button>
              <button className="text-xs text-blue-400 hover:underline" onClick={() => openManageModal(group)}>Manage</button>
            </div>
          ))}
        </div>
      </div>
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <form onSubmit={handleCreateGroup} className="bg-gray-900 p-6 rounded shadow-md w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-blue-500">Create Group</h2>
            <input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Group Name" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" required />
            <div className="mb-3">
              <div className="mb-1 text-blue-400">Select Members:</div>
              <div className="max-h-32 overflow-y-auto">
                {users.filter(u => u.id !== user.id).map(u => (
                  <label key={u.id} className="block text-white">
                    <input type="checkbox" value={u.id} checked={selectedUsers.includes(u.id)} onChange={e => {
                      if (e.target.checked) setSelectedUsers([...selectedUsers, u.id]);
                      else setSelectedUsers(selectedUsers.filter(id => id !== u.id));
                    }} /> {u.username}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">Create</button>
              <button type="button" className="bg-gray-700 hover:bg-gray-800 text-white font-bold py-2 px-4 rounded" onClick={() => setShowModal(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
      {manageGroup && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <form onSubmit={handleRename} className="bg-gray-900 p-6 rounded shadow-md w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-blue-500">Manage Group</h2>
            <label className="block mb-2 text-blue-400">Rename Group:</label>
            <input value={rename} onChange={e => setRename(e.target.value)} className="mb-4 w-full p-2 rounded bg-gray-800 text-white" />
            <button type="submit" className="mb-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">Rename</button>
            <div className="mb-2 text-blue-400">Members:</div>
            <div className="mb-4 max-h-32 overflow-y-auto">
              {groupMembers.map(m => (
                <div key={m.id} className="flex items-center justify-between text-white mb-1">
                  <span>{m.username}</span>
                  {m.id !== user.id && <button type="button" className="text-red-400 hover:underline text-xs" onClick={() => handleRemove(m.id)}>Remove</button>}
                </div>
              ))}
            </div>
            <div className="mb-2 text-blue-400">Add Users:</div>
            <div className="mb-4 max-h-32 overflow-y-auto">
              {users.filter(u => !groupMembers.some(m => m.id === u.id)).map(u => (
                <div key={u.id} className="flex items-center justify-between text-white mb-1">
                  <span>{u.username}</span>
                  <button type="button" className="text-green-400 hover:underline text-xs" onClick={() => handleAdd(u.id)}>Add</button>
                </div>
              ))}
            </div>
            <button type="button" className="bg-gray-700 hover:bg-gray-800 text-white font-bold py-2 px-4 rounded" onClick={() => setManageGroup(null)}>Close</button>
          </form>
        </div>
      )}
    </div>
  );
} 