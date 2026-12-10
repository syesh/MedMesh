import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_URL
    : '';

const supabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Role preview (local, unauthenticated persona switcher) is for development and
 * evaluation only. It is disabled in production builds unless explicitly enabled
 * with VITE_ENABLE_ROLE_PREVIEW=true.
 */
export const ROLE_PREVIEW_ENABLED =
  typeof import.meta !== 'undefined' && import.meta.env
    ? Boolean(import.meta.env.DEV) || import.meta.env.VITE_ENABLE_ROLE_PREVIEW === 'true'
    : false;
