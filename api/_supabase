import { createClient } from "@supabase/supabase-js";
export function adminDb(){return createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});}
export function json(res,status,body){res.status(status).setHeader("Content-Type","application/json").send(JSON.stringify(body));}
