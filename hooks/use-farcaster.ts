"use client"

import { useState, useEffect, useCallback } from 'react';
import type { FarcasterUser } from '@/lib/farcaster';
import { api, clearCsrfToken, SESSION_TOKEN_KEY } from '@/lib/api';
import { sdk } from '@farcaster/miniapp-sdk';
import { readMiniAppUser } from '@/lib/miniapp-user';

export function useFarcaster() {
  const [user, setUser] = useState<FarcasterUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [minLoadingTime, setMinLoadingTime] = useState(false);
  const signIn = useCallback(async () => {
    console.log('signIn called');

    try {
      setIsLoading(true);
      setError(null);
      
      // For mini-apps, we need to use the SDK's authentication flow
      console.log('Getting user context from SDK...');
      const context = await sdk.context;
      console.log('SDK context user fid:', context?.user?.fid);
      const miniUser = readMiniAppUser(context);
      if (!miniUser) {
        throw new Error('No user FID available from this mini app client');
      }

      // Verify with our backend
      const res = await api('/api/auth/farcaster', {
        method: 'POST',
        body: JSON.stringify({
          action: 'miniapp-auth',
          fid: miniUser.fid,
          username: miniUser.username,
          displayName: miniUser.displayName,
          pfpUrl: miniUser.pfpUrl,
          context: context
        }),
      });
      
      if (res.success && typeof res.token === 'string' && res.token.length > 0) {
        console.log('✅ Authentication successful, user:', res.user?.fid);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem(SESSION_TOKEN_KEY, res.token);
          sessionStorage.setItem('farcaster_user', JSON.stringify(res.user));
          sessionStorage.setItem('farcaster_authenticated', 'true');
        }
        setUser(res.user);
        setIsAuthenticated(true);
        setError(null);
      } else {
        throw new Error(res.error || 'Failed to authenticate.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed';
      console.error("❌ Authentication error:", err);
      setError(message);
      // Don't set isLoading to false here - let the minimum loading time logic handle it
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api('/api/auth/signout', { method: 'POST' });
      clearCsrfToken();
    } catch (error) {
      console.error('Sign out failed:', error);
    } finally {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(SESSION_TOKEN_KEY);
        sessionStorage.removeItem('farcaster_user');
        sessionStorage.removeItem('farcaster_authenticated');
      }
      setUser(null);
      setIsAuthenticated(false);
    }
  }, []);

  // Ensure minimum loading time to prevent flashing
  useEffect(() => {
    const timer = setTimeout(() => {
      setMinLoadingTime(true);
    }, 800); // Show splash for at least 800ms
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const initialize = () => {
      // Try to restore auth state from sessionStorage first
      if (typeof window !== 'undefined') {
        const storedUser = sessionStorage.getItem('farcaster_user');
        const storedAuth = sessionStorage.getItem('farcaster_authenticated');
        const storedToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
        
        if (storedUser && storedAuth === 'true' && storedToken) {
          try {
            const user = JSON.parse(storedUser);
            console.log('🔄 Restored auth state from sessionStorage:', user.fid);
            setUser(user);
            setIsAuthenticated(true);
            // Don't set loading to false immediately - wait for minimum time
          } catch (err) {
            console.error('Failed to parse stored user:', err);
          }
        }
      }
    };
    initialize();
  }, []);

  // Auto sign-in when component mounts and user is not authenticated
  useEffect(() => {
    if (!isAuthenticated && !error && !user) {
      console.log('Auto-signing in...');
      // Add a small delay to ensure everything is initialized
      const timer = setTimeout(() => {
        signIn();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  // Only stop loading when minimum time has passed AND auth state is resolved
  useEffect(() => {
    if (minLoadingTime && (isAuthenticated || error || (!user && !isAuthenticated))) {
      setIsLoading(false);
    }
  }, [minLoadingTime, isAuthenticated, error, user]);

  return { 
    user, 
    isAuthenticated, 
    isLoading, 
    error,
    signIn, 
    signOut, 
    setUser
  };
}
