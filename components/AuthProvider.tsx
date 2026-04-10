"use client";

import { createContext, useContext, useEffect, useState } from 'react';
import { insforge } from '@/lib/insforge';
import { useRouter, usePathname } from 'next/navigation';

interface UserProfile {
  id: string;
  email: string;
  name?: string;
  username?: string;
  avatar_url?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  signInWithOAuth: (provider: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  signInWithOAuth: async () => {},
  signOut: async () => {},
  updateProfile: async () => {}
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const initAuth = async () => {
      try {
        const { data } = await insforge.auth.getCurrentUser();
        if (data?.user) {
          setUser({
            id: data.user.id,
            email: data.user.email,
            ...data.user.profile
          });
        }
      } catch (err) {
        console.error("Auth init error:", err);
      } finally {
        setIsLoading(false);
      }
    };
    initAuth();
  }, []);

  useEffect(() => {
    if (!isLoading && user && !user.username && pathname !== '/setup') {
      router.push('/setup');
    } else if (!isLoading && user && user.username && (pathname === '/login' || pathname === '/setup' || pathname === '/')) {
      router.push('/chat');
    } else if (!isLoading && !user && pathname === '/chat') {
      router.push('/login');
    }
  }, [user, isLoading, pathname, router]);


  const signInWithOAuth = async (provider: string) => {
    await insforge.auth.signInWithOAuth({ provider, redirectTo: window.location.origin + '/chat' });
  };

  const signOut = async () => {
    await insforge.auth.signOut();
    setUser(null);
    router.push('/');
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    const { data, error } = await insforge.auth.setProfile(updates);
    if (error) throw error;
    if (data) {
      setUser((prev) => prev ? { ...prev, ...data } : null);
    } else {
      throw new Error("Failed to update profile");
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithOAuth, signOut, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
