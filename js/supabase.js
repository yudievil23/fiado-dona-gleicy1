const SUPABASE_URL = 'https://lmjqxqwleipdcxufbexb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5bclK8_s5W-_m0P6pLRJBg_Dhplcgu2';

const DEVICE_ID = (() => {
  const key = 'dg_device_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
  }
  return id;
})();

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);