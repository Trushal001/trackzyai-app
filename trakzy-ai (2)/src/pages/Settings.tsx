import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';

import { User, LogOut, Shield, Info, ChevronRight, Share2, Sun, Moon, Copy, Check, Link, Award } from 'lucide-react';
import './../App.css';

const Settings: React.FC = () => {
  const { user, profile: userProfile, logout } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState({ fullName: '', phone: '' });
  const [rank, setRank] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    if (userProfile) {
      setProfile({ fullName: userProfile.fullName || '', phone: userProfile.phone || '' });
      setRank(userProfile.rank || '');
      setLogoUrl(userProfile.logoUrl || '');
    }
  }, [userProfile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      setLoading(true);
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        fullName: profile.fullName,
        phone: profile.phone,
        updatedAt: serverTimestamp()
      });
      showToast("Profile updated ✅", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to update profile", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateRank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      setLoading(true);
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, {
        rank,
        logoUrl,
        updatedAt: serverTimestamp()
      });
      showToast("Rank & Branding updated ✅", "success");
    } catch (err) {
      console.error(err);
      showToast("Update failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const copyReferralCode = async () => {
    const referralCode = userProfile?.referralCode || '';
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      showToast("Referral code copied!", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      const el = document.createElement('textarea');
      el.value = referralCode;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      showToast("Referral code copied!", "success");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareReferralCode = () => {
    const referralCode = userProfile?.referralCode || '';
    const message = `Join me on TRACKZYAI! 🚀\nUse my referral code: ${referralCode}\nDownload & signup here:\nhttps://trackzzy.vercel.app\n\nTrack. Grow. Win.`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      '_blank'
    );
  };

  const nameInitial = userProfile?.fullName?.charAt(0) || 'U';

  return (
    <div className="min-h-screen pb-32 pt-8 px-6 max-w-4xl mx-auto animate-fade-up">
      <Navbar pageTitle="Branding Settings" />
      
      <div className="space-y-8 mt-6">
        {/* Profile Card */}
        <div className="trakzy-card p-8">
          <div className="flex items-center gap-5 border-b border-white/10 pb-6 mb-6">
            <div className="w-12 h-12 bg-[#FF7A00]/10 rounded-2xl flex items-center justify-center shrink-0 text-[#FF7A00]">
              <User size={24} />
            </div>
            <div>
              <h2 className="font-syne font-bold text-[18px] text-white">Profile Registry</h2>
              <p className="font-dm text-[13px] text-gray-400">Your personal identity credentials</p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="font-dm text-[11px] font-[800] uppercase tracking-wider text-[var(--text-muted)]">Full Name</label>
                <input 
                  type="text" 
                  className="trakzy-input w-full"
                  value={profile.fullName} 
                  required
                  onChange={(e) => setProfile({...profile, fullName: e.target.value})} 
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-dm text-[11px] font-[800] uppercase tracking-wider text-[var(--text-muted)]">Phone Number</label>
                <input 
                  type="text" 
                  className="trakzy-input w-full"
                  value={profile.phone} 
                  required
                  onChange={(e) => setProfile({...profile, phone: e.target.value})} 
                />
              </div>
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="trakzy-btn-primary px-8 py-4 text-[14px]"
            >
              {loading ? "Saving..." : "Update Profile"}
            </button>
          </form>
        </div>

        {/* Rank & Brand Card */}
        <div className="trakzy-card p-8">
          <div className="flex items-center gap-5 border-b border-white/10 pb-6 mb-6">
            <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center shrink-0 text-amber-500">
              <Award size={24} />
            </div>
            <div>
              <h2 className="font-syne font-bold text-[18px] text-white">Custom Rank & Branding</h2>
              <p className="font-dm text-[13px] text-gray-400">Define and update custom user rank freely</p>
            </div>
          </div>

          <form onSubmit={handleUpdateRank} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="font-dm text-[11px] font-[800] uppercase tracking-wider text-[var(--text-muted)]">Current Rank (Type any value)</label>
                <input 
                  type="text" 
                  className="trakzy-input w-full"
                  value={rank} 
                  required
                  placeholder="e.g. Director, Platinum, President"
                  onChange={(e) => setRank(e.target.value)} 
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-dm text-[11px] font-[800] uppercase tracking-wider text-[var(--text-muted)]">Partner Logo URL (Optional)</label>
                <input 
                  type="text" 
                  className="trakzy-input w-full"
                  placeholder="https://example.com/logo.png"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                />
              </div>
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="trakzy-btn-primary px-8 py-4 text-[14px]"
            >
              {loading ? "Saving..." : "Save Rank & Logo"}
            </button>
          </form>
        </div>

        {/* Appearance Settings */}
        <div className="trakzy-card p-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-5">
              <div className="w-12 h-12 bg-[#FF7A00]/10 rounded-2xl flex items-center justify-center shrink-0 text-[#FF7A00]">
                {theme === 'dark' ? <Moon size={22} /> : <Sun size={22} />}
              </div>
              <div>
                <h3 className="font-syne font-bold text-[18px] text-white">Design Theme Appearance</h3>
                <p className="font-dm text-[11px] font-bold text-[#FF7A00] uppercase tracking-widest">{theme === 'dark' ? 'Dark Theme' : 'Light Theme'} Enabled</p>
              </div>
            </div>
            
            <button 
              onClick={toggleTheme}
              className={`w-14 h-7 rounded-full p-1 transition-colors duration-300 outline-none relative flex items-center shrink-0 cursor-pointer ${theme === 'dark' ? 'bg-[#FF7A00]' : 'bg-gray-700'}`}
            >
              <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${theme === 'dark' ? 'translate-x-7' : 'translate-x-0'}`}></div>
            </button>
          </div>
        </div>

        {/* Referral Program Card */}
        <div className="trakzy-card p-8">
          <div className="flex items-center gap-5 border-b border-white/10 pb-6 mb-6">
            <div className="w-12 h-12 bg-[#FF7A00]/10 rounded-2xl flex items-center justify-center shrink-0 text-[#FF7A00]">
              <Share2 size={24} />
            </div>
            <div>
              <h2 className="font-syne font-bold text-[18px] text-white">My Referral Program</h2>
              <p className="font-dm text-[13px] text-gray-400">Invite partners to build structured GEN levels</p>
            </div>
          </div>

          <div className="p-5 bg-white/[0.02] rounded-2xl border border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="w-full sm:w-auto text-left">
              <span className="font-dm text-[10px] text-gray-400 uppercase tracking-wider font-bold">Your Upline Invitation Code</span>
              <div className="font-mono text-xl sm:text-2xl font-[700] text-[#FF7A00] tracking-widest uppercase mt-0.5 select-all">{userProfile?.referralCode || "N/A"}</div>
            </div>
            
            <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-3 items-stretch sm:items-center mt-2 sm:mt-0">
              <button 
                onClick={copyReferralCode}
                className="h-11 w-full sm:w-auto px-5 border border-[#FF7A00]/25 bg-[#FF7A00]/10 hover:bg-[#FF7A00]/15 text-[#FF7A00] rounded-xl font-syne font-bold text-[13px] flex items-center justify-center gap-3 transition-all active:scale-95 whitespace-nowrap cursor-pointer shrink-0"
              >
                {copied ? <Check size={16} className="shrink-0" /> : <Copy size={16} className="shrink-0" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>
              <button 
                onClick={shareReferralCode}
                className="h-11 w-full sm:w-auto bg-[#10B981] hover:bg-[#059669] text-white font-syne font-bold shadow-md shadow-emerald-950/20 transition-all active:scale-95 flex items-center justify-center gap-3 px-5 rounded-xl text-[13px] whitespace-nowrap cursor-pointer shrink-0"
              >
                <Share2 size={16} className="shrink-0" /> <span>Share Link</span>
              </button>
            </div>
          </div>
        </div>

        {/* Upline Card (If referredBy exists) */}
        {userProfile?.referredBy && (
          <div className="trakzy-card p-8">
            <div className="flex items-center gap-5">
              <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center shrink-0 text-amber-500">
                <Award size={24} />
              </div>
              <div>
                <h3 className="font-syne font-bold text-[18px] text-white">Upline Sponsorship</h3>
                <p className="font-dm text-[13px] text-gray-400">
                  Registered under sponsor code: <span className="font-mono font-bold text-[#FF7A00]">{userProfile.referredBy}</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* About & Security Actions Card */}
        <div className="trakzy-card p-6 divide-y divide-white/10">
          <button 
            onClick={() => window.location.href='/about'}
            className="w-full flex justify-between items-center py-4 bg-transparent border-none outline-none group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <Info size={20} className="text-gray-400 group-hover:text-[#FF7A00] transition-colors" />
              <span className="font-syne font-bold text-[14px] text-white">About TRACKZYAI</span>
            </div>
            <ChevronRight size={18} className="text-gray-400 group-hover:text-[#FF7A00] group-hover:translate-x-1 transition-all" />
          </button>
          
          <button 
            onClick={logout}
            className="w-full flex justify-between items-center py-4 bg-transparent border-none outline-none group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <LogOut size={20} className="text-red-500" />
              <span className="font-syne font-bold text-[14px] text-red-500">Logout Session</span>
            </div>
            <ChevronRight size={18} className="text-red-500 group-hover:translate-x-1 transition-all" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
