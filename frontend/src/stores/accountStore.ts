import { create } from 'zustand';
import { InstagramAccount } from '../types';
import { api } from '../lib/api';

interface AccountState {
  accounts: InstagramAccount[];
  selectedAccountId: string; // 'all' or specific account id
  isLoading: boolean;
  fetchAccounts: () => Promise<void>;
  selectAccount: (accountId: string) => void;
  getSelectedAccount: () => InstagramAccount | undefined;
}

export const useAccountStore = create<AccountState>((set, get) => ({
  accounts: [],
  selectedAccountId: 'all',
  isLoading: false,

  fetchAccounts: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/instagram-accounts');
      const accounts = response.data?.data || [];
      set({ accounts, isLoading: false });

      // If current selection is invalid or none, keep 'all' or select default
      const currentSelected = get().selectedAccountId;
      if (currentSelected !== 'all') {
        const match = accounts.find((a: InstagramAccount) => a.id === currentSelected);
        if (!match) {
          set({ selectedAccountId: 'all' });
        }
      }
    } catch {
      set({ isLoading: false });
    }
  },

  selectAccount: (accountId: string) => {
    set({ selectedAccountId: accountId });
  },

  getSelectedAccount: () => {
    const { accounts, selectedAccountId } = get();
    if (selectedAccountId === 'all') return undefined;
    return accounts.find((a) => a.id === selectedAccountId);
  },
}));

