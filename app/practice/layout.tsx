import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "診察",
  icons: {
    icon: "/favicons/practice-favicon.png",
  },
};

export default function PracticeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
