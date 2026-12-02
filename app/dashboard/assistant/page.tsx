import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AssistantWorkspace } from "@/app/components/AssistantWorkspace";

export default async function AssistantPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const [households, residents, military, youth, land, socialAccounts, socialPosts, documents] =
    await Promise.all([
      prisma.household.count(),
      prisma.resident.count(),
      prisma.militaryRecord.count(),
      prisma.youthMember.count(),
      prisma.landRecord.count(),
      prisma.socialAccount.count(),
      prisma.socialPost.count(),
      prisma.documentRecord.count(),
    ]);

  return (
    <>
      <div className="eyebrow">CÔNG CỤ HỖ TRỢ</div>
      <h1 className="heading">Trợ lý HÀ KHÊ AI</h1>
      <AssistantWorkspace
        stats={{
          households,
          residents,
          military,
          youth,
          land,
          socialAccounts,
          socialPosts,
          documents,
        }}
      />
    </>
  );
}
