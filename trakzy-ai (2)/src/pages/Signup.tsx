import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import brandLogo from '../logo.png.jpeg';
import './../App.css';

const Signup: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { signup } = useAuth();

  React.useEffect(() => {
    document.title = "TRACKZYAI — Sign Up";
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // 1. Create Firebase Auth User
      await signup(email, password);
      
      const currentAuthUser = auth.currentUser;
      if (!currentAuthUser) throw new Error("User creation failed");

      // 2. Create Firestore User Profile
      const generatedCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      await setDoc(doc(db, 'users', currentAuthUser.uid), {
        fullName,
        email,
        phone,
        referralCode: generatedCode,
        referredBy: referredBy || null,
        rank: 'Member',
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      });

      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Signup failed');
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-[#0A0A0A] px-4 py-8">
      {/* Animated Blobs */}
      <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#FF7A00]/8 rounded-full blur-[120px] animate-pulse duration-[10000ms]"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-[#FF5500]/5 rounded-full blur-[120px] animate-pulse duration-[12000ms] delay-1000"></div>

      <div className="relative z-10 w-full max-w-[380px] bg-white/[0.03] backdrop-blur-[20px] border border-white/[0.08] rounded-[32px] p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.7)] animate-fade-up">
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-6">
          <img 
            src={brandLogo} 
            alt="TRACKZYAI Logo" 
            className="w-14 h-14 object-contain rounded-xl shadow-[0_0_25px_rgba(255,122,0,0.25)] mb-3 transition-transform hover:scale-105"
            referrerPolicy="no-referrer"
          />
          <h1 className="font-syne font-[800] text-[24px] text-white">Create Account</h1>
          <p className="font-dm text-[12px] text-gray-500 mt-0.5">Join the TRACKZYAI ecosystem.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="font-dm text-[11px] font-semibold uppercase text-gray-400 tracking-[0.5px]">Full Name</label>
            <input 
              type="text" 
              value={fullName} 
              onChange={(e) => setFullName(e.target.value)} 
              required 
              placeholder="Your Name"
              className="w-full bg-black/40 border border-white/10 rounded-[12px] p-3 text-white font-dm text-[14px] outline-none focus:border-[#FF7A00] focus:bg-[#0f0f0f] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)] transition-all placeholder:text-gray-600"
            />
          </div>
          <div className="space-y-1">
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
          <div className="space-y-1">
            <label className="font-dm text-[11px] font-semibold uppercase text-gray-400 tracking-[0.5px]">Phone Number</label>
            <input 
              type="text" 
              value={phone} 
              onChange={(e) => setPhone(e.target.value)} 
              required 
              placeholder="91XXXXXXXX"
              className="w-full bg-black/40 border border-white/10 rounded-[12px] p-3 text-white font-dm text-[14px] outline-none focus:border-[#FF7A00] focus:bg-[#0f0f0f] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)] transition-all placeholder:text-gray-600"
            />
          </div>
          <div className="space-y-1">
            <label className="font-dm text-[11px] font-semibold uppercase text-gray-400 tracking-[0.5px]">Password</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
              placeholder="••••••••"
              className="w-full bg-black/40 border border-white/10 rounded-[12px] p-3 text-white font-dm text-[14px] outline-none focus:border-[#FF7A00] focus:bg-[#0f0f0f] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)] transition-all placeholder:text-gray-600"
            />
          </div>
          <div className="space-y-1">
            <label className="font-dm text-[11px] font-semibold uppercase text-gray-400 tracking-[0.5px]">Referral Code (Optional)</label>
            <input 
              type="text" 
              value={referredBy} 
              onChange={(e) => setReferredBy(e.target.value)} 
              placeholder="Enter upline code"
              className="w-full bg-black/40 border border-white/10 rounded-[12px] p-3 text-white font-dm text-[14px] outline-none focus:border-[#FF7A00] focus:bg-[#0f0f0f] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)] transition-all font-mono placeholder:text-gray-600"
            />
          </div>
          
          {error && <p className="text-red-500 text-xs font-medium text-center">{error}</p>}
          
          <button 
            type="submit" 
            className="w-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] py-3 mt-2 rounded-full font-syne font-[700] text-white text-[14px] hover:brightness-110 hover:-translate-y-0.5 active:scale-95 transition-all shadow-[0_4px_15px_rgba(255,122,0,0.25)] cursor-pointer"
          >
            Start Tracking Now
          </button>
        </form>

        <div className="mt-5 text-center">
          <p className="text-[13px] text-gray-500">
            Already have an account? <Link to="/login" className="text-[#FF7A00] font-bold hover:underline">Login</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
