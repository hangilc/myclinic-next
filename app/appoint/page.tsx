import AppointMain from "@/components/appoint/AppointMain";

export default async function AppointPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  return <AppointMain admin={role === "admin"} />;
}
