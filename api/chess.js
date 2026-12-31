// Only a fixed player's standard public archive endpoints. Authenticate through the existing RLS policy.
module.exports = async function (req, res) {
  const path = req.query.archive;
  res.setHeader("Cache-Control", "private, no-store");
  if (
    req.method !== "GET" ||
    typeof path !== "string" ||
    !/^(archives|20\d\d\/(0[1-9]|1[012]))$/.test(path)
  )
    return res.status(400).end();
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return res.status(401).end();
  try {
    const auth = await fetch(
      "https://nyechcjlyclypmtlblya.supabase.co/rest/v1/sky_chess?select=key&limit=1",
      {
        headers: {
          authorization,
          apikey: "sb_publishable_K5RfCV0AXkPelZ-lwtG2Fw_0JfA6MdH",
        },
        redirect: "error",
      },
    );
    if (!auth.ok || !(await auth.json()).length) return res.status(403).end();
    const response = await fetch(
      "https://api.chess.com/pub/player/suncity_2407/games/" + path,
      {
        headers: {
          "User-Agent": "TempoLocal/1.0 (Chess.com user: suncity_2407)",
        },
        signal: AbortSignal.timeout(23000),
      },
    );
    if (!response.ok) return res.status(502).end();
    const data = await response.json();
    if (path === "archives")
      return res.json(data.archives.map((a) => a.slice(-7)));
    return res.json(
      data.games
        .filter((x) => x.rules === "chess" && x.pgn)
        .map(({ pgn, time_class }) => ({ pgn, time_class })),
    );
  } catch {
    return res.status(502).end();
  }
};
