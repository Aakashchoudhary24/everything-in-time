// Stockfish.js 18 Lite, single-thread WASM. https://github.com/nmrugg/stockfish.js (GPLv3)
async function analyseChess(game, depth, position = null) {
  const { Chess } = ChessRules;
  const b = position || new Chess(),
    rows = [],
    urls = [];
  let worker;
  async function asset(ext, digest) {
    const r = await fetch(
      "https://unpkg.com/stockfish@18.0.0/src/stockfish-18-lite-single." + ext,
      { integrity: "sha256-" + digest },
    );
    if (!r.ok) throw Error("Engine download failed.");
    const url = URL.createObjectURL(
      new Blob([await r.arrayBuffer()], {
        type: ext === "js" ? "text/javascript" : "application/wasm",
      }),
    );
    urls.push(url);
    return url;
  }
  function command(message, until) {
    return new Promise((resolve, reject) => {
      const lines = [];
      const timer = setTimeout(
        () => reject(Error("Engine timed out. Try a lower depth.")),
        120000,
      );
      worker.onerror = () => {
        clearTimeout(timer);
        reject(Error("Engine could not start. Reload and try again."));
      };
      worker.onmessage = ({ data }) => {
        if (data.startsWith(until)) {
          clearTimeout(timer);
          resolve(lines);
        } else if (data.startsWith("info depth") && data.includes(" pv "))
          lines.push(data);
      };
      worker.postMessage(message);
    });
  }
  async function inspect() {
    if (b.isGameOver())
      return {
        cp: b.isCheckmate() ? (b.turn() === "w" ? -10000 : 10000) : 0,
        lines: [],
        best: "",
        mate: null,
      };
    worker.postMessage("position fen " + b.fen());
    const info = await command("go depth " + depth, "bestmove");
    const variations = [];
    for (const line of info) {
      const rank = Number(line.match(/multipv (\d+)/)?.[1] || 1);
      const score = line.match(/score (cp|mate) (-?\d+)/);
      if (score)
        variations[rank - 1] = {
          moves: line.split(" pv ")[1].trim().split(/\s+/),
          type: score[1],
          value: Number(score[2]) * (b.turn() === "w" ? 1 : -1),
        };
    }
    if (!variations[0]) throw Error("No evaluation returned.");
    const { type, value, moves } = variations[0];
    const lines = variations.map((v) => {
      const copy = new Chess(b.fen());
      return v.moves
        .slice(0, 6)
        .map((u, k) => {
          const prefix =
            copy.turn() === "w"
              ? copy.moveNumber() + ". "
              : k === 0
                ? copy.moveNumber() + "… "
                : "";
          return prefix + copy.move(u).san;
        })
        .join(" ");
    });
    return {
      cp: type === "cp" ? value : Math.sign(value) * 10000,
      mate: type === "mate" ? value : null,
      second: variations[1]
        ? variations[1].type === "cp"
          ? variations[1].value
          : Math.sign(variations[1].value) * 10000
        : null,
      best: moves[0],
      lines,
    };
  }
  try {
    if (!position) $("notice").textContent = "Loading Stockfish 18 Lite…";
    const js = await asset(
      "js",
      "IngAUFfzgUkfHJuz5EyfWSCzoAvvl1njPMZYJ2mh8f4=",
    );
    const wasm = await asset(
      "wasm",
      "qPvAXsaSC1bXSFgm3LAsX/0oJry/dRz5cwRvI3qQlvE=",
    );
    worker = new Worker(js + "#" + encodeURIComponent(wasm));
    await command("uci", "uciok");
    worker.postMessage("setoption name MultiPV value 3");
    await command("isready", "readyok");
    const chance = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
    if (position) return await inspect();
    rows.push(await inspect());
    for (const [san, u] of game.moves) {
      $("notice").textContent =
        "Analysing " +
        rows.length +
        " / " +
        game.moves.length +
        " · Keep this page open";
      const prev = rows.at(-1),
        sign = b.turn() === "w" ? 1 : -1;
      b.move(san);
      const cur = await inspect(),
        loss =
          u === prev.best
            ? 0
            : Math.max(0, sign * (chance(prev.cp) - chance(cur.cp)));
      Object.assign(prev, {
        loss: +loss.toFixed(2),
        tag:
          u === prev.best
            ? "Best"
            : loss >= 20
              ? "Blunder"
              : loss >= 10
                ? "Mistake"
                : loss >= 5
                  ? "Inaccuracy"
                  : "Good",
        accuracy: +(100 * Math.exp(-loss / 20)).toFixed(1),
      });
      rows.push(cur);
    }
    return rows;
  } finally {
    worker?.terminate();
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
}
