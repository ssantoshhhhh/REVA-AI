import React, { useState } from 'react';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMessage(data.message || 'Check your email for reset instructions.');
    } catch {
      setMessage('Request failed.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <form onSubmit={handleSubmit} className="bg-gray-900 p-8 rounded shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-blue-600">Forgot Password</h2>
        <input name="email" type="email" placeholder="Email" className="mb-3 w-full p-2 rounded bg-gray-800 text-white" value={email} onChange={e => setEmail(e.target.value)} required />
        <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded" disabled={loading}>{loading ? 'Sending...' : 'Send Reset Link'}</button>
        {message && <div className="mt-4 text-center text-sm text-blue-400">{message}</div>}
      </form>
      <div className="mt-4 text-center">
        <a href="/login" className="text-blue-400 hover:underline">Back to Login</a>
      </div>
    </div>
  );
} 