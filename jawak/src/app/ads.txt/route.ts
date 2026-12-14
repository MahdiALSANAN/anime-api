/**
 * /ads.txt — authorises Google AdSense to sell ads on this domain. Served only when the
 * AdSense publisher ID is configured (no placeholder IDs).
 */
export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT; // ca-pub-XXXXXXXXXXXXXXXX
  const pub = client?.replace(/^ca-/, "");
  if (!pub || !/^pub-\d{10,20}$/.test(pub)) return new Response("", { status: 404 });
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
