import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Settings, 
  Menu, 
  X, 
  LayoutDashboard, 
  Users, 
  BarChart3, 
  BookOpen, 
  PhoneCall, 
  Award, 
  ClipboardList, 
  LogOut 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import brandLogo from '../logo.png.jpeg';

interface NavbarProps {
  pageTitle?: string;
}

export const TrakzyBrand: React.FC<NavbarProps> = ({ pageTitle }) => {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  // Auto-detect page title if not supplied
  const getPageTitle = () => {
    if (pageTitle) return pageTitle;
    const path = location.pathname;
    if (path.includes('dashboard')) return 'Dashboard';
    if (path.includes('leads')) return 'Leads Pipeline';
    if (path.includes('team')) return 'Team Network';
    if (path.includes('analysis')) return 'Leaderboard & Analytics';
    if (path.includes('training')) return 'Asset Vault & Trainings';
    if (path.includes('settings')) return 'Branding Settings';
    if (path.includes('followup')) return 'Follow-up Registry';
    if (path.includes('signups')) return 'Signups Registry';
    return 'TRACKZYAI';
  };

  const firstName = profile?.fullName?.split(' ')[0] || 'User';

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Leads Pipeline', path: '/leads', icon: ClipboardList },
    { label: 'Team Network', path: '/team', icon: Users },
    { label: 'Leaderboard & Analysis', path: '/analysis', icon: BarChart3 },
    { label: 'Asset Vault & Training', path: '/training', icon: BookOpen },
    { label: 'Pending Followups', path: '/followup', icon: PhoneCall },
    { label: 'Signups Registry', path: '/signups', icon: Award },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to logout?")) {
      setIsOpen(false);
      await logout();
      navigate('/login');
    }
  };

  const handleNavigation = (path: string) => {
    setIsOpen(false);
    navigate(path);
  };

  return (
    <header className="w-full mb-8 relative z-50">
      {/* MOBILE TOP BAR (visible on screens < 1024px) */}
      <div className="flex lg:hidden justify-between items-center bg-[#0D0D10]/90 backdrop-blur-xl px-5 py-3.5 rounded-2xl border border-white/[0.08] shadow-lg mb-4 relative z-40">
        {/* Left branding */}
        <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => handleNavigation('/dashboard')}>
          <img 
            src={brandLogo} 
            alt="TRACKZYAI Logo" 
            className="w-10 h-10 object-contain rounded-lg"
            referrerPolicy="no-referrer"
          />
          <div className="flex flex-col">
            <span className="font-syne font-bold text-[15px] text-white uppercase tracking-tight">TRACKZYAI</span>
            <span className="text-[9px] text-[#FF7A00] font-mono leading-none tracking-widest font-bold">TRACKING TO TARGET</span>
          </div>
        </div>

        {/* Hamburger Menu Toggle Button */}
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-gray-300 hover:text-[#FF7A00] hover:border-[#FF7A00]/30 transition-all cursor-pointer active:scale-95"
          aria-label="Toggle navigation"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* MOBILE SIDE DRAWER (AnimatePresence Overlay + Drawer) */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop Overlay */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-md z-[180] lg:hidden"
            />

            {/* Side Drawer Panel */}
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 right-0 bottom-0 w-[290px] max-w-[85vw] bg-[#09090C]/98 border-l border-white/15 shadow-2xl z-[190] lg:hidden flex flex-col justify-between p-6 overflow-y-auto no-scrollbar"
            >
              {/* Drawer Container */}
              <div className="flex flex-col gap-8">
                {/* Drawer Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div className="flex items-center gap-2.5">
                    <img 
                      src={brandLogo} 
                      alt="TRACKZYAI Logo" 
                      className="w-10 h-10 object-contain rounded-lg"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex flex-col">
                      <span className="font-syne font-black text-[15px] text-white uppercase tracking-tight">TRACKZYAI</span>
                      <span className="font-mono text-[8px] text-[#FF9A3D] font-bold tracking-widest leading-none">TRACKING TO TARGET.</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsOpen(false)}
                    className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all active:scale-90"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Main Navigation Links */}
                <nav className="flex flex-col gap-2">
                  {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.path}
                        onClick={() => handleNavigation(item.path)}
                        className={`w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all duration-200 group text-left ${
                          isActive 
                            ? 'bg-[#FF7A00]/10 border border-[#FF7A00]/25 text-white font-syne font-bold font-black shadow-[0_2px_12px_rgba(255,122,0,0.15)]' 
                            : 'text-gray-400 font-dm font-medium hover:bg-white/[0.04] hover:text-white'
                        }`}
                      >
                        <Icon size={18} className={isActive ? 'text-[#FF7A00]' : 'text-gray-400 group-hover:text-white'} />
                        <span className="text-[14px]">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Bottom Section: Greeting + Action */}
              <div className="flex flex-col gap-4 border-t border-white/10 pt-5 mt-6">
                <div className="px-4 flex flex-col gap-1.5">
                  <p className="text-[11px] font-mono text-gray-500 uppercase tracking-wider">Active Partner</p>
                  <p className="font-syne font-bold text-white text-[16px] leading-tight">
                    Hey, <span className="text-[#FF7A00]">{firstName}!</span> 👋
                  </p>
                  <div className="self-start mt-0.5">
                    <span style={{ 
                      backgroundColor: 'rgba(37,99,235,0.1)', 
                      color: '#2563EB', 
                      fontFamily: '"Inter", sans-serif', 
                      fontSize: '11px', 
                      fontWeight: 600,
                      border: '1px solid rgba(37,99,235,0.2)',
                      borderRadius: '50px',
                      padding: '3px 12px',
                      display: 'inline-block'
                    }}>
                      {profile?.rank || "Member"}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 rounded-xl font-dm font-bold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-300"
                >
                  <LogOut size={18} />
                  <span className="text-[14px]">Logout</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* DESKTOP TOP BAR (visible on screens >= 1024px) */}
      <div className="hidden lg:flex justify-between items-end border-b border-white/[0.08] pb-5">
        {/* Left Side Page Title */}
        <div className="flex flex-col">
          <h1 className="font-syne font-[800] text-[24px] text-white tracking-tight leading-none uppercase">
            {getPageTitle()}
          </h1>
          <span className="font-mono text-[10px] text-[#FF7A00] mt-1.5 uppercase tracking-wider font-bold">
            TRACKZYAI
          </span>
        </div>

        {/* Right Side Greeting + Action */}
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end gap-1">
            <h2 className="font-syne font-[800] text-[22px] text-white tracking-tight leading-tight">
              Hey <span className="text-[#FF7A00]">{firstName}!</span> 👋
            </h2>
            <span style={{ 
              backgroundColor: 'rgba(37,99,235,0.1)', 
              color: '#2563EB', 
              fontFamily: '"Inter", sans-serif', 
              fontSize: '12px', 
              fontWeight: 600,
              border: '1px solid rgba(37,99,235,0.2)',
              borderRadius: '50px',
              padding: '3px 12px'
            }}>
              {profile?.rank || "Member"}
            </span>
          </div>
          <button 
            onClick={() => navigate('/settings')}
            className="w-11 h-11 bg-white/[0.02] rounded-2xl border border-white/[0.08] flex items-center justify-center text-gray-400 hover:text-[#FF7A00] hover:border-[#FF7A00]/40 transition-all active:scale-95 shadow-[var(--shadow-card)] cursor-pointer"
          >
            <Settings size={20} />
          </button>
        </div>
      </div>
    </header>
  );
};

const Navbar: React.FC<NavbarProps> = (props) => {
  return <TrakzyBrand {...props} />;
};

export default Navbar;
