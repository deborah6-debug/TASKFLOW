import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import LogoutButton from "./LogoutButton";
import ProjectsList from "./ProjectsList";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="min-h-screen p-6 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Your Projects</h1>
            <p className="text-white/40 text-sm mt-1">{user.email}</p>
          </div>
          <LogoutButton />
        </div>

        <ProjectsList userId={user.id} />
      </div>
    </main>
  );
}