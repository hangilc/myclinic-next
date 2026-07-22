import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "受付",
  icons: {
    icon: "/favicons/reception-favicon.png",
  },
};

export default function ReceptionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
