import { getIndexNowKey } from "~/services/publicService.server";

/**
 * Resource route – fichero de verificación de IndexNow (issue #139).
 * El backend avisa a los buscadores con `keyLocation = <dominio>/indexnow-key.txt` y ellos
 * comprueban aquí que la clave es de este dominio. Con IndexNow desactivado, o fuera de la
 * web pública, responde 404.
 */
export async function loader() {
    const { key } = await getIndexNowKey();
    return new Response(key, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            "X-Robots-Tag": "noindex",
        },
    });
}
