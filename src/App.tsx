/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseList } from './components/ExpenseList';
import { TotalSummary } from './components/TotalSummary';
import {
  Expense,
  ExpenseCategory,
  LanguageMode,
  bi,
  formatINR,
} from './types/expense';

const STORAGE_KEY_EXPENSES = 'dainik_kharch_expenses_v1';
const STORAGE_KEY_LANG = 'dainik_kharch_lang_v1';

function loadInitialExpenses(): Expense[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_EXPENSES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Expense =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.amount === 'number' &&
        Number.isFinite(item.amount) &&
        typeof item.category === 'string' &&
        typeof item.createdAt === 'number',
    );
  } catch {
    return [];
  }
}

function loadInitialLang(): LanguageMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_LANG);
    if (raw === 'en' || raw === 'hi' || raw === 'both') return raw;
    return 'both';
  } catch {
    return 'both';
  }
}

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>(loadInitialExpenses);
  const [lang, setLang] = useState<LanguageMode>(loadInitialLang);
  const [activeFilter, setActiveFilter] = useState<'All' | ExpenseCategory>('All');
  const [deletedUndo, setDeletedUndo] = useState<{
    item: Expense;
    index: number;
  } | null>(null);

  const itemInputRef = useRef<HTMLInputElement | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(expenses));
    } catch {
      // Ignore storage quota errors
    }
  }, [expenses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_LANG, lang);
    } catch {
      // Ignore storage quota errors
    }
  }, [lang]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses],
  );

  const handleAddExpense = (newItem: {
    name: string;
    amount: number;
    category: ExpenseCategory;
  }) => {
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    const entry: Expense = {
      id,
      name: newItem.name,
      amount: newItem.amount,
      category: newItem.category,
      createdAt: Date.now(),
    };

    setExpenses((prev) => [entry, ...prev]);

    // If user filtered by another category, switch to the newly added category or All so they see it immediately
    if (activeFilter !== 'All' && activeFilter !== newItem.category) {
      setActiveFilter('All');
    }
  };

  const handleDeleteExpense = (id: string) => {
    const index = expenses.findIndex((item) => item.id === id);
    if (index === -1) return;
    const item = expenses[index];

    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
    setDeletedUndo({ item, index });

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedUndo(null);
    }, 4500);
  };

  const handleUndoDelete = () => {
    if (!deletedUndo) return;
    const { item, index } = deletedUndo;
    setExpenses((prev) => {
      if (prev.some((exp) => exp.id === item.id)) return prev;
      const next = [...prev];
      const insertAt = Math.min(index, next.length);
      next.splice(insertAt, 0, item);
      return next;
    });
    setDeletedUndo(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  };

  const handleClearAll = () => {
    setExpenses([]);
    setDeletedUndo(null);
  };

  const handleQuickAddFocus = () => {
    itemInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      itemInputRef.current?.focus();
    }, 150);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF7] text-slate-900">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-emerald-950/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#summary"
            className="text-base sm:text-lg font-bold tracking-tight text-emerald-900 whitespace-nowrap shrink-0"
          >
            {bi(lang, 'Dainik Kharch', 'दैनिक खर्च')}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#summary"
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              {bi(lang, 'Total', 'कुल खर्च')}
            </a>
            <a
              href="#add-expense"
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              {bi(lang, 'Add', 'जोड़ें')}
            </a>
            <a
              href="#expense-list"
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              {bi(lang, 'History', 'सूची')}
            </a>
          </nav>

          <button
            type="button"
            onClick={handleQuickAddFocus}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {bi(lang, '+ Add Expense', '+ नया खर्च')}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
        <TotalSummary
          expenses={expenses}
          totalAmount={totalAmount}
          lang={lang}
          onLangChange={setLang}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <ExpenseForm
              lang={lang}
              onAddExpense={handleAddExpense}
              inputRef={itemInputRef}
            />
          </div>

          <div className="lg:col-span-7">
            <ExpenseList
              expenses={expenses}
              lang={lang}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              onDeleteExpense={handleDeleteExpense}
              onClearAll={handleClearAll}
            />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center text-xs text-slate-500">
        {bi(
          lang,
          'Saved locally on your device',
          'आपके डिवाइस पर सुरक्षित',
        )}
      </footer>

      {/* Compact Undo Toast on Delete */}
      {deletedUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-auto z-40"
        >
          <div className="bg-slate-900 text-white rounded-2xl shadow-lg px-4 py-2.5 flex items-center justify-between gap-4 max-w-md mx-auto">
            <p className="text-xs sm:text-sm truncate">
              {bi(lang, 'Removed', 'हटाया गया')}:{' '}
              <span className="font-semibold">{deletedUndo.item.name}</span> (
              {formatINR(deletedUndo.item.amount)})
            </p>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndoDelete}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi(lang, 'Undo', 'वापस लाएं')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDeletedUndo(null)}
                aria-label={bi(lang, 'Dismiss', 'बंद करें')}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
