import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        login(data.token, data.user);
        navigate('/chat');
      } else {
        setMessage(data.message || 'Login failed.');
      }
    } catch {
      setMessage('Login failed.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <form onSubmit={handleSubmit} className="bg-gray-900 p-8 rounded shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-blue-600">Login</h2>
        <input name="email" type="email" placeholder="Email" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={form.email} onChange={handleChange} required />
        <input name="password" type="password" placeholder="Password" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={form.password} onChange={handleChange} required />
        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded" disabled={loading}>{loading ? 'Logging in...' : 'Login'}</button>
        {message && <div className="mt-4 text-center text-sm text-blue-400">{message}</div>}
      </form>
      <div className="mt-4 text-center">
        <a href="/register" className="text-blue-400 hover:underline mr-4">Register</a>
        <a href="/forgot-password" className="text-blue-400 hover:underline">Forgot Password?</a>
      </div>
    </div>
  );
} 