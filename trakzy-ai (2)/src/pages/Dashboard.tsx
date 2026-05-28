import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  collection, 
  query, 
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  getDoc,
  where,
  onSnapshot,
  orderBy
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Target as TargetIcon, 
  Users, 
  Clock, 
  CheckCircle, 
  ClipboardList, 
  PhoneCall, 
  ChevronRight, 
  Settings as SettingsIcon,
  Plus,
  X,
  Bell,
  Trash2,
  Calendar
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';
import './../App.css';

const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>({
    leads: 0,
    dailyLeads: 0,
    signups: 0,
    deals: 0,
    followups: 0,
    signupFollowups: 0,
    plans: 0,
    trainings: 0
  });
  const [target, setTarget] = useState<any>({
    leadsTarget: 0,
    signupsTarget: 0,
    dealsTarget: 0
  });
  const [schedules, setSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<any>(null);
  const [targetData, setTargetData] = useState<any>({ leadsTarget: 0, signupsTarget: 0, dealsTarget: 0 });
  const [scheduleData, setScheduleData] = useState<any>({ time: '09:00', task: '', reminder: true });
  const [activeNotification, setActiveNotification] = useState<string | null>(null);

  useEffect(() => {
    document.title = "TRACKZYAI — Dashboard";
    if (!user) return;

    setLoading(true);
    const today = new Date();
    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();

    // 1. Fetch Target
    const targetDocId = `${user.id}_${currentYear}_${String(currentMonth).padStart(2, '0')}`;
    const targetRef = doc(db, 'targets', targetDocId);
    
    const unsubTarget = onSnapshot(targetRef, (docSnap) => {
      if (docSnap.exists()) {
        setTarget(docSnap.data());
        setTargetData(docSnap.data());
      } else {
        setTarget({ leadsTarget: 0, signupsTarget: 0, dealsTarget: 0 });
        setTargetData({ leadsTarget: 0, signupsTarget: 0, dealsTarget: 0 });
      }
    }, (error) => {
      console.error("Target sync error:", error);
    });

    // 2. Real-time Count Listeners
    const unsubLeads = onSnapshot(
      query(collection(db, 'leads'), where('userId', '==', user.id)),
      (snap) => {
        setStats((prev: any) => ({ ...prev, leads: snap.size }));
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const dailyCount = snap.docs.filter(doc => {
          const createdAt = doc.data().createdAt;
          const date = createdAt?.toDate ? createdAt.toDate() : new Date(createdAt);
          return date >= today;
        }).length;
        setStats((prev: any) => ({ ...prev, dailyLeads: dailyCount }));
      },
      (error) => console.error("Leads sync error:", error)
    );

    const unsubPlanShare = onSnapshot(
      query(collection(db, 'leads'), where('userId', '==', user.id), where('status', '==', 'plan_share')),
      (snap) => setStats((prev: any) => ({ ...prev, plans: snap.size })),
      (error) => console.error("Plans sync error:", error)
    );

    const unsubFollowups = onSnapshot(
      query(collection(db, 'followups'), where('userId', '==', user.id), where('status', '==', 'pending')),
      (snap) => setStats((prev: any) => ({ ...prev, followups: snap.size })),
      (error) => console.error("Followups sync error:", error)
    );

    const unsubSignups = onSnapshot(
      query(collection(db, 'signups'), where('userId', '==', user.id)),
      (snap) => setStats((prev: any) => ({ ...prev, signups: snap.size })),
      (error) => console.error("Signups sync error:", error)
    );

    const unsubSignFollowups = onSnapshot(
      query(collection(db, 'signups'), where('userId', '==', user.id), where('dealStatus', '==', 'deal_pending')),
      (snap) => setStats((prev: any) => ({ ...prev, signupFollowups: snap.size })),
      (error) => console.error("Signup followups error:", error)
    );

    const unsubDealsDone = onSnapshot(
      query(collection(db, 'signups'), where('userId', '==', user.id), where('dealStatus', '==', 'done')),
      (snap) => setStats((prev: any) => ({ ...prev, deals: snap.size })),
      (error) => console.error("Deals sync error:", error)
    );

    const unsubTrainings = onSnapshot(
      query(collection(db, 'trainingProgress'), where('userId', '==', user.id), where('status', '==', 'complete')),
      (snap) => setStats((prev: any) => ({ ...prev, trainings: snap.size })),
      (error) => console.error("Trainings progress error:", error)
    );

    // 3. Fetch Schedules
    const scheduleQuery = query(
      collection(db, 'schedules'),
      where('userId', '==', user.id),
      orderBy('time', 'asc')
    );
    const unsubSchedules = onSnapshot(scheduleQuery, (snap) => {
      setSchedules(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      console.error("Schedule sync error:", error);
      setLoading(false);
    });

    // 4. In-app Reminder logic
    const reminderInterval = setInterval(() => {
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      
      setSchedules(current => {
        const matching = current.find(s => s.time === currentTime && s.reminder);
        if (matching) {
          setActiveNotification(matching.task);
          // Auto clear after 10 seconds
          setTimeout(() => setActiveNotification(null), 10000);
        }
        return current;
      });
    }, 60000);

    return () => {
      unsubTarget();
      unsubLeads();
      unsubPlanShare();
      unsubFollowups();
      unsubSignups();
      unsubSignFollowups();
      unsubDealsDone();
      unsubTrainings();
      unsubSchedules();
      clearInterval(reminderInterval);
    };
  }, [user]);

  const handleSaveTarget = async () => {
    if (!user) return;
    const today = new Date();

    const currentMonth = today.getMonth() + 1;
    const currentYear = today.getFullYear();
    const targetDocId = `${user.id}_${currentYear}_${String(currentMonth).padStart(2, '0')}`;
    
    try {
      setLoading(true);
      await setDoc(doc(db, 'targets', targetDocId), {
        userId: user.id,
        month: currentMonth,
        year: currentYear,
        leadsTarget: Number(targetData.leadsTarget),
        signupsTarget: Number(targetData.signupsTarget),
        dealsTarget: Number(targetData.dealsTarget),
        updatedAt: serverTimestamp()
      });
      setShowTargetModal(false);
      showToast("Target saved ✅", "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to save target", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSchedule = async () => {
    if (!user) return;
    try {
      setLoading(true);
      if (editingSchedule) {
        await updateDoc(doc(db, 'schedules', editingSchedule.id), {
          ...scheduleData,
          updatedAt: serverTimestamp()
        });
        showToast("Schedule updated ✅", "success");
      } else {
        await addDoc(collection(db, 'schedules'), {
          ...scheduleData,
          userId: user.id,
          createdAt: serverTimestamp()
        });
        showToast("Schedule added ✅", "success");
      }
      setShowScheduleModal(false);
      setEditingSchedule(null);
      setScheduleData({ time: '09:00', task: '', reminder: true });
    } catch (err) {
      console.error(err);
      showToast("Failed to save schedule", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    if (!window.confirm("Delete this ritual?")) return;
    try {
      await deleteDoc(doc(db, 'schedules', id));
      showToast("Ritual removed", "success");
    } catch (err) {
      console.error(err);
      showToast("Delete failed", "error");
    }
  };

  const percentages = {
    leads: target.leadsTarget > 0 ? (stats.leads / target.leadsTarget) * 100 : 0,
    signups: target.signupsTarget > 0 ? (stats.signups / target.signupsTarget) * 100 : 0,
    deals: target.dealsTarget > 0 ? (stats.deals / target.dealsTarget) * 100 : 0
  };

  if (loading) return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
      <div className="w-10 h-10 border-3 border-[#FF7A00] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="min-h-screen pb-32 lg:pb-12 px-4 sm:px-6 pt-5 sm:pt-8 max-w-7xl mx-auto animate-fade-up">
      {/* Resuable Top Bar / Branding */}
      <Navbar pageTitle="Dashboard" />

      {/* Reminder Notification */}
      {activeNotification && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-md animate-bounce">
          <div className="bg-[#FF7A00] p-4 rounded-2xl shadow-2xl shadow-[#FF7A00]/20 flex items-center gap-4 text-white">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Bell size={24} />
            </div>
            <div className="flex-1">
              <p className="font-dm text-[12px] opacity-80 uppercase tracking-widest">Ritual Reminder</p>
              <p className="font-syne font-bold text-[16px]">{activeNotification} — time to start! ⏰</p>
            </div>
            <button onClick={() => setActiveNotification(null)} className="p-1 hover:bg-white/10 rounded-lg">
              <X size={20} />
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Progress & Targets (Lg: 8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-4 sm:gap-6">
          <div className="trakzy-card p-5 sm:p-8 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#FF7A00] via-[#FF5500] to-[#FF9A3D]"></div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 sm:mb-8">
              <h2 className="font-syne font-[700] text-base sm:text-[18px] text-[var(--text)] flex items-center gap-2.5 sm:gap-3">
                <TargetIcon size={20} className="text-[#FF7A00] shrink-0 animate-pulse" />
                <span className="leading-tight">
                  Monthly Target — <span className="text-[var(--text-secondary)] font-normal">{new Date().toLocaleString('default', { month: 'long' })}</span>
                </span>
              </h2>
              <button 
                onClick={() => setShowTargetModal(true)}
                className="font-syne font-bold text-[10px] sm:text-[11px] uppercase tracking-wider text-[#FF9A3D] hover:text-[#FF7A00] transition-colors self-start sm:self-auto shrink-0"
              >
                Edit Target
              </button>
            </div>

            {/* Target Display with actual vs target and % */}
            {target.leadsTarget > 0 ? (
              <div className="space-y-5 sm:space-y-6">
                {/* Leads Target */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                    <span className="font-dm text-[13px] sm:text-[14px] text-[var(--text-secondary)] font-medium tracking-tight">Leads Generated</span>
                    <span className="font-mono text-[12px] sm:text-[14px] text-[var(--text)] font-[700] whitespace-nowrap">
                      {stats.leads || 0} / {target.leadsTarget} <span className="text-[#FF9A3D]">({Math.round(percentages.leads)}%)</span>
                    </span>
                  </div>
                  <div className="trakzy-progress-track">
                    <div 
                      className="trakzy-progress-fill bg-gradient-to-r from-[#FF7A00] to-[#FF5500] shadow-[0_0_8px_rgba(255,122,0,0.25)]"
                      style={{ width: `${Math.min(100, percentages.leads)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Signups Target */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                    <span className="font-dm text-[13px] sm:text-[14px] text-[var(--text-secondary)] font-medium tracking-tight">Signup Conversion</span>
                    <span className="font-mono text-[12px] sm:text-[14px] text-[var(--text)] font-[700] whitespace-nowrap">
                      {stats.signups || 0} / {target.signupsTarget} <span className="text-[#FF9A3D]">({Math.round(percentages.signups)}%)</span>
                    </span>
                  </div>
                  <div className="trakzy-progress-track">
                    <div 
                      className="trakzy-progress-fill bg-gradient-to-r from-[#FF7A00] via-[#FF5500] to-[#FF9A3D] shadow-[0_0_8px_rgba(255,122,0,0.25)]"
                      style={{ width: `${Math.min(100, percentages.signups)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Deals Target */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                    <span className="font-dm text-[13px] sm:text-[14px] text-[var(--text-secondary)] font-medium tracking-tight">Deal Completion</span>
                    <span className="font-mono text-[12px] sm:text-[14px] text-[var(--text)] font-[700] whitespace-nowrap">
                      {stats.deals || 0} / {target.dealsTarget} <span className="text-emerald-400">({Math.round(percentages.deals)}%)</span>
                    </span>
                  </div>
                  <div className="trakzy-progress-track">
                    <div 
                      className="trakzy-progress-fill bg-gradient-to-r from-emerald-500 to-green-500 shadow-[0_0_8px_rgba(16,185,129,0.25)]"
                      style={{ width: `${Math.min(100, percentages.deals)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div onClick={() => setShowTargetModal(true)} className="cursor-pointer group flex flex-col items-center">
                  <div className="w-16 h-16 rounded-full bg-[#FF7A00]/10 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:bg-[#FF7A00]/20 transition-all shadow-[0_0_15px_rgba(255,122,0,0.15)]">
                    <Plus size={32} className="text-[#FF7A00]" />
                  </div>
                  <p className="font-syne font-bold text-[var(--text)] text-[16px]">Set your target</p>
                  <p className="font-dm text-[13px] text-[var(--text-muted)] mt-1">Start tracking your monthly goals.</p>
                </div>
              </div>
            )}
          </div>

          {/* Quick Stat Cards Grid - Responsive: 2 col mobile, 3 col tablet/desktop */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6">
            {/* Leads Card */}
            <div 
              onClick={() => navigate('/leads')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-[#FF7A00]/50 hover:shadow-[0_0_20px_rgba(255,122,0,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Total Leads</div>
              <div className="flex flex-wrap sm:flex-nowrap justify-between items-end gap-x-1 gap-y-0.5 mb-1">
                <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] leading-none">{stats.leads || 0}</div>
                <div className="text-[9px] sm:text-[10px] text-[#FF9A3D] font-[800] whitespace-nowrap">+{stats.dailyLeads || 0} TODAY</div>
              </div>
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">🎯</div>
            </div>

            {/* Plan Share Card */}
            <div 
              onClick={() => navigate('/leads')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-[#FF9A3D]/50 hover:shadow-[0_0_20px_rgba(255,154,61,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Plan Share</div>
              <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] mb-1 leading-none">{stats.plans || 0}</div>
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">📢</div>
            </div>

            {/* Pending F/U Card */}
            <div 
              onClick={() => navigate('/followup')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-yellow-500/50 hover:shadow-[0_0_20px_rgba(245,158,11,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Pending F/U</div>
              <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] mb-1 leading-none">{stats.followups || 0}</div>
              {stats.followups > 0 && (
                <div className="absolute top-4 right-4 w-4 h-4 sm:w-5 sm:h-5 bg-red-500 rounded-full flex items-center justify-center animate-bounce shadow-lg shadow-red-900/40">
                  <span className="text-[8px] sm:text-[9px] font-black text-white">{stats.followups}</span>
                </div>
              )}
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">⏰</div>
            </div>

            {/* Signup Card */}
            <div 
              onClick={() => navigate('/signups')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-green-500/50 hover:shadow-[0_0_20px_rgba(34,197,94,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Signup</div>
              <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] mb-1 leading-none">{stats.signups || 0}</div>
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">✍️</div>
            </div>

            {/* Signup F/U Card */}
            <div 
              onClick={() => navigate('/signups')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-cyan-500/50 hover:shadow-[0_0_20px_rgba(6,182,212,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Signup F/U</div>
              <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] mb-1 leading-none">{stats.signupFollowups || 0}</div>
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">📞</div>
            </div>

            {/* Deal Done Card */}
            <div 
              onClick={() => navigate('/signups')} 
              className="trakzy-card p-4 sm:p-6 cursor-pointer group relative overflow-hidden border border-white/5 hover:border-emerald-500/50 hover:shadow-[0_0_20px_rgba(16,185,129,0.15)] transition-all"
            >
              <div className="font-dm text-[10px] sm:text-[11px] font-[600] uppercase tracking-[0.5px] text-[var(--text-muted)] mb-2 truncate">Deal Done</div>
              <div className="font-mono text-[24px] sm:text-[36px] font-[700] text-[var(--text)] mb-1 leading-none">{stats.deals || 0}</div>
              <div className="absolute bottom-2 right-2 text-[32px] sm:text-[48px] opacity-[0.03] select-none pointer-events-none group-hover:opacity-[0.08] transition-opacity">🏆</div>
            </div>
          </div>
        </div>

        {/* Schedule Sidebar (Lg: 4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="trakzy-card p-5 sm:p-8 h-full flex flex-col">
            <div className="flex justify-between items-center mb-5 sm:mb-6">
              <h2 className="font-syne font-[700] text-base sm:text-[18px] text-white">Daily Ritual</h2>
              <button 
                onClick={() => {
                  setEditingSchedule(null);
                  setScheduleData({ time: '09:00', task: '', reminder: true });
                  setShowScheduleModal(true);
                }}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-[#FF7A00] hover:bg-[#FF7A00] hover:text-white transition-all border border-white/10"
              >
                <Plus size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
              {schedules.map((item, idx) => (
                <div key={idx} className="group relative flex items-start gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.05] hover:border-[#FF7A00]/25 transition-all duration-300">
                  <div className="font-mono text-[13px] font-bold text-[#FF7A00] mt-0.5">{item.time}</div>
                  <div className="flex-1">
                    <p className="font-dm text-[15px] text-gray-200 leading-tight group-hover:text-white transition-colors">{item.task}</p>
                    {item.reminder && (
                      <div className="flex items-center gap-1.5 mt-2">
                        <Bell size={10} className="text-[#FF9A3D] animate-pulse" />
                        <span className="text-[11px] text-[#FF9A3D] opacity-80 font-medium italic">Reminder active</span>
                      </div>
                    )}
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 flex gap-2 transition-opacity duration-200">
                    <button 
                      onClick={() => {
                        setEditingSchedule(item);
                        setScheduleData({ time: item.time, task: item.task, reminder: item.reminder });
                        setShowScheduleModal(true);
                      }}
                      className="p-1.5 bg-white/5 hover:bg-[#FF7A00]/20 rounded-lg text-gray-400 hover:text-[#FF7A00] transition-colors"
                    >
                      <Plus size={14} className="rotate-45" />
                    </button>
                    <button 
                      onClick={() => handleDeleteSchedule(item.id)}
                      className="p-1.5 bg-white/5 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {schedules.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-white/[0.02] flex items-center justify-center mb-4 border border-white/5">
                    <ClipboardList size={32} className="text-gray-500" />
                  </div>
                  <p className="font-dm text-[14px] text-gray-400">No rituals planned<br/>for today.</p>
                </div>
              )}
            </div>

            {/* Logout Link (Minimal) */}
            <button 
              onClick={logout}
              className="mt-8 font-dm text-[11px] text-gray-500 hover:text-red-400 transition-colors uppercase tracking-[2px] font-bold self-center cursor-pointer"
            >
              Sign Out Session
            </button>
          </div>
        </div>
      </div>
      {/* Target Modal */}
      {showTargetModal && (
        <div className="fixed inset-0 bg-[#09090B]/80 backdrop-blur-xl z-[80] flex items-center justify-center p-6 animate-in fade-in transition-all">
          <div className="bg-[#0D0D10]/95 border border-white/10 w-full max-w-md rounded-[32px] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative">
            <button onClick={() => setShowTargetModal(false)} className="absolute top-6 right-6 p-2 text-gray-400 hover:text-white rounded-xl bg-white/5 transition-all">
              <X size={20} />
            </button>
            
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-[#FF7A00]/10 flex items-center justify-center text-[#FF7A00] border border-[#FF7A00]/20 shadow-[0_0_15px_rgba(255,122,0,0.15)]">
                <TargetIcon size={24} />
              </div>
              <div>
                <h3 className="font-syne font-[700] text-[18px] text-white">Configure Target</h3>
                <p className="font-dm text-[13px] text-gray-400">Set your month's conversion goals.</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest pl-1">Leads Target</label>
                <input 
                  type="number"
                  value={targetData.leadsTarget}
                  onChange={(e) => setTargetData({...targetData, leadsTarget: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#FF7A00] transition-all font-mono focus:bg-[#121216] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)]"
                  placeholder="0"
                />
              </div>

              <div className="space-y-2">
                <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest pl-1">Signups Target</label>
                <input 
                  type="number"
                  value={targetData.signupsTarget}
                  onChange={(e) => setTargetData({...targetData, signupsTarget: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#FF7A00] transition-all font-mono focus:bg-[#121216] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)]"
                  placeholder="0"
                />
              </div>

              <div className="space-y-2">
                <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest pl-1">Deals Target</label>
                <input 
                  type="number"
                  value={targetData.dealsTarget}
                  onChange={(e) => setTargetData({...targetData, dealsTarget: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#FF7A00] transition-all font-mono focus:bg-[#121216] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)]"
                  placeholder="0"
                />
              </div>

              <button 
                onClick={handleSaveTarget}
                className="w-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] py-4 rounded-full font-syne font-bold text-white shadow-xl shadow-[#FF7A00]/20 hover:brightness-110 hover:-translate-y-0.5 active:scale-95 transition-all mt-4"
              >
                Commit Goals
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-[#09090B]/80 backdrop-blur-xl z-[80] flex items-center justify-center p-6 animate-in fade-in transition-all">
          <div className="bg-[#0D0D10]/95 border border-white/10 w-full max-w-md rounded-[32px] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative">
            <button onClick={() => setShowScheduleModal(false)} className="absolute top-6 right-6 p-2 text-gray-400 hover:text-white rounded-xl bg-white/5 transition-all">
              <X size={20} />
            </button>
            
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-[#FF7A00]/10 flex items-center justify-center text-[#FF7A00] border border-[#FF7A00]/20 shadow-[0_0_15px_rgba(255,122,0,0.15)]">
                <Calendar size={24} className="text-[#FF7A00]" />
              </div>
              <div>
                <h3 className="font-syne font-[700] text-[18px] text-white">{editingSchedule ? 'Modify Ritual' : 'New Ritual'}</h3>
                <p className="font-dm text-[13px] text-gray-400">Plan your day for consistent growth.</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest pl-1">Task Title</label>
                <input 
                  type="text"
                  value={scheduleData.task}
                  onChange={(e) => setScheduleData({...scheduleData, task: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#FF7A00] transition-all focus:bg-[#121216] focus:shadow-[0_0_0_3px_rgba(255,122,0,0.15)]"
                  placeholder="e.g., Morning Prospecting"
                />
              </div>

              <div className="space-y-2">
                <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest pl-1">Scheduled Time</label>
                <input 
                  type="time"
                  value={scheduleData.time}
                  onChange={(e) => setScheduleData({...scheduleData, time: e.target.value})}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-white outline-none focus:border-[#FF7A00] transition-all font-mono focus:bg-[#121216]"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-black/40 border border-white/10 rounded-2xl">
                <div className="flex items-center gap-3">
                  <Bell size={18} className="text-[#FF9A3D]" />
                  <span className="font-dm text-[14px] text-gray-300">Enable In-app Notification</span>
                </div>
                <button 
                  onClick={() => setScheduleData({...scheduleData, reminder: !scheduleData.reminder})}
                  className={`w-12 h-6 rounded-full transition-all relative ${scheduleData.reminder ? 'bg-gradient-to-r from-[#FF7A00] to-[#FF5500]' : 'bg-white/10'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${scheduleData.reminder ? 'right-1' : 'left-1'}`}></div>
                </button>
              </div>

              <button 
                onClick={handleSaveSchedule}
                className="w-full bg-gradient-to-r from-[#FF7A00] to-[#FF5500] py-4 rounded-full font-syne font-bold text-white shadow-xl shadow-[#FF7A00]/20 hover:brightness-110 hover:-translate-y-0.5 active:scale-95 transition-all mt-4"
              >
                {editingSchedule ? 'Update Task' : 'Save Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
