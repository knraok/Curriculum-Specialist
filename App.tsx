import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Activity, ViewMode, CourseSettings, Step4Entry, ActivityCategory, Difficulty } from './types';
import { FULL_ACTIVITIES } from './data/activities';
import ActivityCard from './components/ActivityCard';
import CropModal from './components/CropModal';
import { renderToString } from 'react-dom/server';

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
      authorName: "Weekend Hands-On STEM",
      teacherName: "Lead Instructor", 
      batchId: "B-2025-01", 
      showStudentNameField: true, 
      inkSaverMode: false, 
      showDuration: true, 
      showDifficulty: true, 
      showStep5: true,
      autoSaveEnabled: true,
      autoSaveInterval: 60
    };
    return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
  });

  const [past, setPast] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [importStatus, setImportStatus] = useState<{success: number, errors: string[]} | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const pushToHistory = () => {
    const snapshot: HistoryState = { 
      activities: JSON.parse(JSON.stringify(activities)), 
      settings: { ...settings } 
    };
    setPast(prev => [...prev.slice(-49), snapshot]); 
    setFuture([]);
  };

  const undo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const currentSnapshot: HistoryState = { activities: JSON.parse(JSON.stringify(activities)), settings: { ...settings } };
    setFuture(prev => [currentSnapshot, ...prev]);
    setPast(prev => prev.slice(0, -1));
    setActivities(previous.activities);
    setSettings(previous.settings);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const currentSnapshot: HistoryState = { activities: JSON.parse(JSON.stringify(activities)), settings: { ...settings } };
    setPast(prev => [...prev, currentSnapshot]);
    setFuture(prev => prev.slice(1));
    setActivities(next.activities);
    setSettings(next.settings);
  };

  // Manual & Auto-save persistence logic
  const performSave = (manual = false) => {
    if (!manual && !settings.autoSaveEnabled) return;
    setIsSaving(true);
    localStorage.setItem(STORAGE_KEY_ACTIVITIES, JSON.stringify(activities));
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    setTimeout(() => {
      setLastSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setIsSaving(false);
    }, 500);
  };

  // Instant save for settings only to ensure UI state like auto-save toggle is preserved immediately
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  }, [settings]);

  // Auto-save effect
  useEffect(() => {
    if (!settings.autoSaveEnabled) return;
    const intervalId = setInterval(() => {
      performSave();
    }, settings.autoSaveInterval * 1000);

    return () => clearInterval(intervalId);
  }, [activities, settings.autoSaveEnabled, settings.autoSaveInterval]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); performSave(true); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activities, settings, past, future]);

  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.DASHBOARD);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [showSettings, setShowSettings] = useState(false);
  const [activeEditorTab, setActiveEditorTab] = useState<'text' | 'images'>('text');
  const [cropData, setCropData] = useState<{ image: string; target: string; entryIdx?: number; aspect: number; } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<{target: string, entryIdx?: number} | null>(null);

  // --- PRINT & EXPORT ENGINE ---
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

    const content = targetActivities.map(act => `
      <div class="print-page-wrapper">
        ${renderToString(<ActivityCard activity={act} settings={settings} />)}
      </div>
    `).join('');

    return `<!DOCTYPE html><html><head>${styles}</head><body>${content}</body></html>`;
  };

  const handlePrint = () => {
    const target = selectedActivityId ? [selectedActivity!] : (selectedIds.length > 0 ? activities.filter(a => selectedIds.includes(a.activity_id)) : filteredActivities);
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const html = generatePrintableHTML(target);
    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 1500);
  };

  const handleExportHTML = () => {
    const target = selectedIds.length > 0 ? activities.filter(a => selectedIds.includes(a.activity_id)) : activities;
    const html = generatePrintableHTML(target);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PictobloxJR_Book_${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- CSV PARSER ENGINE ---
  const parseCSV = (text: string) => {
    const rows: string[][] = [];
    let curr: string[] = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"' && text[i+1] === '"') { field += '"'; i++; }
        else if (c === '"') inQuotes = false;
        else field += c;
      } else {
        if (c === '"') inQuotes = true;
        else if (c === ',') { curr.push(field.trim()); field = ""; }
        else if (c === '\n' || c === '\r') {
          curr.push(field.trim());
          if (curr.some(f => f !== "")) rows.push(curr);
          curr = []; field = "";
          if (c === '\r' && text[i+1] === '\n') i++;
        } else field += c;
      }
    }
    if (field || curr.length) { curr.push(field.trim()); rows.push(curr); }
    return rows;
  };

  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = parseCSV(text);
      if (rows.length < 2) return;
      
      const headers = rows[0].map(h => h.toLowerCase().replace(/[\s_]/g, ''));
      const dataRows = rows.slice(1);
      
      pushToHistory();
      const newActivities: Activity[] = [];
      const errors: string[] = [];
      let maxId = activities.reduce((max, a) => Math.max(max, a.activity_id), 0);

      dataRows.forEach((row, idx) => {
        const getVal = (possibleKeys: string[]) => {
          const foundIdx = headers.findIndex(h => possibleKeys.includes(h));
          return foundIdx !== -1 ? row[foundIdx] : "";
        };

        const title = getVal(['title', 'activitytitle', 'name']);
        if (!title) { errors.push(`Row ${idx + 2}: Missing Title`); return; }

        maxId++;
        const newAct: Activity = {
          activity_id: maxId,
          activity_title: title,
          subtitle: getVal(['subtitle', 'desc']),
          category: (getVal(['category', 'type']) as ActivityCategory) || 'Animation',
          difficulty: (getVal(['difficulty', 'level']) as Difficulty) || 'Beginner',
          duration: getVal(['duration', 'time']) || '15 mins',
          step1_title: getVal(['step1title']) || "Getting Started",
          step1_text: getVal(['step1text']) || "Open the app",
          step2_title: getVal(['step2title']) || "Add Sprites",
          step2_text: getVal(['step2text']) || "Choose a character",
          step3_title: getVal(['step3title']) || "Design Scene",
          step3_text: getVal(['step3text']) || "Choose a background",
          step4_title: getVal(['step4title']) || "Coding",
          step4_text: getVal(['step4text', 'logic']) || "Connect the blocks",
          step5_title: getVal(['step5title']) || "Conclusion",
          step5_text: getVal(['step5text']) || "Run your project",
          step4_image_count: parseInt(getVal(['blocks', 'imagecount'])) || 2,
          page_layout: 'portrait',
          image_folder: `imported_${maxId}`,
          custom_images: {
            preview_start: getVal(['starturl', 'previewstart']),
            preview_end: getVal(['endurl', 'previewend']),
            step1: getVal(['step1url']),
            step2: getVal(['step2url']),
            step3: getVal(['step3url']),
            step5: getVal(['step5url']),
          }
        };
        newActivities.push(newAct);
      });

      setActivities(prev => [...newActivities, ...prev]);
      setImportStatus({ success: newActivities.length, errors });
      setTimeout(() => setImportStatus(null), 5000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadTemplate = () => {
    const headers = ["Title", "Subtitle", "Category", "Difficulty", "Duration", "Step1Title", "Step1Text", "Step1Url", "Step4Text", "StartUrl", "EndUrl"];
    const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + "My Amazing Project,Learn Movement,Animation,Beginner,10 mins,Pick Cat,Select from library,https://example.com/cat.png,Make the cat walk,https://example.com/start.png,https://example.com/end.png";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "activity_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredActivities = useMemo(() => {
    return activities.filter(a => 
      (a.activity_title.toLowerCase().includes(searchTerm.toLowerCase()) || a.activity_id.toString().includes(searchTerm)) &&
      (categoryFilter === "All" || a.category === categoryFilter)
    );
  }, [activities, searchTerm, categoryFilter]);

  const selectedActivityIndex = useMemo(() => filteredActivities.findIndex(a => a.activity_id === selectedActivityId), [filteredActivities, selectedActivityId]);
  const selectedActivity = filteredActivities[selectedActivityIndex];
  const nextActivity = useMemo(() => (selectedActivityIndex >= 0 && selectedActivityIndex < filteredActivities.length - 1) ? filteredActivities[selectedActivityIndex + 1] : null, [filteredActivities, selectedActivityIndex]);

  const updateActivityField = (field: keyof Activity, value: any) => {
    pushToHistory();
    setActivities(prev => prev.map(a => a.activity_id === selectedActivityId ? { ...a, [field]: value } : a));
  };

  const updateSettingsField = (field: keyof CourseSettings, value: any) => {
    pushToHistory();
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const cloneActivity = (id: number) => {
    pushToHistory();
    const source = activities.find(a => a.activity_id === id);
    if (!source) return;
    const maxId = activities.reduce((max, a) => Math.max(max, a.activity_id), 0);
    const copy = JSON.parse(JSON.stringify(source));
    copy.activity_id = maxId + 1;
    copy.activity_title = `${copy.activity_title} (Copy)`;
    setActivities([copy, ...activities]);
  };

  const deleteActivity = (id: number) => {
    if (confirm("Delete this activity? This can be undone via Ctrl+Z.")) {
      pushToHistory();
      setActivities(prev => prev.filter(a => a.activity_id !== id));
      setSelectedIds(prev => prev.filter(sid => sid !== id));
      if (selectedActivityId === id) setViewMode(ViewMode.DASHBOARD);
    }
  };

  const resetActivityVisuals = () => {
    if (confirm("Reset all custom images for this activity to defaults?")) {
      updateActivityField('custom_images', {});
    }
  };

  const toggleSelection = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    setSelectedIds(selectedIds.length === filteredActivities.length ? [] : filteredActivities.map(a => a.activity_id));
  };

  const updateCustomImage = (target: string, value: string | null, entryIdx?: number) => {
    pushToHistory();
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

  const finalizeCroppedImage = (croppedImage: string) => {
    if (!cropData) return;
    updateCustomImage(cropData.target, croppedImage, cropData.entryIdx);
    setCropData(null);
  };

  const triggerManualCrop = (target: string, currentImage: string, entryIdx?: number) => {
    setCropData({ image: currentImage, target, entryIdx, aspect: target.includes('preview') ? 16/9 : (target.includes('step4') ? 2.5/1 : 4/3) });
  };

  const SnippingSlot = ({ target, entryIdx, label, currentImg }: { target: string, entryIdx?: number, label: string, currentImg: string | undefined }) => (
    <div className="relative group">
      <div 
        tabIndex={0}
        onPaste={(e) => {
          const file = e.clipboardData.items[0]?.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (re) => triggerManualCrop(target, re.target?.result as string, entryIdx);
            reader.readAsDataURL(file);
          }
        }}
        onClick={() => {
          setUploadTarget({ target, entryIdx });
          fileInputRef.current?.click();
        }}
        className={`h-28 bg-slate-50 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center p-2 cursor-crosshair transition-all duration-300 outline-none focus:ring-4 focus:ring-blue-500/10 overflow-hidden ${currentImg ? 'border-blue-200' : 'border-slate-200 hover:border-blue-400 hover:bg-blue-50/30'}`}
      >
        {currentImg ? <img src={currentImg} className="w-full h-full object-cover" alt="" /> : (
          <div className="flex flex-col items-center gap-1">
            <span className="text-[14px]">📸</span>
            <span className="text-[7px] font-black uppercase text-slate-400 tracking-tighter">{label}</span>
            <span className="text-[6px] font-bold text-slate-300 uppercase mt-0.5">Paste or Click</span>
          </div>
        )}
      </div>
      {currentImg && (
        <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-y-1 group-hover:translate-y-0">
          <button onClick={(e) => { e.stopPropagation(); triggerManualCrop(target, currentImg, entryIdx); }} className="w-7 h-7 bg-[#0f172a] text-white rounded-lg shadow-xl flex items-center justify-center text-[10px] hover:bg-blue-600 active:scale-95 transition-all">✂️</button>
          <button onClick={(e) => { e.stopPropagation(); updateCustomImage(target, null, entryIdx); }} className="w-7 h-7 bg-rose-500 text-white rounded-lg shadow-xl flex items-center justify-center text-[10px] hover:bg-rose-600 active:scale-95 transition-all">✕</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f1f5f9] flex flex-col font-poppins text-[#0f172a] selection:bg-blue-100 selection:text-blue-900">
      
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
      <input type="file" ref={csvInputRef} onChange={handleCsvImport} accept=".csv" className="hidden" />

      {/* 🚀 NAVBAR */}
      <nav className="no-print bg-white/80 backdrop-blur-xl border-b border-slate-200 px-8 py-3 sticky top-0 z-[100] flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-6">
          <div className="w-11 h-11 bg-[#0f172a] rounded-xl flex items-center justify-center text-white shadow-2xl font-black text-xl transform hover:rotate-6 transition-transform">JR</div>
          <div>
            <h1 className="text-base font-[900] uppercase tracking-tighter text-[#0f172a]">PictobloxJR Architect</h1>
            <p className="text-[8px] text-slate-400 font-bold uppercase tracking-[0.3em]">Professional Activity Engine</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handlePrint} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2 shadow-lg">🖨️ Print View</button>
          <button onClick={handleExportHTML} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-2 shadow-lg">📁 Save Book</button>
          <button onClick={() => setShowSettings(!showSettings)} className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center gap-2 shadow-sm">⚙️ Settings</button>
          <button onClick={() => { setViewMode(ViewMode.DASHBOARD); setSelectedActivityId(null); performSave(true); }} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all shadow-sm ${viewMode === ViewMode.DASHBOARD ? 'bg-[#0f172a] text-white' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Library</button>
        </div>
      </nav>

      {/* ⚙️ GLOBAL SETTINGS */}
      {showSettings && (
        <div className="fixed inset-0 z-[150] bg-slate-900/40 backdrop-blur-md flex justify-end animate-in fade-in duration-300 no-print">
          <div className="w-[350px] bg-white h-full shadow-[-20px_0_60px_-15px_rgba(0,0,0,0.1)] p-8 space-y-8 animate-in slide-in-from-right duration-500 ease-out overflow-y-auto">
            <h2 className="text-lg font-black uppercase tracking-tight text-slate-800 border-b border-slate-100 pb-5">Global Rules</h2>
            <div className="space-y-7">
              {[
                { label: 'Ink Saver Mode', desc: 'Grayscale high-contrast print', key: 'inkSaverMode' },
                { label: 'Student Field', desc: 'Writing space for names', key: 'showStudentNameField' },
                { label: 'Step 5 Block', desc: 'Footer conclusion area', key: 'showStep5' },
                { label: 'Auto-save Enabled', desc: 'Save drafts automatically', key: 'autoSaveEnabled' }
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between group">
                  <div className="flex-1 pr-4">
                    <label className="text-[11px] font-black uppercase text-slate-700 block">{item.label}</label>
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wider">{item.desc}</p>
                  </div>
                  <button onClick={() => updateSettingsField(item.key as keyof CourseSettings, !((settings as any)[item.key]))} className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${settings[item.key as keyof CourseSettings] ? 'bg-blue-600' : 'bg-slate-200'}`}>
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm ${settings[item.key as keyof CourseSettings] ? 'left-6' : 'left-1'}`} />
                  </button>
                </div>
              ))}

              {settings.autoSaveEnabled && (
                <div className="space-y-4 pt-4 border-t border-slate-50 animate-in slide-in-from-top-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black uppercase text-slate-700">Save Interval</label>
                    <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{settings.autoSaveInterval}s</span>
                  </div>
                  <input 
                    type="range" 
                    min="15" 
                    max="300" 
                    step="15" 
                    value={settings.autoSaveInterval} 
                    onChange={e => updateSettingsField('autoSaveInterval', parseInt(e.target.value))}
                    className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <p className="text-[7px] text-slate-400 font-bold uppercase tracking-widest text-center">Frequency of background draft sync</p>
                </div>
              )}

              <div className="space-y-3 pt-6 border-t border-slate-50">
                 <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Handout Branding</label>
                 <input value={settings.authorName} onChange={e => updateSettingsField('authorName', e.target.value)} className="w-full p-4 bg-slate-50 rounded-2xl font-bold text-xs outline-none border border-slate-100 focus:bg-white" placeholder="Academy Name" />
              </div>
            </div>
            <button onClick={() => setShowSettings(false)} className="w-full py-5 bg-[#0f172a] text-white rounded-[2rem] text-[10px] font-black uppercase shadow-2xl mt-10">Close Settings</button>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden no-print">
        {/* DASHBOARD */}
        {viewMode === ViewMode.DASHBOARD && (
          <main className="flex-1 overflow-y-auto p-12 bg-[#f8fafc]">
            <div className="max-w-[1600px] mx-auto">
              
              {/* IMPORT NOTIFICATION */}
              {importStatus && (
                <div className="mb-6 flex flex-col gap-2 bg-white px-8 py-5 rounded-[2rem] shadow-2xl border-l-8 border-green-500 animate-in slide-in-from-top-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black uppercase text-green-600">Import Complete: {importStatus.success} items added</span>
                    <button onClick={() => setImportStatus(null)} className="text-slate-400">✕</button>
                  </div>
                  {importStatus.errors.length > 0 && (
                    <div className="max-h-24 overflow-y-auto mt-2">
                       {importStatus.errors.map((err, i) => (
                         <div key={i} className="text-[9px] font-bold text-rose-400 uppercase tracking-tight">⚠️ {err}</div>
                       ))}
                    </div>
                  )}
                </div>
              )}

              {/* SELECTION TOOLBAR */}
              {selectedIds.length > 0 && (
                <div className="mb-6 flex items-center justify-between bg-white px-8 py-4 rounded-3xl shadow-xl border-2 border-blue-500 animate-in slide-in-from-top-4 sticky top-0 z-50">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-black uppercase text-blue-600">{selectedIds.length} Selected</span>
                    <button onClick={toggleSelectAll} className="text-[10px] font-bold uppercase text-slate-400 hover:text-slate-600">Select All</button>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={handlePrint} className="px-6 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg">Print Selection</button>
                    <button onClick={handleExportHTML} className="px-6 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg">Export Book</button>
                    <button onClick={() => setSelectedIds([])} className="px-6 py-2 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-black uppercase">Cancel</button>
                  </div>
                </div>
              )}

              <div className="mb-12 flex gap-6 items-center bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100">
                <input type="text" placeholder="Search activities..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="flex-1 pl-14 pr-6 py-4 bg-slate-50 rounded-2xl font-bold text-slate-700 outline-none" />
                
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => csvInputRef.current?.click()} className="px-6 py-4 bg-[#0f172a] text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg hover:scale-105 active:scale-95 transition-all">Bulk Import CSV</button>
                  <button onClick={downloadTemplate} className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center text-lg hover:bg-slate-200 transition-all" title="Download Template">📄</button>
                </div>

                <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-8 py-4 bg-slate-50 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] text-slate-500 outline-none">
                  <option value="All">All Categories</option>
                  {['Animation', 'Game', 'Story', 'Interactive'].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-8">
                {filteredActivities.map(activity => (
                  <div key={activity.activity_id} className={`group bg-white rounded-[2.5rem] shadow-sm hover:shadow-2xl transition-all border-2 overflow-hidden flex flex-col relative ${selectedIds.includes(activity.activity_id) ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-slate-100'}`}>
                    
                    <button onClick={() => toggleSelection(activity.activity_id)} className={`absolute top-4 right-4 z-50 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${selectedIds.includes(activity.activity_id) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white/50 backdrop-blur border-white opacity-0 group-hover:opacity-100'}`}>
                      {selectedIds.includes(activity.activity_id) && <span className="text-[10px]">✓</span>}
                    </button>

                    <div className="aspect-[1.6] bg-slate-100 relative overflow-hidden" onClick={() => toggleSelection(activity.activity_id)}>
                       <img src={activity.custom_images?.preview_end || `https://picsum.photos/seed/${activity.image_folder}/400/225`} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt="" />
                       <div className="absolute inset-0 bg-[#0f172a]/70 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3 backdrop-blur-[2px]">
                          <button onClick={(e) => { e.stopPropagation(); setSelectedActivityId(activity.activity_id); setViewMode(ViewMode.EDITOR); }} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-sm shadow-lg hover:scale-110 active:scale-95 transition-all" title="Edit">✏️</button>
                          <button onClick={(e) => { e.stopPropagation(); setSelectedActivityId(activity.activity_id); setViewMode(ViewMode.PREVIEW); }} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-sm shadow-lg hover:scale-110 active:scale-95 transition-all" title="Preview">👁️</button>
                          <button onClick={(e) => { e.stopPropagation(); cloneActivity(activity.activity_id); }} className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center text-sm shadow-lg hover:scale-110 active:scale-95 transition-all" title="Clone">👯</button>
                          <button onClick={(e) => { e.stopPropagation(); deleteActivity(activity.activity_id); }} className="w-10 h-10 bg-rose-500 text-white rounded-xl flex items-center justify-center text-sm shadow-lg hover:scale-110 active:scale-95 transition-all" title="Delete">🗑️</button>
                       </div>
                       <div className="absolute top-4 left-4"><span className="px-4 py-1.5 bg-white/90 backdrop-blur rounded-full text-[9px] font-black text-slate-800">ACT-{activity.activity_id}</span></div>
                    </div>
                    <div className="p-7">
                       <h3 className="font-black text-[#0f172a] text-sm uppercase truncate mb-1">{activity.activity_title}</h3>
                       <div className="flex justify-between items-center">
                          <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest">{activity.category}</span>
                          <span className="text-[8px] font-bold text-slate-300 uppercase">{activity.difficulty}</span>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}

        {/* EDITOR */}
        {viewMode === ViewMode.EDITOR && selectedActivity && (
          <div className="flex-1 flex overflow-hidden bg-slate-100">
             <div className="w-[450px] bg-white border-r border-slate-200 flex flex-col shadow-2xl z-20 overflow-hidden">
                <div className="bg-[#0f172a] px-8 py-6 flex flex-col text-white shrink-0">
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex flex-col">
                      <h2 className="text-lg font-black uppercase tracking-tighter leading-none mb-1">Pro Editor</h2>
                      <div className="flex items-center gap-1">
                        <button onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 disabled:opacity-20 transition-all text-[10px]">↩️</button>
                        <button onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Y)" className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 disabled:opacity-20 transition-all text-[10px]">↪️</button>
                        <span className="text-[7px] font-black text-slate-500 ml-2 uppercase tracking-widest">{past.length} History Points</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <button onClick={() => { setViewMode(ViewMode.DASHBOARD); setSelectedActivityId(null); performSave(true); }} className="px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase shadow-lg hover:bg-blue-700 transition-colors">Finish & Save</button>
                      <div className="flex items-center gap-2">
                         {isSaving ? (
                            <span className="text-[7px] font-bold text-blue-400 uppercase animate-pulse">Saving sync...</span>
                         ) : lastSaved ? (
                            <span className="text-[7px] font-bold text-slate-500 uppercase">Auto-saved at {lastSaved}</span>
                         ) : (
                            <span className="text-[7px] font-bold text-slate-600 uppercase">Sync active</span>
                         )}
                         <div className={`w-1.5 h-1.5 rounded-full ${isSaving ? 'bg-blue-400' : 'bg-green-500'}`}></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex bg-slate-50 border-b border-slate-200 shrink-0">
                   <button onClick={() => setActiveEditorTab('text')} className={`flex-1 py-5 text-[10px] font-black uppercase tracking-[0.2em] transition-all ${activeEditorTab === 'text' ? 'bg-white text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 hover:text-slate-600'}`}>Content Flow</button>
                   <button onClick={() => setActiveEditorTab('images')} className={`flex-1 py-5 text-[10px] font-black uppercase tracking-[0.2em] transition-all ${activeEditorTab === 'images' ? 'bg-white text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 hover:text-slate-600'}`}>Asset Hub</button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar pb-32 bg-white">
                   {activeEditorTab === 'text' && (
                     <div className="space-y-10 animate-in fade-in slide-in-from-left-4 duration-500">
                        <section className="space-y-5">
                           <h3 className="text-[11px] font-black uppercase text-slate-300 border-b border-slate-50 pb-2 tracking-widest">Metadata</h3>
                           <div className="space-y-4">
                              <input value={selectedActivity.activity_title} onChange={e => updateActivityField('activity_title', e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-sm outline-none focus:bg-white" placeholder="Title" />
                              <div className="grid grid-cols-2 gap-4">
                                <select value={selectedActivity.difficulty} onChange={e => updateActivityField('difficulty', e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-[11px] uppercase">
                                    {['Beginner', 'Intermediate', 'Advanced'].map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                                <input value={selectedActivity.duration} onChange={e => updateActivityField('duration', e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-[11px]" placeholder="Duration" />
                              </div>
                           </div>
                        </section>

                        <section className="space-y-8">
                           <h3 className="text-[11px] font-black uppercase text-slate-300 border-b border-slate-50 pb-2 tracking-widest">Instructions</h3>
                           {[1, 2, 3, 5].map(n => (
                             <div key={n} className="bg-slate-50/50 p-5 rounded-3xl border border-slate-100 space-y-4">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-lg uppercase">Step {n}</span>
                                  <input value={(selectedActivity as any)[`step${n}_title`]} onChange={e => updateActivityField(`step${n}_title` as any, e.target.value)} className="bg-transparent font-black text-[11px] outline-none uppercase tracking-tight text-right text-slate-800" placeholder="Header..." />
                                </div>
                                <textarea value={(selectedActivity as any)[`step${n}_text`]} onChange={e => updateActivityField(`step${n}_text` as any, e.target.value)} className="w-full p-4 bg-white border border-slate-100 rounded-2xl text-[11px] font-bold outline-none min-h-[80px]" placeholder="Details..." />
                             </div>
                           ))}
                        </section>

                        <section className="bg-indigo-50/40 p-6 rounded-[2.5rem] border border-indigo-100 space-y-6">
                           <h3 className="text-[11px] font-black uppercase text-indigo-400 tracking-widest text-center">Step 4 Logic Context</h3>
                           <textarea value={selectedActivity.step4_text} onChange={e => updateActivityField('step4_text', e.target.value)} className="w-full p-5 bg-white border border-indigo-100 rounded-2xl font-bold text-[11px] outline-none min-h-[100px] mb-4" placeholder="Main logic text..." />
                           
                           <div className="space-y-4">
                              <label className="block text-[8px] font-black text-slate-400 uppercase pl-1 text-center">Block Captions (1-6)</label>
                              <div className="grid grid-cols-1 gap-3">
                                {Array.from({ length: selectedActivity.step4_image_count }).map((_, i) => (
                                  <textarea 
                                    key={i}
                                    value={selectedActivity.custom_images?.step4_entries?.[i]?.caption || ""} 
                                    onChange={e => {
                                      const entries = [...(selectedActivity.custom_images?.step4_entries || [])];
                                      while (entries.length <= i) entries.push({ image: "", caption: "" });
                                      entries[i] = { ...entries[i], caption: e.target.value };
                                      updateActivityField('custom_images', { ...selectedActivity.custom_images, step4_entries: entries });
                                    }}
                                    className="w-full p-3.5 bg-white border border-indigo-50 rounded-xl text-[10px] font-bold outline-none shadow-sm focus:ring-4 ring-indigo-500/10 min-h-[60px] resize-none" 
                                    placeholder={`Logic block #${i+1} caption...`} 
                                  />
                                ))}
                              </div>
                           </div>
                        </section>
                     </div>
                   )}

                   {activeEditorTab === 'images' && (
                     <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                        <section className="bg-slate-900 rounded-[2.5rem] p-7 text-white space-y-5 shadow-2xl">
                           <h3 className="text-[11px] font-black uppercase tracking-widest">Asset Management</h3>
                           <div className="grid grid-cols-2 gap-3">
                              <button onClick={handlePrint} className="py-3.5 bg-blue-600 hover:bg-blue-500 rounded-2xl text-[10px] font-black uppercase flex flex-col items-center gap-1 shadow-lg">
                                 <span>🖨️</span> Print PDF
                              </button>
                              <button onClick={resetActivityVisuals} className="py-3.5 bg-white/10 hover:bg-rose-500/20 rounded-2xl text-[10px] font-black uppercase flex flex-col items-center gap-1">
                                 <span>🧹</span> Clear All
                              </button>
                           </div>
                           <p className="text-[7px] text-center text-slate-500 font-bold uppercase tracking-widest">Reset Visuals can be undone via Ctrl+Z</p>
                        </section>

                        <div className="grid grid-cols-2 gap-6">
                           <SnippingSlot target="preview_start" label="Start State" currentImg={selectedActivity.custom_images?.preview_start} />
                           <SnippingSlot target="preview_end" label="Goal State" currentImg={selectedActivity.custom_images?.preview_end} />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                           {[1, 2, 3, 5].map(n => <SnippingSlot key={n} target={`step${n}`} label={`Step ${n}`} currentImg={(selectedActivity.custom_images as any)?.[`step${n}`]} />)}
                        </div>

                        <div className="bg-indigo-50/40 p-7 rounded-[3rem] border border-indigo-100 space-y-6">
                           <div className="flex items-center justify-between">
                              <h3 className="text-[11px] font-black uppercase text-indigo-400 tracking-widest">Logic Blocks</h3>
                              <select value={selectedActivity.step4_image_count} onChange={e => updateActivityField('step4_image_count', Number(e.target.value))} className="bg-white border-indigo-100 rounded-lg text-[10px] font-black px-2 py-1">
                                {[2,3,4,5,6].map(v => <option key={v} value={v}>{v} blocks</option>)}
                              </select>
                           </div>
                           <div className="grid grid-cols-2 gap-4">
                              {Array.from({ length: selectedActivity.step4_image_count }).map((_, i) => (
                                <SnippingSlot key={i} target="step4_entries" entryIdx={i} label={`Block ${i+1}`} currentImg={selectedActivity.custom_images?.step4_entries?.[i]?.image} />
                              ))}
                           </div>
                        </div>
                     </div>
                   )}
                </div>
             </div>

             <div className="flex-1 bg-[#e2e8f0] p-12 overflow-auto flex flex-col items-center">
                <div className="w-full max-w-[1200px] flex justify-center items-start gap-1">
                   <div className="relative">
                      <div className="absolute -top-10 left-0 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">PAGE L: ACTIVE</div>
                      <div className="shadow-[0_60px_100px_-30px_rgba(0,0,0,0.3)] bg-white overflow-hidden border border-slate-300 origin-top-left" style={{ transform: 'scale(0.5)', width: '210mm', height: '297mm', marginBottom: '-148.5mm', marginRight: '-105mm' }}>
                         <ActivityCard activity={selectedActivity} settings={settings} />
                      </div>
                   </div>

                   {nextActivity && (
                     <div className="relative group cursor-pointer" onClick={() => setSelectedActivityId(nextActivity.activity_id)}>
                        <div className="absolute -top-10 left-0 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">PAGE R: NEXT</div>
                        <div className="shadow-[0_60px_100px_-30px_rgba(0,0,0,0.2)] bg-white overflow-hidden border border-slate-300 origin-top-left" style={{ transform: 'scale(0.5)', width: '210mm', height: '297mm', marginBottom: '-148.5mm', marginRight: '-105mm' }}>
                           <div className="opacity-60 group-hover:opacity-100 transition-opacity"><ActivityCard activity={nextActivity} settings={settings} /></div>
                        </div>
                     </div>
                   )}
                </div>
                <div className="mt-8 flex gap-8 items-center bg-white/50 backdrop-blur-md px-8 py-3 rounded-full border border-white/50 shadow-sm">
                   <span className="text-[10px] font-black uppercase text-slate-600 tracking-widest">Live Document Preview</span>
                   <div className="flex gap-2">
                      <button disabled={selectedActivityIndex === 0} onClick={() => setSelectedActivityId(filteredActivities[selectedActivityIndex - 1].activity_id)} className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-slate-50 border border-slate-100 disabled:opacity-30">←</button>
                      <button disabled={!nextActivity} onClick={() => setSelectedActivityId(nextActivity!.activity_id)} className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center hover:bg-slate-50 border border-slate-100 disabled:opacity-30">→</button>
                   </div>
                </div>
             </div>
          </div>
        )}

        {/* PREVIEW */}
        {viewMode === ViewMode.PREVIEW && selectedActivity && (
          <main className="flex-1 bg-[#f8fafc] p-12 overflow-y-auto flex flex-col items-center">
             <div className="mb-10 w-full max-w-[1000px] flex justify-between items-center bg-white p-6 rounded-[3rem] shadow-2xl border border-slate-100 shrink-0">
                <button onClick={() => { setViewMode(ViewMode.DASHBOARD); setSelectedActivityId(null); performSave(true); }} className="px-8 py-4 bg-slate-100 rounded-[2rem] text-[11px] font-black uppercase transition-all hover:bg-slate-200">← Library</button>
                <div className="flex gap-4">
                  <button onClick={() => setViewMode(ViewMode.EDITOR)} className="px-8 py-4 bg-blue-50 text-blue-600 border border-blue-100 rounded-[2rem] text-[11px] font-black uppercase hover:bg-blue-100 transition-all">✏️ Edit Mode</button>
                  <button onClick={handlePrint} className="px-12 py-4 bg-[#0f172a] text-white rounded-[2rem] text-[11px] font-black uppercase shadow-2xl hover:scale-105 active:scale-95 transition-all">🖨️ Final Print</button>
                </div>
             </div>
             <div className="shadow-[0_100px_200px_-50px_rgba(0,0,0,0.3)] h-fit shrink-0 bg-white border border-slate-200">
                <ActivityCard activity={selectedActivity} settings={settings} />
             </div>
          </main>
        )}
      </div>
    </div>
  );
};

export default App;