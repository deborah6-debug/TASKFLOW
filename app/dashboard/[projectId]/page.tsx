import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import KanbanBoard from "./KanbanBoard";

export const dynamic = "force-dynamic";
export const instant = false;

export default async function ProjectBoardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  await connection();

  const { projectId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: project } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (!project) notFound();

  return (
    <main className="min-h-screen p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-[#f59e0b] transition mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-bold">{project.name}</h1>
          <p className="text-white/40 text-sm mt-1">
            {project.description || "No description"}
          </p>
        </div>

        <KanbanBoard projectId={project.id} userId={user.id} />
      </div>
    </main>
  );
}