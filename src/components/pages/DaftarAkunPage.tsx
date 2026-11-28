import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import type { Account, AccountGroup, NormalBalance } from '../../types/accounting';
import { ConfirmModal } from '../ConfirmModal';

const ACCOUNT_GROUPS: AccountGroup[] = [
  'Aset',
  'Kontra Aset',
  'Liabilitas',
  'Ekuitas',
  'Pendapatan',
  'Beban',
];

function defaultNormalBalance(group: AccountGroup): NormalBalance {
  if (group === 'Aset' || group === 'Beban') return 'Debit';
  return 'Kredit';
}

export function DaftarAkunPage() {
  const { state, usedAccountCodes, addAccount, updateAccount, deleteAccount } = useAccounting();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState<AccountGroup>('Beban');
  const [normalBalance, setNormalBalance] = useState<NormalBalance>('Debit');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.accounts]
      .sort((a, b) => a.code.localeCompare(b.code))
      .filter((acc) => {
        if (groupFilter !== 'ALL' && acc.group !== groupFilter) return false;
        if (!q) return true;
        return (
          acc.code.toLowerCase().includes(q) ||
          acc.name.toLowerCase().includes(q) ||
          acc.group.toLowerCase().includes(q)
        );
      });
  }, [state.accounts, search, groupFilter]);

  const openAddForm = () => {
    setEditingCode(null);
    setCode('');
    setName('');
    setGroup('Beban');
    setNormalBalance('Debit');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (acc: Account) => {
    setEditingCode(acc.code);
    setCode(acc.code);
    setName(acc.name);
    setGroup(acc.group);
    setNormalBalance(acc.normalBalance);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleGroupChange = (nextGroup: AccountGroup) => {
    setGroup(nextGroup);
    if (!editingCode) {
      setNormalBalance(defaultNormalBalance(nextGroup));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payload: Account = {
      code: code.trim(),
      name: name.trim(),
      group,
      normalBalance,
    };

    const res = editingCode
      ? updateAccount(editingCode, payload)
      : addAccount(payload);

    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal menyimpan akun.');
      return;
    }
    setFormOpen(false);
    setActionAlert(null);
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteCode) return;
    const res = deleteAccount(confirmDeleteCode);
    if (!res.ok) {
      setActionAlert(res.error || 'Akun tidak dapat dihapus.');
    } else {
      setActionAlert(null);
    }
    setConfirmDeleteCode(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-[#1F4E78]">Daftar Akun (Chart of Accounts)</h2>
            <p className="mt-1 text-xs text-slate-500">
              Akun baru otomatis masuk laporan sesuai Kelompok dan awalan kode (5xxx = HPP, 6xxx = Beban Operasional).
              Akun yang sudah dipakai di Jurnal Umum tidak dapat dihapus.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Akun
          </button>
        </div>

        {actionAlert && (
          <div className="mt-4 flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            <span>{actionAlert}</span>
            <button
              type="button"
              onClick={() => setActionAlert(null)}
              aria-label="Tutup peringatan"
              className="rounded p-1 text-red-500 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama akun..."
              aria-label="Cari kode atau nama akun"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
            />
          </div>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter kelompok akun"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
          >
            <option value="ALL">Semua Kelompok ({state.accounts.length})</option>
            {ACCOUNT_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Kode Akun</th>
                <th className="px-4 py-3 font-semibold">Nama Akun</th>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Kelompok</th>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Saldo Normal</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    Tidak ada akun yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isUsed = usedAccountCodes.has(acc.code);
                  return (
                    <tr key={acc.code} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1F4E78] whitespace-nowrap">
                        {acc.code}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {acc.name}
                        {isUsed && (
                          <span className="ml-2 text-xs font-normal text-slate-400">
                            · Terpakai di jurnal
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{acc.group}</td>
                      <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                        {acc.normalBalance}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(acc)}
                            aria-label={`Edit akun ${acc.code} ${acc.name}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isUsed}
                            onClick={() => setConfirmDeleteCode(acc.code)}
                            aria-label={`Hapus akun ${acc.code} ${acc.name}`}
                            title={
                              isUsed
                                ? 'Akun sudah dipakai di Jurnal Umum dan tidak dapat dihapus'
                                : 'Hapus akun'
                            }
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-form-title"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 id="account-form-title" className="text-base font-bold text-[#1F4E78]">
                {editingCode ? `Edit Akun ${editingCode}` : 'Tambah Akun Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form akun"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {errorMsg && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="acc-code" className="block text-xs font-semibold text-slate-700">
                  Kode Akun (Unik)
                </label>
                <input
                  id="acc-code"
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Contoh: 6107"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                />
              </div>

              <div>
                <label htmlFor="acc-name" className="block text-xs font-semibold text-slate-700">
                  Nama Akun
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Beban Internet & Telepon"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-group" className="block text-xs font-semibold text-slate-700">
                    Kelompok
                  </label>
                  <select
                    id="acc-group"
                    value={group}
                    onChange={(e) => handleGroupChange(e.target.value as AccountGroup)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                  >
                    {ACCOUNT_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="acc-normal" className="block text-xs font-semibold text-slate-700">
                    Saldo Normal
                  </label>
                  <select
                    id="acc-normal"
                    value={normalBalance}
                    onChange={(e) => setNormalBalance(e.target.value as NormalBalance)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                  >
                    <option value="Debit">Debit</option>
                    <option value="Kredit">Kredit</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59]"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteCode)}
        title="Hapus Akun?"
        message={`Apakah Anda yakin ingin menghapus akun ${confirmDeleteCode}? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Akun"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteCode(null)}
      />
    </div>
  );
}
