// Conexión a Supabase (solo para guardar imágenes)
const SUPABASE_URL = 'https://cabrxdcisqzeufbxtlxv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_udm0ylGaV4IWy4XC1ZPEBw_kGHVbhG9';
var clienteSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);