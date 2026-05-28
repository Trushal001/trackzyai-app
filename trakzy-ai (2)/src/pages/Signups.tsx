import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc, 
  orderBy,
  onSnapshot,
  serverTimestamp,
  setDoc,
  addDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/Navbar';

import { Phone, CheckCircle, Clock, ChevronRight, MessageSquare, ExternalLink, Copy, X, ArrowLeft } from 'lucide-react';
import { formatDate } from '../utils/helpers';
import './../App.css';

const Signups: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [signups, setSignups] = useState<any[]>([]);
  const [activeSignup, setActiveSignup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('signup'); // signup or deal_done
  const [trainings, setTrainings] = useState<any[]>([]);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [loadingProgress, setLoadingProgress] = useState(false);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const q = query(
      collection(db, 'signups'),
      where('userId', '==', user.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setSignups(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      console.error("Real-time signups sync error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Real-time progress tracker when a signup is open
  useEffect(() => {
    if (!activeSignup || !user) {
      setCompletedSteps([]);
      return;
    }

    setCompletedSteps([]); // Clear immediately on change to avoid visual flashing of the previous user's data
    setLoadingProgress(true);
    const q = query(
      collection(db, 'trainingProgress'),
      where('signupId', '==', activeSignup.id),
      where('status', '==', 'complete')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const completed = snap.docs.map(doc => doc.data().trainingId);
      setCompletedSteps(completed);
      setLoadingProgress(false);
    }, (error) => {
      console.error("Realtime progress tracking error:", error);
      setLoadingProgress(false);
    });

    return () => unsubscribe();
  }, [activeSignup, user]);

  const openSignup = async (signupData: any) => {
    try {
      setActiveSignup(signupData);
      const q = query(
        collection(db, 'trainings'),
        where('userId', '==', user?.id),
        where('type', '==', activeTab),
        orderBy('step', 'asc')
      );
      const snap = await getDocs(q);
      setTrainings(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error(err);
    }
  };

  // Re-fetch trainings if tab changes while signup is open
  useEffect(() => {
    if (activeSignup && user) {
      const q = query(
        collection(db, 'trainings'),
        where('userId', '==', user.id),
        where('type', '==', activeTab),
        orderBy('step', 'asc')
      );
      getDocs(q).then(snap => {
        setTrainings(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
    }
  }, [activeTab, activeSignup, user]);

  const copyTrainingLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      showToast("Link copied! 📋", "success");
    } catch (err) {
      const el = document.createElement('textarea');
      el.value = link;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      showToast("Link copied! 📋", "success");
    }
  };

  const shareTrainingOnWhatsApp = (title: string, link: string, step: number) => {
    const msg = encodeURIComponent(
      `📚 Step ${step}: ${title}\n${link}\n\nShared via TRACKZYAI`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank');
  };

  const completeStep = async (signupId: string, trainingId: string, stepNum: number) => {
    if (!user) return;
    // Optimistic UI state update to provide instant feedback
    setCompletedSteps(prev => {
      if (!prev.includes(trainingId)) {
        return [...prev, trainingId];
      }
      return prev;
    });

    try {
      const progressId = `${signupId}_${trainingId}`;
      await setDoc(doc(db, 'trainingProgress', progressId), {
        userId: user.id,
        signupId,
        trainingId,
        status: 'complete',
        completedAt: serverTimestamp()
      });
      showToast(`Step ${stepNum} completed! ✅`, "success");
    } catch (err) {
      console.error(err);
      // Revert optimistic state update on error
      setCompletedSteps(prev => prev.filter(id => id !== trainingId));
      showToast("Failed to complete step", "error");
    }
  };

  const updateDeal = async (signupId: string, status: string, reason?: string) => {
    try {
      const ref = doc(db, 'signups', signupId);
      const now = new Date();
      const updateData: any = {
        dealStatus: status,
        updatedAt: now
      };

      if (status === 'done') {
        updateData.dealDoneDate = now;
        showToast("🎉 Deal Done!", "success");
      } else if (status === 'deal_pending') {
        showToast("Marked as Pending ⏳", "success");
      } else if (status === 'deal_failed') {
        updateData.dealFailReason = reason || 'Unspecified';
        showToast("Marked as Failed ❌", "success");
      }

      await updateDoc(ref, updateData);
      setActiveSignup(null);
    } catch (err) {
      console.error(err);
      showToast("Update failed", "error");
    }
  };

  const TrainingTracker = ({ signup, trainingList }: { signup: any; trainingList: any[] }) => {
    const isAllComplete = trainingList.length > 0 && trainingList.every(t => completedSteps.includes(t.id));
    const [showFailInput, setShowFailInput] = useState(false);
    const [failReason, setFailReason] = useState('');

    return (
      <div className="fixed inset-0 bg-[var(--bg)] z-[200] overflow-y-auto no-scrollbar animate-fade-in p-4 md:p-6">
        <div className="max-w-2xl mx-auto pb-32">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/15 pb-5 mb-6">
            <button 
              onClick={() => setActiveSignup(null)}
              className="w-10 h-10 rounded-full bg-white/[0.04] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all active:scale-95 cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <h2 className="font-syne font-bold text-[20px] text-[var(--text)] text-center max-w-[70%] truncate">
              {signup.fullName}
            </h2>
            <div className="w-10"></div> {/* Balanced spacing */}
          </div>

          {/* Tabs */}
          <div className="flex bg-white/[0.02] p-1 rounded-2xl border border-white/10 mb-6 shadow-sm">
            <button 
              onClick={() => setActiveTab('signup')}
              className={`flex-1 py-2.5 rounded-xl text-[12px] font-syne font-bold uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'signup' ? 'bg-[#FF7A00] text-white shadow-lg shadow-[#FF7A00]/20' : 'text-gray-400 hover:text-gray-300'}`}
            >
              Signup Training
            </button>
            <button 
              onClick={() => setActiveTab('deal_done')}
              className={`flex-1 py-2.5 rounded-xl text-[12px] font-syne font-bold uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'deal_done' ? 'bg-[#FF7A00] text-white shadow-lg shadow-[#FF7A00]/20' : 'text-gray-400 hover:text-gray-300'}`}
            >
              Deal Done Training
            </button>
          </div>

          {/* Steps List */}
          <div className="space-y-4 mb-8">
            {trainingList.map((t, idx) => {
              const isCompleted = completedSteps.includes(t.id);
              const isLocked = idx > 0 && !completedSteps.includes(trainingList[idx-1].id);

              return (
                <div 
                  key={t.id} 
                  className={`trakzy-card p-3.5 transition-all duration-300 border border-white/10 ${
                    isLocked ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="bg-white/[0.06] border border-white/10 text-[#FF7A00] font-mono text-[10px] font-bold px-2 py-0.5 rounded-md">
                      Step {t.step}
                    </span>
                    <span className={`text-[9px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border ${
                      isCompleted 
                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                        : 'bg-amber-500/10 text-amber-500 border-amber-500/25'
                    }`}>
                      {isCompleted ? 'Complete' : 'Pending'}
                    </span>
                  </div>

                  <h3 className="font-syne font-bold text-[15px] text-[var(--text)] leading-snug mb-1">
                    {t.title}
                  </h3>

                  <p className="font-mono text-[10px] text-gray-500 select-all underline break-all mb-3">
                    {t.link}
                  </p>

                  {!isLocked && (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => shareTrainingOnWhatsApp(t.title, t.link, t.step)}
                          className="h-8 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full flex items-center justify-center gap-1.5 text-[11px] font-syne font-bold transition-all active:scale-95 shadow-sm cursor-pointer shrink-0"
                        >
                          <span className="text-[12px]">💬</span> WA
                        </button>
                        <button 
                          onClick={() => copyTrainingLink(t.link)}
                          className="h-8 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-full flex items-center justify-center gap-1.5 text-[11px] font-syne font-bold transition-all active:scale-95 shadow-sm cursor-pointer shrink-0"
                        >
                          <span>📋</span> Copy
                        </button>
                      </div>

                      {!isCompleted ? (
                        <button 
                          onClick={() => completeStep(signup.id, t.id, t.step)}
                          className="h-8 w-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-500 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-syne font-bold transition-all cursor-pointer"
                        >
                          <span>✅</span> Mark Complete
                        </button>
                      ) : (
                        <div className="h-8 w-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-syne font-bold">
                          🎉 Step Finished
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {!loading && trainingList.length === 0 && (
              <div className="text-center py-16 bg-white/[0.01] border border-dashed border-white/10 rounded-[24px]">
                <p className="font-dm text-[14px] text-gray-500">No trainings configured for this stage.</p>
              </div>
            )}
          </div>

          {/* Completion Outro */}
          {isAllComplete && (
            <div className="trakzy-card p-6 text-center shadow-2xl max-w-md mx-auto">
              <div className="mb-6">
                <div className="w-14 h-14 bg-emerald-500/15 text-emerald-500 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-[28px] mx-auto mb-4">🏆</div>
                <h3 className="font-syne font-black text-[22px] text-emerald-500 leading-tight">Training Complete!</h3>
                <p className="font-dm text-[13px] text-gray-400 mt-1">Select the final deal outcome below.</p>
              </div>
              <div className="flex flex-col gap-3 max-w-sm mx-auto">
                <button 
                  onClick={() => updateDeal(signup.id, 'done')}
                  className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl font-syne font-bold text-[14px] text-white shadow-lg shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer"
                >
                  ✅ Confirm Deal Success
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button 
                    onClick={() => updateDeal(signup.id, 'deal_pending')}
                    className="py-2.5 bg-white/5 border border-white/10 rounded-xl font-syne font-bold text-[12px] text-white hover:bg-white/10 transition-all cursor-pointer"
                  >
                    ⏳ Pending
                  </button>
                  <button 
                    onClick={() => setShowFailInput(!showFailInput)}
                    className={`py-2.5 rounded-xl font-syne font-bold text-[12px] transition-all cursor-pointer ${
                      showFailInput 
                        ? 'bg-[var(--error)] text-white shadow-md' 
                        : 'bg-[var(--error)]/5 border border-[var(--error)]/20 text-[var(--error)] hover:bg-[var(--error)]/10'
                    }`}
                  >
                    ❌ Failed
                  </button>
                </div>

                {showFailInput && (
                  <div className="p-4 bg-black/40 border border-[var(--error)]/20 rounded-xl mt-3 animate-fade-up flex flex-col gap-3">
                    <input 
                      type="text"
                      className="w-full bg-white/[0.04] p-3 rounded-lg border border-white/10 text-white font-syne text-[13px] outline-none focus:border-[var(--error)] placeholder:text-gray-600"
                      placeholder="Reason for failure (optional)..."
                      value={failReason}
                      onChange={(e) => setFailReason(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          setShowFailInput(false);
                          setFailReason('');
                        }}
                        className="flex-1 py-2 bg-white/5 border border-white/10 text-gray-400 text-[12px] font-syne font-bold rounded-lg hover:bg-white/10 transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={() => {
                          updateDeal(signup.id, 'deal_failed', failReason.trim() || 'Unspecified');
                        }}
                        className="flex-1 py-2 bg-[var(--error)] text-white text-[12px] font-syne font-bold rounded-lg hover:brightness-110 transition-all shadow-md cursor-pointer"
                      >
                        Confirm Failure
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-32 pt-8 px-6 max-w-7xl mx-auto animate-fade-up">
      <Navbar />
      <div className="dashboard-container">
        <h1 className="font-syne font-black text-[32px] text-[var(--text)] mb-2">Signups</h1>
        <p className="font-dm text-[14px] text-[var(--text-secondary)] mb-10">New partners joined via your network.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {signups.map((s) => (
            <div 
              key={s.id} 
              className="bg-white/[0.02] border border-white/10 rounded-[12px] p-[10px_14px] flex flex-col justify-between cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] hover:-translate-y-[2px] hover:shadow-[0_0_12px_rgba(37,99,235,0.15)] active:scale-[0.97] border-l-4 shadow-[0_4px_12px_rgba(0,0,0,0.05)] group"
              style={{ borderLeftColor: 'rgb(16,185,129)' }}
              onClick={() => openSignup(s)}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-syne font-semibold text-[13px] text-[var(--text)] whitespace-normal break-words overflow-visible text-clip mb-1">{s.fullName}</h3>
                  <p className="font-dm text-[11px] text-[var(--text-secondary)]">Joined {formatDate(s.signupDate || s.createdAt)}</p>
                </div>
                <div className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  s.dealStatus === 'done' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
                  s.dealStatus === 'deal_failed' ? 'bg-[var(--error)]/10 text-[var(--error)] border border-[var(--error)]/20' :
                  'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                }`}>
                  {s.dealStatus?.replace('_', ' ') || 'Pending'}
                </div>
              </div>
              
              <div className="pt-2 border-t border-white/5 flex justify-between items-center">
                <p className="font-dm text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-tight">Upline: <span className="text-[#FF7A00]">{s.uplineName || "Direct"}</span></p>
                <ChevronRight size={14} className="text-gray-400 group-hover:text-[#FF7A00] group-hover:translate-x-1 transition-all" />
              </div>
            </div>
          ))}
          {!loading && signups.length === 0 && (
            <div className="text-center py-20 text-[var(--text-secondary)]">No signups found.</div>
          )}
        </div>
      </div>

      {activeSignup && <TrainingTracker signup={activeSignup} trainingList={trainings} />}
    </div>
  );
};

export default Signups;
