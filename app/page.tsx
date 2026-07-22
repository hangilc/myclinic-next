import Link from "next/link";

const demoLinks = [
  {
    href: "/reception",
    title: "受付",
    description: "患者の受付と保険情報の確認、待ち順の管理を行います。"
  },
  {
    href: "/practice",
    title: "診察",
    description: "カルテの記載、処方、処置や会計の入力を行います。"
  },
  {
    href: "/appoint",
    title: "予約",
    description: "診察予約の登録・変更・確認を行います。"
  }
];

function DemoHome() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">MyClinic-Next デモサイト</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {demoLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex flex-col gap-2 rounded-lg border border-gray-200 p-5 transition hover:border-gray-400 hover:bg-gray-50"
          >
            <span className="text-xl font-semibold">{link.title}</span>
            <span className="text-sm text-gray-600">{link.description}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  if (process.env.IS_DEMO_SITE === "true") {
    return <DemoHome />;
  }
  return (
    <div className="flex flex-col gap-3 p-6">
      <h1 className="text-2xl font-bold">MyClinic</h1>
      <div>Hello</div>
    </div>
  );
}
