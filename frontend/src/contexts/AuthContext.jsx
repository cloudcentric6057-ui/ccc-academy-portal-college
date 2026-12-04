import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/portal.service.js';

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  COLLEGE_COORDINATOR: 'Coordinator',
  TRAINER: 'Trainer',
  STUDENT: 'Student',
};

export function homePathForRole(roleCode) {
  switch (roleCode) {
    case 'SUPER_ADMIN':
    case 'ADMIN':
      return '/admin/dashboard';
    case 'COLLEGE_COORDINATOR':
      return '/coordinator/dashboard';
    case 'TRAINER':
      return '/trainer/dashboard';
    case 'STUDENT':
      return '/student/dashboard';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await authService.me();
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const adminLogin = useCallback(
    async (email, password) => {
      await authService.adminLogin(email, password);
      return refreshUser();
    },
    [refreshUser],
  );

  const studentLogin = useCallback(
    async (payload) => {
      await authService.studentPasswordLogin(payload);
      return refreshUser();
    },
    [refreshUser],
  );

  const trainerLogin = useCallback(
    async (salesforceProductionUsername, password) => {
      await authService.trainerPasswordLogin(salesforceProductionUsername, password);
      return refreshUser();
    },
    [refreshUser],
  );

  const coordinatorLogin = useCallback(
    async (salesforceProductionUsername, password) => {
      await authService.coordinatorPasswordLogin(salesforceProductionUsername, password);
      return refreshUser();
    },
    [refreshUser],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const roleCode = user?.role?.code || null;
  const permissions = user?.permissions || [];

  const hasPermission = useCallback(
    (perm) => roleCode === 'SUPER_ADMIN' || permissions.includes(perm),
    [roleCode, permissions],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        roleCode,
        permissions,
        loading,
        isAuthenticated: Boolean(user),
        refreshUser,
        adminLogin,
        studentLogin,
        trainerLogin,
        coordinatorLogin,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
