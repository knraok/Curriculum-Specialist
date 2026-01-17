
import React from 'react';
import { Activity, CourseSettings, Step4Entry } from '../types';

interface ActivityCardProps {
  activity: Activity;
  settings: CourseSettings;
  side?: 'odd' | 'even' | 'none'; // 'odd' = right page (binding left), 'even' = left page (binding right)
}

/**
 * Smart Font Sizing Heuristic
 */
const getSmartFontSize = (text: string, baseSize: number, threshold: number, minSize: number, factor = 0.045) => {
  if (!text || text.length <= threshold) return `${baseSize}px`;
  const reduction = (text.length - threshold) * factor;
  return `${Math.max(minSize, baseSize - reduction)}px`;
};

const ActivityCard: React.FC<ActivityCardProps> = ({ activity, settings, side = 'none' }) => {
  const isInkSaver = settings.inkSaverMode;

  const step4Bg = isInkSaver ? "bg-slate-50/20" : "bg-red-50/5";
  const step4Border = isInkSaver ? "border-slate-300" : "border-red-100";
  const step4HeaderBg = isInkSaver ? "bg-slate-800" : "bg-[#ef4444]";

  const headerBorderStyle = `border-[2.5px] ${isInkSaver ? 'border-slate-800' : 'border-[#0f172a]'} rounded-[1.4rem]`;

  const getImgSrc = (type: string, placeholder: string) => {
    if (activity.custom_images) {
      const custom = (activity.custom_images as any)[type];
      if (custom && typeof custom === 'string' && (custom.startsWith('data:') || custom.startsWith('http'))) return custom;
    }
    const categorySeed = activity.category.toLowerCase();
    return `https://picsum.photos/seed/${activity.image_folder}_${placeholder}_${categorySeed}/400/225`;
  };

  const step4Entries: Step4Entry[] = activity.custom_images?.step4_entries || [];
  const entriesCount = Math.max(1, Math.min(6, activity.step4_image_count || 1));
  
  const entriesToShow = Array.from({ length: entriesCount }).map((_, i) => ({
    image: step4Entries[i]?.image || `https://picsum.photos/seed/${activity.image_folder}_code_${i}/400/160`,
    caption: step4Entries[i]?.caption || ""
  }));

  const gridCols = 'grid-cols-1';

  const stepColors = {
    1: "#3b82f6",
    2: "#10b981",
    3: "#f59e0b",
    5: "#10b981" 
  };

  // Dynamic Layout Calculations
  const headerPct = settings.headerHeight || 6;
  const studentPct = settings.showStudentNameField ? 3 : 0;
  const previewPct = 21; 
  const topStepsPct = 19; 
  const footerPct = settings.footerHeight || 4;
  const bottomRowPct = 10; 
  
  const step4ImagesPct = Math.max(0, 100 - headerPct - studentPct - previewPct - topStepsPct - bottomRowPct - footerPct);

  const LAYOUT_HEIGHTS = {
    header: `${headerPct}%`,
    student: `${studentPct}%`,
    preview: `${previewPct}%`,
    topSteps: `${topStepsPct}%`,
    step4Images: `${step4ImagesPct}%`,
    bottomRow: `${bottomRowPct}%`,
    footer: `${footerPct}%`
  };

  /**
   * Mirrored Margin Logic:
   * Professional books have larger margins on the binding side.
   */
  const basePadding = 10; // 10mm standard
  const gutter = settings.bookGutter || 0;
  
  let paddingLeft = basePadding;
  let paddingRight = basePadding;

  if (side === 'odd') {
    paddingLeft = basePadding + gutter; // Binding is on the left
  } else if (side === 'even') {
    paddingRight = basePadding + gutter; // Binding is on the right
  }

  return (
    <div 
      className={`activity-card-container w-[210mm] h-[297mm] bg-white flex flex-col font-poppins relative overflow-hidden pt-[8mm] pb-[8mm] box-border ${isInkSaver ? 'grayscale' : ''}`}
      style={{ paddingLeft: `${paddingLeft}mm`, paddingRight: `${paddingRight}mm` }}
    >
      {/* 🟢 PUNCH HOLE MARKERS (Odd pages left binding) */}
      {side === 'odd' && (
        <>
          <div 
            className="absolute left-[8mm] w-[6mm] h-[6mm] rounded-full border-[1.5px] border-dotted border-slate-300 z-50 flex items-center justify-center"
            style={{ top: '108.5mm' }}
          >
            <div className="w-[1px] h-[1px] bg-slate-200 rounded-full"></div>
          </div>
          <div 
            className="absolute left-[8mm] w-[6mm] h-[6mm] rounded-full border-[1.5px] border-dotted border-slate-300 z-50 flex items-center justify-center"
            style={{ top: '188.5mm' }}
          >
            <div className="w-[1px] h-[1px] bg-slate-200 rounded-full"></div>
          </div>
        </>
      )}

      {/* 🔷 CURRICULUM HEADER */}
      <div className="flex-shrink-0 flex items-center justify-center px-1" style={{ height: LAYOUT_HEIGHTS.header }}>
        <div className={`w-full h-[95%] flex items-center justify-between px-8 py-0.5 bg-white ${headerBorderStyle} relative overflow-hidden`}>
          <div className={`absolute left-0 top-0 bottom-0 w-2 ${isInkSaver ? 'bg-slate-800' : 'bg-blue-600'}`}></div>
          
          <div className="flex flex-col justify-center h-full max-w-[70%] pl-2">
            <div className="flex items-center gap-2 mb-0">
              <span className="text-[7px] font-black uppercase tracking-[0.2em] text-slate-400">CURRICULUM ASSET</span>
              <span className="text-slate-200 text-[10px]">|</span>
              <span className={`text-[7px] font-black uppercase tracking-[0.1em] ${isInkSaver ? 'text-slate-600' : 'text-blue-600'}`}>MODULE SJR-CORE</span>
            </div>
            <h1 className="font-[900] font-montserrat tracking-tighter leading-tight uppercase text-black" 
                style={{ fontSize: getSmartFontSize(activity.activity_title, 20, 22, 14) }}>
              {activity.activity_title}
            </h1>
          </div>
          
          <div className="flex items-center gap-2 shrink-0 h-full">
            {settings.showDifficulty && (
              <div className={`border rounded-xl px-4 py-0.5 flex flex-col items-center justify-center min-w-[70px] h-[80%] bg-slate-50 ${isInkSaver ? 'border-slate-300' : 'border-slate-100'}`}>
                  <span className="text-[5.5px] font-black uppercase text-slate-400 tracking-tighter">DIFFICULTY</span>
                  <span className="text-[10px] font-black uppercase text-black leading-none">{activity.difficulty}</span>
              </div>
            )}
            <div className={`w-[1px] h-8 bg-slate-100 mx-1`}></div>
            <div className="flex flex-col items-end justify-center">
               <span className="text-[6px] font-black text-slate-300 uppercase leading-none">REF CODE</span>
               <span className="text-[10px] font-black text-black leading-none mt-0.5">#{activity.activity_id.toString().padStart(3, '0')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ✍️ STUDENT TRACKING */}
      {settings.showStudentNameField && (
        <div className="flex-shrink-0 flex items-center gap-6 px-4" style={{ height: LAYOUT_HEIGHTS.student }}>
            <div className="flex items-center gap-2">
               <div className="w-1.5 h-1.5 rounded-full bg-slate-800"></div>
               <span className="text-[9px] font-[900] text-black uppercase tracking-tight whitespace-nowrap">NAME:</span>
            </div>
            <div className="flex-1 border-b-[1.5px] border-dotted border-slate-300 h-1 mt-2"></div>
            <div className="flex items-center gap-2">
               <span className="text-[9px] font-[900] text-black uppercase tracking-tight whitespace-nowrap">DATE:</span>
               <div className="w-24 border-b-[1.5px] border-dotted border-slate-300 h-1 mt-2"></div>
            </div>
        </div>
      )}

      {/* 🟨 COMPACT PIPELINE AREA */}
      <div className="flex-shrink-0 flex flex-col gap-0 px-6 pt-3 pb-0" style={{ height: LAYOUT_HEIGHTS.preview }}>
        <div className="flex flex-col items-center justify-center w-full shrink-0">
            <h2 className="text-center font-black text-[11px] uppercase tracking-tighter text-slate-900 font-montserrat leading-none mb-1">
              Project Execution Workflow
            </h2>
            <div className={`text-slate-100 text-[100px] font-[900] leading-[0.2] select-none tracking-[-0.2em] h-8 flex items-center justify-center`}>
              ••••••••••••
            </div>
        </div>

        <div className="flex items-center justify-center gap-8 w-full h-[65%] mt-2">
            <div className={`w-[26%] h-full rounded-[1.6rem] border-[2.5px] p-2 shadow-sm overflow-hidden bg-white relative ${isInkSaver ? 'border-slate-400' : 'border-blue-400'}`}>
              <div className="absolute top-2 left-3 bg-blue-600 text-white text-[5px] font-black px-2 py-0.5 rounded-full z-10 tracking-widest">STAGE 01</div>
              <div className="w-full h-full rounded-[1.2rem] overflow-hidden bg-slate-50 relative">
                <img src={getImgSrc('preview_start', 'start')} alt="" className="absolute inset-0 w-full h-full object-cover" />
              </div>
            </div>

            <div className={`flex-1 h-full rounded-[1.6rem] border-[2px] p-5 flex flex-col justify-center items-center text-center bg-white shadow-sm transition-colors border-dashed ${isInkSaver ? 'border-slate-300' : 'border-slate-200'}`}>
                <div className={`w-8 h-1 mb-4 rounded-full ${isInkSaver ? 'bg-slate-200' : 'bg-slate-100'}`}></div>
                <p className="text-slate-900 font-[800] uppercase tracking-tighter leading-[1.3] italic max-w-[90%]"
                   style={{ fontSize: getSmartFontSize(activity.subtitle, 11, 45, 8.5) }}>
                  {activity.subtitle}
                </p>
                <div className={`w-8 h-1 mt-4 rounded-full ${isInkSaver ? 'bg-slate-200' : 'bg-slate-100'}`}></div>
            </div>

            <div className={`w-[26%] h-full rounded-[1.6rem] border-[2.5px] p-2 shadow-sm overflow-hidden bg-white relative ${isInkSaver ? 'border-slate-400' : 'border-emerald-400'}`}>
              <div className="absolute top-2 right-3 bg-emerald-600 text-white text-[5px] font-black px-2 py-0.5 rounded-full z-10 tracking-widest">TARGET</div>
              <div className="w-full h-full rounded-[1.2rem] overflow-hidden bg-slate-50 relative">
                <img src={getImgSrc('preview_end', 'end')} alt="" className="absolute inset-0 w-full h-full object-cover" />
              </div>
            </div>
        </div>
      </div>

      {/* 🧩 SEQUENTIAL STEPS */}
      <div className="flex-shrink-0 flex gap-4 px-2 pt-0 pb-2 relative" style={{ height: LAYOUT_HEIGHTS.topSteps }}>
        <div className="absolute top-1/2 left-10 right-10 h-[2px] border-t-2 border-dotted border-slate-200 -translate-y-1/2 z-0"></div>
        <StepCard num={1} title={activity.step1_title} text={activity.step1_text} src={getImgSrc('step1', 'step1')} color={stepColors[1]} isInkSaver={isInkSaver} />
        <StepCard num={2} title={activity.step2_title} text={activity.step2_text} src={getImgSrc('step2', 'step2')} color={stepColors[2]} isInkSaver={isInkSaver} />
        <StepCard num={3} title={activity.step3_title} text={activity.step3_text} src={getImgSrc('step3', 'step3')} color={stepColors[3]} isInkSaver={isInkSaver} />
      </div>

      {/* 🧩 PROGRAMMING LOGIC */}
      <div className="flex-shrink-0 px-2 py-1" style={{ height: LAYOUT_HEIGHTS.step4Images }}>
         <div className={`w-full h-full rounded-[2.2rem] flex flex-col p-5 shadow-sm ${step4Bg} border-[2px] ${step4Border} overflow-hidden relative`}>
            <div className="flex items-center gap-4 mb-4 shrink-0 relative z-10">
              <div className={`${step4HeaderBg} text-white font-[900] w-12 h-12 rounded-2xl shadow-lg flex items-center justify-center shrink-0 border-[3.5px] border-white`}>
                 <span className="text-[20px]">4</span>
              </div>
              <div className="flex-1">
                 <h3 className="font-[900] text-[15px] font-montserrat uppercase tracking-wider text-[#1e1b4b] leading-none mb-1">PROGRAMMING LOGIC</h3>
                 <span className={`text-[8px] font-black uppercase tracking-[0.2em] block leading-none ${isInkSaver ? 'text-slate-400' : 'text-red-500'}`}>ALGORITHM IMPLEMENTATION STRIPS</span>
              </div>
            </div>
            
            <div className={`grid flex-1 min-h-0 gap-3 ml-2 ${gridCols}`}>
              {entriesToShow.map((entry, idx) => (
                <div key={idx} className={`bg-white rounded-[1.6rem] border shadow-md flex flex-col overflow-hidden min-h-0 relative ${isInkSaver ? 'border-slate-300' : 'border-slate-100'}`}>
                    <div className={`absolute top-3 left-3 z-20 px-2 py-1 rounded-lg backdrop-blur text-white text-[7px] font-black ${isInkSaver ? 'bg-slate-800' : 'bg-red-600/80 shadow-lg'}`}>
                      LOGIC STRIP 4.{idx + 1}
                    </div>
                    <div className="absolute inset-0 w-full h-full bg-slate-50">
                      <img src={entry.image} alt="" className="w-full h-full object-cover" />
                    </div>
                    {entry.caption && (
                      <div className="absolute bottom-0 left-0 right-0 py-2 px-6 flex items-center justify-center bg-white/90 backdrop-blur-sm border-t border-slate-100 z-10">
                         <div className={`w-2 h-2 rounded-full mr-3 ${isInkSaver ? 'bg-slate-400' : 'bg-red-400'}`}></div>
                         <p className="text-black font-[800] uppercase tracking-tight text-center leading-none" 
                            style={{ fontSize: getSmartFontSize(entry.caption, 9, 60, 7) }}>
                           {entry.caption}
                         </p>
                      </div>
                    )}
                </div>
              ))}
            </div>
         </div>
      </div>

      {/* 🧩 FINALIZING ROW */}
      <div className="flex-shrink-0 px-2 py-2" style={{ height: LAYOUT_HEIGHTS.bottomRow }}>
         <div className="w-full h-full flex gap-4">
            <div className={`flex-[1.4] bg-white rounded-[1.6rem] p-5 border-l-[10px] shadow-sm flex flex-col justify-center relative overflow-hidden ${isInkSaver ? 'border-slate-800' : 'border-violet-600'}`}>
              <span className={`text-[8px] font-black uppercase tracking-widest block mb-1.5 ${isInkSaver ? 'text-slate-400' : 'text-violet-500'}`}>LOGIC BREAKDOWN</span>
              <p className="text-black font-[700] leading-[1.3] overflow-hidden tracking-tight" style={{ fontSize: getSmartFontSize(activity.step4_text, 10, 100, 8.5) }}>
                {activity.step4_text}
              </p>
            </div>

            {settings.showStep5 && (
               <div className={`flex-1 bg-white rounded-[1.6rem] p-4 border-l-[10px] shadow-sm flex flex-row gap-4 items-center relative overflow-hidden ${isInkSaver ? 'border-slate-800' : 'border-emerald-600'}`}>
                  <div className="flex-1 flex flex-col justify-center h-full min-w-0">
                    <div className="flex items-center gap-2 mb-2 shrink-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-[12px] font-black shadow-md ${isInkSaver ? 'bg-slate-800' : 'bg-emerald-600'}`}>5</div>
                      <span className={`text-[7.5px] font-black uppercase tracking-widest truncate ${isInkSaver ? 'text-slate-400' : 'text-emerald-600'}`}>SUCCESS</span>
                    </div>
                    <p className="font-[800] text-slate-900 leading-[1.2] uppercase tracking-tighter italic overflow-hidden line-clamp-3" 
                       style={{ fontSize: getSmartFontSize(activity.step5_text, 9.5, 45, 7.5) }}>
                      {activity.step5_text}
                    </p>
                  </div>
                  <div className={`flex-[1.5] h-full rounded-xl overflow-hidden relative shadow-inner border border-slate-50`}>
                     <img src={getImgSrc('step5', 'success')} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  </div>
               </div>
            )}
         </div>
      </div>

      {/* 🔻 PROFESSIONAL FOOTER */}
      <div className="flex-shrink-0 border-t-[2px] border-slate-100 flex justify-between items-center px-8" style={{ height: LAYOUT_HEIGHTS.footer }}>
        <div className="flex items-center gap-4">
            <div className="flex flex-col">
               <span className="text-[9px] font-black text-black uppercase tracking-widest leading-none mb-1">{settings.authorName}</span>
               <span className="text-[6px] text-slate-950 font-[800] uppercase tracking-tight">DESIGNED FOR 21ST CENTURY CLASSROOMS</span>
            </div>
            <div className="w-[1px] h-6 bg-slate-200 mx-2"></div>
            <div className="flex gap-1.5">
               {['SEQUENCING', 'LOGIC', 'LOOPS'].map(tag => (
                 <span key={tag} className="text-[5px] font-black bg-white border border-slate-400 text-black px-2 py-1 rounded-md tracking-widest shadow-sm">{tag}</span>
               ))}
            </div>
        </div>
        <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
               <span className="text-[7px] text-black font-black uppercase tracking-widest">{settings.courseName}</span>
               <span className="text-[6px] text-slate-950 font-[800] uppercase">VERSION 2.5 © 2025</span>
            </div>
            <div className={`bg-[#0f172a] text-white w-10 h-10 rounded-xl text-[10px] font-black flex flex-col items-center justify-center shadow-lg`}>
               <span className="text-[6px] leading-none mb-1 text-slate-400">PAGE</span>
               <span className="leading-none">{activity.activity_id}</span>
            </div>
        </div>
      </div>
    </div>
  );
};

const StepCard: React.FC<{num: number, title: string, text: string, src: string, color: string, isInkSaver: boolean}> = ({ num, title, text, src, color, isInkSaver }) => (
  <div className="flex-1 min-h-0 bg-white rounded-[1.8rem] border border-slate-100 p-2.5 flex flex-col shadow-sm transition-all relative overflow-hidden z-10">
    <div 
      className="absolute top-2 left-2 w-8 h-8 rounded-xl text-white font-[900] text-[14px] flex items-center justify-center z-20 shadow-md border-[2.5px] border-white" 
      style={{ backgroundColor: isInkSaver ? '#475569' : color }}
    >
      {num}
    </div>
    <div className="flex flex-col h-full pl-3">
      <div className="flex items-center pl-9 mb-1.5 shrink-0 min-h-[24px]">
        <h4 className="font-[900] font-montserrat uppercase tracking-tight text-black leading-tight text-left flex items-center overflow-hidden w-full" 
            style={{ fontSize: getSmartFontSize(title, 10.5, 20, 8.5) }}>
          <span className="truncate w-full">{title}</span>
        </h4>
      </div>
      <div className={`flex-1 rounded-[1.4rem] border border-slate-50 overflow-hidden relative min-h-0 shadow-inner`}>
        <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
      </div>
      <div className="flex items-center justify-center min-h-[18px] mt-2 px-1 shrink-0">
        <p className="text-black font-[800] uppercase tracking-tighter w-full text-center whitespace-nowrap overflow-hidden text-ellipsis" 
           style={{ fontSize: getSmartFontSize(text, 8, 25, 6, 0.08) }}>
          {text}
        </p>
      </div>
    </div>
  </div>
);

export default ActivityCard;
