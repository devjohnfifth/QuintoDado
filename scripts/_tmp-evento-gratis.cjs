const fs=require("node:fs"),path=require("node:path");
for(const l of fs.readFileSync(path.join(process.cwd(),".env.local"),"utf8").split(/\r?\n/)){
  const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if(m) process.env[m[1]]??=m[2].replace(/^["']|["']$/g,"");
}
const {createClient}=require("@supabase/supabase-js");
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
(async()=>{
  const {data:p}=await db.from("profiles").select("id").limit(1).single();
  await db.from("eventos").delete().eq("slug","__teste-gratis");
  const {data:e,error}=await db.from("eventos").insert({
    slug:"__teste-gratis", titulo:"Teste gratuito", descricao:"Temporário de verificação.",
    modalidade:"online", cidade_uf:null, data_inicio:"2026-12-20",
    horario_inicio:"19:00", horario_fim:"22:00", status:"publicado", vendas_abertas:true, criado_por:p.id,
  }).select("id").single();
  if(error) return console.error("ERRO:",error.message);
  await db.from("evento_ingresso_tipos").insert({evento_id:e.id,nome:"Participante",preco_centavos:0});
  console.log("criado");
})();
