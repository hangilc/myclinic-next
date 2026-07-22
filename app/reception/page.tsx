import Reception from "@/components/reception/Reception";

export default async function ReceptionPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const { role } = await searchParams;
  return <Reception admin={role === "admin"} />;
}
