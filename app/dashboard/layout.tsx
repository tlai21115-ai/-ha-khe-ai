import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { signOut } from "@/actions";
const groups: [string,string[][]][]=[["TỔNG QUAN",[["▦","Tổng quan","/dashboard"]]],["QUẢN LÝ",[["♟","Quân sự","/dashboard/military"],["⌂","Hộ gia đình","/dashboard/households"],["★","Đoàn thanh niên","/dashboard/youth"],["▤","Hồ sơ đất đai","/dashboard/land"]]],["TRUYỀN THÔNG & VĂN BẢN",[["◎","Mạng xã hội","/dashboard/social"],["▧","Văn bản – báo cáo","/dashboard/documents"],["✦","Trợ lý AI","/dashboard/assistant"]]]];
export default async function DashboardLayout({children}:{children:React.ReactNode}){
 const user=await currentUser(); if(!user) redirect("/login");
 return <div className="shell"><aside className="sidebar"><div className="brand">HÀ KHÊ AI</div><div className="subbrand">QUẢN LÝ TỔNG HỢP THÔN HÀ KHÊ</div><nav className="nav">{groups.map(([label,items])=><div key={String(label)}><div className="navlabel">{label}</div>{(items as string[][]).map(([icon,name,url])=><Link key={url} href={url}>{icon}　{name}</Link>)}</div>)}</nav><Link href="/dashboard/settings" style={{display:"block",marginTop:22,padding:"10px 12px",fontSize:13,color:"#d7e9e0"}}>⚙　Cài đặt & tài khoản</Link><div className="footer" style={{color:"#b7d3c7"}}>3.0 PROFESSIONAL · TEST</div></aside><div className="main"><header className="topbar"><span style={{fontSize:13,color:"#60776b"}}>Không gian quản trị</span><div style={{display:"flex",gap:12,alignItems:"center",fontSize:13}}><span>{user.displayName} · {user.role}</span><form action={signOut}><button className="btn secondary" style={{padding:"7px 10px"}}>Đăng xuất</button></form></div></header><main className="content">{children}</main></div></div>;
}
