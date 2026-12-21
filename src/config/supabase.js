import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const SUPABASE_URL = '';

const SUPABASE_ANON_KEY = '';

const supabaseConfig = {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, supabaseConfig);

export const TABLES = {
  USERS: 'users',
  INTERVIEWS: 'interviews',
  PRACTICE_PROBLEMS: 'practice_problems',
  CODE_REVIEWS: 'code_reviews',
  PORTFOLIO_ITEMS: 'portfolio_items',
  SPACED_REPETITION: 'spaced_repetition',
  SYNC_LOG: 'sync_log',
};

export default supabase;
