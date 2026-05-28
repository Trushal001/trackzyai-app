import React from 'react';
import brandLogo from '../logo.png.jpeg';
import './../App.css';

const About: React.FC = () => {
  return (
    <div className="min-h-screen pb-32 lg:pb-12 px-6 pt-8 max-w-7xl mx-auto animate-fade-up">
      <div className="relative overflow-hidden bg-[#111111]/90 border border-white/[0.08] rounded-[32px] p-12 text-center mb-8 group shadow-[var(--shadow)]">
         {/* Background accent */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#FF7A00]/5 rounded-full blur-[80px] group-hover:bg-[#FF7A00]/15 transition-all duration-700"></div>
        
        <img 
          src={brandLogo} 
          alt="TRACKZYAI Logo" 
          className="w-24 h-24 object-contain rounded-[28px] shadow-[0_0_50px_rgba(255,122,0,0.25)] mx-auto mb-8 transition-transform hover:scale-110"
          referrerPolicy="no-referrer"
        />
        
        <h1 className="font-syne font-black text-[42px] text-white mb-2">TRACKZYAI</h1>
        <p className="font-mono text-[12px] text-[#FF7A00] font-bold uppercase tracking-[4px] mb-8">Tracking to Target</p>
        
        <div className="max-w-2xl mx-auto font-dm text-[17px] text-gray-400 leading-relaxed">
          TRACKZYAI is a hyper-performance sales ecosystem built for high-growth teams. 
          We eliminate tracking debt and "Follow-up Gaps" by providing a 3-generation 
          team hierarchy and real-time conversion intelligence.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-[#111111]/90 border border-white/[0.08] rounded-[24px] p-10 hover:border-[#FF7A00]/25 transition-all group shadow-[var(--shadow)]">
          <h3 className="font-syne font-bold text-[22px] text-white mb-4 flex items-center gap-3">
            <div className="w-2 h-8 bg-[#FF7A00] rounded-full shadow-[0_0_10px_rgba(255,122,0,0.4)]"></div>
            Our Core Vision
          </h3>
          <p className="font-dm text-[15px] text-gray-500 leading-relaxed group-hover:text-gray-300 transition-colors">
            To redefine the standard of sales execution. We believe every lead is a target 
            waiting for the right sequence. TRACKZYAI provides the architectural rigor 
            to ensure no opportunity is left stranded.
          </p>
        </div>

        <div className="bg-[#111111]/90 border border-white/[0.08] rounded-[24px] p-10 shadow-[var(--shadow)]">
          <h3 className="font-syne font-bold text-[22px] text-white mb-6">Founder</h3>
          <div className="space-y-6">
            <div className="flex items-center gap-4 group">
              <div className="w-14 h-14 rounded-2xl bg-[#FF7A00]/10 border border-[#FF7A00]/20 flex items-center justify-center font-syne font-bold text-[#FF7A00] group-hover:bg-[#FF7A00] group-hover:text-white transition-all">
                TK
              </div>
              <div>
                <p className="font-syne font-bold text-white text-[17px]">Trushal Kapuriya</p>
                <p className="font-dm text-[11px] text-gray-500 uppercase tracking-widest font-bold">Founder</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="py-12 border-t border-white/[0.03] text-center">
        <p className="font-mono text-[10px] text-gray-700 uppercase tracking-[5px]">
          © 2026 TRACKZYAI Ecosystem • Verified Production Build
        </p>
      </div>
    </div>
  );
};

export default About;
