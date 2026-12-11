import "server-only";
import nodemailer from "nodemailer";

// Real email only goes out on Vercel or with EMAIL_LIVE=1. Everywhere else the
// message is printed to the server log, even when SMTP credentials are present
// (on 2026-10-07 a local test of the old portal emailed real fellows).

export function emailIsLive() {
  return process.env.VERCEL === "1" || process.env.EMAIL_LIVE === "1";
}

export async function sendEmail(to: string, subject: string, text: string): Promise<"sent" | "logged"> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!emailIsLive() || !user || !pass) {
    console.log(`\n[email not sent: ${emailIsLive() ? "no SMTP credentials" : "not live"}]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    if (emailIsLive()) throw new Error("Email is not configured");
    return "logged";
  }
  const transport = nodemailer.createTransport({ host: "smtp.zoho.com", port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: process.env.EMAIL_FROM || `TAISI Portal <${user}>`, to, subject, text });
  return "sent";
}
