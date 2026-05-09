import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI, setAccessToken, clearAccessToken } from '../services/api';
import { initSocket, disconnectSocket } from '../services/socket';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isLoading: true,
      isAuthenticated: false,

      setUser: (user) => set({ user }),

      initialize: async () => {
        try {
          const { data } = await authAPI.refresh();
          const { user, accessToken } = data.data;
          setAccessToken(accessToken);
          set({ user, accessToken, isAuthenticated: true, isLoading: false });
          initSocket(accessToken);
        } catch (error) {
          clearAccessToken();
          set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
        }
      },

      register: async (formData) => {
        const { data } = await authAPI.register(formData);
        const { user, accessToken } = data.data;
        setAccessToken(accessToken);
        set({ user, accessToken, isAuthenticated: true });
        initSocket(accessToken);
        return user;
      },

      login: async (credentials) => {
        const { data } = await authAPI.login(credentials);
        const { user, accessToken } = data.data;
        setAccessToken(accessToken);
        set({ user, accessToken, isAuthenticated: true });
        initSocket(accessToken);
        return user;
      },

      logout: async () => {
        try {
          await authAPI.logout();
        } catch (e) {}
        clearAccessToken();
        disconnectSocket();
        set({ user: null, accessToken: null, isAuthenticated: false });
      },

      updateUser: (updates) => {
        set(state => ({ user: { ...state.user, ...updates } }));
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user }), // Only persist user, not token
    }
  )
);

export default useAuthStore;
