/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  Timestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged, 
  User,
  signInWithPopup,
  GoogleAuthProvider
} from 'firebase/auth';
import { 
  LayoutGrid, 
  Users, 
  Package, 
  Wrench, 
  Banknote, 
  Component, 
  MessageSquare, 
  Settings, 
  LogOut, 
  Rocket, 
  Trash2,
  Cpu, 
  PlusCircle, 
  UserPlus, 
  FilePlus, 
  Download,
  MoreHorizontal,
  Search,
  Bell,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  BarChart3,
  PieChart as PieChartIcon,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfYear, 
  endOfYear, 
  isWithinInterval,
  subMonths,
  eachMonthOfInterval,
  getYear,
  getMonth
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';

import { db, auth } from './firebase';

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface Cliente {
  id: string;
  nome: string;
  doc: string;
  tel: string;
  email: string;
  end: string;
  status: 'Ativo' | 'Inativo';
  planoId?: string | null;
  createdAt: Timestamp;
}

interface EstoqueItem {
  id: string;
  nome: string;
  qtd: number;
  cat: string;
}

interface OS {
  id: string;
  clienteId: string;
  tipo: string;
  desc: string;
  status: 'Aberto' | 'Em Andamento' | 'Concluído' | 'Cancelado';
  data: Timestamp;
}

interface Plano {
  id: string;
  nome: string;
  valor: number;
  descricao: string;
}

interface Financeiro {
  id: string;
  descricao: string;
  valor: number;
  tipo: 'Receita' | 'Despesa';
  status: 'Pendente' | 'Pago';
  data: Timestamp;
}

// --- Components ---

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active, 
  onClick,
  danger
}: { 
  icon: any, 
  label: string, 
  active?: boolean, 
  onClick: () => void,
  danger?: boolean
}) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 w-full p-3 rounded-xl transition-all duration-200 group",
      active 
        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" 
        : danger 
          ? "text-slate-400 hover:bg-red-500/10 hover:text-red-400" 
          : "text-slate-400 hover:bg-blue-600/10 hover:text-blue-400"
    )}
  >
    <Icon size={20} className={cn("transition-transform duration-200", !active && "group-hover:scale-110")} />
    <span className="font-medium text-sm">{label}</span>
  </button>
);

const Card = ({ children, className, title, subtitle, icon: Icon, accentColor }: any) => (
  <div className={cn(
    "glass p-6 rounded-2xl border border-white/5 relative overflow-hidden group",
    className
  )}>
    {accentColor && (
      <div className={cn("absolute top-0 left-0 w-1 h-full", accentColor)} />
    )}
    <div className="flex justify-between items-start mb-4">
      <div>
        {title && <h4 className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">{title}</h4>}
        {subtitle && <p className="text-slate-500 text-xs">{subtitle}</p>}
      </div>
      {Icon && <Icon size={20} className="text-slate-500 group-hover:text-blue-400 transition-colors" />}
    </div>
    {children}
  </div>
);

const Modal = ({ isOpen, onClose, title, children }: any) => (
  <AnimatePresence>
    {isOpen && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        />
        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="glass w-full max-w-2xl p-8 rounded-3xl border border-white/10 relative z-10 shadow-2xl"
        >
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-2xl font-bold">{title}</h3>
            <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
              <LogOut size={24} className="rotate-90" />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Auth
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Data State
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [estoque, setEstoque] = useState<EstoqueItem[]>([]);
  const [ordensServico, setOrdensServico] = useState<OS[]>([]);
  const [financeiro, setFinanceiro] = useState<Financeiro[]>([]);
  const [planos, setPlanos] = useState<Plano[]>([]);

  // Modals
  const [isClienteModalOpen, setClienteModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  const [isEstoqueModalOpen, setEstoqueModalOpen] = useState(false);
  const [isOSModalOpen, setOSModalOpen] = useState(false);
  const [isPlanoModalOpen, setPlanoModalOpen] = useState(false);
  const [editingPlano, setEditingPlano] = useState<Plano | null>(null);
  const [selectedPlanoDetails, setSelectedPlanoDetails] = useState<Plano | null>(null);
  const [isPlanoDetailsOpen, setPlanoDetailsOpen] = useState(false);
  const [isDeleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [planoToDelete, setPlanoToDelete] = useState<string | null>(null);

  // Reports State
  const [reportYear, setReportYear] = useState(new Date().getFullYear());
  const [reportMonth, setReportMonth] = useState(new Date().getMonth());

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Real-time Listeners
  useEffect(() => {
    if (!user) return;

    const unsubClientes = onSnapshot(
      query(collection(db, 'clientes'), where('userId', '==', user.uid)),
      (snap) => setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() } as Cliente))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'clientes')
    );

    const unsubEstoque = onSnapshot(
      query(collection(db, 'estoque'), where('userId', '==', user.uid)),
      (snap) => setEstoque(snap.docs.map(d => ({ id: d.id, ...d.data() } as EstoqueItem))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'estoque')
    );

    const unsubOS = onSnapshot(
      query(collection(db, 'os'), where('userId', '==', user.uid)),
      (snap) => setOrdensServico(snap.docs.map(d => ({ id: d.id, ...d.data() } as OS))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'os')
    );

    const unsubFinanceiro = onSnapshot(
      query(collection(db, 'financeiro'), where('userId', '==', user.uid)),
      (snap) => setFinanceiro(snap.docs.map(d => ({ id: d.id, ...d.data() } as Financeiro))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'financeiro')
    );

    const unsubPlanos = onSnapshot(
      query(collection(db, 'planos'), where('userId', '==', user.uid)),
      (snap) => setPlanos(snap.docs.map(d => ({ id: d.id, ...d.data() } as Plano))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'planos')
    );

    return () => {
      unsubClientes();
      unsubEstoque();
      unsubOS();
      unsubFinanceiro();
      unsubPlanos();
    };
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setAuthError('E-mail ou senha inválidos.');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      setAuthError('Falha no login com Google.');
    }
  };

  const handleLogout = () => signOut(auth);

  // --- Actions ---
  const saveCliente = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      nome: formData.get('nome') as string,
      doc: formData.get('doc') as string,
      tel: formData.get('tel') as string,
      email: formData.get('email') as string,
      end: formData.get('end') as string,
      planoId: formData.get('planoId') as string || null,
      userId: user?.uid,
      status: editingCliente?.status || 'Ativo',
      createdAt: editingCliente?.createdAt || Timestamp.now()
    };
    try {
      if (editingCliente) {
        await updateDoc(doc(db, 'clientes', editingCliente.id), data);
      } else {
        await addDoc(collection(db, 'clientes'), data);
      }
      setClienteModalOpen(false);
      setEditingCliente(null);
    } catch (err) {
      handleFirestoreError(err, editingCliente ? OperationType.UPDATE : OperationType.CREATE, 'clientes');
    }
  };

  const deleteCliente = async (id: string) => {
    if (!window.confirm('Deseja realmente excluir este cliente?')) return;
    try {
      await deleteDoc(doc(db, 'clientes', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'clientes');
    }
  };

  const saveEstoque = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      nome: formData.get('nome') as string,
      qtd: Number(formData.get('qtd')),
      cat: formData.get('cat') as string,
      userId: user?.uid
    };
    try {
      await addDoc(collection(db, 'estoque'), data);
      setEstoqueModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'estoque');
    }
  };

  const saveOS = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      clienteId: formData.get('clienteId') as string,
      tipo: formData.get('tipo') as string,
      desc: formData.get('desc') as string,
      status: 'Aberto',
      userId: user?.uid,
      data: Timestamp.now()
    };
    try {
      await addDoc(collection(db, 'os'), data);
      setOSModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'os');
    }
  };

  const savePlano = async (e: any) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      nome: formData.get('nome') as string,
      valor: Number(formData.get('valor')),
      descricao: formData.get('descricao') as string,
      userId: user?.uid
    };
    try {
      if (editingPlano) {
        await updateDoc(doc(db, 'planos', editingPlano.id), data);
      } else {
        await addDoc(collection(db, 'planos'), data);
      }
      setPlanoModalOpen(false);
      setEditingPlano(null);
    } catch (err) {
      handleFirestoreError(err, editingPlano ? OperationType.UPDATE : OperationType.CREATE, 'planos');
    }
  };

  const handleDeletePlanoClick = (id: string) => {
    setPlanoToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDeletePlano = async () => {
    if (!planoToDelete) return;
    try {
      await deleteDoc(doc(db, 'planos', planoToDelete));
      setDeleteConfirmOpen(false);
      setPlanoToDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'planos');
    }
  };

  const assignPlanoToCliente = async (clienteId: string, planoId: string) => {
    try {
      await updateDoc(doc(db, 'clientes', clienteId), { planoId });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'clientes');
    }
  };

  const handlePlanoClick = (plano: Plano) => {
    setSelectedPlanoDetails(plano);
    setPlanoDetailsOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="text-blue-500"
        >
          <Rocket size={48} />
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-950 to-slate-950">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass w-full max-w-md p-10 rounded-[2.5rem] shadow-2xl border border-white/5"
        >
          <div className="text-center mb-10">
            <div className="bg-blue-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-600/40">
              <Cpu className="text-white w-10 h-10" />
            </div>
            <h1 className="text-4xl font-black tracking-tight text-white mb-2">ETI System</h1>
            <p className="text-slate-500 text-sm font-medium uppercase tracking-widest">Enterprise Resource Planning</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">E-mail corporativo</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemplo@eti.com.br" 
                className="w-full bg-slate-900/50 border border-white/5 p-4 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-white placeholder:text-slate-700"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Senha</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" 
                className="w-full bg-slate-900/50 border border-white/5 p-4 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-white placeholder:text-slate-700"
                required
              />
            </div>
            
            {authError && (
              <motion.p 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                className="text-red-400 text-xs text-center font-medium"
              >
                {authError}
              </motion.p>
            )}

            <button 
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-4 rounded-2xl font-bold transition-all shadow-xl shadow-blue-600/30 active:scale-[0.98]"
            >
              Acessar Sistema
            </button>

            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/5"></div></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-slate-950 px-2 text-slate-600">Ou continue com</span></div>
            </div>

            <button 
              type="button"
              onClick={handleGoogleLogin}
              className="w-full bg-white/5 hover:bg-white/10 text-white py-4 rounded-2xl font-bold transition-all border border-white/5 flex items-center justify-center gap-3"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
              Google Workspace
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-200 overflow-hidden font-sans">
      
      {/* SIDEBAR */}
      <aside className="w-72 glass border-r border-white/5 flex flex-col p-6 space-y-2 z-50">
        <div className="flex items-center gap-3 px-4 mb-10 text-blue-500 font-black text-2xl tracking-tighter">
          <Rocket className="fill-blue-500/20" /> ETI SYSTEM
        </div>

        <nav className="space-y-8 flex-1">
          <div>
            <p className="px-4 mb-4 text-[10px] font-bold text-slate-600 uppercase tracking-[0.2em]">Geral</p>
            <div className="space-y-1">
              <SidebarItem icon={LayoutGrid} label="Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
            </div>
          </div>
          
          <div>
            <p className="px-4 mb-4 text-[10px] font-bold text-slate-600 uppercase tracking-[0.2em]">Operacional</p>
            <div className="space-y-1">
              <SidebarItem icon={Users} label="Clientes" active={activeTab === 'clientes'} onClick={() => setActiveTab('clientes')} />
              <SidebarItem icon={Package} label="Estoque" active={activeTab === 'estoque'} onClick={() => setActiveTab('estoque')} />
              <SidebarItem icon={Wrench} label="Ordens de Serviço" active={activeTab === 'servicos'} onClick={() => setActiveTab('servicos')} />
            </div>
          </div>
          
          <div>
            <p className="px-4 mb-4 text-[10px] font-bold text-slate-600 uppercase tracking-[0.2em]">Financeiro</p>
            <div className="space-y-1">
              <SidebarItem icon={Banknote} label="Caixa" active={activeTab === 'financeiro'} onClick={() => setActiveTab('financeiro')} />
              <SidebarItem icon={BarChart3} label="Relatórios" active={activeTab === 'relatorios'} onClick={() => setActiveTab('relatorios')} />
              <SidebarItem icon={Component} label="Planos" active={activeTab === 'planos'} onClick={() => setActiveTab('planos')} />
            </div>
          </div>

          <div>
            <p className="px-4 mb-4 text-[10px] font-bold text-slate-600 uppercase tracking-[0.2em]">Atendimento</p>
            <div className="space-y-1">
              <SidebarItem icon={MessageSquare} label="Suporte" active={activeTab === 'tickets'} onClick={() => setActiveTab('tickets')} />
            </div>
          </div>
        </nav>

        <div className="pt-6 border-t border-white/5 space-y-1">
          <SidebarItem icon={Settings} label="Configurações" active={activeTab === 'admin'} onClick={() => setActiveTab('admin')} />
          <SidebarItem icon={LogOut} label="Sair" danger onClick={handleLogout} />
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 overflow-y-auto p-10 relative bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-blue-900/10 via-transparent to-transparent">
        
        {/* Header */}
        <header className="flex justify-between items-center mb-12">
          <div className="flex items-center gap-4">
            <div className="bg-blue-600/10 p-3 rounded-2xl">
              <Search className="text-blue-500" size={20} />
            </div>
            <input 
              type="text" 
              placeholder="Pesquisar no sistema..." 
              className="bg-transparent border-none outline-none text-sm text-slate-400 w-64 focus:text-white transition-colors"
            />
          </div>
          <div className="flex items-center gap-6">
            <button className="relative text-slate-400 hover:text-white transition-colors">
              <Bell size={20} />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-slate-950"></span>
            </button>
            <div className="flex items-center gap-3 pl-6 border-l border-white/5">
              <div className="text-right">
                <p className="text-xs font-bold text-white">{user.displayName || 'Usuário'}</p>
                <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Administrador</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-lg">
                {user.email?.[0].toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-10"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-4xl font-black tracking-tight mb-2">Painel de Controle</h2>
                  <p className="text-slate-500 font-medium">Bem-vindo de volta. Aqui está o resumo da sua operação.</p>
                </div>
                <div className="bg-white/5 px-4 py-2 rounded-xl border border-white/5">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    {format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card title="Clientes Ativos" icon={Users} accentColor="bg-blue-500">
                  <div className="flex items-end justify-between mt-2">
                    <h3 className="text-4xl font-black">{clientes.length}</h3>
                    <div className="flex items-center gap-1 text-emerald-400 text-xs font-bold">
                      <TrendingUp size={14} /> +12%
                    </div>
                  </div>
                </Card>
                <Card title="Receita Mensal" icon={Banknote} accentColor="bg-emerald-500">
                  <div className="flex items-end justify-between mt-2">
                    <h3 className="text-4xl font-black text-emerald-400">
                      R$ {financeiro.filter(f => f.tipo === 'Receita' && f.status === 'Pago').reduce((acc, curr) => acc + curr.valor, 0).toLocaleString('pt-BR')}
                    </h3>
                  </div>
                </Card>
                <Card title="OS em Aberto" icon={Wrench} accentColor="bg-amber-500">
                  <div className="flex items-end justify-between mt-2">
                    <h3 className="text-4xl font-black">{ordensServico.filter(os => os.status === 'Aberto').length}</h3>
                    <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                      <Clock size={14} /> {ordensServico.filter(os => os.status === 'Em Andamento').length} em andamento
                    </div>
                  </div>
                </Card>
                <Card title="Planos Ativos" icon={Component} accentColor="bg-indigo-500">
                  <div className="flex items-end justify-between mt-2">
                    <h3 className="text-4xl font-black">{planos.length}</h3>
                    <div className="flex items-center gap-1 text-indigo-400 text-xs font-bold">
                      <Users size={14} /> {clientes.filter(c => (c as any).planoId).length} clientes vinculados
                    </div>
                  </div>
                </Card>
                <Card title="Itens em Estoque" icon={Package} accentColor="bg-slate-500">
                  <div className="flex items-end justify-between mt-2">
                    <h3 className="text-4xl font-black">{estoque.reduce((acc, curr) => acc + curr.qtd, 0)}</h3>
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xl font-bold">Atividades Recentes</h4>
                    <button className="text-blue-500 text-xs font-bold hover:underline">Ver todas</button>
                  </div>
                  <div className="space-y-4">
                    {ordensServico.slice(0, 5).map(os => (
                      <div key={os.id} className="glass p-5 rounded-2xl border border-white/5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "p-3 rounded-xl",
                            os.status === 'Aberto' ? "bg-amber-500/10 text-amber-500" : "bg-emerald-500/10 text-emerald-500"
                          )}>
                            <Wrench size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-sm">{os.tipo}</p>
                            <p className="text-xs text-slate-500">{clientes.find(c => c.id === os.clienteId)?.nome || 'Cliente não encontrado'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={cn(
                            "text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest",
                            os.status === 'Aberto' ? "bg-amber-500/20 text-amber-500" : "bg-emerald-500/20 text-emerald-500"
                          )}>
                            {os.status}
                          </span>
                          <p className="text-[10px] text-slate-600 mt-2">{format(os.data.toDate(), "HH:mm '·' dd/MM")}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-6">
                  <h4 className="text-xl font-bold">Alertas de Estoque</h4>
                  <div className="space-y-4">
                    {estoque.filter(e => e.qtd < 5).map(item => (
                      <div key={item.id} className="glass p-5 rounded-2xl border border-red-500/20 flex items-center gap-4">
                        <div className="bg-red-500/10 p-3 rounded-xl text-red-500">
                          <AlertCircle size={20} />
                        </div>
                        <div>
                          <p className="font-bold text-sm">{item.nome}</p>
                          <p className="text-xs text-red-400 font-bold">Apenas {item.qtd} unidades!</p>
                        </div>
                      </div>
                    ))}
                    {estoque.filter(e => e.qtd < 5).length === 0 && (
                      <div className="glass p-8 rounded-2xl border border-white/5 text-center space-y-3">
                        <div className="bg-emerald-500/10 w-12 h-12 rounded-full flex items-center justify-center mx-auto text-emerald-500">
                          <CheckCircle2 size={24} />
                        </div>
                        <p className="text-sm text-slate-500">Tudo em ordem com seu estoque.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* CLIENTES */}
          {activeTab === 'clientes' && (
            <motion.div 
              key="clientes"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Gestão de Clientes</h2>
                  <p className="text-slate-500 font-medium">Visualize e gerencie sua base de contatos.</p>
                </div>
                <button 
                  onClick={() => {
                    setEditingCliente(null);
                    setClienteModalOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-2xl transition-all flex items-center gap-2 shadow-xl shadow-blue-600/20"
                >
                  <UserPlus size={20} /> Novo Cliente
                </button>
              </div>

              <div className="glass rounded-3xl overflow-hidden border border-white/5">
                <table className="w-full text-left">
                  <thead className="bg-white/5 text-slate-500 text-[10px] uppercase font-black tracking-[0.2em]">
                    <tr>
                      <th className="p-6">Nome / Empresa</th>
                      <th className="p-6">Documento</th>
                      <th className="p-6">Telefone</th>
                      <th className="p-6">Status</th>
                      <th className="p-6">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {clientes.map(c => (
                      <tr key={c.id} className="hover:bg-white/5 transition-colors group">
                        <td className="p-6">
                          <div className="font-bold text-white group-hover:text-blue-400 transition-colors">{c.nome}</div>
                          <div className="text-xs text-slate-500">{c.email}</div>
                          {(c as any).planoId && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-blue-400 font-bold uppercase">
                              <Component size={10} /> {planos.find(p => p.id === (c as any).planoId)?.nome}
                            </div>
                          )}
                        </td>
                        <td className="p-6 text-sm text-slate-400">{c.doc}</td>
                        <td className="p-6 text-sm text-slate-400">{c.tel}</td>
                        <td className="p-6">
                          <span className={cn(
                            "text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest",
                            c.status === 'Ativo' ? "bg-emerald-500/10 text-emerald-500" : "bg-slate-500/10 text-slate-500"
                          )}>
                            {c.status}
                          </span>
                        </td>
                        <td className="p-6">
                          <div className="flex gap-2">
                            <button 
                              onClick={() => {
                                setEditingCliente(c);
                                setClienteModalOpen(true);
                              }}
                              className="text-slate-600 hover:text-blue-400 transition-colors p-2"
                            >
                              <Settings size={16} />
                            </button>
                            <button 
                              onClick={() => deleteCliente(c.id)}
                              className="text-slate-600 hover:text-red-500 transition-colors p-2"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* ESTOQUE */}
          {activeTab === 'estoque' && (
            <motion.div 
              key="estoque"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Estoque</h2>
                  <p className="text-slate-500 font-medium">Controle de equipamentos e suprimentos.</p>
                </div>
                <button 
                  onClick={() => setEstoqueModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-2xl transition-all flex items-center gap-2 shadow-xl shadow-blue-600/20"
                >
                  <PlusCircle size={20} /> Adicionar Item
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {estoque.map(item => (
                  <Card 
                    key={item.id} 
                    title={item.cat} 
                    accentColor={item.qtd < 5 ? "bg-red-500" : "bg-blue-500"}
                  >
                    <div className="flex justify-between items-center">
                      <h4 className="text-xl font-bold">{item.nome}</h4>
                      <span className={cn(
                        "text-2xl font-black",
                        item.qtd < 5 ? "text-red-500" : "text-blue-400"
                      )}>{item.qtd} <span className="text-xs font-medium text-slate-500">un</span></span>
                    </div>
                  </Card>
                ))}
              </div>
            </motion.div>
          )}

          {/* OS */}
          {activeTab === 'servicos' && (
            <motion.div 
              key="os"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Ordens de Serviço</h2>
                  <p className="text-slate-500 font-medium">Acompanhe o andamento dos serviços técnicos.</p>
                </div>
                <button 
                  onClick={() => setOSModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-2xl transition-all flex items-center gap-2 shadow-xl shadow-blue-600/20"
                >
                  <FilePlus size={20} /> Nova OS
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {ordensServico.map(os => (
                  <div key={os.id} className="glass p-6 rounded-3xl flex items-center justify-between border border-white/5 hover:border-white/10 transition-all group">
                    <div className="flex items-center gap-6">
                      <div className={cn(
                        "p-4 rounded-2xl transition-transform group-hover:scale-110",
                        os.status === 'Aberto' ? "bg-amber-500/10 text-amber-500" : 
                        os.status === 'Em Andamento' ? "bg-blue-500/10 text-blue-500" :
                        "bg-emerald-500/10 text-emerald-500"
                      )}>
                        <Wrench size={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h4 className="font-bold text-lg">{os.tipo}</h4>
                          <span className="text-[10px] text-slate-600 font-mono">#{os.id.substring(0, 8)}</span>
                        </div>
                        <p className="text-sm text-slate-400 mb-1">{clientes.find(c => c.id === os.clienteId)?.nome || 'Cliente não encontrado'}</p>
                        <p className="text-xs text-slate-500 italic">"{os.desc}"</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-8">
                      <div className="text-right">
                        <p className="text-xs font-bold text-white">{format(os.data.toDate(), "dd 'de' MMM")}</p>
                        <p className="text-[10px] text-slate-600">{format(os.data.toDate(), "HH:mm")}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={cn(
                          "text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-[0.15em]",
                          os.status === 'Aberto' ? "bg-amber-500/20 text-amber-500" : 
                          os.status === 'Em Andamento' ? "bg-blue-500/20 text-blue-500" :
                          "bg-emerald-500/20 text-emerald-500"
                        )}>
                          {os.status}
                        </span>
                        <button className="text-slate-600 hover:text-white transition-colors">
                          <ChevronRight size={20} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* FINANCEIRO */}
          {activeTab === 'financeiro' && (
            <motion.div 
              key="financeiro"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Financeiro</h2>
                  <p className="text-slate-500 font-medium">Controle de fluxo de caixa e relatórios.</p>
                </div>
                <div className="flex gap-3">
                  <button className="bg-white/5 hover:bg-white/10 text-white font-bold py-3 px-6 rounded-2xl transition-all flex items-center gap-2 border border-white/5">
                    <Download size={20} /> Exportar CSV
                  </button>
                  <button className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-2xl transition-all shadow-xl shadow-blue-600/20">
                    Novo Lançamento
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <Card title="Contas a Receber" icon={TrendingUp} accentColor="bg-emerald-500">
                  <div className="space-y-4 mt-4">
                    {financeiro.filter(f => f.tipo === 'Receita').map(f => (
                      <div key={f.id} className="flex justify-between items-center p-3 rounded-xl hover:bg-white/5 transition-colors">
                        <div>
                          <p className="text-sm font-bold">{f.descricao}</p>
                          <p className="text-[10px] text-slate-500">{format(f.data.toDate(), "dd/MM/yyyy")}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-emerald-400">R$ {f.valor.toLocaleString('pt-BR')}</p>
                          <span className="text-[8px] font-bold uppercase tracking-widest text-slate-600">{f.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card title="Contas a Pagar" icon={AlertCircle} accentColor="bg-red-500">
                  <div className="space-y-4 mt-4">
                    {financeiro.filter(f => f.tipo === 'Despesa').map(f => (
                      <div key={f.id} className="flex justify-between items-center p-3 rounded-xl hover:bg-white/5 transition-colors">
                        <div>
                          <p className="text-sm font-bold">{f.descricao}</p>
                          <p className="text-[10px] text-slate-500">{format(f.data.toDate(), "dd/MM/yyyy")}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-red-400">R$ {f.valor.toLocaleString('pt-BR')}</p>
                          <span className="text-[8px] font-bold uppercase tracking-widest text-slate-600">{f.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </motion.div>
          )}

          {/* RELATÓRIOS */}
          {activeTab === 'relatorios' && (
            <motion.div 
              key="relatorios"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Relatórios Financeiros</h2>
                  <p className="text-slate-500 font-medium">Análise detalhada de receitas e despesas.</p>
                </div>
                <div className="flex gap-3">
                  <select 
                    value={reportYear}
                    onChange={(e) => setReportYear(Number(e.target.value))}
                    className="bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white text-sm font-bold"
                  >
                    {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select 
                    value={reportMonth}
                    onChange={(e) => setReportMonth(Number(e.target.value))}
                    className="bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white text-sm font-bold"
                  >
                    {['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((m, i) => (
                      <option key={i} value={i}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* MONTHLY SUMMARY */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {(() => {
                  const start = startOfMonth(new Date(reportYear, reportMonth));
                  const end = endOfMonth(new Date(reportYear, reportMonth));
                  const monthlyData = financeiro.filter(f => isWithinInterval(f.data.toDate(), { start, end }));
                  const income = monthlyData.filter(f => f.tipo === 'Receita').reduce((acc, curr) => acc + curr.valor, 0);
                  const expenses = monthlyData.filter(f => f.tipo === 'Despesa').reduce((acc, curr) => acc + curr.valor, 0);
                  const balance = income - expenses;

                  return (
                    <>
                      <Card title="Receita Mensal" icon={TrendingUp} accentColor="bg-emerald-500">
                        <p className="text-3xl font-black text-emerald-400 mt-2">R$ {income.toLocaleString('pt-BR')}</p>
                        <p className="text-[10px] text-slate-500 mt-1 font-bold uppercase tracking-widest">Total de entradas no mês</p>
                      </Card>
                      <Card title="Despesa Mensal" icon={AlertCircle} accentColor="bg-red-500">
                        <p className="text-3xl font-black text-red-400 mt-2">R$ {expenses.toLocaleString('pt-BR')}</p>
                        <p className="text-[10px] text-slate-500 mt-1 font-bold uppercase tracking-widest">Total de saídas no mês</p>
                      </Card>
                      <Card title="Saldo Mensal" icon={Banknote} accentColor="bg-blue-500">
                        <p className={cn("text-3xl font-black mt-2", balance >= 0 ? "text-blue-400" : "text-red-400")}>
                          R$ {balance.toLocaleString('pt-BR')}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1 font-bold uppercase tracking-widest">Lucro/Prejuízo do período</p>
                      </Card>
                      <Card title="Margem" icon={PieChartIcon} accentColor="bg-indigo-500">
                        <p className="text-3xl font-black text-indigo-400 mt-2">
                          {income > 0 ? ((balance / income) * 100).toFixed(1) : 0}%
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1 font-bold uppercase tracking-widest">Rentabilidade mensal</p>
                      </Card>
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* MONTHLY CHART */}
                <div className="glass p-8 rounded-[2.5rem] border border-white/5">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-bold">Comparativo Mensal ({reportYear})</h3>
                    <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest">
                      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> Receitas</div>
                      <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500"></div> Despesas</div>
                    </div>
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(() => {
                        const months = eachMonthOfInterval({
                          start: startOfYear(new Date(reportYear, 0)),
                          end: endOfYear(new Date(reportYear, 0))
                        });
                        return months.map(m => {
                          const start = startOfMonth(m);
                          const end = endOfMonth(m);
                          const monthly = financeiro.filter(f => isWithinInterval(f.data.toDate(), { start, end }));
                          return {
                            name: format(m, 'MMM', { locale: ptBR }),
                            receita: monthly.filter(f => f.tipo === 'Receita').reduce((acc, curr) => acc + curr.valor, 0),
                            despesa: monthly.filter(f => f.tipo === 'Despesa').reduce((acc, curr) => acc + curr.valor, 0)
                          };
                        });
                      })()}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 700 }} 
                          dy={10}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 700 }}
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px' }}
                          itemStyle={{ fontSize: '12px', fontWeight: 700 }}
                        />
                        <Bar dataKey="receita" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                        <Bar dataKey="despesa" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* EXPENSE DISTRIBUTION */}
                <div className="glass p-8 rounded-[2.5rem] border border-white/5">
                  <h3 className="text-xl font-bold mb-8">Distribuição de Fluxo (Mês Atual)</h3>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={(() => {
                            const start = startOfMonth(new Date(reportYear, reportMonth));
                            const end = endOfMonth(new Date(reportYear, reportMonth));
                            const monthly = financeiro.filter(f => isWithinInterval(f.data.toDate(), { start, end }));
                            const income = monthly.filter(f => f.tipo === 'Receita').reduce((acc, curr) => acc + curr.valor, 0);
                            const expenses = monthly.filter(f => f.tipo === 'Despesa').reduce((acc, curr) => acc + curr.valor, 0);
                            return [
                              { name: 'Receitas', value: income },
                              { name: 'Despesas', value: expenses }
                            ];
                          })()}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#10b981" />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px' }}
                        />
                        <Legend verticalAlign="bottom" height={36}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* ANNUAL SUMMARY */}
              <div className="glass p-8 rounded-[3rem] border border-white/5">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h3 className="text-2xl font-black">Resumo Anual {reportYear}</h3>
                    <p className="text-slate-500 text-sm">Visão consolidada do desempenho financeiro do ano.</p>
                  </div>
                  <div className="text-right">
                    {(() => {
                      const start = startOfYear(new Date(reportYear, 0));
                      const end = endOfYear(new Date(reportYear, 0));
                      const annualData = financeiro.filter(f => isWithinInterval(f.data.toDate(), { start, end }));
                      const income = annualData.filter(f => f.tipo === 'Receita').reduce((acc, curr) => acc + curr.valor, 0);
                      const expenses = annualData.filter(f => f.tipo === 'Despesa').reduce((acc, curr) => acc + curr.valor, 0);
                      const balance = income - expenses;
                      return (
                        <>
                          <p className={cn("text-4xl font-black", balance >= 0 ? "text-emerald-400" : "text-red-400")}>
                            R$ {balance.toLocaleString('pt-BR')}
                          </p>
                          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Saldo Anual Acumulado</p>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {(() => {
                    const start = startOfYear(new Date(reportYear, 0));
                    const end = endOfYear(new Date(reportYear, 0));
                    const annualData = financeiro.filter(f => isWithinInterval(f.data.toDate(), { start, end }));
                    const income = annualData.filter(f => f.tipo === 'Receita').reduce((acc, curr) => acc + curr.valor, 0);
                    const expenses = annualData.filter(f => f.tipo === 'Despesa').reduce((acc, curr) => acc + curr.valor, 0);
                    
                    return (
                      <>
                        <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Total Receitas</p>
                          <p className="text-2xl font-bold text-emerald-400">R$ {income.toLocaleString('pt-BR')}</p>
                        </div>
                        <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Total Despesas</p>
                          <p className="text-2xl font-bold text-red-400">R$ {expenses.toLocaleString('pt-BR')}</p>
                        </div>
                        <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Média Mensal</p>
                          <p className="text-2xl font-bold text-blue-400">R$ {(income / 12).toLocaleString('pt-BR')}</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </motion.div>
          )}

          {/* PLANOS */}
          {activeTab === 'planos' && (
            <motion.div 
              key="planos"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-4xl font-black tracking-tight">Planos de Serviço</h2>
                  <p className="text-slate-500 font-medium">Gerencie os planos oferecidos aos seus clientes.</p>
                </div>
                <button 
                  onClick={() => setPlanoModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-2xl transition-all flex items-center gap-2 shadow-xl shadow-blue-600/20"
                >
                  <PlusCircle size={20} /> Novo Plano
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {planos.map(plano => (
                  <div 
                    key={plano.id} 
                    onClick={() => handlePlanoClick(plano)}
                    className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col h-full relative group hover:border-blue-500/30 transition-all cursor-pointer"
                  >
                    <div className="mb-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="bg-blue-600/10 w-12 h-12 rounded-2xl flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
                          <Rocket size={24} />
                        </div>
                        <div className="flex gap-1">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPlano(plano);
                              setPlanoModalOpen(true);
                            }}
                            className="text-slate-600 hover:text-blue-400 transition-colors p-2"
                          >
                            <Settings size={16} />
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePlanoClick(plano.id);
                            }}
                            className="text-slate-600 hover:text-red-500 transition-colors p-2"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-2xl font-bold mb-1">{plano.nome}</h3>
                      <p className="text-slate-500 text-sm line-clamp-2">{plano.descricao}</p>
                    </div>
                    
                    <div className="mb-8">
                      <span className="text-4xl font-black text-white">R$ {plano.valor.toLocaleString('pt-BR')}</span>
                      <span className="text-slate-500 text-sm font-bold uppercase tracking-widest ml-2">/mês</span>
                    </div>

                    <div className="flex-1 space-y-4">
                      <div className="pt-4 border-t border-white/5">
                        <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-3">Clientes neste plano</p>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                          {clientes.filter(c => (c as any).planoId === plano.id).map(c => (
                            <div key={c.id} className="flex items-center justify-between p-2 rounded-lg bg-white/5 text-xs">
                              <span className="font-medium truncate mr-2">{c.nome}</span>
                              <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                            </div>
                          ))}
                          {clientes.filter(c => (c as any).planoId === plano.id).length === 0 && (
                            <p className="text-xs text-slate-600 italic">Nenhum cliente vinculado</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => {
                        setActiveTab('clientes');
                        setClienteModalOpen(true);
                      }}
                      className="mt-8 w-full py-3 rounded-xl border border-white/10 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all"
                    >
                      Vincular Cliente
                    </button>
                  </div>
                ))}
                
                {planos.length === 0 && (
                  <div className="col-span-full glass p-20 rounded-[3rem] border border-dashed border-white/10 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="bg-blue-600/10 p-6 rounded-full text-blue-500">
                      <Component size={48} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold">Nenhum plano cadastrado</h3>
                      <p className="text-slate-500 max-w-xs mx-auto">Comece criando seu primeiro plano de serviço para oferecer aos seus clientes.</p>
                    </div>
                    <button 
                      onClick={() => setPlanoModalOpen(true)}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-8 rounded-2xl transition-all"
                    >
                      Criar Primeiro Plano
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal 
        isOpen={isDeleteConfirmOpen} 
        onClose={() => setDeleteConfirmOpen(false)} 
        title="Confirmar Exclusão"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-4 p-4 bg-red-500/10 rounded-2xl border border-red-500/20">
            <div className="bg-red-500 p-3 rounded-xl text-white">
              <AlertCircle size={24} />
            </div>
            <div>
              <p className="font-bold text-red-400">Esta ação é irreversível!</p>
              <p className="text-xs text-slate-500">Você tem certeza que deseja excluir este plano de serviço?</p>
            </div>
          </div>

          <div className="flex gap-4">
            <button 
              onClick={() => setDeleteConfirmOpen(false)}
              className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 font-bold transition-all border border-white/5"
            >
              Cancelar
            </button>
            <button 
              onClick={confirmDeletePlano}
              className="flex-1 py-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-xl shadow-red-600/20"
            >
              Excluir Plano
            </button>
          </div>
        </div>
      </Modal>

      {/* PLAN DETAILS MODAL */}
      <Modal 
        isOpen={isPlanoDetailsOpen} 
        onClose={() => setPlanoDetailsOpen(false)} 
        title="Detalhes do Plano"
      >
        {selectedPlanoDetails && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Nome do Plano</p>
                  <p className="text-xl font-bold text-white">{selectedPlanoDetails.nome}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Valor Mensal</p>
                  <p className="text-3xl font-black text-blue-500">R$ {selectedPlanoDetails.valor.toLocaleString('pt-BR')}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Descrição</p>
                <p className="text-sm text-slate-400 leading-relaxed">{selectedPlanoDetails.descricao || 'Sem descrição informada.'}</p>
              </div>
            </div>

            <div className="pt-6 border-t border-white/5">
              <div className="flex justify-between items-center mb-4">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Clientes Vinculados</p>
                <span className="bg-blue-600/20 text-blue-400 text-[10px] font-bold px-2 py-1 rounded-full">
                  {clientes.filter(c => (c as any).planoId === selectedPlanoDetails.id).length} Clientes
                </span>
              </div>
              
              <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                {clientes.filter(c => (c as any).planoId === selectedPlanoDetails.id).map(c => (
                  <div key={c.id} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-blue-500/30 transition-all group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-600/10 flex items-center justify-center text-blue-500 text-[10px] font-bold">
                        {c.nome.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{c.nome}</p>
                        <p className="text-[10px] text-slate-500">{c.email}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setPlanoDetailsOpen(false);
                        setActiveTab('clientes');
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-blue-500 hover:text-blue-400"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                ))}
                
                {clientes.filter(c => (c as any).planoId === selectedPlanoDetails.id).length === 0 && (
                  <div className="text-center py-8 bg-white/5 rounded-2xl border border-dashed border-white/10">
                    <p className="text-sm text-slate-500 italic">Nenhum cliente vinculado a este plano.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4 pt-4">
              <button 
                onClick={() => {
                  setPlanoDetailsOpen(false);
                  setEditingPlano(selectedPlanoDetails);
                  setPlanoModalOpen(true);
                }}
                className="flex-1 py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2"
              >
                <Settings size={18} /> Editar Plano
              </button>
              <button 
                onClick={() => setPlanoDetailsOpen(false)}
                className="flex-1 py-4 rounded-2xl bg-white/5 hover:bg-white/10 font-bold transition-all border border-white/5"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODALS */}
      <Modal 
        isOpen={isClienteModalOpen} 
        onClose={() => {
          setClienteModalOpen(false);
          setEditingCliente(null);
        }} 
        title={editingCliente ? "Editar Cliente" : "Cadastro de Cliente"}
      >
        <form onSubmit={saveCliente} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Nome / Razão Social</label>
              <input name="nome" defaultValue={editingCliente?.nome} required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">CPF / CNPJ</label>
              <input name="doc" defaultValue={editingCliente?.doc} required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Telefone</label>
              <input name="tel" defaultValue={editingCliente?.tel} required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">E-mail</label>
              <input name="email" type="email" defaultValue={editingCliente?.email} required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="space-y-2 col-span-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Endereço Completo</label>
              <input name="end" defaultValue={editingCliente?.end} required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="space-y-2 col-span-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Vincular Plano</label>
              <select name="planoId" defaultValue={editingCliente?.planoId || ""} className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white">
                <option value="">Nenhum plano selecionado</option>
                {planos.map(p => <option key={p.id} value={p.id}>{p.nome} - R$ {p.valor.toLocaleString('pt-BR')}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => {
              setClienteModalOpen(false);
              setEditingCliente(null);
            }} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:text-white transition-colors">Cancelar</button>
            <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-600/20 transition-all">
              {editingCliente ? "Atualizar Cliente" : "Salvar Cliente"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal 
        isOpen={isEstoqueModalOpen} 
        onClose={() => setEstoqueModalOpen(false)} 
        title="Entrada de Equipamento"
      >
        <form onSubmit={saveEstoque} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Nome do Equipamento</label>
              <input name="nome" required placeholder="Ex: Câmera IP Intelbras" className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase ml-1">Quantidade</label>
                <input name="qtd" type="number" required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase ml-1">Categoria</label>
                <select name="cat" className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white">
                  <option>Câmeras / CFTV</option>
                  <option>Solar / Inversores</option>
                  <option>Redes / Roteadores</option>
                </select>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setEstoqueModalOpen(false)} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:text-white transition-colors">Cancelar</button>
            <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-600/20 transition-all">Cadastrar</button>
          </div>
        </form>
      </Modal>

      <Modal 
        isOpen={isOSModalOpen} 
        onClose={() => setOSModalOpen(false)} 
        title="Nova Ordem de Serviço"
      >
        <form onSubmit={saveOS} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Cliente</label>
              <select name="clienteId" required className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white">
                <option value="">Selecione o Cliente...</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Tipo de Serviço</label>
              <select name="tipo" className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white">
                <option>Instalação</option>
                <option>Manutenção</option>
                <option>Venda</option>
                <option>Projeto CFTV</option>
                <option>Projeto Solar</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Descrição</label>
              <textarea name="desc" required rows={4} className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white resize-none" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => setOSModalOpen(false)} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:text-white transition-colors">Cancelar</button>
            <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-600/20 transition-all">Gerar OS</button>
          </div>
        </form>
      </Modal>

      <Modal 
        isOpen={isPlanoModalOpen} 
        onClose={() => {
          setPlanoModalOpen(false);
          setEditingPlano(null);
        }} 
        title={editingPlano ? "Editar Plano" : "Cadastrar Novo Plano"}
      >
        <form onSubmit={savePlano} className="space-y-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase ml-1">Nome do Plano</label>
                <input name="nome" defaultValue={editingPlano?.nome} required placeholder="Ex: Plano Premium" className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase ml-1">Valor Mensal (R$)</label>
                <input name="valor" type="number" step="0.01" defaultValue={editingPlano?.valor} required placeholder="0,00" className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Descrição dos Benefícios</label>
              <textarea name="descricao" defaultValue={editingPlano?.descricao} rows={4} className="w-full bg-slate-900/50 border border-white/5 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-white resize-none" placeholder="Descreva o que está incluso neste plano..." />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => {
              setPlanoModalOpen(false);
              setEditingPlano(null);
            }} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:text-white transition-colors">Cancelar</button>
            <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-600/20 transition-all">
              {editingPlano ? "Salvar Alterações" : "Salvar Plano"}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
}

