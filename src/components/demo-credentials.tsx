"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

const accounts = [
  { role: "Administradora", email: "admin@aurea.studio", password: "Admin123!" },
  { role: "Profesional", email: "camila@aurea.studio", password: "Staff123!" },
  { role: "Cliente", email: "cliente@demo.com", password: "Cliente123!" },
];

export function DemoCredentials({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(email: string, password: string) {
    await navigator.clipboard.writeText(`${email} / ${password}`);
    setCopied(email);
    setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className={cn("grid gap-3", compact ? "sm:grid-cols-1" : "sm:grid-cols-3")}>
      {accounts.map((account) => (
        <button
          key={account.email}
          type="button"
          onClick={() => copy(account.email, account.password)}
          className="group border-ink-900/10 hover:border-brand-600/40 rounded-2xl border bg-white/80 p-4 text-left transition-all hover:bg-white"
        >
          <div className="flex items-center justify-between">
            <span className="text-brand-700 text-xs font-semibold tracking-wider uppercase">
              {account.role}
            </span>
            {copied === account.email ? (
              <Check className="text-brand-600 h-4 w-4" />
            ) : (
              <Copy className="text-ink-500/40 group-hover:text-ink-500 h-4 w-4 transition-colors" />
            )}
          </div>
          <p className="text-ink-900 mt-2 truncate text-sm font-medium">
            {account.email}
          </p>
          <p className="text-ink-500 text-sm">{account.password}</p>
        </button>
      ))}
    </div>
  );
}
