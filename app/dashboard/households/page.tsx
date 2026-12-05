import ModulePage from "@/app/dashboard/[module]/page";

export default function HouseholdsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string | string[]; saved?: string; formError?: string }>;
}) {
  return (
    <ModulePage
      params={Promise.resolve({ module: "households" })}
      searchParams={searchParams}
    />
  );
}
