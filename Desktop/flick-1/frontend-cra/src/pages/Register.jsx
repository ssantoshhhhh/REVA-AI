import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      setMessage(data.message || 'Registered! Check your email.');
      if (res.ok) {
        setTimeout(() => navigate('/login'), 1500);
      }
    } catch {
      setMessage('Registration failed.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <form onSubmit={handleSubmit} className="bg-gray-900 p-8 rounded shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-blue-600">Register</h2>
        <input name="username" placeholder="Username" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={form.username} onChange={handleChange} required />
        <input name="email" type="email" placeholder="Email" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={form.email} onChange={handleChange} required />
        <input name="password" type="password" placeholder="Password" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={form.password} onChange={handleChange} required />
        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded" disabled={loading}>{loading ? 'Registering...' : 'Register'}</button>
        {message && <div className="mt-4 text-center text-sm text-blue-400">{message}</div>}
      </form>
      <div className="mt-4 text-center">
        <a href="/login" className="text-blue-400 hover:underline">Already have an account? Login</a>
      </div>
    </div>
  );
} 