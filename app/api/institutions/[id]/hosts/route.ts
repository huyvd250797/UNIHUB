import { z } from "zod";
import { authorize, dbCheck, audit } from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { AppError, normalizeHost } from "@/lib/server/security";
const schema = z.object({kind:z.enum(["api","db"]),hostname:z.string().min(1).max(253),allow_private:z.boolean().default(false)});
export const GET = route(async (_, context) => {
 const {id}=await context.params; const a=await authorize(id,"manage",true);
 const {data,error}=await a.admin.from("unihub_host_rules").select("*").eq("institution_id",id).order("hostname");dbCheck(error);
 return {hosts:data||[]};
});
export const POST = route(async (request,context)=>{
 const {id}=await context.params; const a=await authorize(id,"manage",true);
 if(!a.profile.is_global_admin) throw new AppError(403,"Chỉ quản trị tổng được thay đổi host được phép.");
 const data=schema.parse(await body(request));data.hostname=normalizeHost(data.hostname);
 const {error}=await a.admin.from("unihub_host_rules").upsert({...data,institution_id:id},{onConflict:"institution_id,kind,hostname"});dbCheck(error);
 await audit(a,id,"host.allowed",data);return {ok:true};
});
export const DELETE = route(async(request,context)=>{
 const {id}=await context.params;const a=await authorize(id,"manage",true);
 if(!a.profile.is_global_admin) throw new AppError(403,"Chỉ quản trị tổng được thay đổi host được phép.");
 const data=schema.parse(await body(request));const hostname=normalizeHost(data.hostname);
 const {error}=await a.admin.from("unihub_host_rules").delete().eq("institution_id",id).eq("kind",data.kind).eq("hostname",hostname);dbCheck(error);
 await audit(a,id,"host.revoked",{kind:data.kind,hostname});return {ok:true};
});
