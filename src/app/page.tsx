'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Script, Play, Plus, Search, Terminal, Code2, History,
  FileText, Trash2, Edit3, ChevronLeft, ChevronRight,
  FolderOpen, Database, Network, Monitor, Cpu, Tag,
  Clock, CheckCircle2, XCircle, Loader2, Download,
  Upload, X, Copy, RefreshCw, Layers, Zap, FileCode2,
  Settings, Eye, ArrowLeft, Globe, Server, MoreVertical
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';

// ============ Types ============
interface ScriptParam {
  name: string;
  type: string;
  default: string;
  required: boolean;
  description: string;
  options?: string[];
}

interface ScriptItem {
  id: string;
  name: string;
  description: string;
  category: string;
  language: string;
  code: string;
  filePath: string | null;
  tags: string;
  parameters: string;
  createdAt: string;
  updatedAt: string;
  _count?: { executions: number };
}

interface ExecutionItem {
  id: string;
  scriptId: string;
  parameters: string;
  status: string;
  output: string;
  error: string | null;
  exitCode: number | null;
  duration: number | null;
  inputFile: string | null;
  outputFile: string | null;
  createdAt: string;
  script?: { name: string; category: string; language: string };
}

type ViewMode = 'list' | 'detail';

const CATEGORIES = [
  { value: 'all', label: '全部脚本', icon: Layers, color: 'text-emerald-600' },
  { value: '数据处理', label: '数据处理', icon: Database, color: 'text-amber-600' },
  { value: '文件操作', label: '文件操作', icon: FolderOpen, color: 'text-blue-600' },
  { value: '网络工具', label: '网络工具', icon: Network, color: 'text-purple-600' },
  { value: '系统管理', label: '系统管理', icon: Monitor, color: 'text-rose-600' },
];

const CATEGORY_COLORS: Record<string, string> = {
  '数据处理': 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  '文件操作': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  '网络工具': 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  '系统管理': 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400',
};

const LANGUAGE_BADGES: Record<string, { color: string; icon: React.ElementType }> = {
  python: { color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400', icon: Code2 },
  shell: { color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400', icon: Terminal },
  nodejs: { color: 'bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-400', icon: Server },
};

const STATUS_CONFIG: Record<string, { color: string; icon: React.ElementType; label: string }> = {
  pending: { color: 'text-yellow-500', icon: Clock, label: '等待中' },
  running: { color: 'text-blue-500', icon: Loader2, label: '运行中' },
  success: { color: 'text-emerald-500', icon: CheckCircle2, label: '成功' },
  error: { color: 'text-red-500', icon: XCircle, label: '失败' },
};

// ============ Syntax Highlighter (dynamic import) ============
const SyntaxHighlighter = React.lazy(() =>
  import('react-syntax-highlighter/dist/esm/prism').then(mod => ({ default: mod.default }))
);

const loadStyle = () =>
  import('react-syntax-highlighter/dist/esm/styles/prism/vsc-dark-plus').then(mod => mod.default);

// ============ Helper Functions ============
function parseParams(paramStr: string): ScriptParam[] {
  try {
    return JSON.parse(paramStr || '[]');
  } catch {
    return [];
  }
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatDuration(ms: number | null) {
  if (ms === null || ms === undefined) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function tryParseJson(str: string): { isJson: boolean; data: unknown } {
  try {
    const parsed = JSON.parse(str);
    return { isJson: true, data: parsed };
  } catch {
    return { isJson: false, data: null };
  }
}

// ============ JSON Table Renderer ============
function JsonTable({ data }: { data: unknown }) {
  if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object' && data[0] !== null) {
    const columns = Object.keys(data[0] as Record<string, unknown>);
    return (
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50">
              {columns.map(col => (
                <th key={col} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data as Record<string, unknown>[]).map((row, i) => (
              <tr key={i} className="border-t border-border">
                {columns.map(col => (
                  <td key={col} className="px-3 py-2 whitespace-nowrap">
                    {typeof row[col] === 'object' ? JSON.stringify(row[col]) : String(row[col] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    return (
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <tbody>
            {Object.entries(data as Record<string, unknown>).map(([key, value]) => (
              <tr key={key} className="border-t border-border first:border-t-0">
                <td className="px-3 py-2 font-medium text-muted-foreground bg-muted/30 whitespace-nowrap w-1/3">
                  {key}
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}

// ============ Main App Component ============
export default function ScriptDashboard() {
  const { toast } = useToast();

  // Core state
  const [scripts, setScripts] = useState<ScriptItem[]>([]);
  const [executions, setExecutions] = useState<ExecutionItem[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedScript, setSelectedScript] = useState<ScriptItem | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLanguage, setSelectedLanguage] = useState('all');

  // Execution state
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState<{
    status: string;
    output: string;
    error: string | null;
    exitCode: number;
    duration: number;
    outputFile: string | null;
    executionId: string;
  } | null>(null);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [detailTab, setDetailTab] = useState('overview');

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingScript, setEditingScript] = useState<ScriptItem | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '数据处理',
    language: 'python',
    code: '',
    tags: '',
    parameters: '[]',
  });
  const [formParams, setFormParams] = useState<ScriptParam[]>([]);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ScriptItem | null>(null);

  // Syntax highlighter style
  const [syntaxStyle, setSyntaxStyle] = useState<Record<string, unknown> | null>(null);

  // Load syntax highlighter style
  useEffect(() => {
    loadStyle().then(setSyntaxStyle);
  }, []);

  // Fetch scripts
  const fetchScripts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (selectedLanguage !== 'all') params.set('language', selectedLanguage);

      const res = await fetch(`/api/scripts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setScripts(data);
      }
    } catch (err) {
      console.error('Failed to fetch scripts:', err);
      toast({ title: '加载失败', description: '无法获取脚本列表', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, selectedLanguage, toast]);

  // Fetch executions
  const fetchExecutions = useCallback(async (scriptId?: string) => {
    try {
      const params = new URLSearchParams();
      if (scriptId) params.set('scriptId', scriptId);
      params.set('limit', '50');

      const res = await fetch(`/api/executions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setExecutions(data);
      }
    } catch (err) {
      console.error('Failed to fetch executions:', err);
    }
  }, []);

  // Seed data
  const seedData = useCallback(async () => {
    try {
      const res = await fetch('/api/seed');
      if (res.ok) {
        const data = await res.json();
        toast({ title: '数据已初始化', description: `已创建 ${data.count} 个示例脚本` });
        fetchScripts();
      }
    } catch (err) {
      console.error('Failed to seed data:', err);
      toast({ title: '初始化失败', variant: 'destructive' });
    }
  }, [fetchScripts, toast]);

  // Initial load
  useEffect(() => {
    fetchScripts().then(() => {
      // Check if we need to seed
    });
  }, [fetchScripts]);

  // Auto-seed when no scripts found on first load
  const [hasSeeded, setHasSeeded] = useState(false);
  useEffect(() => {
    if (!loading && scripts.length === 0 && !hasSeeded) {
      setHasSeeded(true);
      seedData();
    }
  }, [loading, scripts.length, hasSeeded, seedData]);

  // Fetch script detail
  const selectScript = useCallback(async (script: ScriptItem) => {
    try {
      const res = await fetch(`/api/scripts/${script.id}`);
      if (res.ok) {
        const detail = await res.json();
        setSelectedScript(detail);
        setViewMode('detail');
        setDetailTab('overview');
        setExecResult(null);
        // Initialize param values
        const params = parseParams(detail.parameters);
        const initialValues: Record<string, string> = {};
        params.forEach(p => {
          initialValues[p.name] = p.default || '';
        });
        setParamValues(initialValues);
        // Fetch executions for this script
        fetchExecutions(detail.id);
      }
    } catch (err) {
      console.error('Failed to fetch script detail:', err);
    }
  }, [fetchExecutions]);

  // Execute script
  const executeScript = useCallback(async () => {
    if (!selectedScript) return;
    setExecuting(true);
    setExecResult(null);

    try {
      const res = await fetch(`/api/scripts/${selectedScript.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parameters: paramValues }),
      });

      if (res.ok) {
        const data = await res.json();
        setExecResult(data);
        fetchExecutions(selectedScript.id);

        if (data.status === 'success') {
          toast({ title: '执行成功', description: `耗时 ${formatDuration(data.duration)}` });
        } else {
          toast({ title: '执行失败', description: data.error || '未知错误', variant: 'destructive' });
        }
      } else {
        const data = await res.json();
        toast({ title: '执行失败', description: data.error || '未知错误', variant: 'destructive' });
      }
    } catch (err) {
      console.error('Failed to execute script:', err);
      toast({ title: '执行失败', description: '网络错误', variant: 'destructive' });
    } finally {
      setExecuting(false);
    }
  }, [selectedScript, paramValues, fetchExecutions, toast]);

  // Create/Update script
  const saveScript = useCallback(async () => {
    try {
      const payload = {
        ...formData,
        parameters: JSON.stringify(formParams),
      };

      let res: Response;
      if (editingScript) {
        res = await fetch(`/api/scripts/${editingScript.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/scripts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      if (res.ok) {
        toast({
          title: editingScript ? '更新成功' : '创建成功',
          description: `${formData.name} 已${editingScript ? '更新' : '创建'}`,
        });
        setDialogOpen(false);
        setEditingScript(null);
        fetchScripts();
      } else {
        const data = await res.json();
        toast({ title: '保存失败', description: data.error, variant: 'destructive' });
      }
    } catch (err) {
      console.error('Failed to save script:', err);
      toast({ title: '保存失败', variant: 'destructive' });
    }
  }, [formData, formParams, editingScript, fetchScripts, toast]);

  // Delete script
  const deleteScript = useCallback(async (script: ScriptItem) => {
    try {
      const res = await fetch(`/api/scripts/${script.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast({ title: '删除成功', description: `${script.name} 已删除` });
        if (selectedScript?.id === script.id) {
          setViewMode('list');
          setSelectedScript(null);
        }
        fetchScripts();
      }
    } catch (err) {
      console.error('Failed to delete script:', err);
      toast({ title: '删除失败', variant: 'destructive' });
    }
  }, [selectedScript, fetchScripts, toast]);

  // Open edit dialog
  const openEditDialog = useCallback((script: ScriptItem) => {
    setEditingScript(script);
    setFormData({
      name: script.name,
      description: script.description,
      category: script.category,
      language: script.language,
      code: script.code,
      tags: script.tags,
      parameters: script.parameters,
    });
    setFormParams(parseParams(script.parameters));
    setDialogOpen(true);
  }, []);

  // Open create dialog
  const openCreateDialog = useCallback(() => {
    setEditingScript(null);
    setFormData({
      name: '',
      description: '',
      category: '数据处理',
      language: 'python',
      code: '',
      tags: '',
      parameters: '[]',
    });
    setFormParams([]);
    setDialogOpen(true);
  }, []);

  // Copy to clipboard
  const copyToClipboard = useCallback((text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({ title: '已复制到剪贴板' });
    });
  }, [toast]);

  // Filtered scripts
  const filteredScripts = useMemo(() => {
    return scripts;
  }, [scripts]);

  // Get category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: scripts.length };
    scripts.forEach(s => {
      counts[s.category] = (counts[s.category] || 0) + 1;
    });
    return counts;
  }, [scripts]);

  // Script executions for detail view
  const scriptExecutions = useMemo(() => {
    if (!selectedScript) return [];
    return executions.filter(e => e.scriptId === selectedScript.id);
  }, [executions, selectedScript]);

  return (
    <div className="min-h-screen flex bg-background">
      {/* ===== Sidebar ===== */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 60 : 260 }}
        transition={{ duration: 0.2, ease: 'easeInOut' }}
        className="h-screen sticky top-0 border-r border-border bg-card flex flex-col overflow-hidden z-20"
      >
        {/* Sidebar Header */}
        <div className="flex items-center gap-2 p-4 border-b border-border">
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 flex-1 min-w-0"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
                <Terminal className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-sm truncate">脚本管理面板</h1>
                <p className="text-[10px] text-muted-foreground truncate">Script Manager</p>
              </div>
            </motion.div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 h-8 w-8"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </Button>
        </div>

        {/* New Script Button */}
        <div className="p-3">
          <Button
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
            size={sidebarCollapsed ? 'icon' : 'default'}
            onClick={openCreateDialog}
          >
            <Plus className="w-4 h-4" />
            {!sidebarCollapsed && <span className="ml-2">新建脚本</span>}
          </Button>
        </div>

        {/* Search */}
        {!sidebarCollapsed && (
          <div className="px-3 pb-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="搜索脚本..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>
          </div>
        )}

        {/* Categories */}
        <ScrollArea className="flex-1 px-2">
          <div className="space-y-0.5 py-2">
            {CATEGORIES.map(cat => {
              const Icon = cat.icon;
              const count = categoryCounts[cat.value] || 0;
              const isActive = selectedCategory === cat.value;

              return (
                <button
                  key={cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors
                    ${isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                    }
                    ${sidebarCollapsed ? 'justify-center' : ''}
                  `}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? cat.color : ''}`} />
                  {!sidebarCollapsed && (
                    <>
                      <span className="flex-1 text-left truncate">{cat.label}</span>
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Language Filter */}
          {!sidebarCollapsed && (
            <div className="pt-4 pb-2 px-1">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">语言筛选</p>
              <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                <SelectTrigger className="h-8 text-xs w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部语言</SelectItem>
                  <SelectItem value="python">Python</SelectItem>
                  <SelectItem value="shell">Shell</SelectItem>
                  <SelectItem value="nodejs">Node.js</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </ScrollArea>

        {/* Sidebar Footer */}
        {!sidebarCollapsed && (
          <div className="p-3 border-t border-border">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>共 {scripts.length} 个脚本</span>
              <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => fetchScripts()}>
                <RefreshCw className="w-3 h-3 mr-1" />
                刷新
              </Button>
            </div>
          </div>
        )}
      </motion.aside>

      {/* ===== Main Content ===== */}
      <main className="flex-1 min-w-0 h-screen overflow-y-auto">
        <AnimatePresence mode="wait">
          {viewMode === 'list' ? (
            <motion.div
              key="list"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="p-4 md:p-6"
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    {selectedCategory === 'all' ? '全部脚本' : selectedCategory}
                  </h2>
                  <p className="text-muted-foreground text-sm mt-1">
                    管理和执行您的自动化脚本
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {scripts.length === 0 && !loading && (
                    <Button variant="outline" size="sm" onClick={seedData}>
                      <Database className="w-4 h-4 mr-1" />
                      加载示例
                    </Button>
                  )}
                </div>
              </div>

              {/* Script Grid */}
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[1, 2, 3].map(i => (
                    <Card key={i} className="animate-pulse">
                      <CardHeader className="pb-3">
                        <div className="h-5 bg-muted rounded w-2/3" />
                        <div className="h-4 bg-muted rounded w-full mt-2" />
                      </CardHeader>
                      <CardContent>
                        <div className="h-3 bg-muted rounded w-1/2" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : filteredScripts.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <FileCode2 className="w-12 h-12 text-muted-foreground/40 mb-4" />
                    <h3 className="text-lg font-medium text-muted-foreground">暂无脚本</h3>
                    <p className="text-sm text-muted-foreground/70 mt-1">
                      创建新脚本或加载示例数据
                    </p>
                    <div className="flex gap-2 mt-4">
                      <Button size="sm" onClick={openCreateDialog} className="bg-emerald-600 hover:bg-emerald-700">
                        <Plus className="w-4 h-4 mr-1" /> 新建脚本
                      </Button>
                      <Button size="sm" variant="outline" onClick={seedData}>
                        <Database className="w-4 h-4 mr-1" /> 加载示例
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredScripts.map((script, index) => (
                    <motion.div
                      key={script.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <Card
                        className="cursor-pointer hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-700 transition-all group"
                        onClick={() => selectScript(script)}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <CardTitle className="text-base truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {script.name}
                              </CardTitle>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openEditDialog(script); }}>
                                  <Edit3 className="w-3.5 h-3.5 mr-2" /> 编辑
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={(e) => { e.stopPropagation(); setDeleteTarget(script); }}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-2" /> 删除
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                          <CardDescription className="text-xs line-clamp-2 mt-1">
                            {script.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${CATEGORY_COLORS[script.category] || ''}`}>
                              {script.category}
                            </Badge>
                            {LANGUAGE_BADGES[script.language] && (
                              <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${LANGUAGE_BADGES[script.language].color}`}>
                                {script.language}
                              </Badge>
                            )}
                            {script._count !== undefined && script._count.executions > 0 && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                <History className="w-2.5 h-2.5 mr-0.5" />
                                {script._count.executions}
                              </Badge>
                            )}
                          </div>
                          {script.tags && (
                            <div className="flex items-center gap-1 mt-2 flex-wrap">
                              {script.tags.split(',').filter(Boolean).map(tag => (
                                <span key={tag} className="text-[10px] text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                                  {tag.trim()}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="text-[10px] text-muted-foreground/60 mt-2">
                            {formatDate(script.updatedAt)}
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : selectedScript && (
            <motion.div
              key="detail"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="p-4 md:p-6"
            >
              {/* Back + Header */}
              <div className="mb-6">
                <Button
                  variant="ghost"
                  size="sm"
                  className="mb-3 -ml-2 text-muted-foreground"
                  onClick={() => { setViewMode('list'); setSelectedScript(null); }}
                >
                  <ArrowLeft className="w-4 h-4 mr-1" /> 返回列表
                </Button>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-2xl font-bold tracking-tight">{selectedScript.name}</h2>
                      <Badge className={`text-xs ${CATEGORY_COLORS[selectedScript.category] || ''}`}>
                        {selectedScript.category}
                      </Badge>
                      {LANGUAGE_BADGES[selectedScript.language] && (
                        <Badge className={`text-xs ${LANGUAGE_BADGES[selectedScript.language].color}`}>
                          {selectedScript.language === 'python' ? 'Python' : selectedScript.language === 'shell' ? 'Shell' : 'Node.js'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground text-sm mt-1">{selectedScript.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => openEditDialog(selectedScript)}>
                      <Edit3 className="w-3.5 h-3.5 mr-1" /> 编辑
                    </Button>
                    <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(selectedScript)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <Tabs value={detailTab} onValueChange={setDetailTab}>
                <TabsList>
                  <TabsTrigger value="overview">
                    <Eye className="w-3.5 h-3.5 mr-1" /> 概览
                  </TabsTrigger>
                  <TabsTrigger value="code">
                    <Code2 className="w-3.5 h-3.5 mr-1" /> 代码
                  </TabsTrigger>
                  <TabsTrigger value="execute">
                    <Play className="w-3.5 h-3.5 mr-1" /> 执行
                  </TabsTrigger>
                  <TabsTrigger value="history">
                    <History className="w-3.5 h-3.5 mr-1" /> 历史
                  </TabsTrigger>
                </TabsList>

                {/* Overview Tab */}
                <TabsContent value="overview" className="mt-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium">基本信息</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">语言</span>
                          <span className="font-medium">{selectedScript.language}</span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">分类</span>
                          <Badge className={`text-xs ${CATEGORY_COLORS[selectedScript.category] || ''}`}>
                            {selectedScript.category}
                          </Badge>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">创建时间</span>
                          <span>{formatDate(selectedScript.createdAt)}</span>
                        </div>
                        <Separator />
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">更新时间</span>
                          <span>{formatDate(selectedScript.updatedAt)}</span>
                        </div>
                        {selectedScript.filePath && (
                          <>
                            <Separator />
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">文件路径</span>
                              <span className="font-mono text-xs truncate max-w-[200px]">{selectedScript.filePath}</span>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium">参数定义</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {parseParams(selectedScript.parameters).length === 0 ? (
                          <div className="text-sm text-muted-foreground text-center py-6">
                            此脚本无需参数
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {parseParams(selectedScript.parameters).map((param, i) => (
                              <div key={i} className="flex items-center gap-2 text-sm p-2 rounded-md bg-muted/50">
                                <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                <span className="font-mono font-medium">{param.name}</span>
                                <Badge variant="outline" className="text-[10px] px-1 py-0">{param.type}</Badge>
                                {param.required && (
                                  <Badge className="text-[10px] px-1 py-0 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                                    必填
                                  </Badge>
                                )}
                                <span className="text-muted-foreground text-xs truncate ml-auto">
                                  {param.description}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Tags */}
                    {selectedScript.tags && (
                      <Card className="md:col-span-2">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm font-medium">标签</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="flex gap-1.5 flex-wrap">
                            {selectedScript.tags.split(',').filter(Boolean).map(tag => (
                              <Badge key={tag} variant="outline" className="text-xs">
                                {tag.trim()}
                              </Badge>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </TabsContent>

                {/* Code Tab */}
                <TabsContent value="code" className="mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-medium">源代码</CardTitle>
                        <Button variant="ghost" size="sm" onClick={() => copyToClipboard(selectedScript.code)}>
                          <Copy className="w-3.5 h-3.5 mr-1" /> 复制
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="rounded-b-lg overflow-hidden">
                        <React.Suspense fallback={
                          <div className="bg-gray-900 p-4 text-gray-400 text-sm font-mono">
                            加载代码高亮...
                          </div>
                        }>
                          {syntaxStyle && (
                            <SyntaxHighlighter
                              language={selectedScript.language === 'python' ? 'python' : selectedScript.language === 'shell' ? 'bash' : 'javascript'}
                              style={syntaxStyle}
                              customStyle={{
                                margin: 0,
                                borderRadius: 0,
                                fontSize: '13px',
                                lineHeight: '1.5',
                              }}
                              showLineNumbers
                            >
                              {selectedScript.code}
                            </SyntaxHighlighter>
                          )}
                        </React.Suspense>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Execute Tab */}
                <TabsContent value="execute" className="mt-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Parameter Form */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium flex items-center gap-2">
                          <Settings className="w-4 h-4" /> 执行参数
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {parseParams(selectedScript.parameters).length === 0 ? (
                          <div className="text-sm text-muted-foreground text-center py-6">
                            此脚本无需参数，点击执行即可运行
                          </div>
                        ) : (
                          parseParams(selectedScript.parameters).map(param => (
                            <div key={param.name} className="space-y-1.5">
                              <Label className="text-sm flex items-center gap-1">
                                {param.name}
                                {param.required && <span className="text-destructive">*</span>}
                                <span className="text-muted-foreground text-xs font-normal ml-1">
                                  {param.description}
                                </span>
                              </Label>
                              {param.type === 'textarea' ? (
                                <Textarea
                                  value={paramValues[param.name] || ''}
                                  onChange={(e) => setParamValues(prev => ({ ...prev, [param.name]: e.target.value }))}
                                  placeholder={param.default || param.description}
                                  className="font-mono text-sm min-h-[80px]"
                                />
                              ) : param.type === 'number' ? (
                                <Input
                                  type="number"
                                  value={paramValues[param.name] || ''}
                                  onChange={(e) => setParamValues(prev => ({ ...prev, [param.name]: e.target.value }))}
                                  placeholder={param.default || param.description}
                                  className="font-mono text-sm"
                                />
                              ) : param.options && param.options.length > 0 ? (
                                <Select
                                  value={paramValues[param.name] || ''}
                                  onValueChange={(val) => setParamValues(prev => ({ ...prev, [param.name]: val }))}
                                >
                                  <SelectTrigger className="text-sm">
                                    <SelectValue placeholder={param.description} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {param.options.map(opt => (
                                      <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Input
                                  type="text"
                                  value={paramValues[param.name] || ''}
                                  onChange={(e) => setParamValues(prev => ({ ...prev, [param.name]: e.target.value }))}
                                  placeholder={param.default || param.description}
                                  className="font-mono text-sm"
                                />
                              )}
                            </div>
                          ))
                        )}

                        <Separator />

                        <Button
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={executeScript}
                          disabled={executing}
                        >
                          {executing ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> 执行中...
                            </>
                          ) : (
                            <>
                              <Zap className="w-4 h-4 mr-2" /> 执行脚本
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>

                    {/* Output */}
                    <Card>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-medium flex items-center gap-2">
                            <Terminal className="w-4 h-4" /> 执行输出
                          </CardTitle>
                          {execResult && (
                            <div className="flex items-center gap-2">
                              {execResult.outputFile && (
                                <Button variant="ghost" size="sm" asChild>
                                  <a href={execResult.outputFile} download>
                                    <Download className="w-3.5 h-3.5 mr-1" /> 下载
                                  </a>
                                </Button>
                              )}
                              <Button variant="ghost" size="sm" onClick={() => execResult && copyToClipboard(execResult.output)}>
                                <Copy className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        {!execResult && !executing ? (
                          <div className="text-sm text-muted-foreground text-center py-12">
                            <Terminal className="w-8 h-8 mx-auto mb-2 opacity-30" />
                            点击"执行脚本"运行并查看输出
                          </div>
                        ) : executing ? (
                          <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                            <span className="ml-2 text-sm text-muted-foreground">正在执行...</span>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {/* Status Bar */}
                            <div className="flex items-center gap-3 text-sm">
                              <Badge className={`${execResult.status === 'success' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}`}>
                                {execResult.status === 'success' ? (
                                  <><CheckCircle2 className="w-3 h-3 mr-1" /> 成功</>
                                ) : (
                                  <><XCircle className="w-3 h-3 mr-1" /> 失败</>
                                )}
                              </Badge>
                              <span className="text-muted-foreground">
                                退出码: <span className="font-mono">{execResult.exitCode}</span>
                              </span>
                              <span className="text-muted-foreground">
                                耗时: <span className="font-mono">{formatDuration(execResult.duration)}</span>
                              </span>
                            </div>

                            {/* Output Content */}
                            {execResult.output && (() => {
                              const { isJson, data } = tryParseJson(execResult.output);
                              if (isJson) {
                                return (
                                  <div className="space-y-3">
                                    <JsonTable data={data} />
                                    <details className="group">
                                      <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                                        查看原始JSON
                                      </summary>
                                      <pre className="mt-2 p-3 bg-gray-900 text-gray-100 rounded-md text-xs font-mono overflow-x-auto max-h-64 overflow-y-auto">
                                        {JSON.stringify(data, null, 2)}
                                      </pre>
                                    </details>
                                  </div>
                                );
                              }
                              return (
                                <pre className="p-3 bg-gray-900 text-gray-100 rounded-md text-xs font-mono overflow-x-auto max-h-96 overflow-y-auto whitespace-pre-wrap">
                                  {execResult.output}
                                </pre>
                              );
                            })()}

                            {/* Error */}
                            {execResult.error && (
                              <div className="p-3 bg-red-950 text-red-300 rounded-md text-xs font-mono overflow-x-auto max-h-48 overflow-y-auto">
                                <p className="font-bold mb-1">Error:</p>
                                {execResult.error}
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                {/* History Tab */}
                <TabsContent value="history" className="mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-medium">执行历史</CardTitle>
                        <Button variant="ghost" size="sm" onClick={() => fetchExecutions(selectedScript.id)}>
                          <RefreshCw className="w-3.5 h-3.5 mr-1" /> 刷新
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {scriptExecutions.length === 0 ? (
                        <div className="text-sm text-muted-foreground text-center py-12">
                          <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                          暂无执行记录
                        </div>
                      ) : (
                        <div className="max-h-96 overflow-y-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="text-xs">状态</TableHead>
                                <TableHead className="text-xs">参数</TableHead>
                                <TableHead className="text-xs">耗时</TableHead>
                                <TableHead className="text-xs">退出码</TableHead>
                                <TableHead className="text-xs">时间</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {scriptExecutions.map(exec => {
                                const statusConf = STATUS_CONFIG[exec.status] || STATUS_CONFIG.pending;
                                const StatusIcon = statusConf.icon;
                                return (
                                  <TableRow key={exec.id}>
                                    <TableCell>
                                      <div className={`flex items-center gap-1 ${statusConf.color}`}>
                                        <StatusIcon className={`w-3.5 h-3.5 ${exec.status === 'running' ? 'animate-spin' : ''}`} />
                                        <span className="text-xs">{statusConf.label}</span>
                                      </div>
                                    </TableCell>
                                    <TableCell className="max-w-[200px]">
                                      <span className="text-xs font-mono truncate block">
                                        {exec.parameters === '{}' ? '-' : exec.parameters}
                                      </span>
                                    </TableCell>
                                    <TableCell>
                                      <span className="text-xs font-mono">{formatDuration(exec.duration)}</span>
                                    </TableCell>
                                    <TableCell>
                                      <span className="text-xs font-mono">{exec.exitCode ?? '-'}</span>
                                    </TableCell>
                                    <TableCell>
                                      <span className="text-xs text-muted-foreground">{formatDate(exec.createdAt)}</span>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ===== Create/Edit Script Dialog ===== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingScript ? '编辑脚本' : '新建脚本'}</DialogTitle>
            <DialogDescription>
              {editingScript ? '修改脚本信息和代码' : '创建一个新的自动化脚本'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">脚本名称 *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="例如: CSV数据分析"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">分类 *</Label>
                <Select value={formData.category} onValueChange={(val) => setFormData(prev => ({ ...prev, category: val }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="数据处理">数据处理</SelectItem>
                    <SelectItem value="文件操作">文件操作</SelectItem>
                    <SelectItem value="网络工具">网络工具</SelectItem>
                    <SelectItem value="系统管理">系统管理</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">描述 *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="简要描述脚本功能"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">编程语言</Label>
                <Select value={formData.language} onValueChange={(val) => setFormData(prev => ({ ...prev, language: val }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="python">Python</SelectItem>
                    <SelectItem value="shell">Shell</SelectItem>
                    <SelectItem value="nodejs">Node.js</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">标签 (逗号分隔)</Label>
                <Input
                  value={formData.tags}
                  onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                  placeholder="例如: 数据,CSV,统计"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">源代码 *</Label>
              <Textarea
                value={formData.code}
                onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                placeholder="在此编写脚本代码..."
                className="font-mono text-sm min-h-[200px]"
              />
            </div>

            {/* Parameters */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm">参数定义</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFormParams(prev => [...prev, { name: '', type: 'text', default: '', required: false, description: '' }])}
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> 添加参数
                </Button>
              </div>

              {formParams.length > 0 && (
                <div className="space-y-3">
                  {formParams.map((param, index) => (
                    <div key={index} className="p-3 border rounded-md space-y-2 bg-muted/20">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">参数 #{index + 1}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => setFormParams(prev => prev.filter((_, i) => i !== index))}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={param.name}
                          onChange={(e) => setFormParams(prev => prev.map((p, i) => i === index ? { ...p, name: e.target.value } : p))}
                          placeholder="参数名"
                          className="h-8 text-xs"
                        />
                        <Select
                          value={param.type}
                          onValueChange={(val) => setFormParams(prev => prev.map((p, i) => i === index ? { ...p, type: val } : p))}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="text">文本</SelectItem>
                            <SelectItem value="textarea">长文本</SelectItem>
                            <SelectItem value="number">数字</SelectItem>
                            <SelectItem value="file">文件</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={param.default}
                          onChange={(e) => setFormParams(prev => prev.map((p, i) => i === index ? { ...p, default: e.target.value } : p))}
                          placeholder="默认值"
                          className="h-8 text-xs"
                        />
                        <Input
                          value={param.description}
                          onChange={(e) => setFormParams(prev => prev.map((p, i) => i === index ? { ...p, description: e.target.value } : p))}
                          placeholder="描述"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={param.required}
                            onChange={(e) => setFormParams(prev => prev.map((p, i) => i === index ? { ...p, required: e.target.checked } : p))}
                            className="rounded"
                          />
                          必填
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={saveScript}
              disabled={!formData.name || !formData.code}
            >
              {editingScript ? '保存更改' : '创建脚本'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== Delete Confirmation ===== */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除脚本「{deleteTarget?.name}」吗？此操作无法撤销，所有相关的执行记录也将被删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => { if (deleteTarget) deleteScript(deleteTarget); setDeleteTarget(null); }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
