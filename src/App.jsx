import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, Trash2, Play, History, 
  Move, Thermometer, Wind, Zap, 
  RefreshCw, LayoutGrid, CheckCircle2,
  Sparkles, MousePointer2, XCircle,
  FileText, Clock, AlertTriangle
} from 'lucide-react';

const App = () => {
  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [logs, setLogs] = useState([]);
  
  const [settings, setSettings] = useState({
    width: 4200,
    height: 2400,
    gap: 80,
    heatingSec: 320,
    temperingSec: 60,
    coolingSec: 150
  });

  const [pyramid, setPyramid] = useState([
    { id: '1', w: 1200, h: 800, total: 20, done: 0, broken: 0 },
    { id: '2', w: 600, h: 400, total: 40, done: 0, broken: 0 },
    { id: '3', w: 2000, h: 1000, total: 10, done: 0, broken: 0 }
  ]);

  const [currentLayout, setCurrentLayout] = useState([]);
  const [history, setHistory] = useState([]);
  const [draggedInstance, setDraggedInstance] = useState(null);

  // Функция логирования
  const addLog = (message, type = 'info') => {
    const newLog = {
      id: Date.now(),
      time: new Date().toLocaleTimeString(),
      msg: message,
      type: type
    };
    setLogs(prev => [newLog, ...prev].slice(0, 50));
  };

  const getArea = (w, h) => (w * h / 1000000);

  const isOverlapping = (rect1, rect2, gap) => {
    return !(rect1.x + rect1.w + gap <= rect2.x ||
             rect1.x >= rect2.x + rect2.w + gap ||
             rect1.y + rect1.h + gap <= rect2.y ||
             rect1.y >= rect2.y + rect2.h + gap);
  };

  const findBestPosition = (newW, newH) => {
    const gap = settings.gap;
    const fW = settings.width;
    const fH = settings.height;

    if (currentLayout.length > 0) {
      const firstItem = currentLayout[0];
      if ((firstItem.h > firstItem.w) !== (newH > newW)) [newW, newH] = [newH, newW];
    }

    for (let y = gap; y <= fH - newH - gap; y += 50) {
      for (let x = gap; x <= fW - newW - gap; x += 50) {
        const testRect = { x, y, w: newW, h: newH };
        if (!currentLayout.some(it => isOverlapping(testRect, it, gap))) return { x, y, w: newW, h: newH };
      }
    }
    return null;
  };

  const addItemToLayout = (glass) => {
    const onTable = currentLayout.filter(it => it.originalId === glass.id).length;
    const remaining = glass.total - glass.done - glass.broken - onTable;
    if (remaining <= 0) return;

    const pos = findBestPosition(glass.w, glass.h);
    if (!pos) {
      addLog(`Нет места для стекла ${glass.w}x${glass.h}`, 'warn');
      return;
    }

    const newItem = { 
      ...glass, 
      instanceId: Math.random().toString(36).substr(2, 5),
      x: pos.x, y: pos.y, w: pos.w, h: pos.h,
      originalId: glass.id
    };
    setCurrentLayout([...currentLayout, newItem]);
    addLog(`Загружено стекло ${glass.w}x${glass.h} на стол`);
  };

  const autoFill = () => {
    let tempLayout = [...currentLayout];
    let addedCount = 0;
    let changed = true;

    while (changed) {
      changed = false;
      for (let g of pyramid) {
        const onTable = tempLayout.filter(it => it.originalId === g.id).length;
        const remaining = g.total - g.done - g.broken - onTable;
        
        if (remaining > 0) {
          const gap = settings.gap;
          let tw = g.w, th = g.h;
          if (tempLayout.length > 0 && (tempLayout[0].h > tempLayout[0].w) !== (th > tw)) [tw, th] = [th, tw];

          let bestPos = null;
          for (let y = gap; y <= settings.height - th - gap && !bestPos; y += 60) {
            for (let x = gap; x <= settings.width - tw - gap && !bestPos; x += 60) {
              const testRect = { x, y, w: tw, h: th };
              if (!tempLayout.some(it => isOverlapping(testRect, it, gap))) bestPos = { x, y, w: tw, h: th };
            }
          }

          if (bestPos) {
            tempLayout.push({ ...g, instanceId: Math.random().toString(36).substr(2, 5), ...bestPos, originalId: g.id });
            addedCount++;
            changed = true;
            break; 
          }
        }
      }
    }
    setCurrentLayout(tempLayout);
    if (addedCount > 0) addLog(`Автозагрузка: добавлено ${addedCount} изд.`);
  };

  const startApproach = () => {
    if (currentLayout.length === 0) return;
    const newEntry = {
      id: history.length + 1,
      time: new Date().toLocaleTimeString(),
      items: currentLayout.map(it => ({ ...it, isBroken: false })),
    };
    setHistory([newEntry, ...history]);
    setPyramid(pyramid.map(g => {
      const used = currentLayout.filter(item => item.originalId === g.id).length;
      return { ...g, done: g.done + used };
    }));
    addLog(`Цикл #${newEntry.id} запущен (${currentLayout.length} изд.)`, 'success');
    setCurrentLayout([]);
  };

  const toggleBroken = (historyId, instanceId) => {
    setHistory(prev => prev.map(h => {
      if (h.id === historyId) {
        const updatedItems = h.items.map(it => {
          if (it.instanceId === instanceId) {
            const newState = !it.isBroken;
            // Обновляем пирамиду
            setPyramid(pyr => pyr.map(p => {
              if (p.id === it.originalId) {
                return {
                  ...p,
                  broken: newState ? p.broken + 1 : Math.max(0, p.broken - 1),
                  done: newState ? Math.max(0, p.done - 1) : p.done + 1
                };
              }
              return p;
            }));
            addLog(`Стекло ${it.w}x${it.h} из цикла #${historyId} помечено как ${newState ? 'БРАК' : 'ГОДНО'}`, newState ? 'error' : 'info');
            return { ...it, isBroken: newState };
          }
          return it;
        });
        return { ...h, items: updatedItems };
      }
      return h;
    }));
  };

  const updateSetting = (key, val, label) => {
    const oldVal = settings[key];
    setSettings(prev => ({ ...prev, [key]: val }));
    addLog(`Изменено ${label}: ${oldVal}с -> ${val}с`);
  };

  const globalStats = useMemo(() => {
    let totalPlanArea = pyramid.reduce((acc, p) => acc + (getArea(p.w, p.h) * p.total), 0);
    const usedArea = currentLayout.reduce((acc, i) => acc + (i.w * i.h), 0);
    const efficiency = Math.round((usedArea / (settings.width * settings.height)) * 100);
    
    const remainingCount = pyramid.reduce((acc, g) => {
        const onTable = currentLayout.filter(it => it.originalId === g.id).length;
        return acc + (g.total - g.done - g.broken - onTable);
    }, 0);
    const cycleTime = settings.heatingSec + settings.temperingSec + settings.coolingSec;
    const estCycles = Math.ceil(remainingCount / 6) || 0;
    const totalSec = estCycles * cycleTime;
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);

    return {
      planArea: totalPlanArea.toFixed(2),
      efficiency,
      timeLeft: h > 0 ? `${h}ч ${m}м` : `${m}м`
    };
  }, [pyramid, currentLayout, settings]);

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 overflow-hidden select-none font-sans">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 p-4 flex flex-wrap justify-between items-center shrink-0 shadow-xl z-30 gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-500/20"><Zap size={20}/></div>
          <h1 className="text-md font-black uppercase tracking-tighter">
            Контроль стекол в печке <span className="text-indigo-400 text-[10px] ml-1">by Karim operator</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4 md:gap-6">
          <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
            <TimeInput label="Время нагрева" icon={<Thermometer size={12}/>} val={settings.heatingSec} onChange={v => updateSetting('heatingSec', v, 'время нагрева')} />
            <TimeInput label="Время закалки" icon={<Move size={12}/>} val={settings.temperingSec} onChange={v => updateSetting('temperingSec', v, 'время закалки')} />
            <TimeInput label="Время охлаждения" icon={<Wind size={12}/>} val={settings.coolingSec} onChange={v => updateSetting('coolingSec', v, 'время охлаждения')} />
          </div>
          
          <div className="hidden sm:flex gap-8 border-l border-slate-800 pl-6">
            <Stat label="Общая площадь (м²)" val={globalStats.planArea} color="text-indigo-400" />
            <Stat label="Ост. время работы" val={globalStats.timeLeft} color="text-emerald-400" />
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
        {/* Left: Storage */}
        <aside className="w-full lg:w-72 bg-slate-900/50 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col h-[30%] lg:h-full">
          <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><LayoutGrid size={14}/> Пирамида</h3>
            <button onClick={() => setPyramid([...pyramid, { id: Date.now().toString(), w: 1000, h: 1000, total: 1, done: 0, broken: 0 }])} className="text-indigo-400 p-1 hover:bg-indigo-500/10 rounded-md transition-colors"><Plus size={18}/></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
            {pyramid.map(g => {
              const onTable = currentLayout.filter(it => it.originalId === g.id).length;
              const remaining = g.total - g.done - g.broken - onTable;
              const isFinished = remaining <= 0;
              
              return (
                <div 
                  key={g.id} 
                  onClick={() => !isFinished && addItemToLayout(g)}
                  className={`group relative bg-slate-800/40 border transition-all rounded-xl p-3 ${isFinished ? 'opacity-40 border-slate-800' : 'hover:border-indigo-500 border-slate-700/50 hover:bg-slate-800/60 cursor-pointer shadow-sm'}`}
                >
                  {isFinished && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/40 rounded-xl">
                       <span className="bg-slate-900 text-slate-500 border border-slate-700 px-3 py-1 rounded-full text-[10px] font-black uppercase">Закончилось</span>
                    </div>
                  )}

                  <div className="flex justify-between items-start mb-2">
                     <div className="flex flex-col">
                        <div className="flex items-center gap-1 font-mono text-sm font-bold text-indigo-300">
                          <input onClick={e => e.stopPropagation()} type="number" value={g.w} onChange={e => setPyramid(pyramid.map(p => p.id === g.id ? {...p, w: parseInt(e.target.value)||0} : p))} className="w-12 bg-transparent outline-none focus:text-white" disabled={isFinished} />
                          <span className="text-slate-600">×</span>
                          <input onClick={e => e.stopPropagation()} type="number" value={g.h} onChange={e => setPyramid(pyramid.map(p => p.id === g.id ? {...p, h: parseInt(e.target.value)||0} : p))} className="w-12 bg-transparent outline-none focus:text-white" disabled={isFinished} />
                        </div>
                        <span className="text-[9px] text-slate-500 font-bold uppercase mt-1">S = {getArea(g.w, g.h).toFixed(2)} м²</span>
                     </div>
                     <button onClick={(e) => { e.stopPropagation(); setPyramid(pyramid.filter(p => p.id !== g.id)); }} className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14}/></button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[9px] font-black uppercase text-center mt-3">
                     <div className="bg-slate-900 rounded-lg p-2 border border-slate-800">
                        <span className="block text-slate-500 mb-0.5">План</span>
                        <input onClick={e => e.stopPropagation()} type="number" value={g.total} onChange={e => setPyramid(pyramid.map(p => p.id === g.id ? {...p, total: parseInt(e.target.value)||0} : p))} className="w-full bg-transparent text-center outline-none text-slate-200" disabled={isFinished} />
                     </div>
                     <div className={`rounded-lg p-2 border ${remaining > 0 ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-slate-900 border-slate-800 opacity-50'}`}>
                        <span className="block text-indigo-500 mb-0.5">Остаток</span>
                        <span className="text-indigo-300 text-xs font-bold">{Math.max(0, remaining)}</span>
                     </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center: Table */}
        <main className="flex-1 flex flex-col p-4 md:p-6 bg-slate-950 relative overflow-hidden">
          <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
            <div className="flex items-center gap-4">
              <h2 className="text-xl font-black uppercase tracking-tight">Рабочая зона</h2>
              <div className="hidden sm:block bg-slate-900 border border-slate-800 px-4 py-1.5 rounded-full text-[10px] font-bold">
                Эффективность: <span className="text-indigo-400">{globalStats.efficiency}%</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={autoFill} className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 md:px-6 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/20">
                <Sparkles size={14}/> АВТОЗАГРУЗКА
              </button>
              <button onClick={startApproach} disabled={currentLayout.length === 0} className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-20 text-white px-6 md:px-8 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-lg shadow-emerald-900/20">
                <Play size={14} fill="currentColor"/> ПУСК
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-900/20 rounded-2xl lg:rounded-[40px] border border-slate-800/50 flex items-center justify-center p-2 md:p-8 relative overflow-hidden">
             <div 
               className="relative bg-slate-950 border-2 md:border-4 border-slate-800 rounded-lg shadow-[0_0_60px_rgba(0,0,0,0.5)] overflow-hidden"
               style={{ width: '100%', maxWidth: '900px', aspectRatio: `${settings.width} / ${settings.height}` }}
               onMouseUp={() => setDraggedInstance(null)}
               onMouseMove={(e) => {
                 if (!draggedInstance) return;
                 const rect = e.currentTarget.getBoundingClientRect();
                 const x = Math.round(((e.clientX - rect.left) / rect.width) * settings.width);
                 const y = Math.round(((e.clientY - rect.top) / rect.height) * settings.height);
                 setCurrentLayout(currentLayout.map(item => item.instanceId === draggedInstance ? { ...item, x: x - item.w/2, y: y - item.h/2 } : item));
               }}
             >
                {currentLayout.map(it => (
                  <div 
                    key={it.instanceId}
                    onMouseDown={(e) => { e.stopPropagation(); setDraggedInstance(it.instanceId); }}
                    onTouchStart={(e) => { e.stopPropagation(); setDraggedInstance(it.instanceId); }}
                    className={`absolute border-2 flex flex-col items-center justify-center group cursor-move transition-shadow ${draggedInstance === it.instanceId ? 'z-50 border-indigo-400 bg-indigo-500/40 shadow-2xl' : 'z-10 border-indigo-500/30 bg-indigo-500/10 hover:border-indigo-400'}`}
                    style={{ left: `${(it.x / settings.width) * 100}%`, top: `${(it.y / settings.height) * 100}%`, width: `${(it.w / settings.width) * 100}%`, height: `${(it.h / settings.height) * 100}%` }}
                  >
                    <div className="text-center pointer-events-none">
                      <p className="text-[8px] md:text-[10px] font-black text-white drop-shadow-md">{it.w}</p>
                      <p className="text-[8px] md:text-[10px] font-black text-white drop-shadow-md">{it.h}</p>
                    </div>
                    <div className="absolute -top-8 left-0 flex gap-1.5 opacity-0 group-hover:opacity-100 bg-slate-900 p-1 rounded-lg border border-slate-700 shadow-xl z-50 transition-opacity">
                       <button onClick={(e) => {e.stopPropagation(); setCurrentLayout(currentLayout.map(p => p.instanceId === it.instanceId ? {...p, w: p.h, h: p.w} : p))}} className="p-1 hover:text-indigo-400"><RefreshCw size={12}/></button>
                       <button onClick={(e) => {e.stopPropagation(); setCurrentLayout(currentLayout.filter(p => p.instanceId !== it.instanceId))}} className="p-1 hover:text-red-400"><Trash2 size={12}/></button>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        </main>

        {/* Right: History and Logs */}
        <aside className="w-full lg:w-80 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col h-[30%] lg:h-full shadow-2xl">
          {/* History Section */}
          <div className="flex-1 flex flex-col min-h-0 border-b border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
               <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2"><History size={14}/> История</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {history.map(h => (
                <div key={h.id} className={`bg-slate-800/30 border border-slate-800 rounded-2xl transition-all ${selectedHistoryId === h.id ? 'ring-1 ring-indigo-500 bg-slate-800/60' : ''}`}>
                   <div className="p-4 cursor-pointer" onClick={() => setSelectedHistoryId(selectedHistoryId === h.id ? null : h.id)}>
                      <div className="flex justify-between items-center text-[10px] font-black text-slate-500 mb-2">
                        <span>ЦИКЛ #{h.id}</span>
                        <span>{h.time}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-300 text-sm">{h.items.length} изделий</span>
                        {h.items.some(it => it.isBroken) && <AlertTriangle size={14} className="text-red-500"/>}
                      </div>
                   </div>

                   {selectedHistoryId === h.id && (
                     <div className="px-4 pb-4 pt-2 border-t border-slate-800 bg-slate-950/40 rounded-b-2xl">
                        <div className="aspect-[42/24] w-full bg-slate-900 relative border border-slate-700 rounded-lg overflow-hidden mb-3">
                           {h.items.map(it => (
                             <div 
                               key={it.instanceId}
                               onClick={() => toggleBroken(h.id, it.instanceId)}
                               className={`absolute border transition-all flex items-center justify-center cursor-pointer group/item
                                 ${it.isBroken ? 'bg-red-600/60 border-red-500 z-20 shadow-[0_0_10px_rgba(239,68,68,0.3)]' : 'bg-indigo-500/10 border-indigo-500/30 hover:bg-indigo-500/40'}
                               `}
                               style={{ left: `${(it.x / settings.width) * 100}%`, top: `${(it.y / settings.height) * 100}%`, width: `${(it.w / settings.width) * 100}%`, height: `${(it.h / settings.height) * 100}%` }}
                             >
                                {it.isBroken ? <XCircle size={10} className="text-white"/> : <span className="text-[6px] text-indigo-400 opacity-0 group-hover/item:opacity-100">БРАК?</span>}
                             </div>
                           ))}
                        </div>
                     </div>
                   )}
                </div>
              ))}
            </div>
          </div>

          {/* Logs Section */}
          <div className="h-48 flex flex-col min-h-0 bg-slate-950/80">
            <div className="p-3 border-b border-slate-800 flex items-center gap-2 bg-slate-900/50">
              <FileText size={12} className="text-indigo-400"/>
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Журнал</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3 font-mono text-[9px] space-y-1 custom-scrollbar">
              {logs.map(log => (
                <div key={log.id} className="flex gap-2 border-b border-slate-900/50 pb-1">
                   <span className="text-slate-600 shrink-0">[{log.time}]</span>
                   <span className={
                     log.type === 'error' ? 'text-red-400' : 
                     log.type === 'warn' ? 'text-orange-400' :
                     log.type === 'success' ? 'text-emerald-400' : 'text-slate-300'
                   }>{log.msg}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <footer className="hidden sm:flex bg-indigo-600 px-6 py-1.5 text-[10px] font-black uppercase items-center justify-between shadow-2xl">
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-1.5"><MousePointer2 size={12}/> Клик по пирамиде добавляет стекло</span>
          <span className="opacity-40">|</span>
          <span className="flex items-center gap-1.5"><Clock size={12}/> Автозагрузка рассчитывает оптимальную схему</span>
        </div>
        <div className="text-indigo-100 italic">События фиксируются в реальном времени</div>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #334155; }
      `}} />
    </div>
  );
};

const Stat = ({ label, val, color }) => (
  <div className="flex flex-col items-end">
    <span className="text-[8px] text-slate-500 uppercase font-black tracking-widest mb-1">{label}</span>
    <span className={`text-sm font-black leading-none ${color}`}>{val}</span>
  </div>
);

const TimeInput = ({ label, icon, val, onChange }) => (
  <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 hover:border-indigo-500/50 group transition-colors">
    <div className="text-slate-500 group-hover:text-indigo-400">{icon}</div>
    <div className="flex flex-col">
       <span className="text-[7px] text-slate-600 font-bold uppercase leading-none mb-1">{label}</span>
       <div className="flex items-center font-black text-[11px] text-slate-200">
         <input type="number" value={val} onChange={e => onChange(parseInt(e.target.value) || 0)} className="bg-transparent outline-none w-10 focus:text-indigo-400" />
         <span className="text-[8px] text-slate-700 ml-1 font-bold">С</span>
       </div>
    </div>
  </div>
);

export default App;