/** Endereço público, para links e imagens de compartilhamento. A Vercel informa o dela sozinha. */
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = productionHost ? `https://${productionHost}` : "http://localhost:3000";
