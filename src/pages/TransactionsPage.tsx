import { useState, useEffect, useCallback } from "react";
import TransactionFilters from "../components/TransactionFilters";
import TransactionTable from "../components/TransactionTable";
import TransferModal from "../components/TransferModal";
import type { Account, Category, Transaction } from "../types";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [transferOpen, setTransferOpen] = useState(false);
  const [filters, setFilters] = useState<{
    categoryId?: string;
    accountId?: string;
    type?: string;
  }>({});

  const perPage = 10;

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(page));
    if (filters.categoryId) params.set("categoryId", filters.categoryId);
    if (filters.accountId) params.set("accountId", filters.accountId);
    if (filters.type) params.set("type", filters.type);

    const res = await fetch(`/api/transactions?${params.toString()}`);
    const data = await res.json();
    setTransactions(data.transactions);
    setTotalCount(data.totalCount);
    setLoading(false);
  }, [page, filters]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    Promise.all([
      fetch("/api/accounts").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([accData, catData]) => {
      setAccounts(accData.accounts);
      setCategories(catData.categories);
    });
  }, []);

  function handleFilter(newFilters: typeof filters) {
    setFilters(newFilters);
    setPage(1);
  }

  return (
    <>
      {/* Page Header & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="text-[32px] leading-[40px] tracking-[-0.02em] font-bold text-on-surface mb-1">
            Riwayat Transaksi
          </h2>
          <p className="text-[16px] leading-[24px] text-on-surface-variant">
            Kelola dan pantau semua arus kas masuk dan keluar bisnis Anda.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setTransferOpen(true)}
            className="flex items-center gap-2 px-6 py-2.5 bg-surface-container-lowest border border-primary text-primary text-[14px] leading-[20px] tracking-[0.05em] font-semibold rounded-xl hover:bg-primary hover:text-white transition-all shadow-sm"
          >
            <span className="material-symbols-outlined">sync_alt</span>
            Transfer Antar Kas
          </button>
          <button className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white text-[14px] leading-[20px] tracking-[0.05em] font-semibold rounded-xl hover:bg-primary-container transition-all shadow-md">
            <span className="material-symbols-outlined">download</span>
            Ekspor Laporan
          </button>
        </div>
      </div>

      {/* Filters */}
      <TransactionFilters
        accounts={accounts}
        categories={categories}
        onFilter={handleFilter}
      />

      {/* Transaction Table */}
      {loading ? (
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-12 text-center">
          <span className="material-symbols-outlined text-[48px] text-primary animate-spin">
            progress_activity
          </span>
          <p className="mt-4 text-on-surface-variant">Memuat data...</p>
        </div>
      ) : (
        <TransactionTable
          transactions={transactions}
          page={page}
          totalCount={totalCount}
          perPage={perPage}
          onPageChange={setPage}
        />
      )}

      <TransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        accounts={accounts}
        onSuccess={fetchTransactions}
      />
    </>
  );
}
