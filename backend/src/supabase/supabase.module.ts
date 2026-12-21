import { Global, Module } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { loadEnv } from '../config/env.js';
import type { Database } from './database.types.js';

export const SUPABASE = Symbol('SUPABASE');
export type Supabase = SupabaseClient<Database>;

@Global()
@Module({
  providers: [
    {
      provide: SUPABASE,
      useFactory: (): Supabase => {
        const env = loadEnv();
        // The secret key bypasses RLS: it must never reach the frontend.
        return createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
      },
    },
  ],
  exports: [SUPABASE],
})
export class SupabaseModule {}
