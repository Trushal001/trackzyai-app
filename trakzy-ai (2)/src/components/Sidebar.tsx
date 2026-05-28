import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, BarChart3, BookOpen, Settings, LogOut } from 'lucide-react';
import { cn } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import brandLogo from '../logo.png.jpeg';

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();

  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to logout?")) {
      await logout();
      navigate('/login');
    }
  };

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
    { icon: Users, label: 'Team', path: '/team' },
    { icon: BarChart3, label: 'Analysis', path: '/analysis' },
    { icon: BookOpen, label: 'Training', path: '/training' },
  ];

  return (
    <div className="fixed left-0 top-0 bottom-0 w-[240px] bg-black/[0.45] border-r border-white/10 p-6 flex flex-col z-50 hidden lg:flex backdrop-blur-md">
      {/* Top Branding Section */}
      <div className="flex items-center gap-3 mb-10 cursor-pointer" onClick={() => navigate('/dashboard')}>
        <img 
          src={brandLogo} 
          alt="TRACKZYAI Logo" 
          className="w-12 h-12 object-contain rounded-xl"
          referrerPolicy="no-referrer"
        />
        <div className="flex flex-col">
          <span className="font-syne font-[800] text-[18px] text-white tracking-tight uppercase leading-none">
            TRACKZYAI
          </span>
          <span className="font-mono text-[9px] text-[#FF9A3D] mt-1.5 uppercase font-[700] tracking-widest">
            TRACKING TO TARGET.
          </span>
        </div>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 space-y-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "w-full flex items-center gap-4 px-5 py-3.5 rounded-xl transition-all group duration-300",
                isActive 
                  ? "bg-gradient-to-r from-[#FF7A00] to-[#FF5500] text-white font-syne font-bold shadow-[0_4px_20px_rgba(255,122,0,0.25)]" 
                  : "text-gray-400 font-dm font-medium hover:bg-white/[0.04] hover:text-white"
              )}
            >
              <Icon size={18} className={cn("transition-transform", isActive ? "text-white" : "text-gray-400 group-hover:text-white group-hover:scale-105")} />
              <span className="text-sm">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="space-y-2">
        <button
          onClick={() => navigate('/settings')}
          className={cn(
            "w-full flex items-center gap-4 px-5 py-3.5 rounded-xl transition-all group duration-300",
            location.pathname === '/settings'
              ? "bg-gradient-to-r from-[#FF7A00] to-[#FF5500] text-white font-syne font-bold shadow-[0_4px_20px_rgba(255,122,0,0.25)]"
              : "text-gray-400 font-dm font-medium hover:bg-white/[0.04] hover:text-white"
          )}
        >
          <Settings size={18} className={cn("transition-transform", location.pathname === '/settings' ? "text-white" : "text-gray-400 group-hover:text-white group-hover:scale-105")} />
          <span className="text-sm">Settings</span>
        </button>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-4 px-5 py-3.5 rounded-xl font-dm font-bold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-300"
        >
          <LogOut size={18} />
          <span className="text-sm">Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
