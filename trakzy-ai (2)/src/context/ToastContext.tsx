import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../utils/helpers';

type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {/* Bottom Center Pill styled Toasts */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-3 pointer-events-none w-full max-w-sm px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex items-center justify-between gap-3 px-5 py-3 rounded-full shadow-lg border backdrop-blur-md animate-in slide-in-from-bottom-4 duration-300 w-full text-white",
              toast.type === 'success' && 'bg-emerald-600/80 border-emerald-500/20 shadow-emerald-550/10',
              toast.type === 'error' && 'bg-red-600/80 border-red-500/20 shadow-red-550/10',
              toast.type === 'info' && 'bg-blue-600/80 border-blue-500/20 shadow-blue-550/10'
            )}
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              {toast.type === 'success' && <CheckCircle2 size={16} className="shrink-0 text-emerald-200" />}
              {toast.type === 'error' && <AlertCircle size={16} className="shrink-0 text-red-200" />}
              {toast.type === 'info' && <Info size={16} className="shrink-0 text-blue-200" />}
              <span className="font-dm text-[13px] font-semibold tracking-tight truncate">{toast.message}</span>
            </div>
            <button 
              onClick={() => removeToast(toast.id)} 
              className="p-1 hover:bg-white/10 rounded-full transition-colors shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};
