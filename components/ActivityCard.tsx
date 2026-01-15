import React from 'react';
import { Activity, CourseSettings, Step4Entry } from '../types';

interface ActivityCardProps {
  activity: Activity;
  settings: CourseSettings;
}

/**
 * Smart Font Sizing Heuristic
 * Dynamically calculates font size based on text length and container constraints.
 */
const getSmartFontSize = (text: string, baseSize: number, threshold: number, minSize: number, factor = 0.045) => {
  if (!text || text.length <= threshold) return `${baseSize}px`;
  const reduction = (text.length - threshold) * factor;
  return `${Math.max(minSize, baseSize - reduction)}px`;
};

const ActivityCard: React.FC<ActivityCardProps> = ({ activity, settings }) => {
  const isInkSaver = settings.inkSaverMode;

  const step4Bg = isInkSaver ? "bg-slate-50/20" : "bg-indigo-50/10";
  const step4Border = isInkSaver ? "border-slate-300" : "border-indigo-100";
  const step4HeaderBg = isInkSaver ? "bg-slate-800" : "bg-[#6366f1]";

  const headerBorderStyle = `border-[2.5px] ${isInkSaver ? 'border-slate-800' : 'border-[#0f172a]'} rounded-[1.4rem]`;

  const getImgSrc = (type: string, placeholder: string) => {
    if (activity.custom_images) {
      const custom = (activity.custom_images as any)[type];
      if (custom && typeof custom === 'string' && (custom.startsWith('data:') || custom.startsWith('http'))) return custom;
    }
    return `https://picsum.photos/seed/${activity.image_folder}_${placeholder}/400/225`;
  };

  const step4Entries: Step4Entry[] = activity.custom_images?.step4_entries || [];
  const entriesCount = Math.max(2, Math.min(6, activity.step4_image_count));
  
  const entriesToShow = Array.from({ length: entriesCount }).map((_, i) => ({
    image: step4Entries[i]?.image || `https://picsum.photos/seed/${activity.image_folder}code${i}/400/160`,
    caption: step4Entries[i]?.caption || ""
  }));

  const gridCols = entriesCount >= 4 ? 'grid-cols-2' : 'grid-cols-1';

  const stepColors = {
    1: "#3b82f6", // Blue
    2: "#10b981", // Green
    3: "#f59e0b", // Amber
    5: "#f43f5e"  // Rose
  };

  // Precise height distribution (Total 100%)
  // Adjusted preview to 12% to make image placeholders taller
  const LAYOUT_HEIGHTS = {
    header: '6%',
    student: settings.showStudentNameField ? '3%' : '0%',
    preview: '12%',
    main: settings.showStudentNameField ? '75%' : '78%',
    footer: '4%'
  };

  return (
    <div className={`activity-card-container w-[210mm] h-[297mm] bg-white flex flex-col font-poppins relative overflow-hidden pt-[2mm] pb-[0mm] px-[10mm] box-border ${isInkSaver ? 'grayscale' : ''}`}>
      
      {/* 🔷 HEADER (6%) */}
      <div className="flex-shrink-0 flex items-center justify-center px-1" style={{ height: LAYOUT_HEIGHTS.header }}>
        <div className={`w-full h-[95%] flex items-center justify-between px-8 py-0.5 bg-white ${headerBorderStyle}`}>
          <div className="flex flex-col justify-center h-full max-w-[70%]">
            <div className="flex items-center gap-2 mb-0">
              <span className="text-[7px] font-black uppercase tracking-[0.2em] text-slate-400">SCRATCHJR</span>
              <span className="text-slate-200 text-[10px]">|</span>
              <span className={`text-[7px] font-black uppercase tracking-[0.1em] ${isInkSaver ? 'text-slate-600' : 'text-blue-600'}`}>ACT-{activity.activity_id.toString().padStart(3, '0')}</span>
            </div>
            <h1 className="font-[900] font-montserrat tracking-tight leading-tight uppercase text-black" 
                style={{ fontSize: getSmartFontSize(activity.activity_title, 18, 22, 14) }}>
              {activity.activity_title}
            </h1>
          </div>
          
          <div className="flex items-center gap-2 shrink-0 h-full">
            {settings.showDifficulty && (
              <div className={`border rounded-2xl px-3 py-0.5 flex flex-col items-center justify-center min-w-[65px] h-[80%] ${isInkSaver ? 'border-slate-300' : 'border-slate-200'}`}>
                  <span className="text-[5.5px] font-black uppercase text-slate-400">LEVEL</span>
                  <span className="text-[9px] font-black uppercase text-black leading-none">{activity.difficulty}</span>
              </div>
            )}
            {settings.showDuration && (
              <div className={`border rounded-2xl px-3 py-0.5 flex flex-col items-center justify-center min-w-[65px] h-[80%] ${isInkSaver ? 'border-slate-300' : 'border-slate-200'}`}>
                  <span className="text-[5.5px] font-black uppercase text-slate-400">TIME</span>
                  <span className="text-[9px] font-black uppercase text-black leading-none">{activity.duration}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ✍️ STUDENT NAME (3%) */}
      {settings.showStudentNameField && (
        <div className="flex-shrink-0 flex items-center gap-6 px-4" style={{ height: LAYOUT_HEIGHTS.student }}>
            <span className="text-[9px] font-[900] text-black uppercase tracking-tight whitespace-nowrap">STUDENT NAME:</span>
            <div className="flex-1 border-b-[1.5px] border-dotted border-slate-200 h-1 mt-2"></div>
            <div className={`w-12 h-5 rounded-lg border-[1px] flex items-center justify-center bg-slate-50/50 ${isInkSaver ? 'border-slate-300' : 'border-slate-200'}`}>
               <span className="text-[6px] font-black text-slate-300 uppercase">CLASS</span>
            </div>
        </div>
      )}

      {/* 🟨 PREVIEW AREA (12%) - Updated labels to black and thin color borders */}
      <div className="flex-shrink-0 flex items-center justify-center gap-6 px-2 py-2" style={{ height: LAYOUT_HEIGHTS.preview }}>
        <div className={`flex-1 h-full flex flex-col rounded-[1.5rem] border-[1px] p-2 ${isInkSaver ? 'bg-white border-slate-400' : 'bg-slate-50/50 border-blue-400'}`}>
            <span className="text-[7px] uppercase font-black text-black mb-1 text-center tracking-widest">START PREVIEW</span>
            <div className={`flex-1 rounded-xl overflow-hidden bg-white border-[1px] relative ${isInkSaver ? 'border-slate-200' : 'border-blue-200'}`}>
              <img src={getImgSrc('preview_start', 'start')} alt="" className="absolute inset-0 w-full h-full object-cover" />
            </div>
        </div>
        <div className="text-slate-200 text-3xl font-black shrink-0">→</div>
        <div className={`flex-1 h-full flex flex-col rounded-[1.5rem] border-[1px] p-2 ${isInkSaver ? 'bg-white border-slate-400' : 'bg-blue-50/20 border-indigo-400'}`}>
            <span className="text-[7px] uppercase font-black text-black mb-1 text-center tracking-widest">GOAL PREVIEW</span>
            <div className={`flex-1 rounded-xl overflow-hidden bg-white border-[1px] relative ${isInkSaver ? 'border-slate-200' : 'border-indigo-200'}`}>
              <img src={getImgSrc('preview_end', 'end')} alt="" className="absolute inset-0 w-full h-full object-cover" />
            </div>
        </div>
      </div>

      {/* 🧩 MAIN CONTENT (75% or 78%) */}
      <div className="flex-shrink-0 grid grid-cols-[46%_54%] gap-5 overflow-hidden py-2" style={{ height: LAYOUT_HEIGHTS.main }}>
        <div className="flex flex-col gap-3 min-h-0 h-full">
          <StepCard num={1} title={activity.step1_title} text={activity.step1_text} src={getImgSrc('step1', 'step1')} color={stepColors[1]} isInkSaver={isInkSaver} />
          <StepCard num={2} title={activity.step2_title} text={activity.step2_text} src={getImgSrc('step2', 'step2')} color={stepColors[2]} isInkSaver={isInkSaver} />
          <StepCard num={3} title={activity.step3_title} text={activity.step3_text} src={getImgSrc('step3', 'step3')} color={stepColors[3]} isInkSaver={isInkSaver} />
          {settings.showStep5 && <StepCard num={5} title={activity.step5_title} text={activity.step5_text} src={getImgSrc('step5', 'step5')} color={stepColors[5]} isInkSaver={isInkSaver} />}
        </div>

        <div className="h-full min-h-0 flex flex-col">
           <div className={`flex-1 rounded-[2.2rem] flex flex-col p-5 shadow-sm ${step4Bg} border-[1.5px] ${step4Border} overflow-hidden`}>
              {/* Step 4 Logic Header */}
              <div className="flex items-center gap-4 mb-3 shrink-0 relative">
                <div className={`${step4HeaderBg} text-white font-[900] w-10 h-10 rounded-full shadow-lg flex items-center justify-center shrink-0 border-[3px] border-white z-10`}>
                   <span className="text-[16px]">4</span>
                </div>
                <div className="flex-1 min-w-0 bg-white/50 backdrop-blur rounded-full px-6 py-1.5 -ml-10 pl-11">
                   <span className="text-[7px] font-black text-indigo-300 uppercase tracking-widest block leading-none mb-0.5">STEP FOUR</span>
                   <h3 className="font-[900] text-[14px] font-montserrat uppercase tracking-wider text-[#1e1b4b] truncate">CODE THE ACTIVITY</h3>
                </div>
              </div>
              
              <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-hidden">
                {/* Code Grid Area */}
                <div className={`grid flex-1 min-h-0 gap-3 ${gridCols}`}>
                  {entriesToShow.map((entry, idx) => (
                    <div key={idx} className={`bg-white rounded-[1.5rem] border shadow-sm flex flex-col overflow-hidden min-h-0 p-2 ${isInkSaver ? 'border-slate-200' : 'border-indigo-50'}`}>
                        {/* CODE IMAGE */}
                        <div className={`relative w-full overflow-hidden rounded-[1rem] ${isInkSaver ? 'bg-white' : 'bg-slate-50/20'} flex-[4] mb-1.5 shadow-inner`}>
                          <img src={entry.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
                        </div>
                        {/* CAPTION - Multi-line supported but sized to fit */}
                        {entry.caption && (
                          <div className={`w-full text-black font-[800] px-2 py-0.5 text-center font-montserrat uppercase tracking-tight rounded-xl flex-1 flex items-center justify-center leading-[1] ${isInkSaver ? 'bg-slate-100' : 'bg-indigo-50/30'}`} style={{ fontSize: getSmartFontSize(entry.caption, 8.5, 30, 6.5) }}>
                            <span className="w-full text-center overflow-hidden line-clamp-2">{entry.caption}</span>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
                
                {/* Logic Instruction Area */}
                <div className={`bg-white rounded-[1.4rem] p-3 border-l-[8px] shadow-sm shrink-0 flex flex-col justify-center min-h-[50px] relative overflow-hidden ${isInkSaver ? 'border-slate-800' : 'border-[#6366f1]'}`}>
                  <div className={`absolute left-[-4px] top-1 bottom-1 w-[8px] rounded-full ${isInkSaver ? 'bg-slate-800' : 'bg-[#6366f1]'}`}></div>
                  <span className="text-[7px] font-black text-indigo-300 uppercase tracking-widest block mb-0.5 text-center">LOGIC INSTRUCTIONS</span>
                  <p className="text-black font-[700] leading-tight text-center px-2 overflow-hidden" style={{ fontSize: getSmartFontSize(activity.step4_text, 10, 100, 8.5) }}>
                    {activity.step4_text}
                  </p>
                </div>
              </div>
           </div>
        </div>
      </div>

      {/* 🔻 FOOTER (4%) */}
      <div className="flex-shrink-0 border-t-[1.5px] border-slate-100 flex justify-between items-center px-4" style={{ height: LAYOUT_HEIGHTS.footer }}>
        <div className="flex flex-col justify-center">
            <span className="text-[8px] font-black text-slate-300 uppercase tracking-[0.25em] leading-none mb-0.5">{settings.authorName || 'HANDOUT ARCHITECT'}</span>
            <span className="text-[6px] text-slate-200 font-bold tracking-normal uppercase">PROFESSIONAL CURRICULUM ASSET</span>
        </div>
        <div className="flex items-center gap-6">
            <span className="text-[7px] text-slate-200 font-black uppercase tracking-widest whitespace-nowrap">FOR EDUCATIONAL USE ONLY</span>
            <div className="bg-[#0f172a] text-white px-4 py-1 rounded-xl text-[9px] font-black tracking-widest flex items-center justify-center shadow-sm">REF: SJR-{activity.activity_id}</div>
        </div>
      </div>
    </div>
  );
};

const StepCard: React.FC<{num: number, title: string, text: string, src: string, color: string, isInkSaver: boolean}> = ({ num, title, text, src, color, isInkSaver }) => (
  <div className="flex-1 min-h-0 bg-white rounded-[1.5rem] border border-slate-100 p-2.5 flex flex-col shadow-sm transition-all relative overflow-hidden">
    {/* Stylish Circular Badge in Top-Left */}
    <div 
      className="absolute top-1 left-1 w-8 h-8 rounded-full text-white font-[900] text-[14px] flex items-center justify-center z-20 shadow-lg border-[2px] border-white" 
      style={{ backgroundColor: isInkSaver ? '#475569' : color }}
    >
      {num}
    </div>

    {/* Colorful capsule border on the left */}
    <div className={`absolute left-0 top-3 bottom-3 w-[4px] rounded-r-full z-0 ${isInkSaver ? 'bg-slate-500' : ''}`} style={!isInkSaver ? { backgroundColor: color } : {}}></div>
    
    <div className="flex flex-col h-full pl-3">
      {/* Step Header (Title) */}
      <div className="flex items-center pl-7 mb-1 shrink-0 min-h-[22px]">
        <h4 className="font-[900] font-montserrat uppercase tracking-tight text-black leading-tight text-left flex items-center overflow-hidden w-full" 
            style={{ fontSize: getSmartFontSize(title, 11, 18, 9.5) }}>
          <span className="truncate w-full">{title}</span>
        </h4>
      </div>

      {/* Step Visual Area */}
      <div className={`flex-1 rounded-[1rem] border overflow-hidden relative min-h-0 shadow-inner z-10 ${isInkSaver ? 'bg-white border-slate-100' : 'bg-slate-50/40 border-slate-50'}`}>
        <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
      </div>

      {/* Step Narrative (Single Line Mandatory) */}
      <div className="flex items-center justify-center min-h-[16px] mt-1 px-1 shrink-0 overflow-hidden">
        <p className="whitespace-nowrap text-black font-[800] uppercase tracking-tighter w-full text-center" 
           style={{ fontSize: getSmartFontSize(text, 7.5, 30, 5.0, 0.08) }}>
          {text}
        </p>
      </div>
    </div>
  </div>
);

export default ActivityCard;