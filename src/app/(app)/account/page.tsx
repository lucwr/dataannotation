import { Suspense } from "react";
import type { Metadata } from "next";
import { DatabaseBackupIcon, DownloadIcon } from "lucide-react";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Account" description="Your sign-in details." />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Suspense fallback={<Skeleton className="h-56 rounded-xl" />}>
          <Profile />
        </Suspense>
        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>You&apos;ll stay signed in here; other devices are signed out.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
        <Suspense fallback={null}>
          <DataCard />
        </Suspense>
      </div>
    </div>
  );
}

/** Admin-only exports and backups. */
async function DataCard() {
  const me = await requireUser();
  if (me.role !== "ADMIN") return null;
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle>Data &amp; backups</CardTitle>
        <CardDescription>Download your team&apos;s data. Keep backups somewhere safe — they contain personal and financial records.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href="/api/admin/backup" download>
              <DatabaseBackupIcon />
              Download database backup
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href="/api/export/transactions" download>
              <DownloadIcon />
              All transactions (CSV)
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href="/api/export/members" download>
              <DownloadIcon />
              Members (CSV)
            </a>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          The database backup doesn&apos;t include receipt files. For a full backup (database + receipts) run{" "}
          <code className="rounded bg-muted px-1 py-0.5">npm run backup</code> on the computer running the app.
        </p>
      </CardContent>
    </Card>
  );
}

async function Profile() {
  const me = await requireUser();
  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{user.name}</CardTitle>
        <CardDescription>{user.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Role</dt>
          <dd>{ROLE_LABELS[me.role]}</dd>
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <StatusBadge status={user.status} />
          </dd>
          <dt className="text-muted-foreground">Joined</dt>
          <dd>{formatDate(user.joinedAt)}</dd>
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">To change your name or email, ask an admin.</p>
      </CardContent>
    </Card>
  );
}
