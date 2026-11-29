import {redirect} from "next/navigation";
import {currentUser,login} from "@/lib/auth";
export default async function LoginPage({searchParams}:{searchParams:Promise<{error?:string}>}){
 if(await currentUser())redirect("/dashboard");
 const {error}=await searchParams;
 async function submit(data:FormData){"use server";
 const email=String(data.get("email")??"").trim(), password=String(data.get("password")??"");
 if(!email||email.length>254||!password||password.length>128)redirect("/login?error=1");
 let ok=false;try{ok=await login(email,password)}catch{}
 redirect(ok?"/dashboard":"/login?error=1");
 }
 return <main style={{maxWidth:420,margin:"8vh auto",padding:20}}><h1>HÀ KHÊ AI</h1><div className="card"><h2>Đăng nhập quản trị</h2>{error&&<p role="alert">Không thể đăng nhập. Kiểm tra thông tin hoặc cấu hình hệ thống.</p>}<form action={submit}><label className="field">Email<input name="email" type="email" autoComplete="username" required maxLength={254}/></label><label className="field">Mật khẩu<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label><button className="btn">Đăng nhập</button></form></div></main>
}
