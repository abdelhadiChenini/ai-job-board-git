import { permanentRedirect } from "next/navigation";

type Params = { params: Promise<{ slug: string }> };

export default async function LegacyPublicPage({ params: p }: Params) {
  const params = await p;
  permanentRedirect(`/${params.slug}`);
}
