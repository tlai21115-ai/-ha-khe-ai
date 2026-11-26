import { PrismaClient,Role } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma=new PrismaClient();
async function main(){
 const email=process.env.ADMIN_EMAIL?.toLowerCase();
 const password=process.env.ADMIN_PASSWORD;
 const displayName=process.env.ADMIN_NAME||"Quản trị viên HÀ KHÊ";
 if(!email||!password||password.length<12)throw new Error("Cần đặt ADMIN_EMAIL và ADMIN_PASSWORD (ít nhất 12 ký tự) trước khi seed.");
 const passwordHash=await bcrypt.hash(password,12);
 await prisma.user.upsert({where:{email},update:{passwordHash,displayName,role:Role.ADMIN,active:true},create:{email,passwordHash,displayName,role:Role.ADMIN,active:true}});
 console.log("Đã tạo/cập nhật tài khoản quản trị:",email);
}
main().finally(async()=>prisma.$disconnect());
