import { create } from 'zustand';
import { User, Workspace } from '../types';
import { setApiAuth, api } from '../lib/api';
import { joinWorkspaceRoom, leaveWorkspaceRoom } from '../lib/socket';

const SESSION_KEY = 'instaflow_has_session';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, workspaces: Workspace[], currentWorkspace?: Workspace) => void;
  setAccessToken: (token: string) => void;
  switchWorkspace: (workspace: Workspace) => void;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  workspaces: [],
  currentWorkspace: null,
  isAuthenticated: false,
  isLoading: true,

  setAuth: (user, accessToken, workspaces, currentWorkspace) => {
    localStorage.setItem(SESSION_KEY, 'true');
    const activeWorkspace = currentWorkspace || workspaces[0] || null;
    setApiAuth(accessToken, activeWorkspace?.id || null);

    if (activeWorkspace) {
      joinWorkspaceRoom(activeWorkspace.id);
    }

    set({
      user,
      accessToken,
      workspaces,
      currentWorkspace: activeWorkspace,
      isAuthenticated: true,
      isLoading: false,
    });
  },

  setAccessToken: (token: string) => {
    const ws = get().currentWorkspace;
    setApiAuth(token, ws?.id || null);
    set({ accessToken: token });
  },

  switchWorkspace: (workspace: Workspace) => {
    const prevWs = get().currentWorkspace;
    if (prevWs) {
      leaveWorkspaceRoom(prevWs.id);
    }

    setApiAuth(get().accessToken, workspace.id);
    joinWorkspaceRoom(workspace.id);

    set({ currentWorkspace: workspace });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network failure on logout
    } finally {
      localStorage.removeItem(SESSION_KEY);
      const prevWs = get().currentWorkspace;
      if (prevWs) {
        leaveWorkspaceRoom(prevWs.id);
      }
      setApiAuth(null, null);
      set({
        user: null,
        accessToken: null,
        workspaces: [],
        currentWorkspace: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  initializeAuth: async () => {
    // Only attempt refresh if the user previously had an active session
    const hasSession = localStorage.getItem(SESSION_KEY);
    if (!hasSession) {
      setApiAuth(null, null);
      set({
        user: null,
        accessToken: null,
        workspaces: [],
        currentWorkspace: null,
        isAuthenticated: false,
        isLoading: false,
      });
      return;
    }

    try {
      // Try refresh cookie to recover session
      const refreshRes = await api.post('/auth/refresh');
      const { accessToken, user } = refreshRes.data.data;

      // Get user profile & workspaces
      setApiAuth(accessToken, null);
      const meRes = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const { workspaces } = meRes.data.data;
      const defaultWs =
        workspaces.find((w: Workspace) => w.id === user.defaultWorkspaceId) ||
        workspaces[0] ||
        null;

      if (defaultWs) {
        setApiAuth(accessToken, defaultWs.id);
        joinWorkspaceRoom(defaultWs.id);
      }

      set({
        user,
        accessToken,
        workspaces,
        currentWorkspace: defaultWs,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch {
      localStorage.removeItem(SESSION_KEY);
      setApiAuth(null, null);
      set({
        user: null,
        accessToken: null,
        workspaces: [],
        currentWorkspace: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },
}));
