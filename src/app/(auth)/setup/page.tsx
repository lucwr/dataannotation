import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "First-time setup" };

export default function SetupPage() {
  return (
    <>
      <h1 className="text-lg font-semibold">Create the admin account</h1>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">
        This is a one-time step. You&apos;ll add team members after signing in.
      </p>
      <Suspense fallback={<Skeleton className="h-72" />}>
        <SetupGate />
      </Suspense>
    </>
  );
}

async function SetupGate() {
  await connection();
  if ((await db.user.count()) > 0) redirect("/login");
  return <SetupForm />;
}
