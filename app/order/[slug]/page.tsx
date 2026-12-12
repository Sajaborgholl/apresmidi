import { getSupabaseAdmin } from "@/lib/supabase";
import { notFound } from "next/navigation";
import { getTemplateBySlug, isPrivateTemplate, type TemplateFieldManifest } from "@/lib/templates/registry";
import CustomizePanel from "./_components/CustomizePanel";

// Fallback if a template row exists in the database but somehow has no
// matching registry entry (e.g. added to the catalog before its code
// shipped) — shows nothing rather than crashing the page.
const EMPTY_FIELDS: TemplateFieldManifest = {
  host_names: false,
  event_date: false,
  venue_name: false,
  venue_map_url: false,
  photoCount: 0,
};

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // One-off private designs can't be ordered.
  if (isPrivateTemplate(slug)) notFound();
  const supabaseAdmin = getSupabaseAdmin();

  const { data: template } = await supabaseAdmin
    .from("templates")
    .select("id, slug, category")
    .eq("slug", slug)
    .single();

  if (!template) notFound();

  const registryEntry = getTemplateBySlug(template.slug);
  const fields = registryEntry?.fields ?? EMPTY_FIELDS;

  // No wrapper padding or max-width: the panel covers the whole page.
  return (
    <main>
      <CustomizePanel slug={template.slug} category={template.category} fields={fields} />
    </main>
  );
}
