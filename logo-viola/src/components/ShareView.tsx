import { appPath, basePath } from '../base';
import React, { useState } from 'react';

export const ShareView: React.FC = () => {
  const token = window.location.pathname.split('/').filter(Boolean).pop() || '';
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [submission, setSubmission] = useState<any>(null);

  const unlock = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch(appPath(`/api/share/${token}`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
    const result = await response.json();
    if (!response.ok) return setMessage(result.error || 'Unable to open this link');
    setSubmission(result.submission);
  };

  if (!submission) return (
    <div className="min-h-screen flex items-center justify-center bg-[#fdfaf0] px-4">
      <form onSubmit={unlock} className="w-full max-w-sm bg-white p-8 rounded-2xl shadow-xl border border-viola-gold/30 space-y-4">
        <img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-20 h-20 object-contain mx-auto rounded-2xl" />
        <h1 className="text-2xl font-serif font-bold text-stone-900">Private Viola Brief</h1>
        <p className="text-sm text-stone-500">Enter the password provided by Viola.</p>
        <input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border p-3" placeholder="Share password" />
        {message && <p className="text-sm text-red-600">{message}</p>}
        <button className="w-full rounded-xl bg-slate-900 text-[#f4e8be] p-3 font-bold">Open brief</button>
      </form>
    </div>
  );

  return <main className="min-h-screen bg-[#fdfaf0] p-6"><div className="max-w-4xl mx-auto bg-white rounded-2xl p-8 shadow-xl"><img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-16 h-16 object-contain rounded-xl" /><p className="text-xs uppercase tracking-widest text-stone-500 mt-4">Viola Agency</p><h1 className="text-4xl font-serif font-bold mt-2">{submission.data.brandNameEnglish}</h1><p className="mt-4 text-stone-600 whitespace-pre-wrap">{submission.data.aboutBusiness}</p><div className="mt-8 grid md:grid-cols-2 gap-4 text-sm"><p><strong>Contact:</strong> {submission.data.fullName}</p><p><strong>Company:</strong> {submission.data.companyName || 'Not provided'}</p><p><strong>Industry:</strong> {submission.data.industry}</p><p><strong>Status:</strong> {submission.status}</p></div></div></main>;
};
