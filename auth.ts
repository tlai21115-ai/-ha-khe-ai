import { SignJWT,jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { createHash, timingSafeEqual } from "node:crypto";
const COOKIE="hakhe_session";
function secret(){const v=process.env.AUTH_SECRET;if(!v||v.length<32)throw new Error("AUTH_SECRET phải có ít nhất 32 ký tự");return new TextEncoder().encode(v)}
export async function login(email:string,password:string){
 const normalizedEmail = email.trim().toLowerCase();
 const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
 const isOwner = configuredEmail && normalizedEmail === configuredEmail;
 const user = await prisma.user.findUnique({
   where: isOwner ? { id: "hakhe-official-owner" } : { email: normalizedEmail },
 });
 if (!user?.active) return false;
 if (isOwner) {
   const configured = process.env.ADMIN_PASSWORD;
   if (user.role !== "ADMIN" || !configured || configured.length < 12) return false;
   const digest = (value: string) => createHash("sha256").update(value).digest();
   if (!timingSafeEqual(digest(password), digest(configured))) return false;
 } else if (user.id === "hakhe-official-owner" || !(await bcrypt.compare(password,user.passwordHash))) {
   return false;
 }
 const token=await new SignJWT({sub:user.id,role:user.role}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("8h").sign(secret());
 await prisma.auditLog.create({data:{userId:user.id,action:"LOGIN",entity:"User"}});
 (await cookies()).set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:8*60*60});
 return true;
}
export async function currentUser(){
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 try{const {payload}=await jwtVerify(token,secret(),{algorithms:["HS256"]});if(!payload.sub)return null;return await prisma.user.findUnique({where:{id:String(payload.sub),active:true},select:{id:true,email:true,displayName:true,role:true}})}catch{return null}
}
export async function requireEditor(){const u=await currentUser();if(!u||!["ADMIN","EDITOR"].includes(u.role))throw new Error("Bạn không có quyền thực hiện thao tác này.");return u}
export async function requireAdmin(){const u=await currentUser();if(!u||u.role!=="ADMIN")throw new Error("Chỉ quản trị viên được thực hiện thao tác này.");return u}
export async function logout(){(await cookies()).delete(COOKIE)}
