import type { MetadataRoute } from "next";
import { SITE_URL } from "./site-url";

/** As análises não entram aqui: bloqueá-las esconderia do buscador o próprio aviso de não indexar. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
