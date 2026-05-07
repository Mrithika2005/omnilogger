import { useState, useEffect, useMemo } from 'react';
import { 
  Terminal, 
  Shield, 
  Activity, 
  Server, 
  Database, 
  Globe, 
  Eye, 
  Cpu, 
  AlertCircle, 
  Info, 
  AlertTriangle, 
  Trash2,
  Filter,
  Play,
  Code
} from 'lucide-react';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  Timestamp, 
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { db } from './lib/firebase';
import { cn } from './lib/utils';
import { format } from 'date-fns';
import { LogLayer, LogLevel, omnilog } from './omnilog/core';
import { mockService } from './services/mockService';

// Initialize the logger for the dashboard itself to showcase it
omnilog.init('omnilog-dashboard');

const layerIcons: Record<string, any> = {
  [LogLayer.PRESENTATION]: Globe,
  [LogLayer.WEB_API]: Server,
  [LogLayer.APPLICATION]: Cpu,
  [LogLayer.DOMAIN]: Activity,
  [LogLayer.PERSISTENCE]: Database,
  [LogLayer.INFRA]: Shield,
  [LogLayer.SECURITY]: Shield,
  [LogLayer.OBSERVABILITY]: Eye,
  [LogLayer.UNKNOWN]: AlertCircle
};

const levelStyles: Record<string, string> = {
  [LogLevel.DEBUG]: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
  [LogLevel.INFO]: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
  [LogLevel.WARN]: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
  [LogLevel.ERROR]: 'text-red-400 bg-red-400/10 border-red-400/20',
};

const levelIcons: Record<string, any> = {
  [LogLevel.DEBUG]: Code,
  [LogLevel.INFO]: Info,
  [LogLevel.WARN]: AlertTriangle,
  [LogLevel.ERROR]: AlertCircle,
};

export default function App() {
  const [logs, setLogs] = useState<any[]>([]);
  const [filterLayer, setFilterLayer] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<any>(null);

  useEffect(() => {
    const q = query(collection(db, 'logs'), orderBy('timestamp', 'desc'), limit(100));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newLogs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setLogs(newLogs);
    }, (error) => {
      console.error("Firestore Error:", error);
    });

    return () => unsubscribe();
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const matchLayer = filterLayer === 'all' || log.layer === filterLayer;
      const matchLevel = filterLevel === 'all' || log.level === filterLevel;
      const matchSearch = !search || 
        log.message.toLowerCase().includes(search.toLowerCase()) ||
        log.projectId.toLowerCase().includes(search.toLowerCase());
      return matchLayer && matchLevel && matchSearch;
    });
  }, [logs, filterLayer, filterLevel, search]);

  const simulateLog = (layer: LogLayer, level: LogLevel, message: string) => {
    omnilog.log(layer, level, message, { 
      simulated: true, 
      userAgent: navigator.userAgent,
      url: window.location.href 
    });
  };

  const simulateError = () => {
    try {
      throw new Error("Simulated system failure in infrastructure layer");
    } catch (err: any) {
      omnilog.log(LogLayer.INFRA, LogLevel.ERROR, err.message, { stack: err.stack });
    }
  };

  const triggerService = async () => {
    try {
      await mockService.fetchData('123-id');
      mockService.calculateBusinessRules(100);
    } catch (err) {
      // Logged by proxy
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-blue-500/30">
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Terminal className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Omnilog<span className="text-blue-500">.</span></h1>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium">Real-time Telemetry System</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-[#121212] rounded-full px-3 py-1.5 border border-white/5">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-xs font-medium text-zinc-400">System Online</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 flex flex-col lg:flex-row gap-8">
        <aside className="w-full lg:w-80 flex flex-col gap-6 shrink-0">
          <section className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-400 flex items-center gap-2">
              <Filter className="w-4 h-4" /> Controls
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-[11px] text-zinc-500 uppercase tracking-wider font-bold mb-2 block">Search Logs</label>
                <input 
                  type="text" 
                  placeholder="Query or Project ID..."
                  className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                   <label className="text-[11px] text-zinc-500 uppercase tracking-wider font-bold mb-2 block">Filter Layer</label>
                   <select 
                    className="w-full bg-[#121212] border border-white/10 rounded-lg px-3 py-1.5 text-xs focus:outline-none"
                    value={filterLayer}
                    onChange={(e) => setFilterLayer(e.target.value)}
                   >
                    <option value="all">All Layers</option>
                    {Object.values(LogLayer).map(layer => (
                      <option key={layer} value={layer}>{layer}</option>
                    ))}
                   </select>
                </div>
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 uppercase tracking-wider font-bold mb-2 block">Level</label>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setFilterLevel('all')} className={cn("px-2 py-1 rounded-md text-[10px] font-bold uppercase transition-all", filterLevel === 'all' ? "bg-white text-black" : "bg-[#121212] text-zinc-500")}>All</button>
                  {Object.values(LogLevel).map(level => (
                    <button key={level} onClick={() => setFilterLevel(level)} className={cn("px-2 py-1 rounded-md text-[10px] font-bold uppercase transition-all", filterLevel === level ? "bg-blue-600 text-white" : "bg-[#121212] text-zinc-500 outline-none")}>{level}</button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-400 flex items-center gap-2">
              <Play className="w-4 h-4" /> Tests
            </h2>
            <div className="grid grid-cols-1 gap-2">
              <button onClick={() => simulateLog(LogLayer.PRESENTATION, LogLevel.INFO, "Manual presentation log")} className="text-[11px] text-left p-2 rounded-lg bg-[#121212] hover:bg-[#181818] border border-white/5 text-zinc-400">UI Layer Log</button>
              <button onClick={triggerService} className="text-[11px] text-left p-2 rounded-lg bg-[#121212] hover:bg-[#181818] border border-white/5 text-zinc-400">Proxy Wrapper Test</button>
              <button onClick={simulateError} className="text-[11px] text-left p-2 rounded-lg bg-[#121212] hover:bg-red-500/5 border border-white/5 text-zinc-400">Infra Error Sim</button>
              <button onClick={() => console.log("Console Monkey Patch Test")} className="text-[11px] text-left p-2 rounded-lg bg-[#121212] hover:bg-[#181818] border border-white/5 text-zinc-400">Console Test</button>
            </div>
          </section>

          <section className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-400 flex items-center gap-2">
              <Code className="w-4 h-4" /> Integration Lab
            </h2>
            <div className="space-y-3">
              <div className="bg-[#121212] border border-blue-500/20 rounded-lg overflow-hidden">
                <div className="px-3 py-1.5 bg-blue-500/10 flex items-center justify-between">
                  <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">Universal REST API</span>
                </div>
                <div className="p-3">
                  <pre className="text-[8px] font-mono text-blue-400/80 leading-snug">
{`# Python / any language
POST /api/logs
{
  "projectId": "app-id",
  "message": "Event msg",
  "level": "info"
}`}
                  </pre>
                </div>
              </div>
              <p className="text-[9px] text-zinc-500 italic px-1 leading-relaxed">
                Log from any platform by hitting our bridge endpoint.
              </p>
            </div>
          </section>
        </aside>

        <section className="flex-1 flex flex-col gap-4">
          <div className="flex items-center justify-between mb-2">
             <div className="flex items-center gap-2">
               <Activity className="w-5 h-5 text-blue-500" />
               <h2 className="text-lg font-semibold">Live Telemetry</h2>
               <span className="bg-blue-500/10 text-blue-500 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">{filteredLogs.length} Events</span>
             </div>
          </div>

          <div className="bg-[#0a0a0a] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[700px]">
            <div className="overflow-y-auto flex-1 custom-scrollbar">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-[#0a0a0a] z-10">
                  <tr className="text-left border-b border-white/5 text-[9px] uppercase tracking-wider text-zinc-500 font-bold">
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Layer</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <AnimatePresence initial={false}>
                    {filteredLogs.map((log) => {
                      const LayerIcon = layerIcons[log.layer] || AlertCircle;
                      const LevelIcon = levelIcons[log.level] || Info;
                      return (
                        <motion.tr key={log.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className={cn("group cursor-pointer hover:bg-[#121212] transition-colors relative", selectedLog?.id === log.id && "bg-[#121212]")} onClick={() => setSelectedLog(log)}>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase border", levelStyles[log.level])}>
                              <LevelIcon className="w-2.5 h-2.5" /> {log.level}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-[10px] text-zinc-500 font-mono">
                            {log.timestamp instanceof Timestamp ? format(log.timestamp.toDate(), 'HH:mm:ss') : '00:00:00'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400 capitalize">
                              <LayerIcon className="w-3 h-3 text-zinc-600" /> {log.layer}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-[10px] font-mono text-blue-500/70">{log.projectId}</td>
                          <td className="px-4 py-3 text-[12px] text-zinc-300 font-medium truncate max-w-sm">{log.message}</td>
                          {selectedLog?.id === log.id && <div className="absolute left-0 w-0.5 h-full bg-blue-500" />}
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <AnimatePresence>
          {selectedLog && (
            <motion.aside initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="w-full lg:w-96 shrink-0">
              <div className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-6 sticky top-24">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Event Details</h3>
                  <button onClick={() => setSelectedLog(null)} className="text-zinc-500 hover:text-white transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <div className="space-y-6">
                  <div>
                    <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest mb-1 shadow-xs block">Log Message</label>
                    <p className="text-xs leading-relaxed text-zinc-200 bg-[#121212] p-3 rounded-lg border border-white/5">{selectedLog.message}</p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest mb-2 block text-blue-500">Metadata Payload</label>
                    <pre className="text-[10px] font-mono text-blue-400/80 bg-[#050505] p-4 rounded-xl border border-white/5 overflow-x-auto custom-scrollbar">{JSON.stringify(selectedLog.metadata, null, 2)}</pre>
                  </div>
                  <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                     <div>
                       <span className="text-[9px] text-zinc-600 uppercase block font-bold mb-1">Source</span>
                       <span className="text-[10px] text-zinc-400 font-mono italic">{selectedLog.source}</span>
                     </div>
                     <div>
                       <span className="text-[9px] text-zinc-600 uppercase block font-bold mb-1">ID</span>
                       <span className="text-[10px] text-zinc-400 font-mono">{selectedLog.id.slice(0, 8)}...</span>
                     </div>
                  </div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </main>
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_50%_-20%,#3b82f615,transparent_50%)] pointer-events-none" />
    </div>
  );
}
