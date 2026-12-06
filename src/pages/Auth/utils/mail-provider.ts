import gmailMark from "@/assets/auth/gmail.svg";

// "Open Gmail" on the Check-your-inbox screen. Only for addresses whose webmail we know;
// a company domain could be hosted anywhere, so no button rather than a wrong one.
export type TMailProvider = { name: string; url: string; icon?: string };

const PROVIDERS: Record<string, TMailProvider> = {
  "gmail.com": { name: "Gmail", url: "https://mail.google.com/mail/u/0/#inbox", icon: gmailMark },
  "googlemail.com": { name: "Gmail", url: "https://mail.google.com/mail/u/0/#inbox", icon: gmailMark },
  "outlook.com": { name: "Outlook", url: "https://outlook.live.com/mail/" },
  "hotmail.com": { name: "Outlook", url: "https://outlook.live.com/mail/" },
  "live.com": { name: "Outlook", url: "https://outlook.live.com/mail/" },
  "yahoo.com": { name: "Yahoo Mail", url: "https://mail.yahoo.com/" },
  "icloud.com": { name: "iCloud Mail", url: "https://www.icloud.com/mail" },
};

export const mailProviderFor = (email: string): TMailProvider | undefined =>
  PROVIDERS[email.trim().split("@")[1]?.toLowerCase() ?? ""];
