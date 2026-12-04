import ModulePage from "@/app/dashboard/[module]/page";

export default function HouseholdsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  return (
    <ModulePage
      params={Promise.resolve({ module: "households" })}
      searchParams={searchParams}
    />
  );
}
