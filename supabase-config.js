window.VIDEON_CONFIG = {
  supabaseUrl: 'https://xsirzfqcfqkvyrvdzajm.supabase.co',
  supabaseAnonKey: 'sb_publishable_9GwNFMhZaCW1vEuc4syKlg_AVYmrnuW'
};

window.VIDEON_SUPABASE = window.VIDEON_SUPABASE || {};
window.VIDEON_SUPABASE.client = window.supabase
  ? window.supabase.createClient(
      window.VIDEON_CONFIG.supabaseUrl,
      window.VIDEON_CONFIG.supabaseAnonKey,
      {
        auth: {
          // PKCE: la vuelta del inicio de sesión solo vale en el navegador que lo empezó.
          // Así nadie puede meterte en otra cuenta con un enlace trucado.
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    )
  : null;