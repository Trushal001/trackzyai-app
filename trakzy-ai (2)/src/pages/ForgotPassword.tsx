import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import brandLogo from '../logo.png.jpeg';
import './../App.css';

const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  React.useEffect(() => {
    document.title = "TRACKZYAI — Reset Password";
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage("Password reset email sent! Check your inbox.");
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email');
      setMessage('');
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-[#0A0A0A] px-4 py-8">
       {/* Animated Blobs */}
       <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#FF7A00]/8 rounded-full blur-[120px] animate-pulse duration-[8000ms]"></div>
       <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-[#FF5500]/5 rounded-full blur-[120px] animate-pulse duration-[12000ms] delay-1000"></div>

      <div className="relative z-10 w-full max-w-[380px] bg-white/[0.03] backdrop-blur-[20px] border border-white/[0.08] rounded-[32px] p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.7)] animate-fade-up text-center">
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-6">
          <img 
            src={brandLogo} 
            alt="TRACKZYAI Logo" 
            className="w-14 h-14 object-contain rounded-xl shadow-[0_0_25px_rgba(255,122,0,0.25)] mb-3 transition-transform hover:scale-105"
            referrerPolicy="no-referrer"
          />
          <h1 className="font-syne font-[800] text-[24px] text-white">Reset Password</h1>
          <p className="font-dm text-[11px] font-semibold text-gray-400 tracking-[0.5px] uppercase mt-1">Recover your account.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 text-left">
            <label className="font-dm text-[11px] font-semibold uppercase text-gray-400 tracking-[0.5px]">Email Address</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              placeholder="name@example.com"
              className="w-full bg-black/40 border border-white/10 rounded-[12px] p-3 text-white font-dm text-[14px] outline-none focus:border-[#FF7A00] focus:bg-[#0f0f0f] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)] transition-all placeholder:text-gray-600"
            />
          </div>
          {error && <p className="text-red-500 text-xs font-medium">{error}</p>}
          {message && <p className="text-emerald-500 text-xs font-medium">{message}</p>}
          
          <button 
            type="submit" 
            className="w-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] py-3 rounded-full font-syne font-[700] text-white text-[14px] hover:brightness-110 hover:-translate-y-0.5 active:scale-95 transition-all shadow-[0_4px_15px_rgba(255,122,0,0.25)] cursor-pointer mt-2"
          >
            Send Reset Link
          </button>
        </form>

        <div className="mt-5">
          <Link to="/login" className="text-[13px] text-[#FF7A00] font-bold hover:underline">Back to Login</Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
