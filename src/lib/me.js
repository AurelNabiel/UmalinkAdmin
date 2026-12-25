'use client';

import { createContext, useContext } from 'react';

// Konteks info pengguna aktif (role & turunannya) dari layout dashboard.
// Dipakai halaman untuk menyesuaikan UI per peran (mis. sembunyikan aksi admin).
export const MeContext = createContext(null);
export const useMe = () => useContext(MeContext);
