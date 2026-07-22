import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "予約",
  icons: {
    icon: "/favicons/appoint-favicon.png",
  },
};

export default function AppointLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
