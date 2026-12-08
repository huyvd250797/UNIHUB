"use client";
import {useState,useEffect,useCallback} from "react";
import {api} from "@/lib/client-api";
type Rule={kind:"api"|"db";hostname:string;allow_private:boolean};
export function HostPolicy({institutionId,canEdit}:{institutionId:string;canEdit:boolean}) {
 const [hosts,setHosts]=useState<Rule[]>([]),[host,setHost]=useState(""),[kind,setKind]=useState<"api"|"db">("db"),[internal,setInternal]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const path=`/api/institutions/${institutionId}/hosts`;
 const load=useCallback(async()=>{try{const result=await api(path);setHosts(result.hosts);}catch(e){setError(e instanceof Error?e.message:"Không tải được host.");}},[path]);
 useEffect(()=>{void load();},[load]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError("");try{await api(path,{method:"POST",body:JSON.stringify({kind,hostname:host,allow_private:internal})});setHost("");setInternal(false);await load();}catch(e){setError(e instanceof Error?e.message:"Không lưu được host.");}finally{setBusy(false);}};
 const remove=async(rule:Rule)=>{setBusy(true);setError("");try{await api(path,{method:"DELETE",body:JSON.stringify(rule)});await load();}catch(e){setError(e instanceof Error?e.message:"Không xóa được host.");}finally{setBusy(false);}};
 return <section className="panel host-policy"><span className="eyebrow">QUYỀN KẾT NỐI CỦA ĐƠN VỊ</span><h2>Host được phép</h2><p>Quản trị tổng thêm hostname tại đây, sau đó nhập database, cổng, tài khoản và mật khẩu trong Cấu hình nguồn. Thay đổi có hiệu lực cho lần truy cập tiếp theo, không cần deploy lại.</p>
 {error&&<p role="alert" className="form-error">{error}</p>}
 <div className="table-scroll"><table className="data-table"><thead><tr><th>Loại</th><th>Hostname / IP</th><th>Mạng nội bộ</th>{canEdit&&<th>Thao tác</th>}</tr></thead><tbody>{hosts.map(r=><tr key={r.kind+r.hostname}><td>{r.kind==="api"?"API":"Database"}</td><td>{r.hostname}</td><td>{r.allow_private?"Cho phép":"Chặn"}</td>{canEdit&&<td><button className="button" disabled={busy} onClick={()=>void remove(r)} aria-label={`Thu hồi ${r.kind} ${r.hostname}`}>Thu hồi</button></td>}</tr>)}</tbody></table></div>
 {!hosts.length&&<p className="muted">Chưa cho phép host nào cho đơn vị này.</p>}
 {canEdit?<form onSubmit={save} className="host-policy-form"><label className="field"><span>Loại host</span><select aria-label="Loại host" value={kind} onChange={e=>setKind(e.target.value as "api"|"db")}><option value="db">Database</option><option value="api">API</option></select></label><label className="field"><span>Hostname / IP *</span><input required value={host} onChange={e=>setHost(e.target.value)} placeholder="db.truong.edu.vn hoặc 10.0.0.20"/></label><label className="field"><span>Truy cập mạng nội bộ</span><select aria-label="Truy cập mạng nội bộ" value={String(internal)} onChange={e=>setInternal(e.target.value==="true")}><option value="false">Chặn địa chỉ nội bộ</option><option value="true">Cho phép cho host này</option></select></label><button className="button primary" disabled={busy}>{busy?"Đang lưu…":"Cho phép host"}</button></form>:<p className="muted">Liên hệ quản trị tổng để thêm hoặc thu hồi host.</p>}
 <small className="muted">Chỉ nhập hostname/IP, không gồm https://, cổng hoặc đường dẫn. Cho phép host không tự tạo đường mạng từ Vercel tới database nội bộ. Khi thu hồi, các lần truy cập mới bị chặn; dữ liệu đã tải trong phiên vẫn còn.</small></section>;
}
