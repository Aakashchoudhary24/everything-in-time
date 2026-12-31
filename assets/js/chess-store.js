const Tempo = (() => {
  const { Chess } = ChessRules;
  let all,
    pieces,
    book,
    ownerId,
    importing = false;
  const drills = {},
    table = () => window.skyClient().from("sky_chess");
  async function unpack(s) {
    const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    return new Response(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).json();
  }
  async function store(rows) {
    const { error } = await table().upsert(
      rows.map(([key, value]) => ({
        owner_id: ownerId,
        key,
        payload: JSON.stringify(value),
      })),
    );
    if (error)
      throw Error(
        "Could not save to your account. Check the connection and retry.",
      );
  }
  async function init() {
    const session = await connectSky();
    if (!session) {
      $("content").innerHTML =
        '<section><h2>Chess</h2><p>Sign in to Sky to open your private games and reviews.</p><br><button class="primary" onclick="syncPanel()">Sign in</button></section>';
      return;
    }
    ownerId = session.user.id;
    const entries = [];
    for (let n = 0; ; n += 100) {
      const { data, error } = await table()
        .select("key,payload")
        .order("key")
        .range(n, n + 99);
      if (error) throw Error("Chess sync unavailable. Reload to retry.");
      entries.push(...data);
      if (data.length < 100) break;
    }
    const seed = entries.filter((x) => x.key.startsWith("seed:"));
    if (!seed.length) throw Error("Private archive unavailable.");
    ({ all, pieces } = await unpack(seed.map((x) => x.payload).join("")));
    for (const { key, payload } of entries) {
      const [type, id] = key.split(":");
      if (type === "game") all[id] = JSON.parse(payload);
      if (type === "review" && all[id])
        Object.assign(all[id], JSON.parse(payload));
      if (type === "drill") drills[id] = JSON.parse(payload);
    }
    $("account").textContent = "suncity_2407";
    await load();
  }
  function board(game, num) {
    const b = new Chess();
    for (const [san] of game.moves.slice(0, num)) b.move(san);
    return b;
  }
  function replay(game) {
    const b = new Chess(),
      positions = [b.fen().split(" ")[0]];
    for (const [san] of game.moves) {
      b.move(san);
      positions.push(b.fen().split(" ")[0]);
    }
    return { ...game, positions };
  }
  function measure(puzzles) {
    const out = [];
    for (const g of Object.values(all)) {
      if (!g.depth) continue;
      const b = new Chess();
      for (let i = 0; i < g.moves.length; i++) {
        const p = g.review[i],
          key = g.id + "-" + i;
        if ((i % 2 === 0) === (g.side === "White")) {
          if (puzzles) {
            if (p.loss >= 10)
              out.push({
                id: g.id,
                i,
                due: drills[key]?.due || 0,
                loss: p.loss,
              });
          } else {
            const material = b
              .fen()
              .split(" ")[0]
              .toLowerCase()
              .split("")
              .reduce((s, c) => s + ({ q: 9, r: 5, b: 3, n: 3 }[c] || 0), 0);
            out.push([
              g.id,
              material <= 20 ? "Endgame" : i < 20 ? "Opening" : "Middlegame",
              p.accuracy,
              p.loss,
              g.moves[i - 2]?.[2] ?? null,
              i,
              decisionWeight(p, g.review[i + 1]),
            ]);
          }
        }
        if (!puzzles) b.move(g.moves[i][0]);
      }
    }
    return puzzles ? out.sort((a, b) => b.loss - a.loss) : out;
  }
  async function attempt(game, i, move) {
    try {
      board(game, i).move(move);
    } catch {
      return { message: "Illegal move. Try again." };
    }
    const key = game.id + "-" + i,
      ok = game.review[i].best === move,
      s = drills[key]?.streak || 0;
    const value = {
      streak: ok ? s + 1 : 0,
      due: ok
        ? Date.now() / 1000 + 86400 * [1, 3, 7, 14, 30][Math.min(s, 4)]
        : 0,
    };
    await store([["drill:" + key, value]]);
    drills[key] = value;
    return {
      ok,
      message: ok
        ? "Best move found!"
        : "Another move ranks higher. Try again.",
    };
  }
  const fingerprint = (g) =>
    [g.date, g.side, g.opp, g.moves.map((x) => x[1]).join("")].join("|");
  async function parse({ pgn, time_class }) {
    const b = new Chess();
    b.loadPgn(pgn);
    const h = b.getHeaders();
    const side = ["White", "Black"].find(
      (s) => h[s]?.toLowerCase() === "suncity_2407",
    );
    if (
      !side ||
      !["1-0", "0-1", "1/2-1/2"].includes(h.Result) ||
      h.FEN ||
      (h.Variant && !/^(standard|chess)$/i.test(h.Variant))
    )
      return;
    const opponent = side === "White" ? "Black" : "White",
      hist = b.history({ verbose: true });
    if (!hist.length || hist.length > 1000) return;
    const comments = new Map(b.getComments().map((x) => [x.fen, x.comment]));
    let eco = "",
      name = "Unclassified",
      n = 0;
    const moves = hist.map((m, j) => {
      const opening = book[m.after.split(" ").slice(0, 4).join(" ")];
      if (j < 50 && opening) {
        [eco, name] = opening;
        n = j + 1;
      }
      const t = comments.get(m.after)?.match(/\[%clk (\d+):(\d+):([\d.]+)/);
      return [m.san, m.lan, t ? 3600 * t[1] + 60 * t[2] + Number(t[3]) : null];
    });
    const tc = h.TimeControl || "",
      [base, inc = 0] = tc.split("+").map(Number),
      seconds = base + 40 * inc;
    const kind =
      time_class ||
      (tc.includes("/")
        ? "daily"
        : seconds < 180
          ? "bullet"
          : seconds < 600
            ? "blitz"
            : "rapid");
    const game = {
      id: crypto.randomUUID(),
      side,
      opp: h[opponent],
      date:
        (h.UTCDate || h.Date || "????.??.??").replaceAll(".", "-") +
        " " +
        (h.UTCTime || "00:00:00"),
      rating: Number(h[side + "Elo"]) || null,
      vs: Number(h[opponent + "Elo"]) || null,
      result: h.Result.includes("/")
        ? "D"
        : (h.Result === "1-0") === (side === "White")
          ? "W"
          : "L",
      kind,
      tc,
      eco,
      name,
      book: n,
      count: moves.length,
      moves,
      review: [],
      depth: null,
    };
    return game;
  }
  async function openings() {
    // Lichess chess-openings (CC0), keyed by the first four FEN fields and split by ECO.
    book ??= Object.assign(
      {},
      ...(await Promise.all(
        [..."ABCDE"].map(async (letter) => {
          const response = await fetch("data/chess-" + letter + ".json");
          if (!response.ok)
            throw Error("Opening book unavailable. Please retry.");
          return response.json();
        }),
      )),
    );
    return book;
  }
  async function ingest(batch) {
    await openings();
    const known = new Set(Object.values(all).map(fingerprint)),
      fresh = [];
    let matched = 0;
    for (const [j, item] of batch.entries()) {
      if (j % 10 === 0) await new Promise((r) => setTimeout(r, 1));
      let game;
      try {
        game = await parse(item);
      } catch {
        continue;
      }
      if (!game) continue;
      matched++;
      const sig = fingerprint(game);
      if (known.has(sig)) continue;
      known.add(sig);
      game.id = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sig)),
        ),
      )
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 32);
      fresh.push(game);
    }
    for (let j = 0; j < fresh.length; j += 40) {
      const chunk = fresh.slice(j, j + 40);
      await store(chunk.map((x) => ["game:" + x.id, x]));
      for (const item of chunk) all[item.id] = item;
    }
    return { matched, added: fresh.length };
  }
  async function archive(path) {
    const session = await connectSky();
    const r = await fetch("/api/chess?archive=" + encodeURIComponent(path), {
      headers: { Authorization: "Bearer " + session.access_token },
    });
    if (!r.ok)
      throw Error("Chess.com archive unavailable. Try later or import PGN.");
    return r.json();
  }
  async function sync(full) {
    if (importing) throw Error("Import already running.");
    importing = true;
    try {
      $("notice").textContent = "Checking Chess.com…";
      const months = (await archive("archives")).reverse();
      let total = 0;
      for (const m of full ? months : months.slice(0, 2)) {
        $("notice").textContent = "Importing " + m + " · " + total + " added";
        total += (await ingest(await archive(m))).added;
      }
      return { msg: total + " new games added" };
    } finally {
      importing = false;
    }
  }
  async function api(path, body) {
    const [action, id, n] = path.split("?")[0].split("/"),
      q = new URLSearchParams(path.split("?")[1]);
    if (action === "games") return Object.values(all);
    if (action === "metrics") return measure(false);
    if (action === "puzzles") return measure(true);
    if (action === "game") return replay(all[id]);
    if (action === "try") return attempt(all[id], Number(n), q.get("move"));
    if (action === "import")
      return ingest(
        body.pgn
          .split(/(?=^\[Event )/m)
          .filter((x) => x.trim())
          .map((pgn) => ({ pgn })),
      );
    if (action === "sync") return sync(q.get("full") === "true");
    if (action === "review") {
      const depth = Number(q.get("depth"));
      const review = await analyseChess(all[id], depth);
      await store([["review:" + id, { review, depth }]]);
      Object.assign(all[id], { review, depth });
      $("notice").textContent =
        "Review saved · Stockfish 18 Lite · Depth " + depth;
      return replay(all[id]);
    }
  }
  return { api, init, openings, board, piece: (p) => pieces[p] };
})();
