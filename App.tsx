
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Activity, ViewMode, CourseSettings, Step4Entry, ActivityCategory, Difficulty } from './types';
import { FULL_ACTIVITIES } from './data/activities';
import ActivityCard from './components/ActivityCard';
import CropModal from './components/CropModal';
import { renderToString } from 'react-dom/server';
import { GoogleGenAI } from "@google/genai";

const STORAGE_KEY_ACTIVITIES = 'sjr_architect_v39';
const STORAGE_KEY_SETTINGS = 'sjr_settings_v39';

interface HistoryState {
  activities: Activity[];
  settings: CourseSettings;
}

const App: React.FC = () => {
  const [activities, setActivities] = useState<Activity[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ACTIVITIES);
    return saved ? JSON.parse(saved) : FULL_ACTIVITIES;
  });

  const [settings, setSettings] = useState<CourseSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
    const defaults: CourseSettings = { 
      courseName: "PictobloxJR Pro Mastery", 
      authorName: "Weekend Hands-On STEM Robotics & AI",
      teacherName: "K N Rao", 
      batchId: "B-2025-01", 
      showStudentNameField: true, 
      inkSaverMode: false, 
      showDuration: true, 
      showDifficulty: true, 
      showStep5: true,
      autoSaveEnabled: true,
      autoSaveInterval: 60,
      headerHeight: 6,
      footerHeight: 4,
      bookGutter: 10
    };
    return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
  });

  const [past, setPast] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);
  
  const historyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPushedStateRef = useRef<HistoryState | null>(null);

  const pushToHistory = useCallback((force = false) => {
    const currentSnapshot: HistoryState = { 
      activities: JSON.parse(JSON.stringify(activities)), 
      settings: JSON.parse(JSON.stringify(settings))
    };

    if (lastPushedStateRef.current && 
        JSON.stringify(lastPushedStateRef.current) === JSON.stringify(currentSnapshot)) {
      return;
    }

    if (force) {
      if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
      setPast(prev => [...prev.slice(-49), currentSnapshot]);
      setFuture([]);
      lastPushedStateRef.current = currentSnapshot;
    } else {
      if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
      historyTimerRef.current = setTimeout(() => {
        setPast(prev => [...prev.slice(-49), currentSnapshot]);
        setFuture([]);
        lastPushedStateRef.current = currentSnapshot;
      }, 1000);
    }
  }, [activities, settings]);

  const undo = () => {
    if (past.length === 0) return;
    if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
    
    const previous = past[past.length - 1];
    const currentSnapshot: HistoryState = { 
      activities: JSON.parse(JSON.stringify(activities)), 
      settings: JSON.parse(JSON.stringify(settings)) 
    };
    
    setFuture(prev => [currentSnapshot, ...prev]);
    setPast(prev => prev.slice(0, -1));
    setActivities(previous.activities);
    setSettings(previous.settings);
    lastPushedStateRef.current = previous;
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const currentSnapshot: HistoryState = { 
      activities: JSON.parse(JSON.stringify(activities)), 
      settings: JSON.parse(JSON.stringify(settings)) 
    };
    
    setPast(prev => [...prev, currentSnapshot]);
    setFuture(prev => prev.slice(1));
    setActivities(next.activities);
    setSettings(next.settings);
    lastPushedStateRef.current = next;
  };

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraggingOverSlot, setIsDraggingOverSlot] = useState<string | null>(null);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const [activeCaptureIdx, setActiveCaptureIdx] = useState<number>(0);
  const assetHubRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

  const performSave = useCallback((manual = false) => {
    if (!manual && !settings.autoSaveEnabled) return;
    setIsSaving(true);
    localStorage.setItem(STORAGE_KEY_ACTIVITIES, JSON.stringify(activities));
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    setTimeout(() => {
      setLastSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setIsSaving(false);
    }, 800);
  }, [activities, settings]);

  useEffect(() => {
    if (!settings.autoSaveEnabled) return;
    const intervalId = setInterval(() => performSave(), settings.autoSaveInterval * 1000);
    return () => clearInterval(intervalId);
  }, [performSave, settings.autoSaveEnabled, settings.autoSaveInterval]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); performSave(true); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activities, settings, past, future, performSave]);

  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.DASHBOARD);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [showSettings, setShowSettings] = useState(false);
  const [activeEditorTab, setActiveEditorTab] = useState<'text' | 'images'>('text');
  const [cropData, setCropData] = useState<{ image: string; target: string; entryIdx?: number; aspect: number | undefined; } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<{target: string, entryIdx?: number} | null>(null);

  const filteredActivities = useMemo(() => {
    return activities.filter(a => 
      (a.activity_title.toLowerCase().includes(searchTerm.toLowerCase()) || a.activity_id.toString().includes(searchTerm)) &&
      (categoryFilter === "All" || a.category === categoryFilter)
    );
  }, [activities, searchTerm, categoryFilter]);

  const selectedActivity = useMemo(() => activities.find(a => a.activity_id === selectedActivityId), [activities, selectedActivityId]);

  const captureSlots = useMemo(() => {
    if (!selectedActivity) return [];
    const list = [
      { target: 'preview_start', label: 'Start State' },
      { target: 'preview_end', label: 'Goal State' },
      { target: 'step1', label: 'Step 1' },
      { target: 'step2', label: 'Step 2' },
      { target: 'step3', label: 'Step 3' },
      { target: 'step5', label: 'Step 5' },
    ];
    for (let i = 0; i < (selectedActivity.step4_image_count || 1); i++) {
      list.push({ target: 'step4_entries', label: `Logic ${i+1}`, entryIdx: i } as any);
    }
    return list;
  }, [selectedActivity]);

  const updateActivityField = (field: keyof Activity, value: any, forceHistory = false) => {
    pushToHistory(forceHistory);
    setActivities(prev => prev.map(a => a.activity_id === selectedActivityId ? { ...a, [field]: value } : a));
  };

  const updateSettingsField = (field: keyof CourseSettings, value: any, forceHistory = false) => {
    pushToHistory(forceHistory);
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const deleteActivity = (id: number) => {
    if (confirm("Permanently delete this activity?")) {
      pushToHistory(true);
      setActivities(prev => prev.filter(a => a.activity_id !== id));
      setSelectedIds(prev => prev.filter(sid => sid !== id));
      if (selectedActivityId === id) setViewMode(ViewMode.DASHBOARD);
    }
  };

  const cloneActivity = (id: number) => {
    pushToHistory(true);
    const source = activities.find(a => a.activity_id === id);
    if (!source) return;
    const maxId = activities.reduce((max, a) => Math.max(max, a.activity_id), 0);
    const copy = JSON.parse(JSON.stringify(source));
    copy.activity_id = maxId + 1;
    copy.activity_title = `${copy.activity_title} (Copy)`;
    setActivities([copy, ...activities]);
  };

  const resetActivityVisuals = () => {
    if (!selectedActivityId) return;
    if (confirm("Clear all custom images for this activity?")) {
      pushToHistory(true);
      // Corrected map logic: ensure 'a' refers to the activity being cleared
      setActivities(prev => prev.map(a => a.activity_id === selectedActivityId ? { ...a, custom_images: {} } : a));
    }
  };

  const toggleSelection = (id: number) => setSelectedIds(prev => prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]);

  const updateCustomImage = (target: string, value: string | null, entryIdx?: number) => {
    pushToHistory(true);
    setActivities(prev => prev.map(a => {
      if (a.activity_id !== selectedActivityId) return a;
      const custom = { ...a.custom_images };
      if (target === 'step4_entries' && entryIdx !== undefined) {
        const entries = [...(custom.step4_entries || [])];
        while (entries.length <= entryIdx) entries.push({ image: "", caption: "" });
        entries[entryIdx] = { ...entries[entryIdx], image: value || "" };
        custom.step4_entries = entries;
      } else { (custom as any)[target] = value; }
      return { ...a, custom_images: custom };
    }));
  };

  const updateCustomCaption = (entryIdx: number, value: string) => {
    pushToHistory(false);
    setActivities(prev => prev.map(a => {
      if (a.activity_id !== selectedActivityId) return a;
      const custom = { ...a.custom_images };
      const entries = [...(custom.step4_entries || [])];
      while (entries.length <= entryIdx) entries.push({ image: "", caption: "" });
      entries[entryIdx] = { ...entries[entryIdx], caption: value };
      custom.step4_entries = entries;
      return { ...a, custom_images: custom };
    }));
  };

  const finalizeCroppedImage = (croppedImage: string) => {
    if (!cropData) return;
    updateCustomImage(cropData.target, croppedImage, cropData.entryIdx);
    setCropData(null);
    const currentTarget = captureSlots[activeCaptureIdx];
    if (currentTarget && currentTarget.target === cropData.target && (currentTarget as any).entryIdx === cropData.entryIdx) {
      setActiveCaptureIdx(prev => Math.min(prev + 1, captureSlots.length - 1));
    }
  };

  const triggerManualCrop = (target: string, currentImage: string, entryIdx?: number) => {
    let aspect: number | undefined = 4/3;
    if (target.includes('preview') || target === 'step5') {
      aspect = 16/9;
    } else if (target.includes('step4')) {
      aspect = undefined;
    }
    setCropData({ image: currentImage, target, entryIdx, aspect });
  };

  const generatePrintableHTML = (targetActivities: Activity[]) => {
    const styles = `
      <script src="https://cdn.tailwindcss.com"></script>
      <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;800;900&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
      <style>
        body { margin: 0; padding: 0; background: #fff; font-family: 'Poppins', sans-serif; }
        @media print {
          @page { size: A4 portrait; margin: 0; }
          .print-page-wrapper { page-break-after: always; break-after: page; }
        }
        .print-page-wrapper { width: 210mm; height: 297mm; overflow: hidden; background: white; position: relative; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box !important; }
      </style>
    `;
    
    // Tracking pages for mirrored margins
    const content = targetActivities.map((act, idx) => {
      const pageNum = idx + 1;
      const side = pageNum % 2 !== 0 ? 'odd' : 'even';
      return `
        <div class="print-page-wrapper">
          ${renderToString(<ActivityCard activity={act} settings={settings} side={side} />)}
        </div>
      `;
    }).join('');
    
    return `<!DOCTYPE html><html><head>${styles}</head><body>${content}</body></html>`;
  };

  const handlePrint = () => {
    const target = selectedActivityId ? [selectedActivity!] : (selectedIds.length > 0 ? activities.filter(a => selectedIds.includes(a.activity_id)) : filteredActivities);
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(generatePrintableHTML(target));
    printWindow.document.close();
    setTimeout(() => { printWindow.focus(); printWindow.print(); }, 1500);
  };

  const handleExportHTML = () => {
    const target = selectedIds.length > 0 ? activities.filter(a => selectedIds.includes(a.activity_id)) : activities;
    const blob = new Blob([generatePrintableHTML(target)], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PictobloxJR_Book_${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRapidPaste = useCallback((e: React.ClipboardEvent) => {
    if (activeEditorTab !== 'images') return;
    const item = e.clipboardData.items[0];
    if (item?.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        const reader = new FileReader();
        reader.onload = (re) => {
          const slot = captureSlots[activeCaptureIdx];
          if (slot) triggerManualCrop(slot.target, re.target?.result as string, (slot as any).entryIdx);
        };
        reader.readAsDataURL(file);
      }
    }
  }, [activeCaptureIdx, captureSlots, activeEditorTab]);

  useEffect(() => {
    const handleCaptureKeys = (e: KeyboardEvent) => {
      if (activeEditorTab !== 'images' || viewMode !== ViewMode.EDITOR) return;
      const isNavKey = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key);
      if (isNavKey) e.preventDefault();
      let nextIdx = activeCaptureIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = Math.min(activeCaptureIdx + 1, captureSlots.length - 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = Math.max(activeCaptureIdx - 1, 0);
      if (nextIdx !== activeCaptureIdx) setActiveCaptureIdx(nextIdx);
    };
    window.addEventListener('keydown', handleCaptureKeys);
    return () => window.removeEventListener('keydown', handleCaptureKeys);
  }, [activeEditorTab, viewMode, captureSlots.length, activeCaptureIdx]);

  useEffect(() => {
    if (activeEditorTab === 'images') {
       setTimeout(() => {
         const el = slotRefs.current[activeCaptureIdx];
         el?.focus({ preventScroll: true });
         el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
       }, 300);
    }
  }, [activeEditorTab, activeCaptureIdx]);

  const SnippingSlot: React.FC<{ target: string; entryIdx?: number; label: string; currentImg: string | undefined; idx: number }> = ({ target, entryIdx, label, currentImg, idx }) => {
    const slotKey = `${target}-${entryIdx || 0}`;
    const isActiveDrop = isDraggingOverSlot === slotKey;
    const isTarget = activeCaptureIdx === idx;
    
    return (
      <div 
        className={`relative group transition-all duration-500 transform ${isGlobalDragging && !isActiveDrop ? 'opacity-40 scale-[0.98] grayscale' : 'opacity-100 scale-100'}`}
        onDragEnter={() => setIsDraggingOverSlot(slotKey)}
      >
        <div 
          ref={(el) => { slotRefs.current[idx] = el; }} 
          tabIndex={0}
          onDragOver={(e) => { e.preventDefault(); if(isDraggingOverSlot !== slotKey) setIsDraggingOverSlot(slotKey); }}
          onDragLeave={(e) => { 
            const rect = e.currentTarget.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX >= rect.right || e.clientY < rect.top || e.clientY >= rect.bottom) {
              setIsDraggingOverSlot(null);
            }
          }}
          onDrop={(e) => {
            e.preventDefault(); 
            setIsDraggingOverSlot(null);
            setIsGlobalDragging(false);
            const file = e.dataTransfer.files[0];
            if (file?.type.startsWith('image/')) {
              const reader = new FileReader();
              reader.onload = (re) => triggerManualCrop(target, re.target?.result as string, entryIdx);
              reader.readAsDataURL(file);
            }
          }}
          onClick={() => { setActiveCaptureIdx(idx); setUploadTarget({ target, entryIdx }); fileInputRef.current?.click(); }}
          className={`h-32 rounded-[2rem] border-2 flex flex-col items-center justify-center text-center p-2 cursor-crosshair transition-all duration-300 outline-none relative overflow-hidden
            ${currentImg ? 'border-blue-100 bg-white' : 'border-slate-100 bg-slate-50/50 hover:bg-blue-50/30'} 
            ${isActiveDrop ? 'ring-[12px] ring-blue-500/20 border-blue-500 bg-blue-50 z-30 scale-[1.05]' : ''} 
            ${isTarget ? 'border-blue-600 ring-4 ring-blue-500/10 border-solid bg-blue-50/10 shadow-[0_15px_40px_-15px_rgba(37,99,235,0.4)]' : 'border-dashed'}`}
        >
          {isTarget && !currentImg && (
            <div className="absolute inset-0 bg-blue-600/5 animate-pulse pointer-events-none"></div>
          )}
          {isActiveDrop && (
             <div className="absolute inset-0 bg-blue-600/80 backdrop-blur-md flex flex-col items-center justify-center text-white z-40 animate-in fade-in zoom-in-95 duration-200">
                <span className="text-2xl mb-2">📥</span>
                <span className="text-[10px] font-black uppercase tracking-widest">Drop Asset Now</span>
             </div>
          )}
          <div className={`absolute top-4 left-4 w-4 h-4 border-t-4 border-l-4 transition-colors ${isTarget ? 'border-blue-600' : 'border-slate-200'}`}></div>
          <div className={`absolute top-4 right-4 w-4 h-4 border-t-4 border-r-4 transition-colors ${isTarget ? 'border-blue-600' : 'border-slate-200'}`}></div>
          <div className={`absolute bottom-4 left-4 w-4 h-4 border-b-4 border-l-4 transition-colors ${isTarget ? 'border-blue-600' : 'border-slate-200'}`}></div>
          <div className={`absolute bottom-4 right-4 w-4 h-4 border-b-4 border-r-4 transition-colors ${isTarget ? 'border-blue-600' : 'border-slate-200'}`}></div>
          {currentImg ? (
            <div className="relative w-full h-full rounded-[1.4rem] overflow-hidden">
               <img src={currentImg} className="w-full h-full object-cover" alt="" />
               <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
          ) : (
            <div className={`flex flex-col items-center gap-2 z-10 transition-transform ${isTarget ? 'scale-110' : 'scale-90'}`}>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isTarget ? 'bg-blue-600 text-white shadow-xl' : 'bg-slate-200 text-slate-400'}`}>
                {isTarget ? (
                  <svg className="w-6 h-6 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                ) : (
                  <span className="text-xl">📷</span>
                )}
              </div>
              <span className={`text-[9px] font-black uppercase tracking-[0.2em] block ${isTarget ? 'text-blue-600' : 'text-slate-300'}`}>
                {isTarget ? 'Paste Now' : label}
              </span>
            </div>
          )}
        </div>
        {currentImg && (
          <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-all transform translate-y-1 group-hover:translate-y-0 z-50">
            <button onClick={(e) => { e.stopPropagation(); triggerManualCrop(target, currentImg, entryIdx); }} className="w-9 h-9 bg-white border border-slate-200 text-slate-600 rounded-xl shadow-2xl flex items-center justify-center hover:bg-blue-600 hover:text-white transition-all">✂️</button>
            <button onClick={(e) => { e.stopPropagation(); updateCustomImage(target, null, entryIdx); }} className="w-9 h-9 bg-white border border-slate-200 text-rose-500 rounded-xl shadow-2xl flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all">✕</button>
          </div>
        )}
      </div>
    );
  };

  const currentPreviewSide = selectedActivity ? (selectedActivity.activity_id % 2 !== 0 ? 'odd' : 'even') : 'none';

  return (
    <div 
      className="min-h-screen bg-[#f1f5f9] flex flex-col font-poppins text-[#0f172a] overflow-hidden" 
      onDragEnter={(e) => { e.preventDefault(); setIsGlobalDragging(true); }} 
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => { 
        if (e.relatedTarget === null) setIsGlobalDragging(false); 
      }} 
      onDrop={(e) => { e.preventDefault(); setIsGlobalDragging(false); }}
    >
      {cropData && <CropModal image={cropData.image} aspect={cropData.aspect} onCropComplete={finalizeCroppedImage} onCancel={() => setCropData(null)} />}
      <input type="file" ref={fileInputRef} onChange={(e) => {
        const file = e.target.files?.[0];
        if (file && uploadTarget) {
          const reader = new FileReader();
          reader.onload = (re) => triggerManualCrop(uploadTarget.target, re.target?.result as string, uploadTarget.entryIdx);
          reader.readAsDataURL(file);
        }
        e.target.value = '';
      }} accept="image/*" className="hidden" />
      
      <nav className="no-print bg-white/80 backdrop-blur-xl border-b border-slate-200 px-8 py-3 sticky top-0 z-[100] flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-6">
          <div className="w-11 h-11 bg-[#0f172a] rounded-xl flex items-center justify-center text-white shadow-2xl font-black text-xl">JR</div>
          <div><h1 className="text-base font-[900] uppercase tracking-tighter text-[#0f172a]">PictobloxJR Architect</h1><p className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.3em]">Professional Activity Engine</p></div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-end">
            {isSaving ? <span className="text-[10px] font-black uppercase text-blue-600 animate-pulse">Saving...</span> : lastSaved && <span className="text-[9px] font-bold text-slate-600">Saved at {lastSaved}</span>}
          </div>
          <button onClick={handlePrint} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase bg-blue-600 text-white shadow-lg">🖨️ Print View</button>
          <button onClick={handleExportHTML} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase bg-indigo-600 text-white shadow-lg">📁 Save Book</button>
          <button onClick={() => setShowSettings(!showSettings)} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase bg-white border border-slate-200 text-slate-500">⚙️ Settings</button>
        </div>
      </nav>

      {showSettings && (
        <div className="fixed inset-0 z-[150] bg-slate-900/40 backdrop-blur-md flex justify-end no-print">
          <div className="w-[350px] bg-white h-full shadow-2xl p-8 space-y-8 animate-in slide-in-from-right duration-300">
            <h2 className="text-lg font-black uppercase text-slate-800 border-b pb-5">Global Rules</h2>
            <div className="space-y-7">
              {[{ label: 'Ink Saver Mode', key: 'inkSaverMode' }, { label: 'Student Field', key: 'showStudentNameField' }, { label: 'Step 5 Block', key: 'showStep5' }, { label: 'Auto-save', key: 'autoSaveEnabled' }].map(item => (
                <div key={item.key} className="flex items-center justify-between">
                  <label className="text-[11px] font-black uppercase text-slate-700">{item.label}</label>
                  <button onClick={() => updateSettingsField(item.key as keyof CourseSettings, !((settings as any)[item.key]), true)} className={`w-11 h-6 rounded-full transition-all relative ${settings[item.key as keyof CourseSettings] ? 'bg-blue-600' : 'bg-slate-200'}`}><div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings[item.key as keyof CourseSettings] ? 'left-6' : 'left-1'}`} /></button>
                </div>
              ))}
              <div className="space-y-3 pt-4 border-t">
                <label className="text-[10px] font-black uppercase text-slate-400">Header Scale: {settings.headerHeight}%</label>
                <input type="range" min="4" max="15" step="0.1" value={settings.headerHeight} onChange={e => updateSettingsField('headerHeight', parseFloat(e.target.value), false)} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600" />
              </div>
              <div className="space-y-3 pt-4">
                <label className="text-[10px] font-black uppercase text-slate-400">Footer Scale: {settings.footerHeight}%</label>
                <input type="range" min="2" max="12" step="0.1" value={settings.footerHeight} onChange={e => updateSettingsField('footerHeight', parseFloat(e.target.value), false)} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600" />
              </div>
              <div className="space-y-3 pt-4 border-t">
                <label className="text-[10px] font-black uppercase text-slate-400">Book Gutter: {settings.bookGutter}mm</label>
                <input type="range" min="0" max="25" step="1" value={settings.bookGutter} onChange={e => updateSettingsField('bookGutter', parseInt(e.target.value), false)} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                <p className="text-[8px] font-bold text-slate-400 uppercase leading-tight">Mirrors margin between odd/even pages for binding.</p>
              </div>
            </div>
            <button onClick={() => setShowSettings(false)} className="w-full py-5 bg-[#0f172a] text-white rounded-[2rem] text-[10px] font-black uppercase shadow-2xl mt-10">Close Settings</button>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden no-print">
        {viewMode === ViewMode.DASHBOARD && (
          <main className="flex-1 overflow-y-auto p-12 bg-[#f8fafc]">
            <div className="max-w-[1600px] mx-auto">
              <div className="mb-12 flex gap-6 items-center bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100">
                <input type="text" placeholder="Search activities..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="flex-1 pl-14 pr-6 py-4 bg-slate-50 rounded-2xl font-bold text-slate-700 outline-none" />
                <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-8 py-4 bg-slate-50 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] text-slate-500 outline-none">
                  <option value="All">All Categories</option>
                  {['Animation', 'Game', 'Story', 'Interactive'].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-8">
                {filteredActivities.map(activity => (
                  <div key={activity.activity_id} className={`group bg-white rounded-[2.5rem] shadow-sm hover:shadow-2xl transition-all border-2 overflow-hidden flex flex-col relative ${selectedIds.includes(activity.activity_id) ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-slate-100'}`}>
                    <div className="absolute top-4 left-4 z-20"><button onClick={(e) => { e.stopPropagation(); toggleSelection(activity.activity_id); }} className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center ${selectedIds.includes(activity.activity_id) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white/80 border-slate-200'}`}>{selectedIds.includes(activity.activity_id) && '✓'}</button></div>
                    <div className="aspect-[1.6] bg-slate-100 relative overflow-hidden">
                       <img src={activity.custom_images?.preview_end || `https://picsum.photos/seed/${activity.image_folder}/400/225`} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt="" />
                       <div className="absolute inset-0 bg-[#0f172a]/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 backdrop-blur-[2px]">
                          <button onClick={() => { setSelectedActivityId(activity.activity_id); setViewMode(ViewMode.EDITOR); }} className="w-[80%] py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl">✏️ Quick Edit</button>
                          <button onClick={() => { setSelectedActivityId(activity.activity_id); setViewMode(ViewMode.PREVIEW); }} className="w-[80%] py-2.5 bg-white/10 border border-white/20 text-white hover:bg-white hover:text-blue-600 transition-all rounded-xl text-[10px] font-black uppercase tracking-widest">👁️ View Final</button>
                       </div>
                    </div>
                    <div className="p-7 flex-1 flex flex-col">
                       <h3 className="font-black text-[#0f172a] text-sm uppercase truncate mb-1">{activity.activity_title}</h3>
                       <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                          <div className="flex gap-2">
                             <button onClick={() => cloneActivity(activity.activity_id)} className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center">📋</button>
                             <button onClick={() => deleteActivity(activity.activity_id)} className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 hover:bg-rose-600 hover:text-white transition-all flex items-center justify-center">🗑️</button>
                          </div>
                          <span className="text-[10px] font-black text-slate-800">SJR-{activity.activity_id}</span>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}

        {viewMode === ViewMode.PREVIEW && selectedActivity && (
          <div className="flex-1 flex flex-col bg-slate-200 overflow-hidden">
             <div className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-4">
                   <button onClick={() => setViewMode(ViewMode.DASHBOARD)} className="text-slate-400 hover:text-blue-600 font-black text-xs uppercase tracking-widest">← Back</button>
                   <h2 className="text-sm font-black uppercase text-slate-800">Preview: {selectedActivity.activity_title}</h2>
                </div>
                <div className="flex gap-3">
                   <button onClick={() => setViewMode(ViewMode.EDITOR)} className="px-6 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase">Edit</button>
                   <button onClick={handlePrint} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg">Print This Card</button>
                </div>
             </div>
             <div className="flex-1 overflow-auto p-12 flex justify-center items-start">
                <div className="shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] bg-white origin-top" style={{ width: '210mm', height: '297mm' }}>
                   <ActivityCard activity={selectedActivity} settings={settings} side={currentPreviewSide} />
                </div>
             </div>
          </div>
        )}

        {viewMode === ViewMode.EDITOR && selectedActivity && (
          <div className="flex-1 flex overflow-hidden bg-slate-100">
             <div className="w-[450px] bg-white border-r border-slate-200 flex flex-col shadow-2xl z-20 overflow-hidden" onPaste={handleRapidPaste}>
                <div className="bg-[#0f172a] px-8 py-6 flex flex-col text-white shrink-0">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-black uppercase tracking-tighter leading-none">Pro Editor</h2>
                    <div className="flex gap-2">
                       <button onClick={() => setViewMode(ViewMode.PREVIEW)} className="px-4 py-2.5 bg-white/10 text-white rounded-xl text-[10px] font-black uppercase border border-white/10 hover:bg-white/20 transition-all">Preview</button>
                       <button onClick={() => { setViewMode(ViewMode.DASHBOARD); setSelectedActivityId(null); performSave(true); }} className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase shadow-lg">Finish</button>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 bg-white/10 rounded-2xl p-3 border border-white/50">
                     <div className="flex-1 flex flex-col">
                        <span className="text-[8px] font-black text-blue-300 uppercase tracking-widest">History Engine</span>
                        <span className="text-[7px] text-white/40 uppercase font-bold">{past.length} points available</span>
                     </div>
                     <div className="flex items-center gap-2">
                        <button onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 hover:bg-white text-white hover:text-blue-600 disabled:opacity-10 transition-all border border-white/50 group relative"><span className="text-sm">↺</span></button>
                        <button onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Y)" className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 hover:bg-white text-white hover:text-blue-600 disabled:opacity-10 transition-all border border-white/5 group relative"><span className="text-sm">↻</span></button>
                     </div>
                  </div>
                </div>

                <div className="flex bg-slate-50 border-b border-slate-200 shrink-0">
                   <button onClick={() => setActiveEditorTab('text')} className={`flex-1 py-5 text-[10px] font-black uppercase transition-all ${activeEditorTab === 'text' ? 'bg-white text-blue-600 border-b-2 border-blue-600' : 'text-slate-400'}`}>Content Flow</button>
                   <button onClick={() => setActiveEditorTab('images')} className={`flex-1 py-5 text-[10px] font-black uppercase transition-all ${activeEditorTab === 'images' ? 'bg-white text-blue-600 border-b-2 border-blue-600' : 'text-slate-400'}`}>Asset Hub</button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar pb-32 bg-white" ref={assetHubRef}>
                   {activeEditorTab === 'text' && (
                     <div className="space-y-10 animate-in fade-in slide-in-from-left-4 duration-500">
                        <section className="space-y-5">
                           <h3 className="text-[11px] font-black uppercase text-slate-300 border-b pb-2 tracking-widest">Metadata</h3>
                           <div className="space-y-4">
                             <div className="flex gap-4">
                               <div className="flex-1">
                                 <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block">Activity ID</label>
                                 <input type="number" value={selectedActivity.activity_id} onChange={e => updateActivityField('activity_id', Number(e.target.value), true)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-sm outline-none focus:bg-white" />
                               </div>
                               <div className="flex-[3]">
                                 <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block">Handout Title</label>
                                 <input value={selectedActivity.activity_title} onChange={e => updateActivityField('activity_title', e.target.value, false)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-sm outline-none focus:bg-white" placeholder="Title" />
                               </div>
                             </div>
                             <div>
                               <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block uppercase tracking-wider">Short Description / Activity Insights</label>
                               <textarea value={selectedActivity.subtitle} onChange={e => updateActivityField('subtitle', e.target.value, false)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white min-h-[100px]" placeholder="Briefly describe the objective..." />
                             </div>
                           </div>
                        </section>
                        <section className="space-y-8">
                           <h3 className="text-[11px] font-black uppercase text-slate-300 border-b pb-2 tracking-widest">Instructions</h3>
                           {[1, 2, 3, 5].map(n => (
                             <div key={n} className="bg-slate-50/50 p-5 rounded-3xl border border-slate-100 space-y-4">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">Step {n}</span>
                                  <input value={(selectedActivity as any)[`step${n}_title`]} onChange={e => updateActivityField(`step${n}_title` as any, e.target.value, false)} className="bg-transparent font-black text-[11px] outline-none uppercase text-right" placeholder="Header..." />
                                </div>
                                <textarea value={(selectedActivity as any)[`step${n}_text`]} onChange={e => updateActivityField(`step${n}_text` as any, e.target.value, false)} className="w-full p-4 bg-white border border-slate-100 rounded-2xl text-[11px] font-bold outline-none min-h-[80px]" placeholder="Clear, brief instruction..." />
                             </div>
                           ))}
                        </section>
                     </div>
                   )}

                   {activeEditorTab === 'images' && (
                     <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                        <section className="bg-[#0f172a] rounded-[2.5rem] p-7 text-white space-y-5 shadow-2xl relative overflow-hidden">
                           <h3 className="text-[11px] font-black uppercase tracking-[0.2em]">🚀 Capture Hub</h3>
                           <div className="space-y-3 relative z-10">
                              <p className="text-[9px] font-bold opacity-60 uppercase tracking-widest">Ready to receive screenshots via paste or drag.</p>
                              <button onClick={resetActivityVisuals} className="w-full py-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-[9px] font-black uppercase transition-all">🧹 Clear Assets</button>
                           </div>
                        </section>

                        <div className="space-y-12 pb-24">
                           <div className="space-y-4">
                              <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest pl-2">State Previews</h4>
                              <div className="grid grid-cols-2 gap-6">
                                 <SnippingSlot idx={0} target="preview_start" label="Start" currentImg={selectedActivity.custom_images?.preview_start} />
                                 <SnippingSlot idx={1} target="preview_end" label="Goal" currentImg={selectedActivity.custom_images?.preview_end} />
                              </div>
                           </div>
                           <div className="space-y-4">
                              <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest pl-2">Step Assets</h4>
                              <div className="grid grid-cols-2 gap-6">
                                 {[1, 2, 3, 5].map((n, i) => <SnippingSlot key={n} idx={i + 2} target={`step${n}`} label={`Step ${n}`} currentImg={(selectedActivity.custom_images as any)?.[`step${n}`]} />)}
                              </div>
                           </div>
                           <div className="bg-red-50/50 p-7 rounded-[3rem] border border-red-100 space-y-6">
                              <div className="flex items-center justify-between">
                                 <h3 className="text-[11px] font-black uppercase text-red-500 tracking-widest">Logic Flow</h3>
                                 <select value={selectedActivity.step4_image_count} onChange={e => updateActivityField('step4_image_count', Number(e.target.value), true)} className="bg-white rounded-lg text-[10px] font-black px-2 py-1">
                                   {[1,2,3,4,5,6].map(v => <option key={v} value={v}>{v} Blocks</option>)}
                                 </select>
                              </div>
                              <div className="grid grid-cols-1 gap-4">
                                 {Array.from({ length: selectedActivity.step4_image_count || 1 }).map((_, i) => (
                                   <div key={i} className="space-y-2">
                                     <SnippingSlot idx={i + 6} target="step4_entries" entryIdx={i} label={`Block ${i+1}`} currentImg={selectedActivity.custom_images?.step4_entries?.[i]?.image} />
                                     <input 
                                       value={selectedActivity.custom_images?.step4_entries?.[i]?.caption || ""} 
                                       onChange={(e) => updateCustomCaption(i, e.target.value)}
                                       className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-bold outline-none focus:border-red-400" 
                                       placeholder={`Action for block ${i+1}...`}
                                     />
                                   </div>
                                 ))}
                              </div>
                           </div>
                        </div>
                     </div>
                   )}
                </div>
             </div>

             <div className="flex-1 bg-[#e2e8f0] p-12 overflow-auto flex flex-col items-center">
                <div className="w-full max-w-[1200px] flex justify-center items-start gap-1">
                   <div className="relative">
                      <div className="shadow-2xl bg-white overflow-hidden border border-slate-300 origin-top-left" style={{ transform: 'scale(0.5)', width: '210mm', height: '297mm', marginBottom: '-148.5mm', marginRight: '-105mm' }}>
                         <ActivityCard activity={selectedActivity} settings={settings} side={currentPreviewSide} />
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
