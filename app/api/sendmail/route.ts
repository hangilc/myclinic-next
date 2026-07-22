import { NextResponse, type NextRequest } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";

export const dynamic = "force-dynamic";

const mailSchema = z.object({
  to: z.string(),
  from: z.string(),
  subject: z.string(),
  content: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    // Disabled on the public demo: this route sends mail via the configured
    // SMTP account and is unauthenticated, so it must not be reachable there.
    if (process.env.IS_DEMO_SITE === "true") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const mail = mailSchema.parse(await request.json());
    const smtpServer = process.env.MYCLINIC_SMTP_SERVER ?? "";
    const smtpUser = process.env.MYCLINIC_SMTP_USER ?? "";
    const smtpPass = process.env.MYCLINIC_SMTP_PASS ?? "";

    if (!smtpServer || !smtpPass) {
      return NextResponse.json({ error: "SMTP設定がありません（MYCLINIC_SMTP_SERVER, MYCLINIC_SMTP_USER, MYCLINIC_SMTP_PASS）" }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      host: smtpServer,
      port: 587,
      secure: false,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: mail.from,
      to: mail.to,
      subject: mail.subject,
      text: mail.content,
      envelope: {
        from: mail.from,
        to: [mail.to, mail.from],
      },
    });
    return NextResponse.json(true);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error("sendmail failed", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
