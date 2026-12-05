import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AssistantWorkspace } from "@/app/components/AssistantWorkspace";
import { FullscreenModuleShell } from "@/app/components/FullscreenModuleShell";

export default async function AssistantPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const currentYear = new Date().getUTCFullYear();
  const [
    households,
    residents,
    military,
    militaryLinked,
    militaryInAge,
    youth,
    land,
    socialAccounts,
    socialPosts,
    documents,
  ] = await Promise.all([
    prisma.household.count(),
    prisma.resident.count(),
    prisma.militaryRecord.count(),
    prisma.militaryRecord.count({ where: { residentId: { not: null } } }),
    prisma.militaryRecord.count({
      where: { birthYear: { gte: currentYear - 27, lte: currentYear - 18 } },
    }),
    prisma.youthMember.count(),
    prisma.landRecord.count(),
    prisma.socialAccount.count(),
    prisma.socialPost.count(),
    prisma.documentRecord.count(),
  ]);

  return (
    <FullscreenModuleShell eyebrow="SMART AI AGENT 8.0" title="Trợ lý HÀ KHÊ AI">
      <AssistantWorkspace
        stats={{
          households,
          residents,
          military,
          militaryLinked,
          militaryInAge,
          youth,
          land,
          socialAccounts,
          socialPosts,
          documents,
        }}
      />
    </FullscreenModuleShell>
  );
}
