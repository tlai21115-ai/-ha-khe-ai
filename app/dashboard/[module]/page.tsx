import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { modules, type Field, type ModuleKey } from "@/lib/modules";
import { currentUser } from "@/lib/auth";
import { saveRecord,deleteRecord } from "@/actions";
import Link from "next/link";
const valid=Object.keys(modules) as ModuleKey[];
function display(v:any){if(v===null||v===undefined||v==="")return "—";if(v instanceof Date)return v.toLocaleDateString("vi-VN");return String(v)}
export default async function ModulePage({params,searchParams}:{params:Promise<{module:string}>;searchParams:Promise<{edit?:string|string[]}>}){
 const user=await currentUser(); if(!user)redirect("/login");
 const {module}=await params;
 if(module==="assistant")return <Assistant/>;
 if(!valid.includes(module as ModuleKey))notFound();
 const key=module as ModuleKey;const cfg=modules[key];const canEdit=user&&["ADMIN","EDITOR"].includes(user.role);
 const { edit } = await searchParams;
 const model = (prisma as any)[cfg.model];
 const [rows, editing] = await Promise.all([
   model.findMany({orderBy:[{updatedAt:"desc"},{id:"asc"}],take:200}),
   canEdit && typeof edit === "string" && edit
     ? model.findUnique({ where: { id: edit } })
     : null,
 ]);
 return <><div className="eyebrow">PHÂN HỆ QUẢN LÝ</div><h1 className="heading">{cfg.title}</h1><p className="muted">{cfg.description}</p>
 <div className="card section" id="record-form">
   <div className="sectionhead"><h2>{editing ? "Sửa hồ sơ" : "Thêm hồ sơ mới"}</h2><span className="pill">{rows.length} bản ghi gần nhất</span></div>
   {canEdit ? <>
     {edit && !editing && <p role="status">Không tìm thấy hồ sơ cần sửa.</p>}
     <form action={saveRecord.bind(null,key)} className="recordform" key={editing?.id ?? "new"}>
       {editing && <input type="hidden" name="id" value={editing.id}/>}
       {cfg.fields.map((field) => <RecordField key={field.key} field={field} value={editing?.[field.key]}/>)}
       <button className="btn" type="submit">Lưu hồ sơ</button>
       {editing && <Link className="btn secondary" href={`/dashboard/${key}#record-form`}>Hủy sửa</Link>}
     </form>
   </> : <p className="muted">Tài khoản chỉ xem. Liên hệ quản trị viên để được cấp quyền chỉnh sửa.</p>}
 </div>
 <div className="card section"><div className="sectionhead"><h2>Danh sách hồ sơ</h2><div><a className="btn secondary" href={`/dashboard/${key}/export?format=xlsx`}>Xuất Excel</a>{" "}<a className="btn secondary" href={`/dashboard/${key}/export`}>Xuất CSV</a></div></div><div className="tablewrap"><table className="table"><thead><tr>{cfg.fields.map((f:any)=><th key={f.key}>{f.label}</th>)}{canEdit&&<th>Thao tác</th>}</tr></thead><tbody>{rows.length?rows.map((row:any)=><tr key={row.id}>{cfg.fields.map((f:any)=><td key={f.key}>{key==="households" && f.key==="headName" ? <Link href={`/dashboard/households/${row.id}`}>{display(row[f.key])}</Link> : display(row[f.key])}</td>)}{canEdit&&<td><Link className="btn secondary" href={`/dashboard/${key}?edit=${encodeURIComponent(row.id)}#record-form`}>Sửa</Link>{key!=="households"&&<form action={deleteRecord.bind(null,key)}><input type="hidden" name="id" value={row.id}/><button className="btn danger" type="submit">Xóa</button></form>}</td>}</tr>):<tr><td colSpan={cfg.fields.length+(canEdit?1:0)} className="muted">Chưa có dữ liệu. Chỉ nhập hồ sơ khi đã xác minh nguồn thông tin.</td></tr>}</tbody></table></div></div>
 <section className="card section"><h2>Xuất Word</h2>
   <a className="btn secondary" href={`/dashboard/${key}/word`}>Tải báo cáo số lượng</a>
   {rows.length > 0 && <details><summary>Chọn hồ sơ và trường để xuất</summary>
     <form action={`/dashboard/${key}/word`}>
       <label className="field">Hồ sơ<select name="id" required>{rows.map((row:any) => <option key={row.id} value={row.id}>
         {row.fullName || row.headName || row.title || row.name || row.relatedName || row.parcelNo || row.id}
       </option>)}</select></label>
       <fieldset><legend>Thông tin đưa vào văn bản</legend>{cfg.fields.filter(f => f.key !== "phone").map(f =>
         <label key={f.key} style={{display:"block"}}><input type="checkbox" name="field" value={f.key}/> {f.label}</label>
       )}</fieldset><button className="btn">Tải hồ sơ Word</button>
     </form></details>}
 </section>
 <p className="footer">Hiển thị tối đa 200 hồ sơ cập nhật gần nhất. Mọi thao tác tạo/sửa/xóa được ghi nhật ký.</p></>;
}
function RecordField({ field, value }: { field: Field; value: unknown }) {
  const defaultValue = value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value ?? "");
  return <label className="field">
    {field.label}
    {field.type === "textarea" ? (
      <textarea name={field.key} required={field.required} defaultValue={defaultValue}/>
    ) : field.type === "select" ? (
      <select name={field.key} required={field.required} defaultValue={defaultValue}>
        <option value="">-- Chọn --</option>
        {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    ) : (
      <input name={field.key} type={field.type === "number" || field.type === "date" ? field.type : "text"}
        step={field.key === "areaM2" ? "0.01" : undefined}
        required={field.required} defaultValue={defaultValue}/>
    )}
  </label>;
}
function Assistant(){return <><div className="eyebrow">CÔNG CỤ HỖ TRỢ</div><h1 className="heading">Trợ lý HÀ KHÊ AI</h1><div className="card"><strong>Trợ lý AI chưa được kích hoạt</strong><p className="muted">Để tránh gửi dữ liệu công dân đến dịch vụ bên ngoài ngoài ý muốn, phần AI chỉ được bật sau khi quản trị viên cấu hình nhà cung cấp, API key và quy tắc không gửi dữ liệu nhạy cảm. Có thể dùng trước các mẫu soạn thảo và thống kê từ dữ liệu đã được phép xử lý.</p><span className="pill">Chưa kết nối API</span></div></>}
