"use server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
const schema=z.object({email:z.string().email().max(180),displayName:z.string().min(2).max(100),password:z.string().min(12).max(200),role:z.enum(["ADMIN","EDITOR","VIEWER"])});
export async function createUser(formData:FormData){
 const actor=await requireAdmin();
 const parsed=schema.safeParse({email:String(formData.get("email")||"").trim().toLowerCase(),displayName:String(formData.get("displayName")||"").trim(),password:String(formData.get("password")||""),role:String(formData.get("role")||"VIEWER")});
 if(!parsed.success)throw new Error("Thông tin tài khoản không hợp lệ. Mật khẩu tối thiểu 12 ký tự.");
 const {password,...data}=parsed.data;
 const passwordHash=await bcrypt.hash(password,12);
 const user=await prisma.user.create({data:{...data,passwordHash}});
 await prisma.auditLog.create({data:{userId:actor.id,action:"CREATE_USER",entity:"User",entityId:user.id}});
 revalidatePath("/dashboard/settings");
}
