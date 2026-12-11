const IKKE_FUNNET = () => new Response('Fant ikke kvitteringen.', { status: 404, headers: { 'Cache-Control': 'no-store' } });

// Kvitteringen til et bilag. Bilder vises i nettleseren, PDF lastes ned.
export async function onRequestGet({ env, params }) {
    if (!/^\d{1,9}$/.test(params.nr)) return IKKE_FUNNET();
    const bilag = await env.DB.prepare('SELECT fil FROM bilag WHERE nr = ?').bind(Number(params.nr)).first();
    if (!bilag || !bilag.fil) return IKKE_FUNNET();
    const objekt = await env.BILDER.get(bilag.fil);
    if (!objekt) return IKKE_FUNNET();
    const type = objekt.httpMetadata?.contentType || 'application/octet-stream';
    const navn = 'bilag-' + params.nr + bilag.fil.slice(bilag.fil.lastIndexOf('.'));
    return new Response(objekt.body, {
        headers: {
            'Content-Type': type,
            'Content-Disposition': (type.startsWith('image/') ? 'inline' : 'attachment') + '; filename="' + navn + '"',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'"
        }
    });
}
