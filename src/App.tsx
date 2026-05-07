import React, { useState, useEffect, useMemo } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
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
  orderBy
} from 'firebase/firestore';
import { Transaction, BorrowLend, TransactionType, BorrowLendType, BorrowLendStatus, Category, Saving, SavingType } from './types';
import { 
  LayoutDashboard, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  HandCoins, 
  History, 
  Plus, 
  LogOut, 
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Calendar as CalendarIcon,
  AlertCircle,
  Download,
  Settings,
  Smartphone,
  Share2,
  PiggyBank
} from 'lucide-react';
import { Button } from './components/ui/button';
import { Badge } from './components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from './components/ui/popover';
import { Calendar } from './components/ui/calendar';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval, Interval } from 'date-fns';
import { cn } from './lib/utils';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';

// --- Components ---

const BottomNav = ({ activeTab, onTabChange }: { activeTab: string, onTabChange: (tab: string) => void }) => {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'transactions', label: 'History', icon: History },
    { id: 'borrow-lend', label: 'Debt', icon: HandCoins },
    { id: 'savings', label: 'Savings', icon: PiggyBank },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-t md:hidden flex items-center justify-around h-16 pb-safe px-4 shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "flex flex-col items-center justify-center gap-1 w-full h-full transition-all duration-300 relative",
              isActive ? "text-primary scale-110" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className={cn("w-5 h-5 transition-transform", isActive && "stroke-[2.5px]")} />
            <span className={cn("text-[10px] font-bold tracking-tight transition-all", isActive ? "opacity-100" : "opacity-80")}>
              {tab.label}
            </span>
            {isActive && (
              <motion.div 
                layoutId="activeTab"
                className="absolute -top-[1px] w-8 h-[3px] bg-primary rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
};

const PWAInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowPrompt(false);
    }
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 animate-in slide-in-from-bottom-5">
      <Card className="bg-primary text-primary-foreground shadow-2xl">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5" />
            <div className="text-sm font-medium">Add FinTrack to home screen?</div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowPrompt(false)} className="text-primary-foreground hover:bg-primary-foreground/10">
              Later
            </Button>
            <Button variant="secondary" size="sm" onClick={handleInstall} className="font-bold">
              Install
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const Navbar = () => {
  const { user, logout } = useAuth();
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40">
      <div className="container flex h-16 items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-2 rounded-xl">
            <Wallet className="w-5 h-5 text-primary stroke-[2.5px]" />
          </div>
          <span className="text-xl font-black tracking-tighter">FinTrack</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-xs font-bold text-muted-foreground truncate max-w-[150px]">{user?.email}</span>
            <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Premium User</span>
          </div>
          <Button variant="ghost" size="icon" className="rounded-full hover:bg-destructive/10 hover:text-destructive transition-colors" onClick={() => logout()}>
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </header>
  );
};

const SummaryCard = ({ title, amount, icon: Icon, trend, color }: { title: string, amount: number, icon: any, trend?: string, color: string }) => (
  <Card className="overflow-hidden border-none shadow-lg bg-background ring-1 ring-border/50">
    <CardContent className="p-5">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{title}</p>
          <h3 className={cn("text-xl sm:text-2xl font-black tracking-tighter", color)}>
            ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
          {trend && (
            <p className="text-[10px] font-bold text-muted-foreground/60 uppercase bg-muted/50 px-1.5 py-0.5 rounded inline-block">
              {trend}
            </p>
          )}
        </div>
        <div className={cn("p-3 rounded-2xl bg-muted/50 flex items-center justify-center", color)}>
          <Icon className="w-6 h-6 stroke-[2.5px]" />
        </div>
      </div>
    </CardContent>
  </Card>
);

// --- Main App Content ---

const AppContent = () => {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [borrowLend, setBorrowLend] = useState<BorrowLend[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [savings, setSavings] = useState<Saving[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isTxDialogOpen, setIsTxDialogOpen] = useState(false);
  const [isBLDialogOpen, setIsBLDialogOpen] = useState(false);
  const [isCatDialogOpen, setIsCatDialogOpen] = useState(false);
  const [isSavingDialogOpen, setIsSavingDialogOpen] = useState(false);

  // Form States
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txDate, setTxDate] = useState<Date>(new Date());
  const [txNotes, setTxNotes] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<TransactionType>('expense');

  const [blType, setBlType] = useState<BorrowLendType>('borrow');
  const [blPerson, setBlPerson] = useState('');
  const [blAmount, setBlAmount] = useState('');
  const [blDate, setBlDate] = useState<Date>(new Date());
  const [blNotes, setBlNotes] = useState('');

  const [savingType, setSavingType] = useState<SavingType>('deposit');
  const [savingAmount, setSavingAmount] = useState('');
  const [savingNotes, setSavingNotes] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [filterMonth, setFilterMonth] = useState<string>(format(new Date(), 'MM'));
  const [filterYear, setFilterYear] = useState<string>(format(new Date(), 'yyyy'));

  const [isAddingNewCat, setIsAddingNewCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');

  useEffect(() => {
    if (!user) return;

    const txQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const blQuery = query(
      collection(db, 'borrowLend'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribeTx = onSnapshot(txQuery, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'transactions'));

    const unsubscribeBl = onSnapshot(blQuery, (snapshot) => {
      setBorrowLend(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BorrowLend)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'borrowLend'));

    const catQuery = query(
      collection(db, 'categories'),
      where('userId', '==', user.uid)
    );

    const unsubscribeCat = onSnapshot(catQuery, (snapshot) => {
      setCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Category)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'categories'));

    const savQuery = query(
      collection(db, 'savings'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc')
    );

    const unsubscribeSav = onSnapshot(savQuery, (snapshot) => {
      setSavings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Saving)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'savings'));

    return () => {
      unsubscribeTx();
      unsubscribeBl();
      unsubscribeCat();
      unsubscribeSav();
    };
  }, [user]);

  const handleAddCategory = async () => {
    if (!user || !newCatName) return;
    try {
      await addDoc(collection(db, 'categories'), {
        userId: user.uid,
        name: newCatName,
        type: newCatType
      });
      setNewCatName('');
      toast.success('Category added');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'categories');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
      toast.success('Category deleted');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
    }
  };

  const filteredCategories = useMemo(() => {
    const defaultExpenses = ['Food', 'Transport', 'Bills', 'Shopping', 'Entertainment', 'Health', 'Other'];
    const defaultIncome = ['Salary', 'Freelance', 'Gift', 'Investment', 'Other'];
    
    const custom = categories.filter(c => c.type === txType).map(c => c.name);
    const defaults = txType === 'expense' ? defaultExpenses : defaultIncome;
    
    return Array.from(new Set([...defaults, ...custom]));
  }, [categories, txType]);

  const handleAddTransaction = async () => {
    if (!user || !txAmount || !txCategory) return;
    try {
      await addDoc(collection(db, 'transactions'), {
        userId: user.uid,
        type: txType,
        amount: parseFloat(txAmount),
        category: txCategory,
        date: Timestamp.fromDate(txDate),
        notes: txNotes
      });
      setIsTxDialogOpen(false);
      setTxAmount('');
      setTxCategory('');
      setTxNotes('');
      setIsAddingNewCat(false);
      setQuickCatName('');
      toast.success('Transaction added successfully');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'transactions');
    }
  };

  const handleAddBorrowLend = async () => {
    if (!user || !blAmount || !blPerson) return;
    try {
      await addDoc(collection(db, 'borrowLend'), {
        userId: user.uid,
        personName: blPerson,
        amount: parseFloat(blAmount),
        date: Timestamp.fromDate(blDate),
        type: blType,
        status: 'pending',
        notes: blNotes
      });
      setIsBLDialogOpen(false);
      setBlAmount('');
      setBlPerson('');
      setBlNotes('');
      toast.success('Record added successfully');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'borrowLend');
    }
  };

  const handleAddSaving = async () => {
    if (!user || !savingAmount) return;
    try {
      await addDoc(collection(db, 'savings'), {
        userId: user.uid,
        type: savingType,
        amount: parseFloat(savingAmount),
        date: Timestamp.fromDate(new Date()),
        notes: savingNotes
      });
      setIsSavingDialogOpen(false);
      setSavingAmount('');
      setSavingNotes('');
      toast.success(savingType === 'deposit' ? 'Added to savings' : 'Withdrawn from savings');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'savings');
    }
  };

  const handleToggleBLStatus = async (record: BorrowLend) => {
    if (!record.id) return;
    try {
      await updateDoc(doc(db, 'borrowLend', record.id), {
        status: record.status === 'pending' ? 'paid' : 'pending'
      });
      toast.success('Status updated');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `borrowLend/${record.id}`);
    }
  };

  const handleDeleteTx = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
      toast.success('Transaction deleted');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `transactions/${id}`);
    }
  };

  const handleDeleteBL = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'borrowLend', id));
      toast.success('Record deleted');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `borrowLend/${id}`);
    }
  };

  const handleDeleteSaving = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'savings', id));
      toast.success('Saving record deleted');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `savings/${id}`);
    }
  };

  // Calculations
  const totals = useMemo(() => {
    const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const borrowed = borrowLend.filter(b => b.type === 'borrow' && b.status === 'pending').reduce((sum, b) => sum + b.amount, 0);
    const lent = borrowLend.filter(b => b.type === 'lend' && b.status === 'pending').reduce((sum, b) => sum + b.amount, 0);
    
    const savingsDeposit = savings.filter(s => s.type === 'deposit').reduce((sum, s) => sum + s.amount, 0);
    const savingsWithdraw = savings.filter(s => s.type === 'withdraw').reduce((sum, s) => sum + s.amount, 0);
    const savingsBalance = savingsDeposit - savingsWithdraw;

    return { 
      income, 
      expense, 
      balance: income - expense - savingsDeposit + savingsWithdraw, 
      borrowed, 
      lent,
      savingsBalance
    };
  }, [transactions, borrowLend, savings]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const matchesSearch = t.category.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           (t.notes?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
      
      const date = t.date.toDate();
      
      if (dateRange === 'custom') {
        const monthMatch = filterMonth === 'all' || format(date, 'MM') === filterMonth;
        const yearMatch = filterYear === 'all' || format(date, 'yyyy') === filterYear;
        return matchesSearch && monthMatch && yearMatch;
      }

      if (dateRange === 'all') return matchesSearch;
      
      const now = new Date();
      let interval: Interval;
      
      if (dateRange === 'today') interval = { start: startOfDay(now), end: endOfDay(now) };
      else if (dateRange === 'week') interval = { start: startOfWeek(now), end: endOfWeek(now) };
      else interval = { start: startOfMonth(now), end: endOfMonth(now) };
      
      return matchesSearch && isWithinInterval(date, interval);
    });
  }, [transactions, searchTerm, dateRange, filterMonth, filterYear]);

  const chartData = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return format(d, 'MMM dd');
    }).reverse();

    return last7Days.map(day => {
      const dayTxs = transactions.filter(t => format(t.date.toDate(), 'MMM dd') === day);
      return {
        name: day,
        income: dayTxs.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0),
        expense: dayTxs.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0)
      };
    });
  }, [transactions]);

  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
      categories[t.category] = (categories[t.category] || 0) + t.amount;
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  }, [transactions]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

  const handleExportCSV = () => {
    const headers = ['Date', 'Type', 'Amount', 'Category', 'Notes'];
    const rows = filteredTransactions.map(t => [
      format(t.date.toDate(), 'yyyy-MM-dd'),
      t.type,
      t.amount,
      t.category,
      t.notes || ''
    ]);
    
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `fintrack_report_${format(new Date(), 'yyyyMMdd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Report exported successfully');
  };

  return (
    <div className="min-h-screen bg-muted/30 pb-24 md:pb-12">
      <Navbar />
      <main className="container mx-auto px-4 py-8">
        {totals.borrowed > 0 && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600" />
              <p className="text-sm text-rose-800 font-medium">
                You have <span className="font-bold">${totals.borrowed.toFixed(2)}</span> in pending borrowed money.
              </p>
            </div>
            <Button variant="ghost" size="sm" className="text-rose-600 hover:text-rose-700 hover:bg-rose-100" onClick={() => setActiveTab('borrow-lend')}>
              View Details
            </Button>
          </div>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <TabsList className="hidden md:grid w-auto grid-cols-4 h-12 p-1 bg-muted/50 rounded-xl border">
              <TabsTrigger value="dashboard" className="flex items-center gap-2 px-6 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <LayoutDashboard className="w-4 h-4" />
                <span className="text-sm font-semibold">Dashboard</span>
              </TabsTrigger>
              <TabsTrigger value="transactions" className="flex items-center gap-2 px-6 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <History className="w-4 h-4" />
                <span className="text-sm font-semibold">History</span>
              </TabsTrigger>
              <TabsTrigger value="borrow-lend" className="flex items-center gap-2 px-6 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <HandCoins className="w-4 h-4" />
                <span className="text-sm font-semibold">Debt</span>
              </TabsTrigger>
              <TabsTrigger value="savings" className="flex items-center gap-2 px-6 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <PiggyBank className="w-4 h-4" />
                <span className="text-sm font-semibold">Savings</span>
              </TabsTrigger>
            </TabsList>

            <div className="w-full md:w-auto overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-2">
              <div className="flex items-center gap-3 min-w-max md:justify-end">
                <Dialog open={isTxDialogOpen} onOpenChange={setIsTxDialogOpen}>
                  <DialogTrigger render={<Button title="New Entry" className="h-11 w-11 p-0 rounded-2xl shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center justify-center" />}>
                    <Plus className="w-5 h-5 stroke-[3px]" />
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>New Transaction</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Tabs value={txType} onValueChange={(v) => setTxType(v as TransactionType)} className="w-full">
                          <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="expense">Expense</TabsTrigger>
                            <TabsTrigger value="income">Income</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="amount">Amount</Label>
                        <Input id="amount" type="number" placeholder="0.00" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="category">Category</Label>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 px-2 text-[10px] font-bold uppercase tracking-wider text-primary"
                            onClick={() => setIsAddingNewCat(!isAddingNewCat)}
                          >
                            {isAddingNewCat ? 'Cancel' : '+ New Category'}
                          </Button>
                        </div>
                        
                        {isAddingNewCat ? (
                          <div className="flex gap-2">
                            <Input 
                              placeholder="Category name..." 
                              value={quickCatName} 
                              onChange={(e) => setQuickCatName(e.target.value)}
                              className="h-10"
                            />
                            <Button 
                              size="sm" 
                              onClick={async () => {
                                if (!quickCatName || !user) return;
                                try {
                                  await addDoc(collection(db, 'categories'), {
                                    userId: user.uid,
                                    name: quickCatName,
                                    type: txType
                                  });
                                  setTxCategory(quickCatName);
                                  setQuickCatName('');
                                  setIsAddingNewCat(false);
                                  toast.success('Category created');
                                } catch (e) {
                                  toast.error('Failed to create category');
                                }
                              }}
                            >
                              Add
                            </Button>
                          </div>
                        ) : (
                          <Select value={txCategory} onValueChange={setTxCategory}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent>
                              {filteredCategories.map(cat => (
                                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>Date</Label>
                        <Popover>
                          <PopoverTrigger render={
                            <Button variant="outline" className="w-full justify-start text-left font-normal">
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {txDate ? format(txDate, "PPP") : <span>Pick a date</span>}
                            </Button>
                          } />
                          <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={txDate} onSelect={(d) => d && setTxDate(d)} initialFocus />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Input id="notes" placeholder="Add a note..." value={txNotes} onChange={(e) => setTxNotes(e.target.value)} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button onClick={handleAddTransaction} className="w-full">Save Transaction</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isBLDialogOpen} onOpenChange={setIsBLDialogOpen}>
                  <DialogTrigger render={<Button variant="outline" title="Debt / Borrow / Lend" className="h-11 w-11 p-0 rounded-2xl border-2 hover:bg-muted/50 transition-all active:scale-95 flex items-center justify-center" />}>
                    <HandCoins className="w-5 h-5 stroke-[2px]" />
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>New Borrow/Lend Record</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Tabs value={blType} onValueChange={(v) => setBlType(v as BorrowLendType)} className="w-full">
                          <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="borrow">Borrow</TabsTrigger>
                            <TabsTrigger value="lend">Lend</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="person">Person Name</Label>
                        <Input id="person" placeholder="Who?" value={blPerson} onChange={(e) => setBlPerson(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="blAmount">Amount</Label>
                        <Input id="blAmount" type="number" placeholder="0.00" value={blAmount} onChange={(e) => setBlAmount(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Date</Label>
                        <Popover>
                          <PopoverTrigger render={
                            <Button variant="outline" className="w-full justify-start text-left font-normal">
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {blDate ? format(blDate, "PPP") : <span>Pick a date</span>}
                            </Button>
                          } />
                          <PopoverContent className="w-auto p-0">
                            <Calendar mode="single" selected={blDate} onSelect={(d) => d && setBlDate(d)} initialFocus />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="blNotes">Notes (Optional)</Label>
                        <Input id="blNotes" placeholder="Add a note..." value={blNotes} onChange={(e) => setBlNotes(e.target.value)} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button onClick={handleAddBorrowLend} className="w-full">Save Record</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isSavingDialogOpen} onOpenChange={setIsSavingDialogOpen}>
                  <DialogTrigger render={<Button variant="outline" title="Savings Entry" className="h-11 w-11 p-0 rounded-2xl border-2 hover:bg-muted/50 transition-all active:scale-95 flex items-center justify-center" />}>
                    <PiggyBank className="w-5 h-5 stroke-[2px]" />
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Savings Entry</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Tabs value={savingType} onValueChange={(v) => setSavingType(v as SavingType)} className="w-full">
                          <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="deposit">Deposit</TabsTrigger>
                            <TabsTrigger value="withdraw">Withdraw</TabsTrigger>
                          </TabsList>
                        </Tabs>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sAmount">Amount</Label>
                        <Input id="sAmount" type="number" placeholder="0.00" value={savingAmount} onChange={(e) => setSavingAmount(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sNotes">Notes (Optional)</Label>
                        <Input id="sNotes" placeholder="What's this for?" value={savingNotes} onChange={(e) => setSavingNotes(e.target.value)} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button onClick={handleAddSaving} className="w-full">Save Entry</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isCatDialogOpen} onOpenChange={setIsCatDialogOpen}>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Manage Categories</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                      <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                        <Label>Add New Category</Label>
                        <div className="flex flex-col gap-3">
                          <Tabs value={newCatType} onValueChange={(v) => setNewCatType(v as TransactionType)} className="w-full">
                            <TabsList className="grid w-full grid-cols-2">
                              <TabsTrigger value="expense">Expense</TabsTrigger>
                              <TabsTrigger value="income">Income</TabsTrigger>
                            </TabsList>
                          </Tabs>
                          <div className="flex gap-2">
                            <Input 
                              placeholder="Category name..." 
                              value={newCatName} 
                              onChange={(e) => setNewCatName(e.target.value)}
                            />
                            <Button onClick={handleAddCategory}>Add</Button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <Label>Your Custom Categories</Label>
                        <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2">
                          {categories.length === 0 ? (
                            <p className="text-sm text-center text-muted-foreground py-4">No custom categories yet.</p>
                          ) : (
                            categories.map(cat => (
                              <div key={cat.id} className="flex items-center justify-between p-2 rounded border bg-card">
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="text-[10px] uppercase">
                                    {cat.type}
                                  </Badge>
                                  <span className="text-sm font-medium">{cat.name}</span>
                                </div>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => cat.id && handleDeleteCategory(cat.id)}>
                                  <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                                </Button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>

          <TabsContent value="dashboard" className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SummaryCard title="Total Income" amount={totals.income} icon={ArrowUpCircle} color="text-emerald-500" />
              <SummaryCard title="Total Expenses" amount={totals.expense} icon={ArrowDownCircle} color="text-rose-500" />
              <SummaryCard title="Current Balance" amount={totals.balance} icon={Wallet} color="text-blue-500" trend="Main account" />
              <SummaryCard title="Savings Balance" amount={totals.savingsBalance} icon={PiggyBank} color="text-amber-500" trend="Separate account" />
            </div>

            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
               <SummaryCard title="Net Debt" amount={totals.lent - totals.borrowed} icon={HandCoins} color={totals.lent >= totals.borrowed ? "text-emerald-500" : "text-rose-500"} trend={`Lent: $${totals.lent} | Borrowed: $${totals.borrowed}`} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Income vs Expenses</CardTitle>
                  <CardDescription>Last 7 days overview</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Expense by Category</CardTitle>
                  <CardDescription>Distribution of spending</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-4 space-y-2">
                    {categoryData.slice(0, 4).map((cat, i) => (
                      <div key={cat.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                          <span>{cat.name}</span>
                        </div>
                        <span className="font-medium">${cat.value.toFixed(0)}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="transactions" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Transaction History</CardTitle>
                    <CardDescription>Manage your income and expenses</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleExportCSV}>
                      <Download className="w-4 h-4 mr-2" /> Export CSV
                    </Button>
                    <div className="relative w-full md:w-64">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input placeholder="Search..." className="pl-8" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Select value={dateRange} onValueChange={(v) => setDateRange(v as any)}>
                        <SelectTrigger className="w-[120px]">
                          <Filter className="w-4 h-4 mr-2" />
                          <SelectValue placeholder="Period" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Time</SelectItem>
                          <SelectItem value="today">Today</SelectItem>
                          <SelectItem value="week">This Week</SelectItem>
                          <SelectItem value="month">This Month</SelectItem>
                          <SelectItem value="custom">Month/Year</SelectItem>
                        </SelectContent>
                      </Select>

                      {dateRange === 'custom' && (
                        <>
                          <Select value={filterMonth} onValueChange={setFilterMonth}>
                            <SelectTrigger className="w-[100px]">
                              <SelectValue placeholder="Month" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All</SelectItem>
                              {Array.from({ length: 12 }, (_, i) => {
                                const m = (i + 1).toString().padStart(2, '0');
                                return <SelectItem key={m} value={m}>{format(new Date(2024, i, 1), 'MMMM')}</SelectItem>
                              })}
                            </SelectContent>
                          </Select>
                          <Select value={filterYear} onValueChange={setFilterYear}>
                            <SelectTrigger className="w-[100px]">
                              <SelectValue placeholder="Year" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All</SelectItem>
                              {Array.from({ length: 5 }, (_, i) => {
                                const y = (new Date().getFullYear() - i).toString();
                                return <SelectItem key={y} value={y}>{y}</SelectItem>
                              })}
                            </SelectContent>
                          </Select>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTransactions.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No transactions found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredTransactions.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="font-medium">
                              {format(tx.date.toDate(), 'MMM dd, yyyy')}
                            </TableCell>
                            <TableCell>
                              <Badge variant={tx.type === 'income' ? 'default' : 'secondary'} className={tx.type === 'income' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : 'bg-rose-100 text-rose-700 hover:bg-rose-100'}>
                                {tx.category}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-muted-foreground">
                              {tx.notes || '-'}
                            </TableCell>
                            <TableCell className={cn("text-right font-bold", tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600')}>
                              {tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
                            </TableCell>
                            <TableCell>
                              <Button variant="ghost" size="icon" onClick={() => tx.id && handleDeleteTx(tx.id)}>
                                <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="borrow-lend" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingDown className="w-5 h-5 text-rose-500" />
                    Money Borrowed
                  </CardTitle>
                  <CardDescription>People you owe money to</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {borrowLend.filter(b => b.type === 'borrow').length === 0 ? (
                      <p className="text-center py-4 text-muted-foreground text-sm">No records found.</p>
                    ) : (
                      borrowLend.filter(b => b.type === 'borrow').map((record) => (
                        <div key={record.id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                          <div className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-full", record.status === 'paid' ? "bg-emerald-100" : "bg-rose-100")}>
                              {record.status === 'paid' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-rose-600" />}
                            </div>
                            <div>
                              <p className="font-medium">{record.personName}</p>
                              <p className="text-xs text-muted-foreground">{format(record.date.toDate(), 'MMM dd')}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className={cn("font-bold", record.status === 'paid' ? "text-muted-foreground line-through" : "text-rose-600")}>
                                ${record.amount.toFixed(2)}
                              </p>
                              <Badge variant="outline" className="text-[10px] h-5">
                                {record.status.toUpperCase()}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleToggleBLStatus(record)}>
                                <CheckCircle2 className={cn("w-4 h-4", record.status === 'paid' ? "text-emerald-600" : "text-muted-foreground")} />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => record.id && handleDeleteBL(record.id)}>
                                <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                    Money Lent
                  </CardTitle>
                  <CardDescription>People who owe you money</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {borrowLend.filter(b => b.type === 'lend').length === 0 ? (
                      <p className="text-center py-4 text-muted-foreground text-sm">No records found.</p>
                    ) : (
                      borrowLend.filter(b => b.type === 'lend').map((record) => (
                        <div key={record.id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                          <div className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-full", record.status === 'paid' ? "bg-emerald-100" : "bg-blue-100")}>
                              {record.status === 'paid' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-blue-600" />}
                            </div>
                            <div>
                              <p className="font-medium">{record.personName}</p>
                              <p className="text-xs text-muted-foreground">{format(record.date.toDate(), 'MMM dd')}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className={cn("font-bold", record.status === 'paid' ? "text-muted-foreground line-through" : "text-emerald-600")}>
                                ${record.amount.toFixed(2)}
                              </p>
                              <Badge variant="outline" className="text-[10px] h-5">
                                {record.status.toUpperCase()}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleToggleBLStatus(record)}>
                                <CheckCircle2 className={cn("w-4 h-4", record.status === 'paid' ? "text-emerald-600" : "text-muted-foreground")} />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => record.id && handleDeleteBL(record.id)}>
                                <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="savings" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                       <PiggyBank className="w-5 h-5 text-amber-500" />
                       Savings History
                    </CardTitle>
                    <CardDescription>Track your deposits and withdrawals</CardDescription>
                  </div>
                  <Button onClick={() => setIsSavingDialogOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" /> New Entry
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {savings.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No savings records found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        savings.map((s) => (
                          <TableRow key={s.id}>
                            <TableCell className="font-medium">
                              {format(s.date.toDate(), 'MMM dd, yyyy')}
                            </TableCell>
                            <TableCell>
                              <Badge variant={s.type === 'deposit' ? 'default' : 'secondary'} className={s.type === 'deposit' ? 'bg-amber-100 text-amber-700 hover:bg-amber-100' : 'bg-blue-100 text-blue-700 hover:bg-blue-100'}>
                                {s.type.toUpperCase()}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-muted-foreground">
                              {s.notes || '-'}
                            </TableCell>
                            <TableCell className={cn("text-right font-bold", s.type === 'deposit' ? 'text-amber-600' : 'text-blue-600')}>
                              {s.type === 'deposit' ? '+' : '-'}${s.amount.toFixed(2)}
                            </TableCell>
                            <TableCell>
                              <Button variant="ghost" size="icon" onClick={() => s.id && handleDeleteSaving(s.id)}>
                                <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
};

const LoginPage = () => {
  const { signIn } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto bg-primary p-4 rounded-2xl w-fit">
            <Wallet className="w-10 h-10 text-primary-foreground" />
          </div>
          <div className="space-y-2">
            <CardTitle className="text-3xl font-bold">Welcome to FinTrack</CardTitle>
            <CardDescription>Your personal finance companion. Track expenses, manage debts, and grow your wealth.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button className="w-full h-12 text-lg" onClick={signIn}>
            Sign in with Google
          </Button>
          <p className="text-xs text-center text-muted-foreground">
            Secure authentication powered by Firebase
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

const MainApp = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return user ? <AppContent /> : <LoginPage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainApp />
        <PWAInstallPrompt />
        {/* Pass active tab state to BottomNav if it was easily accessible, but since MainApp handles its own state, let's look at how to structure this */}
        <Toaster position="top-center" />
      </AuthProvider>
    </ErrorBoundary>
  );
}
