import React from "react";
import { UserRole } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";

export default async function AppSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);

  return (
    <AppShell
      user={{
        fullName: user.fullName,
        phone: user.phone,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </AppShell>
  );
}
