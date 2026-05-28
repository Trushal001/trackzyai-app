import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs,
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import Navbar from '../components/Navbar';

import { 
  User, 
  Phone, 
  TrendingUp, 
  Calendar, 
  ChevronRight, 
  X, 
  Target, 
  CheckCircle2, 
  Clock, 
  Activity,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import './../App.css';

const Team: React.FC = () => {
  const { profile } = useAuth();
  const [level, setLevel] = useState('1');
  const [gen1Members, setGen1Members] = useState<any[]>([]);
  const [gen2Members, setGen2Members] = useState<any[]>([]);
  const [gen3Members, setGen3Members] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [memberStats, setMemberStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [gen1Filter, setGen1Filter] = useState<'active' | 'inactive'>('active');
  const [gen2Filter, setGen2Filter] = useState<'active' | 'inactive'>('active');
  const [gen3Filter, setGen3Filter] = useState<'active' | 'inactive'>('active');

  const fetchMemberData = async (memberId: string) => {
    try {
      // Leads count
      const leadsSnap = await getDocs(
        query(collection(db, 'leads'),
        where('userId', '==', memberId))
      );
      
      // Signups count
      const signupsSnap = await getDocs(
        query(collection(db, 'signups'),
        where('userId', '==', memberId))
      );
      
      // Deals count
      const dealsSnap = await getDocs(
        query(collection(db, 'signups'),
        where('userId', '==', memberId),
        where('dealStatus', '==', 'done'))
      );
      
      // Pending followups
      const followupsSnap = await getDocs(
        query(collection(db, 'followups'),
        where('userId', '==', memberId),
        where('status', '==', 'pending'))
      );
      
      return {
        leadsCount: leadsSnap.size,
        signupsCount: signupsSnap.size,
        dealsCount: dealsSnap.size,
        pendingCount: followupsSnap.size
      };
    } catch (err) {
      console.error("Error fetching member stats:", err);
      return { leadsCount: 0, signupsCount: 0, dealsCount: 0, pendingCount: 0 };
    }
  };

  const fetchGen1 = async () => {
    if (!profile?.referralCode) return [];
    const q = query(
      collection(db, 'users'),
      where('referredBy', '==', profile.referralCode)
    );
    const snap = await getDocs(q);
    const membersData = await Promise.all(snap.docs.map(async (d) => {
      const data = d.data();
      const stats = await fetchMemberData(d.id);
      return { id: d.id, ...data, ...stats };
    }));
    setGen1Members(membersData);
    return membersData;
  };

  const fetchGen2 = async (g1: any[]) => {
    const gen1Codes = g1.map(m => m.referralCode).filter(Boolean);
    if (gen1Codes.length === 0) {
      setGen2Members([]);
      return [];
    }
    
    const membersData: any[] = [];
    for (const code of gen1Codes) {
      const q = query(
        collection(db, 'users'),
        where('referredBy', '==', code)
      );
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const stats = await fetchMemberData(d.id);
        membersData.push({ id: d.id, ...d.data(), ...stats });
      }
    }
    setGen2Members(membersData);
    return membersData;
  };

  const fetchGen3 = async (g2: any[]) => {
    const gen2Codes = g2.map(m => m.referralCode).filter(Boolean);
    if (gen2Codes.length === 0) {
      setGen3Members([]);
      return [];
    }
    
    const membersData: any[] = [];
    for (const code of gen2Codes) {
      const q = query(
        collection(db, 'users'),
        where('referredBy', '==', code)
      );
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const stats = await fetchMemberData(d.id);
        membersData.push({ id: d.id, ...d.data(), ...stats });
      }
    }
    setGen3Members(membersData);
    return membersData;
  };

  useEffect(() => {
    if (!profile) return;

    const fetchAllData = async () => {
      setLoading(true);
      try {
        const g1 = await fetchGen1();
        const g2 = await fetchGen2(g1);
        await fetchGen3(g2);
      } catch (err) {
        console.error("Error fetching team hierarchy:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, [profile]);

  useEffect(() => {
    let rawMembers: any[] = [];
    let currentFilter: 'active' | 'inactive' = 'active';

    if (level === '1') {
      rawMembers = gen1Members;
      currentFilter = gen1Filter;
    } else if (level === '2') {
      rawMembers = gen2Members;
      currentFilter = gen2Filter;
    } else if (level === '3') {
      rawMembers = gen3Members;
      currentFilter = gen3Filter;
    }

    const filtered = rawMembers.filter(member => {
      if (!member.lastActive) {
        return currentFilter === 'inactive';
      }
      const lastActiveDate = new Date(member.lastActive);
      const now = new Date();
      const diff = now.getTime() - lastActiveDate.getTime();
      const days = diff / (1000 * 60 * 60 * 24);
      
      if (currentFilter === 'active') {
        return days < 2;
      } else {
        return days >= 2;
      }
    });

    setMembers(filtered);
  }, [level, gen1Members, gen2Members, gen3Members, gen1Filter, gen2Filter, gen3Filter]);

  const getActivityStatus = (lastActive: any) => {
    if (!lastActive) return 'inactive';
    const lastActiveDate = new Date(lastActive);
    const now = new Date();
    const diff = now.getTime() - lastActiveDate.getTime();
    const days = diff / (1000 * 60 * 60 * 24);
    
    if (days < 1) return 'active';
    if (days < 3) return 'idle';
    return 'inactive';
  };

  const openMemberModal = async (member: any) => {
    setSelectedMember(member);
    setStatsLoading(true);
    const stats = await fetchMemberData(member.id);
    setMemberStats(stats);
    setStatsLoading(false);
  };

  return (
    <div className="min-h-screen pb-32 pt-8 px-6 max-w-7xl mx-auto">
      <Navbar />
      
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-6 mb-10 animate-fade-up">
        <div>
          <h1 className="font-syne font-black text-[32px] text-[var(--text)]">Team Network</h1>
          <p className="font-dm text-[14px] text-[var(--text-secondary)]">Manage your business hierarchy up to Gen 3.</p>
        </div>
        
        <div className="flex flex-col items-start md:items-end gap-3 shrink-0">
          <div className="flex bg-[#111111]/80 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shadow-sm w-full md:w-auto">
            {['1', '2', '3'].map(lvl => (
              <button
                key={lvl}
                onClick={() => setLevel(lvl)}
                className={`flex-1 md:flex-none px-6 py-2.5 rounded-xl text-[13px] font-syne font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  level === lvl ? 'bg-[#FF7A00] text-white shadow-lg shadow-[#FF7A00]/20' : 'text-gray-400 hover:text-white'
                }`}
              >
                GEN {lvl}
              </button>
            ))}
          </div>

          <div className="flex gap-2 w-full md:w-auto justify-start md:justify-end">
            <button
              onClick={() => {
                if (level === '1') setGen1Filter('active');
                else if (level === '2') setGen2Filter('active');
                else setGen3Filter('active');
              }}
              className={`flex-1 md:flex-none px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                (level === '1' ? gen1Filter : level === '2' ? gen2Filter : gen3Filter) === 'active'
                  ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-500/20'
                  : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => {
                if (level === '1') setGen1Filter('inactive');
                else if (level === '2') setGen2Filter('inactive');
                else setGen3Filter('inactive');
              }}
              className={`flex-1 md:flex-none px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                (level === '1' ? gen1Filter : level === '2' ? gen2Filter : gen3Filter) === 'inactive'
                  ? 'bg-gray-600 text-white border-gray-500 shadow-lg shadow-gray-500/20'
                  : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              Inactive
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-up" style={{ animationDelay: '0.1s' }}>
        {loading ? (
          <div className="col-span-full py-20 flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-[#FF7A00] border-t-transparent rounded-full animate-spin"></div>
            <p className="font-dm text-[14px] text-[var(--text-secondary)]">Assembling team data...</p>
          </div>
        ) : members.length === 0 ? (
          <div className="col-span-full py-20 text-center bg-[#111111]/80 border border-white/10 rounded-[32px]">
            <p className="font-syne font-bold text-[18px] text-[var(--text-secondary)] mb-2">No Members in GEN {level}</p>
            <p className="font-dm text-[14px] text-[var(--text-muted)]">Time to expand your network!</p>
          </div>
        ) : members.map((member) => {
          const status = getActivityStatus(member.lastActive);
          return (
            <motion.div 
              layoutId={member.id}
              key={member.id} 
              onClick={() => openMemberModal(member)}
              className="compact-member-card group"
            >
              {/* Decorative Wave */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF7A00] opacity-[0.03] -mr-16 -mt-16 rounded-full group-hover:scale-125 transition-transform duration-500"></div>
              
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="compact-member-name text-[var(--text)]">{member.fullName}</span>
                    <div className="shrink-0 flex items-center gap-1.5 px-2 py-0.5 bg-[#FF7A00]/10 border border-[#FF7A00]/20 rounded-full">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#FF7A00]"></div>
                      <span className="text-[9px] font-black text-[#FF7A00] uppercase">{member.rank}</span>
                    </div>
                  </div>
                  <p className="compact-member-phone font-mono text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Phone size={11} className="text-[var(--text-muted)] shrink-0" /> <span>{member.phone}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end">
                  <div className={`w-2.5 h-2.5 rounded-full shadow-sm ${
                    status === 'active' ? 'bg-emerald-500' : status === 'idle' ? 'bg-amber-500' : 'bg-red-500'
                  }`}></div>
                  <span className="compact-activity-indicator tracking-tighter uppercase font-bold text-[var(--text-muted)] mt-1">{status}</span>
                </div>
              </div>

              <div className="h-[1px] bg-[var(--border)] mb-3"></div>

              <div className="compact-stats-grid">
                <div className="compact-stat-cell text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                  <p className="compact-stat-label font-dm font-bold text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Leads</p>
                  <p className="compact-stat-number font-syne text-[#FF7A00]">{member.leadsCount || 0}</p>
                </div>
                <div className="compact-stat-cell text-center" style={{ background: 'rgba(255,122,0,0.02)' }}>
                  <p className="compact-stat-label font-dm font-bold text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Signups</p>
                  <p className="compact-stat-number font-syne text-emerald-500">{member.signupsCount || 0}</p>
                </div>
                <div className="compact-stat-cell text-center" style={{ background: 'rgba(16,185,129,0.02)' }}>
                  <p className="compact-stat-label font-dm font-bold text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Deals</p>
                  <p className="compact-stat-number font-syne text-amber-500">{member.dealsCount || 0}</p>
                </div>
                <div className="compact-stat-cell text-center" style={{ background: 'rgba(239,68,68,0.02)' }}>
                  <p className="compact-stat-label font-dm font-bold text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Pending</p>
                  <p className="compact-stat-number font-syne text-red-500">{member.pendingCount || 0}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Read Only Modal */}
      <AnimatePresence>
        {selectedMember && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <motion.div 
              layoutId={selectedMember.id}
              className="bg-[#0D0D10]/95 border border-white/10 rounded-[40px] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl relative"
            >
              <div className="sticky top-0 z-10 bg-[#0D0D10]/90 backdrop-blur-md p-8 border-b border-white/10 flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-[#FF7A00] to-[#FF5500] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-[#FF7A00]/20">
                    <User size={28} />
                  </div>
                  <div>
                    <h2 className="font-syne font-black text-[24px] text-[var(--text)] leading-tight">{selectedMember.fullName}</h2>
                    <p className="font-dm text-[14px] text-[var(--text-secondary)]">Member Profile Dashboard (Read-Only)</p>
                  </div>
                </div>
                <button onClick={() => setSelectedMember(null)} className="w-12 h-12 rounded-full bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center hover:bg-[var(--bg2)] transition-all">
                  <X size={24} className="text-[var(--text-secondary)]" />
                </button>
              </div>

              <div className="p-8 space-y-8">
                {/* Stats Breakdown */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'Leads', val: memberStats?.leadsCount || 0, icon: Target, color: 'text-[#FF7A00]', bg: 'bg-[#FF7A00]/5' },
                    { label: 'Signups', val: memberStats?.signupsCount || 0, icon: User, color: 'text-emerald-500', bg: 'bg-emerald-500/5' },
                    { label: 'Deals', val: memberStats?.dealsCount || 0, icon: CheckCircle2, color: 'text-amber-500', bg: 'bg-amber-500/5' },
                    { label: 'Pending', val: memberStats?.pendingCount || 0, icon: Clock, color: 'text-red-500', bg: 'bg-red-500/5' }
                  ].map(stat => (
                    <div key={stat.label} className={`${stat.bg} p-6 rounded-3xl border border-[var(--border)] flex flex-col items-center justify-center text-center`}>
                      <stat.icon className={`${stat.color} mb-3`} size={24} />
                      <p className="font-syne font-black text-[24px] text-[var(--text)] leading-none">{stat.val}</p>
                      <p className="font-dm text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-2">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {/* Additional Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[var(--bg)] border border-[var(--border)] rounded-3xl p-6">
                    <div className="flex items-center gap-3 mb-4 text-[var(--text-secondary)]">
                      <TrendingUp size={18} />
                      <span className="font-syne font-bold text-[14px] uppercase tracking-wider">Performance Rank</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-[32px]">🏅</div>
                      <div>
                        <p className="font-syne font-black text-[20px] text-[var(--text)]">{selectedMember.rank}</p>
                        <p className="font-dm text-[12px] text-[var(--text-muted)] uppercase font-bold tracking-tighter">Current Designation</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-[var(--bg)] border border-[var(--border)] rounded-3xl p-6">
                    <div className="flex items-center gap-3 mb-4 text-[var(--text-secondary)]">
                      <Calendar size={18} />
                      <span className="font-syne font-bold text-[14px] uppercase tracking-wider">Join Date</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-[32px]">📅</div>
                      <div>
                        <p className="font-syne font-black text-[20px] text-[var(--text)]">{new Date(selectedMember.createdAt).toLocaleDateString()}</p>
                        <p className="font-dm text-[12px] text-[var(--text-muted)] uppercase font-bold tracking-tighter">Authorized Partner</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Status Banner */}
                <div className="bg-[#FF7A00]/5 border border-[#FF7A00]/20 rounded-3xl p-8 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-[#FF7A00] rounded-2xl text-white">
                      <Activity size={24} />
                    </div>
                    <div>
                      <p className="font-syne font-black text-[18px] text-[#FF7A00]">Real-time Activity</p>
                      <p className="font-dm text-[14px] text-[var(--text-secondary)]">Last seen: {new Date(selectedMember.lastActive).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="hidden md:block">
                     <span className={`px-4 py-1.5 rounded-full text-[12px] font-black uppercase tracking-widest ${
                       getActivityStatus(selectedMember.lastActive) === 'active' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-[var(--text-muted)]/10 text-[var(--text-muted)] border border-[var(--border)]'
                     }`}>
                       {getActivityStatus(selectedMember.lastActive)}
                     </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Team;

