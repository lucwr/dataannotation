import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ExternalLinkIcon, PencilIcon, PinIcon, Trash2Icon } from "lucide-react";
import { deleteResource } from "@/actions/resources";
import { ConfirmAction } from "@/components/confirm-action";
import { CopyButton } from "@/components/copy-button";
import { MarkdownContent } from "@/components/markdown";
import { PageSkeleton } from "@/components/page";
import { ResourceDialog } from "@/components/resource-dialog";
import { SoftBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { RESOURCE_KIND_LABELS, type ResourceKind } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Resource" };

export default function ResourcePage({ params }: PageProps<"/resources/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResourceView params={params} />
    </Suspense>
  );
}

async function ResourceView({ params }: Pick<PageProps<"/resources/[id]">, "params">) {
  const me = await requireUser();
  const { id } = await params;
  const r = await db.resource.findUnique({ where: { id }, include: { author: { select: { name: true } } } });
  if (!r) notFound();
  const admin = me.role === "ADMIN";

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <Link href="/resources" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Resources
      </Link>

      <header className="space-y-3">
        <div className="flex items-center gap-2">
          <SoftBadge>{RESOURCE_KIND_LABELS[r.kind as ResourceKind] ?? r.kind}</SoftBadge>
          {r.pinned ? (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <PinIcon className="size-3" aria-hidden /> Pinned
            </span>
          ) : null}
        </div>
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{r.title}</h1>
        {r.summary ? <p className="text-muted-foreground">{r.summary}</p> : null}
        <p className="text-xs text-muted-foreground">
          Updated {formatDate(r.updatedAt)}
          {r.author ? ` · by ${r.author.name}` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {r.kind === "LINK" && r.url ? (
            <Button asChild>
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon /> Open link
              </a>
            </Button>
          ) : null}
          {r.kind === "PROMPT" ? <CopyButton text={r.body} label="Copy prompt" /> : null}
          {admin ? (
            <>
              <ResourceDialog
                resource={{
                  id: r.id,
                  kind: r.kind as ResourceKind,
                  title: r.title,
                  summary: r.summary,
                  body: r.body,
                  url: r.url,
                  pinned: r.pinned,
                }}
                trigger={
                  <Button variant="outline">
                    <PencilIcon /> Edit
                  </Button>
                }
              />
              <ConfirmAction
                title={`Delete "${r.title}"?`}
                description="It will be removed for everyone on the team."
                action={deleteResource.bind(null, r.id)}
                trigger={
                  <Button variant="destructive">
                    <Trash2Icon /> Delete
                  </Button>
                }
              />
            </>
          ) : null}
        </div>
      </header>

      {r.body.trim() ? (
        <div className="rounded-xl border bg-card p-5 md:p-6">
          {r.kind === "PROMPT" ? (
            <pre className="font-mono text-sm leading-relaxed whitespace-pre-wrap">{r.body}</pre>
          ) : (
            <MarkdownContent>{r.body}</MarkdownContent>
          )}
        </div>
      ) : null}
    </article>
  );
}
