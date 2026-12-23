import { reactive } from 'vue';
import { api } from '../lib/api.js';

export function homeFor(role) {
  if (role === 'STUDENT') return '/mahasiswa';
  if (role === 'OFFICER') return '/petugas';
  if (role === 'ADMIN') return '/admin';
  return '/login';
}

export const auth = {
  state: reactive({
    user: null,
    ready: false,
  }),

  async ensureLoaded() {
    if (this.state.ready) return this.state.user;
    try {
      const data = await api('/auth/me', { skipAuthRedirect: true });
      this.state.user = data?.user ?? null;
    } catch {
      this.state.user = null;
    } finally {
      this.state.ready = true;
    }
    return this.state.user;
  },

  async login(email, password) {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthRedirect: true,
    });
    this.state.user = data?.user ?? null;
    this.state.ready = true;
    return this.state.user;
  },

  async register({ name, email, password }) {
    const data = await api('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      skipAuthRedirect: true,
    });
    return data?.user ?? null;
  },

  async logout() {
    try {
      await api('/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } finally {
      this.clear();
    }
  },

  clear() {
    this.state.user = null;
  },
};
