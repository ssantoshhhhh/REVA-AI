import React, { useEffect, useState } from 'react';

export default function VerifyEmail() {
  const [message, setMessage] = useState('Verifying...');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (!token) {
      setMessage('Invalid verification link.');
      return;
    }
    fetch(`/api/auth/verify-email?token=${token}`)
      .then(res => res.text())
      .then(msg => setMessage(msg))
      .catch(() => setMessage('Verification failed.'));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="bg-gray-900 p-8 rounded shadow-md w-full max-w-md text-center">
        <h2 className="text-2xl font-bold mb-6 text-blue-600">Email Verification</h2>
        <div className="text-blue-400">{message}</div>
      </div>
    </div>
  );
} 