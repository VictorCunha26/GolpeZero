// Does not print credentials or send any network requests.
const required = ["GEMINI_API_KEY", "SUPABASE_URL", "ANALYSIS_HASH_KEY"];
const missing = required.filter(key => !process.env[key]?.trim());
if (!process.env.SUPABASE_SECRET_KEY?.trim() && !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) missing.push("SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY)");
if (process.env.ANALYSIS_HASH_KEY && process.env.ANALYSIS_HASH_KEY.trim().length < 32) missing.push("ANALYSIS_HASH_KEY deve ter pelo menos 32 caracteres");
if (process.env.SUPABASE_URL) {
  try {
    const url = new URL(process.env.SUPABASE_URL.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw Error();
  } catch { missing.push("SUPABASE_URL deve ser uma origem HTTPS válida"); }
}
if (missing.length) {
  console.error("Configuração incompleta:\n- " + missing.join("\n- "));
  process.exitCode = 1;
} else console.log("Variáveis presentes. Valide as integrações reais com /api/health e uma análise de teste.");
