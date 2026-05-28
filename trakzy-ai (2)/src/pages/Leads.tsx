import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  getDoc,
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc,
  serverTimestamp,
  orderBy,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import { auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { useToast } from '../context/ToastContext';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import Navbar from '../components/Navbar';

import { 
  Plus, 
  Search, 
  Phone, 
  MessageSquare, 
  Filter, 
  FileUp, 
  ChevronRight, 
  X, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  MoreVertical,
  Target as TargetIcon,
  Menu,
  ChevronDown
} from 'lucide-react';
import { formatDate } from '../utils/helpers';
import './../App.css';

const Leads: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [leads, setLeads] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [counts, setCounts] = useState<{ [key: string]: number }>({});

  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const tabs = ['All', 'pending', 'plan_share', 'not_interested', 'no_receive', 'signup_done'];

  useEffect(() => {
    // Calculate live counts whenever leads state changes
    const newCounts: { [key: string]: number } = { All: leads.length };
    tabs.forEach(tab => {
      if (tab !== 'All') {
        newCounts[tab] = leads.filter(l => l.status === tab).length;
      }
    });
    setCounts(newCounts);
  }, [leads]);

  useEffect(() => {
    if (!user) {
      console.log('Leads useEffect: No user session yet.');
      return;
    }

    setLoading(true);
    const userId = auth.currentUser?.uid || user.id;
    console.log('Leads useEffect: Subscribing for userId:', userId);

    const leadsQuery = query(
      collection(db, 'leads'),
      where('userId', '==', userId)
    );

    const unsubscribe = onSnapshot(
      leadsQuery,
      (snapshot) => {
        const leadsData = snapshot.docs.map(
          doc => ({
            id: doc.id,
            ...doc.data()
          })
        );

        // Sort client-side to avoid Firestore composite index requirements
        const sortedLeads = leadsData.sort((a: any, b: any) => {
          const timeA = a.createdAt?.seconds || (a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0) || 0;
          const timeB = b.createdAt?.seconds || (b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0) || 0;
          return timeB - timeA;
        });

        console.log('leads loaded:', sortedLeads.length);
        setLeads(sortedLeads);
        setLoading(false);
      },
      (error) => {
        console.error('leads error:', error);
        showToast("Leads sync failed. Check permissions.", "error");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const fetchLeads = async () => {
    // This is now handled by onSnapshot, keeping empty for compatibility if called elsewhere
  };

  const filteredLeads = leads.filter(l => {
    const matchesTab = activeTab === 'All' || l.status === activeTab;
    const matchesSearch = (l.name?.toLowerCase() || '').includes(search.toLowerCase()) || (l.phone || '').includes(search);
    return matchesTab && matchesSearch;
  });

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) {
      console.log("Import cancelled: No file or user session found.");
      return;
    }

    console.log("--- Starting Import Process ---");
    console.log("File Name:", file.name);
    console.log("File Size:", file.size, "bytes");
    console.log("User ID:", user.id);

    setLoading(true);
    const fileName = file.name.toLowerCase();
    
    try {
      if (fileName.endsWith('.csv')) {
        console.log("Detected CSV file format.");
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: async (results) => {
            console.log("PapaParse complete. Found", results.data.length, "rows.");
            if (results.errors.length > 0) {
              console.warn("PapaParse reported errors:", results.errors);
            }
            await processImportedData(results.data);
          },
          error: (error) => {
            console.error("CSV Parse Error:", error);
            alert("Failed to parse CSV file: " + error.message);
            setLoading(false);
          }
        });
      } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
        console.log("Detected Excel file format.");
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const bstr = event.target?.result;
            const wb = XLSX.read(bstr, { type: 'binary' });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            const data = XLSX.utils.sheet_to_json(ws);
            console.log("XLSX parse complete. Found", data.length, "rows in sheet:", wsname);
            await processImportedData(data);
          } catch (err) {
            console.error("Excel Parse Error:", err);
            alert("Failed to parse Excel file.");
            setLoading(false);
          }
        };
        reader.readAsBinaryString(file);
      } else {
        alert("Please upload a .csv or .xlsx file.");
        setLoading(false);
      }
    } catch (err) {
      console.error("Import processing error:", err);
      alert("An error occurred during import.");
      setLoading(false);
    }
  };

  const processImportedData = async (rawData: any[]) => {
    console.log("Processing", rawData.length, "records...");
    
    if (rawData.length > 0) {
      const detectedColumns = Object.keys(rawData[0]).map(k => k.trim());
      console.log("Detected Columns in file:", detectedColumns);
      console.log("DEBUG: First Raw Row Object:", rawData[0]);
    }

    let imported = 0;
    let skipped = 0;
    let duplicates = 0;
    let errors = 0;

    // Define header aliases
    const NAME_HEADERS = ['name', 'full name', 'fullname', 'lead name', 'customer name'];
    const PHONE_HEADERS = ['phone', 'mobile', 'mobile number', 'phone number', 'contact', 'whatsapp number', 'number'];
    const AGE_HEADERS = ['age', 'years'];
    const CITY_HEADERS = ['city', 'location', 'town', 'address'];

    // Get existing phone numbers for duplicate check
    const existingPhones = new Set(leads.map(l => String(l.phone).trim()));
    console.log("Existing leads in state:", existingPhones.size);

    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      
      // Normalize keys: trim and lowercase
      const data: any = {};
      Object.keys(row).forEach(k => {
        data[k.trim().toLowerCase()] = row[k];
      });

      // Flexible mapping for Name
      let name = '';
      for (const h of NAME_HEADERS) {
        if (data[h]) {
          name = String(data[h]).trim();
          break;
        }
      }

      // Flexible mapping for Phone
      let phone = '';
      for (const h of PHONE_HEADERS) {
        if (data[h]) {
          phone = String(data[h]).trim();
          break;
        }
      }

      // Flexible mapping for Age
      let age = null;
      for (const h of AGE_HEADERS) {
        if (data[h]) {
          age = parseInt(data[h]) || null;
          break;
        }
      }

      // Flexible mapping for City
      let city = '';
      for (const h of CITY_HEADERS) {
        if (data[h]) {
          city = String(data[h]).trim();
          break;
        }
      }

      if (!name || !phone) {
        console.warn(`Row [${i + 1}] skipped: Missing name or phone.`, { 
          name, 
          phone, 
          raw_row: row,
          normalized_keys: Object.keys(data)
        });
        skipped++;
        continue;
      }

      if (existingPhones.has(phone)) {
        console.warn(`Row [${i + 1}] skipped: Duplicate phone number.`, phone);
        duplicates++;
        continue;
      }

      console.log(`Attempting to save lead [${i + 1}]: ${name} (${phone})`);

      try {
        const leadData = {
          userId: auth.currentUser?.uid || user.id || '',
          name,
          age,
          city,
          phone,
          status: 'pending',
          createdAt: new Date().toISOString()
        };

        const docRef = await addDoc(collection(db, 'leads'), leadData);
        console.log(`Lead [${i + 1}] saved successfully! Document ID:`, docRef.id);
        
        imported++;
        // Add to local check set to prevent duplicates within the same import batch
        existingPhones.add(phone);
      } catch (err: any) {
        console.error(`ERROR saving lead [${i + 1}] (${name}):`, err);
        errors++;
        
        // If it's a permission error, we should get detailed info
        if (err.message && err.message.includes('permission')) {
          try {
            handleFirestoreError(err, OperationType.WRITE, 'leads');
          } catch (detailedError) {
            console.error("Detailed Permission Error:", detailedError);
          }
        }
      }
    }

    console.log("--- Import Process Summary ---");
    console.log("Total Records:", rawData.length);
    console.log("Imported:", imported);
    console.log("Duplicates:", duplicates);
    console.log("Skipped (Invalid):", skipped);
    console.log("Errors (Firestore):", errors);

    showToast(`Import Success: ${imported} Leads`, "success");
    
    await fetchLeads();
    setLoading(false);
    // Reset file input
    const fileInput = document.getElementById('csv-import') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  };

  // Single lead delete
  const handleDelete = async (leadId: string) => {
    try {
      const leadRef = doc(db, 'leads', leadId);
      await deleteDoc(leadRef);
      setLeads(prev => 
        prev.filter(lead => lead.id !== leadId)
      );
      setSelectedLead(null);
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const deleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      await Promise.all(
        selectedIds.map(id =>
          deleteDoc(doc(db, 'leads', id))
        )
      );
      setLeads(prev =>
        prev.filter(l =>
          !selectedIds.includes(l.id)
        )
      );
      setSelectedIds([]);
      setSelectionMode(false);
    } catch (err) {
      console.error('Bulk delete error:', err);
    }
  };

  const deleteAllLeads = async () => {
    if (!auth.currentUser) return;
    try {
      const q = query(
        collection(db, 'leads'),
        where('userId', '==',
          auth.currentUser.uid)
      );
      const snap = await getDocs(q);
      await Promise.all(
        snap.docs.map(d =>
          deleteDoc(d.ref)
        )
      );
      setLeads([]);
    } catch (err) {
      console.error('Delete all error:', err);
    }
  };

  const selectAll = () => {
    const visibleIds = filteredLeads.map(l => l.id);
    setSelectedIds(visibleIds);
  };

  const deselectAll = () => {
    setSelectedIds([]);
  };

  const toggleSelectionMode = () => {
    setSelectionMode(prev => !prev);
    setSelectedIds([]);
  };

  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedIds(prev =>
      prev.includes(id)
        ? prev.filter(lid => lid !== id)
        : [...prev, id]
    );
  };
  const updateStatus = async (leadId: string, lead: any, payload: any) => {
    if (!user) return;
    try {
      const leadRef = doc(db, 'leads', leadId);
      const updateData: any = {
        ...payload,
        updatedAt: serverTimestamp()
      };
      
      await updateDoc(leadRef, updateData);
      
      // Side effects for different statuses
      if (payload.status === 'not_interested' && payload.futureFollowupDate) {
        await addDoc(collection(db, 'followups'), {
          userId: user.id,
          leadId,
          leadName: lead.name,
          phone: lead.phone,
          type: 'future_reminder',
          scheduledDate: payload.futureFollowupDate,
          status: 'pending',
          createdAt: serverTimestamp()
        });
      } else if (payload.status === 'plan_share') {
        await addDoc(collection(db, 'followups'), {
          userId: user.id,
          leadId,
          leadName: lead.name,
          phone: lead.phone,
          type: 'plan_share',
          scheduledDate: payload.planShareDate,
          scheduledTime: payload.planShareTime,
          status: 'pending',
          createdAt: serverTimestamp()
        });
      } else if (payload.status === 'no_receive') {
        await addDoc(collection(db, 'followups'), {
          userId: user.id,
          leadId,
          leadName: lead.name,
          phone: lead.phone,
          type: 'no_receive',
          scheduledDate: payload.noReceiveDate,
          scheduledTime: payload.noReceiveTime,
          status: 'pending',
          createdAt: serverTimestamp()
        });
      } else if (payload.status === 'signup_done') {
        await addDoc(collection(db, 'signups'), {
          userId: user.id,
          leadId,
          fullName: lead.name,
          phone: lead.phone,
          uplineId: user.id,
          signupDate: serverTimestamp(),
          dealStatus: 'pending',
          trainingProgress: [],
          createdAt: serverTimestamp()
        });
      }
      
      setSelectedLead(null);
      showToast("Pipeline updated successfully!", "success");
    } catch (err) {
      console.error("Update error:", err);
      showToast("Update failed. Please check your connection.", "error");
    }
  };

  const DayPicker = ({ value, onChange, label }: { value: string, onChange: (val: string) => void, label: string }) => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
    
    const daysInMonth = new Date(currentYear, selectedMonth + 1, 0).getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="font-dm text-[11px] text-gray-400 uppercase font-bold tracking-widest">{label}</label>
          <div className="flex gap-1">
            <select 
              value={selectedMonth} 
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="bg-transparent text-[12px] font-bold text-[#FF7A00] border-none outline-none cursor-pointer"
            >
              {months.map((m, i) => <option key={m} value={i} className="bg-[#111111] text-white">{m}</option>)}
            </select>
            <span className="text-[12px] font-bold text-gray-400">{currentYear}</span>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
            const dateStr = `${currentYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isSelected = value === dateStr;
            return (
              <button
                key={day}
                onClick={(e) => { e.preventDefault(); onChange(dateStr); }}
                className={`min-w-[44px] h-11 rounded-xl border flex items-center justify-center transition-all font-mono font-bold text-[14px] ${isSelected ? 'bg-[#FF7A00] border-[#FF7A00] text-white shadow-lg shadow-[#FF7A00]/20' : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'}`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const LeadProfilePanel = ({ lead }: { lead: any }) => {
    const [action, setAction] = useState<string | null>(null);
    const [formData, setFormData] = useState<any>({});

    useEffect(() => {
      if (action === 'no_receive') {
        setFormData({ attempts: (lead.attempts || 0) + 1 });
      } else {
        setFormData({});
      }
    }, [action]);

    const handleAction = (type: string) => {
      setAction(type);
    };

    const handleConfirmUpdate = async (status: string, data: any) => {
      let finalStatus = status;
      let finalData = { ...data };
      
      if (status === 'no_receive') {
        const attempts = (lead.noReceiveCount || 0) + 1;
        if (attempts >= 3) {
          if (window.confirm("3 attempts made. Drop this lead?")) {
            finalStatus = 'dropped';
            finalData = { ...data, noReceiveCount: attempts };
          } else {
            finalData = { ...data, noReceiveCount: attempts };
          }
        } else {
          finalData = { ...data, noReceiveCount: attempts };
        }
      }
      await updateStatus(lead.id, lead, { status: finalStatus, ...finalData });
    };

    return (
      <div className="fixed inset-0 z-[100] flex justify-end animate-in fade-in duration-300">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setSelectedLead(null)}></div>
        <div className="relative w-full md:w-[480px] h-full bg-[#0D0D10]/95 border-l border-white/10 shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-500 ease-out">
          <div className="sticky top-0 z-20 bg-[#0D0D10]/90 backdrop-blur-md px-8 py-6 border-b border-white/10 flex justify-between items-center">
            <h2 className="font-syne font-black text-[22px] text-white">Lead Profile</h2>
            <button onClick={() => setSelectedLead(null)} className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all">
              <X size={20} className="text-gray-400" />
            </button>
          </div>

          <div className="p-8">
            <div className="bg-white/[0.02] border border-white/10 rounded-[32px] p-8 mb-8 relative overflow-hidden group hover:border-[#FF7A00]/30 transition-all">
              <div className="absolute top-0 right-0 p-3 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
                <TargetIcon size={120} className="text-[#FF7A00] rotate-12" />
              </div>
              <h3 className="font-syne font-black text-[28px] text-white leading-none mb-3 break-words relative z-10">{lead.name}</h3>
              <p className="font-mono text-[13px] text-[#FF7A00] font-black uppercase tracking-[2px] mb-8 relative z-10">Age {lead.age || '—'} / {lead.city || 'Undeclared'}</p>
              
              <div className="flex gap-4 relative z-10">
                <a 
                  href={`tel:${lead.phone}`} 
                  className="flex-1 bg-[#FF7A00] h-14 rounded-2xl flex items-center justify-center gap-3 font-syne font-bold text-white hover:brightness-110 transition-all shadow-[0_4px_15px_rgba(255,122,0,0.2)] active:scale-95"
                >
                  <Phone size={20} /> Call Now
                </a>
                <a 
                  href={`https://wa.me/91${lead.phone}`} 
                  target="_blank"
                  rel="noreferrer"
                  className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-500 hover:bg-emerald-500/20 transition-all"
                >
                  <MessageSquare size={22} />
                </a>
              </div>
            </div>

            <div className="space-y-6">
              <div className="font-dm text-[11px] font-black text-gray-400 uppercase tracking-[3px] border-b border-white/10 pb-3 mb-2">Update Pipeline</div>
              
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => handleAction('not_interested')} 
                  className={`py-5 px-4 rounded-[22px] border font-syne font-bold text-[13px] transition-all ${action === 'not_interested' ? 'bg-[var(--error)] border-[var(--error)] text-white shadow-lg' : 'bg-[var(--error)]/5 border-[var(--error)]/10 text-[var(--error)] hover:bg-[var(--error)]/10'}`}
                >
                  Not Interested
                </button>
                <button 
                  onClick={() => handleAction('plan_share')} 
                  className={`py-5 px-4 rounded-[22px] border font-syne font-bold text-[13px] transition-all ${action === 'plan_share' ? 'bg-[#FF7A00] border-[#FF7A00] text-white shadow-lg shadow-[#FF7A00]/20' : 'bg-[#FF7A00]/10 border-[#FF7A00]/20 text-[#FF7A00] hover:bg-[#FF7A00]/20'}`}
                >
                  Plan Shared
                </button>
                <button 
                  onClick={() => handleAction('no_receive')} 
                  className={`py-5 px-4 rounded-[22px] border font-syne font-bold text-[13px] transition-all ${action === 'no_receive' ? 'bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-amber-500/5 border-amber-500/10 text-amber-500 hover:bg-amber-500/10'}`}
                >
                  No Receive
                </button>
                <button 
                  onClick={() => handleConfirmUpdate('signup_done', {})} 
                  className="py-5 px-4 bg-emerald-500/5 border border-emerald-500/10 rounded-[22px] text-emerald-500 font-syne font-bold text-[13px] hover:bg-emerald-500/10 transition-all"
                >
                  Signup Done
                </button>
              </div>

              <div className="pt-4">
                <button 
                  onClick={() => handleDelete(lead.id)}
                  className="w-full py-4 rounded-2xl bg-[var(--error)]/5 border border-[var(--error)]/10 text-[var(--error)] font-syne font-bold text-[13px] hover:bg-[var(--error)]/10 transition-all uppercase tracking-widest"
                >
                  Delete Lead Permanent
                </button>
              </div>

              {action === 'not_interested' && (
                <div className="bg-white/[0.02] border border-[var(--error)]/20 rounded-[32px] p-8 space-y-6 animate-fade-up">
                  <h4 className="font-syne font-black text-white text-[18px]">Refusal Insights</h4>
                  <div className="space-y-3">
                    {['Price Issue', 'No Time', 'Not Convinced', 'Other'].map(reason => (
                      <label key={reason} className="flex items-center gap-4 p-5 bg-black/40 border border-white/10 rounded-[20px] cursor-pointer hover:bg-white/5 transition-all">
                        <input 
                          type="radio" 
                          name="reason" 
                          value={reason} 
                          className="w-5 h-5 accent-[var(--error)]"
                          onChange={(e) => setFormData({...formData, failReason: e.target.value})} 
                        />
                        <span className="font-dm text-[15px] text-gray-300 font-medium">{reason}</span>
                      </label>
                    ))}
                  </div>
                  
                  <DayPicker 
                    label="Future Followup (Optional)" 
                    value={formData.futureFollowupDate || ''} 
                    onChange={(val) => setFormData({...formData, futureFollowupDate: val})}
                  />

                  <button 
                    onClick={() => handleConfirmUpdate('not_interested', formData)} 
                    className="w-full bg-[var(--error)] py-4 rounded-full font-syne font-bold text-white hover:brightness-110 transition-all shadow-lg"
                  >Confirm Failure</button>
                </div>
              )}

              {action === 'plan_share' && (
                <div className="bg-white/[0.02] border border-[#FF7A00]/20 rounded-[32px] p-8 space-y-6 animate-fade-up">
                  <h4 className="font-syne font-black text-white text-[18px]">Follow-up Schedule</h4>
                  
                  <DayPicker 
                    label="Execution Day" 
                    value={formData.planShareDate || ''} 
                    onChange={(val) => setFormData({...formData, planShareDate: val})}
                  />

                  <div className="space-y-2">
                    <label className="font-dm text-[11px] text-gray-400 uppercase font-black tracking-widest pl-2">Time (HH:MM)</label>
                    <input 
                      type="time" 
                      className="w-full bg-black/40 p-4 rounded-2xl border border-white/10 text-white font-mono font-bold outline-none focus:border-[#FF7A00]" 
                      required 
                      onChange={(e) => setFormData({...formData, planShareTime: e.target.value})} 
                    />
                  </div>

                  <button 
                    onClick={() => handleConfirmUpdate('plan_share', formData)} 
                    className="w-full bg-[#FF7A00] py-4 rounded-full font-syne font-bold text-white hover:brightness-110 transition-all shadow-lg shadow-[#FF7A00]/20"
                  >Confirm Reminder</button>
                </div>
              )}

              {action === 'no_receive' && (
                <div className="bg-white/[0.02] border border-amber-500/20 rounded-[32px] p-8 space-y-6 animate-fade-up">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="font-syne font-black text-white text-[18px]">Callback Registry</h4>
                    <span className="bg-amber-500/10 text-amber-500 text-[11px] font-black px-4 py-1.5 rounded-full uppercase tracking-tighter shadow-sm border border-amber-500/20">
                      Attempt {(lead.noReceiveCount || 0) + 1} / 3
                    </span>
                  </div>

                  <DayPicker 
                    label="Schedule New Attempt" 
                    value={formData.noReceiveDate || ''} 
                    onChange={(val) => setFormData({...formData, noReceiveDate: val})}
                  />

                  <div className="space-y-2">
                    <label className="font-dm text-[11px] text-gray-400 uppercase font-black tracking-widest pl-2">Attempt Time</label>
                    <input 
                      type="time" 
                      className="w-full bg-black/40 p-4 rounded-2xl border border-white/10 text-white font-mono font-bold outline-none focus:border-[#FF7A00]" 
                      onChange={(e) => setFormData({...formData, noReceiveTime: e.target.value})} 
                    />
                  </div>

                  <button 
                    onClick={() => handleConfirmUpdate('no_receive', formData)} 
                    className="w-full bg-amber-500 py-4 rounded-full font-syne font-bold text-white hover:brightness-110 transition-all shadow-lg shadow-amber-500/25"
                  >Log Retry Attempt</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-32 pt-8 px-4 sm:px-6 max-w-7xl mx-auto animate-fade-up">
      <Navbar />
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-6 mb-10">
        <div>
          <div className="flex items-center gap-2 relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300 hover:text-[#FF7A00] transition-all hover:bg-white/10 cursor-pointer"
              aria-label="Open filter menu"
            >
              <Menu size={20} />
            </button>
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="font-syne font-black text-[22px] sm:text-[28px] text-white flex items-center gap-1.5 hover:text-[#FF7A00] transition-colors bg-transparent border-none text-left cursor-pointer outline-none"
            >
              <span>Leads Pipeline — {activeTab === 'All' ? 'All Leads' : activeTab === 'pending' ? 'Pending' : activeTab === 'plan_share' ? 'Plan Share' : activeTab === 'not_interested' ? 'Not Interested' : activeTab === 'no_receive' ? 'No Receive' : activeTab === 'signup_done' ? 'Signup Done' : activeTab}</span>
              <ChevronDown size={18} className="text-[#FF7A00] mt-0.5" />
            </button>

            {isDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)}></div>
                <div 
                  className="absolute left-0 top-12 mt-1 w-56 border rounded-2xl p-2.5 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-155"
                  style={{
                    background: document.documentElement.getAttribute('data-theme') === 'light' ? '#FFFFFF' : '#16161B',
                    borderColor: document.documentElement.getAttribute('data-theme') === 'light' ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)'
                  }}
                >
                  {tabs.map(tab => {
                    const isActive = activeTab === tab;
                    return (
                      <button
                        key={tab}
                        onClick={() => {
                          setActiveTab(tab);
                          setIsDropdownOpen(false);
                        }}
                        className="w-full text-left px-4 py-3 rounded-xl text-[13px] font-syne font-bold transition-all cursor-pointer"
                        style={{
                          background: isActive ? '#2563EB' : 'transparent',
                          color: isActive 
                            ? '#FFFFFF' 
                            : (document.documentElement.getAttribute('data-theme') === 'light' ? '#0F172A' : '#94A3B8')
                        }}
                        onMouseEnter={(e) => {
                          if (!isActive) {
                            e.currentTarget.style.background = document.documentElement.getAttribute('data-theme') === 'light' ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
                            e.currentTarget.style.color = document.documentElement.getAttribute('data-theme') === 'light' ? '#0F172A' : '#FFFFFF';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isActive) {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.color = document.documentElement.getAttribute('data-theme') === 'light' ? '#0F172A' : '#94A3B8';
                          }
                        }}
                      >
                        {tab === 'All' ? 'All Leads' : tab === 'pending' ? 'Pending' : tab === 'plan_share' ? 'Plan Share' : tab === 'not_interested' ? 'Not Interested' : tab === 'no_receive' ? 'No Receive' : tab === 'signup_done' ? 'Signup Done' : tab}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
          <p className="font-dm text-[14px] text-gray-400 mt-2">Manage your conversion funnel with TRACKZYAI.</p>
          <div className="mt-3 flex">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FF7A00]/10 border border-[#FF7A00]/20 rounded-full text-[11px] font-bold text-[#FF7A00] font-mono leading-none">
              Showing: {activeTab === 'All' ? 'All Leads' : activeTab === 'pending' ? 'Pending' : activeTab === 'plan_share' ? 'Plan Share' : activeTab === 'not_interested' ? 'Not Interested' : activeTab === 'no_receive' ? 'No Receive' : activeTab === 'signup_done' ? 'Signup Done' : activeTab} ({counts[activeTab] || 0})
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={toggleSelectionMode}
            className="px-5 py-2.5 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 cursor-pointer"
            style={{
              background: selectionMode ? 'rgba(239,68,68,0.12)' : 'rgba(255, 122, 0, 0.08)',
              color: selectionMode ? '#EF4444' : '#FF7A00',
              border: selectionMode ? '1px solid rgba(239,68,68,0.25)' : '1px solid rgba(255, 122, 0, 0.2)',
              cursor: 'pointer'
            }}
          >
            {selectionMode ? 'Cancel' : 'Select'}
          </button>

          <label className="trakzy-btn-secondary h-12 px-5 py-0 flex items-center justify-center gap-2.5 cursor-pointer transition-all active:scale-95 text-xs font-bold">
            <FileUp size={16} className="text-[#FF7A00]" />
            <span>Import File</span>
            <input id="csv-import" type="file" className="hidden" accept=".csv, .xlsx, .xls" onChange={handleImport} />
          </label>
          
          <button 
            onClick={() => setShowDeleteAllConfirm(true)}
            className="h-12 px-5 bg-[var(--error)]/8 border border-[var(--error)]/15 rounded-2xl font-syne font-bold text-xs text-[var(--error)] hover:bg-[var(--error)]/15 transition-all active:scale-95 cursor-pointer"
          >
            Delete All
          </button>

          <button 
            onClick={() => {
              // Triggering custom plus handoff or modal
              const addBtn = document.querySelector('.trakzy-add-lead-btn') as HTMLButtonElement;
              if (addBtn) addBtn.click();
            }}
            className="w-12 h-12 bg-linear-to-r from-[#FF7A00] to-[#FF5500] rounded-2xl flex items-center justify-center text-white hover:brightness-110 shadow-md shadow-[#FF7A00]/15 active:scale-95 transition-all border border-[#FF7A00]/25 cursor-pointer"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      {selectionMode && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          background: 'rgba(255, 122, 0, 0.08)',
          border: '1px solid rgba(255, 122, 0, 0.2)',
          borderRadius: 14,
          marginBottom: 12
        }} className="animate-fade-down">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={selectAll} className="font-syne font-bold text-[13px] text-[#FF7A00]">Select All</button>
            <button onClick={deselectAll} className="font-syne font-bold text-[13px] text-gray-400">Deselect All</button>
            <span className="font-mono text-[14px] text-[#FF7A00] font-bold">{selectedIds.length} selected</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              onClick={deleteSelected}
              disabled={selectedIds.length === 0 || isDeleting}
              style={{
                background: selectedIds.length > 0 ? 'rgba(239,68,68,0.15)' : 'rgba(0,0,0,0.05)',
                color: selectedIds.length > 0 ? '#EF4444' : '#888888',
                border: selectedIds.length > 0 ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.08)',
                borderRadius: 50,
                padding: '8px 16px',
                fontSize: 13,
                fontWeight: 600,
                cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              {isDeleting ? 'Deleting...' : `Delete (${selectedIds.length})`}
            </button>
            <button onClick={toggleSelectionMode} className="font-syne font-bold text-[13px] text-gray-400">Cancel</button>
          </div>
        </div>
      )}



      {/* Search */}
      <div className="trakzy-search-wrapper mb-10">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 focus-within:text-[#FF7A00] transition-colors" size={20} />
        <input 
          type="text" 
          placeholder="Lookup by name or phone..." 
          className="trakzy-search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Leads List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredLeads.map((lead, index) => (
          <div 
            key={lead.id} 
            className="group border rounded-[12px] p-[10px_14px] mb-1.5 flex flex-col cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] hover:-translate-y-[2px] hover:shadow-[0_0_12px_rgba(37,99,235,0.15)] active:scale-[0.97]"
            style={{
              borderColor: selectedIds.includes(lead.id) 
                ? '#FF7A00' 
                : (document.documentElement.getAttribute('data-theme') === 'light' 
                    ? 'rgba(0,0,0,0.1)' 
                    : 'rgba(255,255,255,0.08)'),
              background: selectedIds.includes(lead.id) 
                ? 'rgba(255,122,0,0.06)' 
                : (document.documentElement.getAttribute('data-theme') === 'light' 
                    ? '#FFFFFF' 
                    : 'rgba(255,255,255,0.02)'),
              userSelect: 'none',
              animation: `fadeInUp 0.25s cubic-bezier(0.4,0,0.2,1) forwards`,
              animationDelay: `${index * 0.05}s`,
              opacity: 0,
              transform: 'translateY(6px)'
            }}
            onClick={() => selectionMode ? toggleSelect(lead.id) : setSelectedLead(lead)}
          >
            <div className="flex justify-between items-start mb-2.5">
              <div className="flex items-center gap-3">
                <div className="w-[36px] h-[36px] rounded-[10px] bg-[#FF7A00]/10 border border-[#FF7A00]/20 flex items-center justify-center font-syne font-black text-[#FF7A00] text-[14px] group-hover:scale-105 transition-transform shrink-0">
                  {lead.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-syne font-semibold text-[var(--text)] text-[13px] leading-snug whitespace-normal break-words overflow-visible text-clip">{lead.name}</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">{lead.phone}</span>
                  </div>
                </div>
              </div>
              {selectionMode && (
                <div 
                  style={{
                    width: 18, height: 18,
                    borderRadius: 4,
                    border: selectedIds.includes(lead.id) ? 'none' : '2px solid rgba(255,255,255,0.15)',
                    background: selectedIds.includes(lead.id) ? '#FF7A00' : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'all 0.2s ease'
                  }}
                >
                  {selectedIds.includes(lead.id) && <span className="text-white text-[11px] font-bold">✓</span>}
                </div>
              )}
            </div>
            
            <div className="mt-auto pt-2 border-t border-white/5 flex items-center justify-between">
              <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full font-black tracking-tighter uppercase whitespace-normal break-all overflow-visible ${
                lead.status === 'signup_done' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
                lead.status === 'plan_share' ? 'bg-[#FF7A00]/10 text-[#FF7A00] border border-[#FF7A00]/25' :
                lead.status === 'not_interested' ? 'bg-[var(--error)]/10 text-[var(--error)] border border-[var(--error)]/20' :
                'bg-white/5 text-[var(--text-secondary)] border border-white/10'
              }`}>
                {lead.status.replace('_', ' ')}
              </span>
              <ChevronRight size={14} className="text-gray-400 group-hover:text-[#FF7A00] group-hover:translate-x-1 transition-all" />
            </div>
          </div>
        ))}
        
        {filteredLeads.length === 0 && !loading && (
          <div className="col-span-full flex flex-col items-center justify-center py-24 bg-white/[0.02] rounded-[40px] border border-dashed border-white/10">
            <Filter size={48} className="text-gray-500 mb-4" />
            <p className="font-syne font-bold text-gray-400 text-lg uppercase tracking-widest">No Sector Matching</p>
            <p className="font-dm text-gray-500 text-sm mt-2">Adjust your search or filter parameters.</p>
          </div>
        )}
      </div>

      {selectionMode && selectedIds.length > 0 && (
        <div className="fixed bottom-24 lg:bottom-12 left-1/2 -translate-x-1/2 z-[60] bg-[#FF7A00] px-8 py-5 rounded-[24px] shadow-[0_4px_24px_rgba(255,122,0,0.25)] flex items-center gap-8 animate-in slide-in-from-bottom duration-500 border border-white/20">
          <div className="flex flex-col">
            <span className="text-[11px] font-black uppercase tracking-tighter text-orange-100 opacity-70">Management Panel</span>
            <span className="font-syne font-bold text-white text-[16px]">{selectedIds.length} Selected</span>
          </div>
          <div className="h-8 w-px bg-white/20"></div>
          <button 
            onClick={deleteSelected}
            className="px-6 py-2.5 bg-[var(--error)] hover:brightness-110 text-white rounded-xl font-syne font-bold text-[14px] transition-all flex items-center gap-2 active:scale-95 shadow-lg shadow-red-900/20"
          >
            Delete Selected
          </button>
        </div>
      )}

      {selectedLead && <LeadProfilePanel lead={selectedLead} />}
      {isDeleting && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-[#0D0D10]/95 border border-white/10 rounded-[20px] p-8 flex flex-col items-center">
            <div className="w-12 h-12 border-4 border-[#FF7A00] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="font-syne font-bold text-white">Processing Deletion...</p>
          </div>
        </div>
      )}

      {showDeleteAllConfirm && (
        <>
          {/* Overlay */}
          <div 
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.6)',
              backdropFilter: 'blur(4px)',
              zIndex: 9998
            }}
            onClick={() => setShowDeleteAllConfirm(false)}
          />
          {/* Modal */}
          <div 
            style={{
              position: 'fixed',
              top: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 9999,
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              padding: '24px',
              width: '90%',
              maxWidth: '320px',
              textAlign: 'center',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
            }}
          >
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🗑️</div>
            <h3 className="font-syne font-black text-[22px] text-[var(--text)] mb-2 leading-tight">Delete All Leads?</h3>
            <p className="font-dm text-[14px] text-[var(--text-secondary)] mb-6 leading-relaxed">
              This will delete all <span className="font-bold text-[var(--error)]">{leads.length}</span> leads.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <button 
                onClick={() => setShowDeleteAllConfirm(false)}
                className="h-11 rounded-full border border-[var(--border)] bg-[var(--bg3)] text-[var(--text)] font-syne font-bold hover:bg-[var(--bg2)] transition-all text-sm"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  setShowDeleteAllConfirm(false);
                  deleteAllLeads();
                }}
                className="h-11 rounded-full bg-[var(--error)]/10 border border-[var(--error)]/30 text-[var(--error)] font-syne font-black hover:bg-[var(--error)]/20 transition-all text-sm"
              >
                Delete All
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Leads;
