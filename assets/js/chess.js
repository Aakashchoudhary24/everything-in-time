const $ = (id) => document.getElementById(id),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
let metrics = [],
  data = [],
  rows = [],
  page = "Overview",
  kind = "rapid",
  side = "Both sides",
  period = "All games",
  opening = "",
  limit = 30,
  groups = [],
  g,
  i,
  flip,
  trial = false,
  selected = "",
  queue = [],
  loading = false;
const resultColors = ["#208461", "#ced6ce", "#e28a69"],
  tags = ["W", "D", "L"],
  tabs = ["Overview", "Openings", "Games", "Practice", "Insights"];
const api = Tempo.api;
window.onunhandledrejection = (e) =>
  ($("notice").textContent = e.reason.message);
async function load() {
  metrics = await api("metrics");
  data = (await api("games")).sort((a, b) => b.date.localeCompare(a.date));
  go(page);
}
async function upload(el) {
  const f = el.files[0];
  if (!f) return;
  $("imports").close();
  el.value = "";
  if (f.size > 15000000)
    return ($("notice").textContent = "Split the PGN into files under 15 MB.");
  let r = await api("import", { pgn: await f.text() });
  $("notice").textContent = r.matched + " matched · " + r.added + " added";
  await load();
}
async function sync(full) {
  $("imports").close();
  let s = await api("sync?full=" + full, {});
  $("notice").textContent = s.msg;
  if (!g) await load();
}
const counts = (a) => tags.map((t) => a.filter((x) => x.result === t).length),
  pct = (v, n) => (n ? ((100 * v) / n).toFixed(1) + "%" : "—"),
  avg = (a) =>
    a.length ? (a.reduce((s, v) => s + v, 0) / a.length).toFixed(1) : "—";
function select(label, items, val, fn) {
  return (
    '<select aria-label="' +
    label +
    '" onchange="' +
    fn +
    '">' +
    items
      .map(
        (t) =>
          "<option " +
          (t === val ? "selected" : "") +
          ' value="' +
          esc(t) +
          '">' +
          esc(t[0].toUpperCase() + t.slice(1)) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function go(p, keep = false) {
  page = p;
  g = null;
  trial = false;
  limit = 30;
  if (!keep) opening = "";
  document.querySelector("nav").innerHTML = tabs
    .map(
      (t) =>
        '<button class="' +
        (t == p ? "on" : "") +
        '" onclick="go(\'' +
        t +
        "')\">" +
        t +
        "</button>",
    )
    .join("");
  $("title").innerHTML =
    "<h1>" +
    p +
    '</h1><button class="primary" onclick="$(\'imports\').showModal()">＋ Import games</button>';
  rows = data
    .filter((x) => x.kind == kind && (side == "Both sides" || side == x.side))
    .slice(0, parseInt(period) || Infinity);
  $("filters").innerHTML =
    select(
      "Time class",
      [...new Set(["rapid", "blitz", "bullet", ...data.map((x) => x.kind)])],
      kind,
      "kind=this.value;go(page)",
    ) +
    select(
      "Color",
      ["Both sides", "White", "Black"],
      side,
      "side=this.value;go(page)",
    ) +
    select(
      "Range",
      ["All games", "20 latest", "50 latest", "100 latest"],
      period,
      "period=this.value;go(page)",
    ) +
    "<small>" +
    rows.length +
    " games · " +
    rows.filter((x) => x.depth).length +
    " reviewed</small>";
  if (opening) rows = rows.filter((x) => x.name === opening);
  if (!rows.length)
    return ($("content").innerHTML =
      "<section>No games in this selection. Change filters or import your games.</section>");
  const map = new Map();
  for (let x of rows) {
    if (!map.has(x.name)) map.set(x.name, []);
    map.get(x.name).push(x);
  }
  groups = [...map.values()].sort((a, b) => b.length - a.length);
  if (p == "Overview")
    $("content").innerHTML =
      overview() + '<div class="grid">' + openings(6) + games(6) + "</div>";
  if (p == "Openings") $("content").innerHTML = openings(groups.length, true);
  if (p == "Games") list();
  if (p == "Practice" || p == "Insights") {
    $("content").innerHTML = "<section>Checking reviews…</section>";
    insights(p);
  }
}
function chart(a) {
  if (!a.length) return "<p>No ratings</p>";
  const hi = Math.ceil((Math.max(...a) + 5) / 25) * 25,
    lo = Math.floor((Math.min(...a) - 5) / 25) * 25;
  let pts = a.map((r, j) => [
    (j * 595) / Math.max(1, a.length - 1),
    (140 * (hi - r)) / (hi - lo),
  ]);
  return (
    '<svg viewBox="0 -10 650 175" preserveAspectRatio="none"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#aafa96" stop-opacity=".32"/><stop offset="1" stop-color="#aafa96" stop-opacity="0"/></linearGradient></defs>' +
    [0, 1, 2, 3, 4]
      .map(
        (j) =>
          '<path stroke="#356053" stroke-dasharray="3 5" d="M0 ' +
          35 * j +
          'h600"/><text x="610" y="' +
          (35 * j + 4) +
          '" fill="#aec8bd" font-size="12">' +
          Math.round(hi - (j * (hi - lo)) / 4) +
          "</text>",
      )
      .join("") +
    '<polygon points="0,140 ' +
    pts.join(" ") +
    ' 595,140" fill="url(#shade)"/><polyline points="' +
    pts.join(" ") +
    '" fill="none" stroke="#bbf999" stroke-width="2" stroke-linejoin="round"/>' +
    pts
      .map(
        ([x, y], j) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (j == a.length - 1 ? 4 : 3) +
          '" fill="' +
          (j == a.length - 1 ? "white" : "transparent") +
          '"><title>Game ' +
          (j + 1) +
          " · " +
          a[j] +
          "</title></circle>",
      )
      .join("") +
    "</svg>"
  );
}
function overview() {
  const rated = rows.filter((x) => x.rating).reverse(),
    a = rated.map((x) => x.rating),
    c = counts(rows),
    delta = a.at(-1) - a[0],
    n = rows.length;
  return (
    '<div class="grid"><section class="hero"><div class="row"><small>Rating by game</small><small>Peak &nbsp; ' +
    (a.length ? Math.max(...a) : "—") +
    '</small></div><span class="big">' +
    (a.at(-1) || "—") +
    '</span><span class="gain">' +
    (a.length ? (delta > 0 ? "+" : "") + delta + " in selection" : "") +
    "</span>" +
    chart(a) +
    '<div class="row"><small>' +
    esc(rated[0]?.date.slice(0, 10) || "") +
    "</small><small>" +
    esc(rated.at(-1)?.date.slice(0, 10) || "") +
    '</small></div></section><section><div class="row"><h2>Results</h2><small>' +
    n +
    ' games</small></div><div class="row" style="margin:25px 0;gap:20px"><div class="ring" style="background:conic-gradient(' +
    resultColors[0] +
    " 0 " +
    pct(c[0], n) +
    "," +
    resultColors[1] +
    " 0 " +
    pct(c[0] + c[1], n) +
    "," +
    resultColors[2] +
    ' 0)"><div><b>' +
    pct(c[0], n) +
    '</b><small>Win rate</small></div></div><div class="legend">' +
    c
      .map(
        (v, j) =>
          '<div class="row"><span><i class="dot" style="background:' +
          resultColors[j] +
          '"></i>' +
          ["Wins", "Draws", "Losses"][j] +
          "</span><b>" +
          v +
          "</b></div>",
      )
      .join("") +
    '</div></div><hr><div class="row">' +
    ["White", "Black"]
      .map((s) => {
        let a = rows.filter((x) => x.side == s);
        return (
          "<span>" +
          s +
          " &nbsp; <b>" +
          pct(counts(a)[0], a.length) +
          "</b></span>"
        );
      })
      .join("") +
    "</div></section></div>"
  );
}
const see = (t) =>
  '<button class="link" onclick="go(\'' + t + "')\">View all →</button>";
function openings(n, full = false) {
  return (
    '<section><div class="row"><h2>Opening performance</h2>' +
    (full ? "<small>Select an opening to see games</small>" : see("Openings")) +
    '</div><div class="scroll"><table><thead><tr><th>Opening</th><th>Games</th><th>W / D / L</th>' +
    (full ? "<th>Book moves¹</th><th>Accuracy²</th><th>Errors²</th>" : "") +
    "<th>Win rate</th></tr></thead><tbody>" +
    groups
      .slice(0, n)
      .map((a, j) => {
        let c = counts(a),
          ids = new Set(a.map((x) => x.id)),
          m = metrics.filter((x) => ids.has(x[0]) && x[1] == "Opening");
        return (
          '<tr onclick="opening=groups[' +
          j +
          "][0].name;go('Games',true)\"><td><small>" +
          a[0].eco +
          '</small> <b class="' +
          (full ? "" : "name") +
          '" title="' +
          esc(a[0].name) +
          '">' +
          esc(a[0].name) +
          "</b></td><td>" +
          a.length +
          '</td><td><div class="bar" title="' +
          c.join(" / ") +
          '">' +
          c
            .map(
              (v, k) =>
                '<i style="background:' +
                resultColors[k] +
                ";flex:" +
                v +
                '"></i>',
            )
            .join("") +
          "</div>" +
          (full ? "<small>" + c.join(" / ") + "</small>" : "") +
          "</td>" +
          (full
            ? "<td>" +
              avg(
                a.map((x) => Math.floor((x.book + (x.side == "White")) / 2)),
              ) +
              "</td><td>" +
              avg(m.map((x) => x[2])) +
              "</td><td>" +
              (m.length
                ? m.filter((x) => x[3] >= 10).length + " / " + m.length
                : "—") +
              "</td>"
            : "") +
          "<td><b>" +
          pct(c[0], a.length) +
          "</b></td></tr>"
        );
      })
      .join("") +
    "</tbody></table></div>" +
    (full
      ? "<small>¹ Your average moves through the last known opening position, including transpositions. ² Reviewed opening moves only (first 10 moves per side). Errors count mistakes and blunders per moves analysed.</small>"
      : "") +
    "</section>"
  );
}
function games(n, full = false) {
  return (
    '<section><div class="row"><h2>' +
    esc(opening || "Recent games") +
    "</h2>" +
    (full
      ? opening
        ? see("Games")
        : "<small>Choose a game to review</small>"
      : see("Games")) +
    '</div><div class="scroll"><table><thead><tr><th>Opponent</th>' +
    (full
      ? "<th>Date (UTC)</th><th>Opening</th><th>Color</th><th>Clock</th><th>Review</th>"
      : "") +
    "<th>Result</th></tr></thead><tbody>" +
    rows
      .slice(0, n)
      .map(
        (x) =>
          "<tr onclick=\"openGame('" +
          x.id +
          '\')"><td><b class="name">' +
          esc(x.opp) +
          "</b><small>" +
          (x.vs || "—") +
          " · " +
          (full ? "You " + (x.rating || "—") : esc(x.date.slice(0, 10))) +
          "</small></td>" +
          (full
            ? "<td>" +
              esc(x.date.slice(0, 10)) +
              "</td><td>" +
              esc(x.name) +
              "</td><td>" +
              x.side +
              "</td><td>" +
              esc(x.tc) +
              "</td><td>" +
              (x.depth ? "Depth " + x.depth : "Analyse") +
              "</td>"
            : "") +
          '<td><span class="pill ' +
          x.result +
          '">' +
          { W: "Win", D: "Draw", L: "Loss" }[x.result] +
          "</span> &nbsp; ›</td></tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    (full && rows.length > n
      ? '<button onclick="limit+=50;list()">Show more</button>'
      : "") +
    "</section>"
  );
}
function list() {
  $("content").innerHTML = games(limit, true);
}

const methodology =
  "<details><summary>How Tempo scores moves</summary><p>Stockfish evaluates each position from White’s perspective. We convert centipawns c to 100 / (1 + exp(−0.00368208 × c)), then measure the drop for the mover. Best moves score zero loss. Drops of 5, 10 and 20 points mark inaccuracies, mistakes and blunders. Tempo accuracy averages 100 × exp(−loss / 20) per move. This independent estimate can change with search depth.</p></details>";
async function insights(p) {
  const ids = new Map(rows.map((x) => [x.id, x]));
  if (p == "Practice") {
    const all = (await api("puzzles")).filter((x) => ids.has(x.id));
    if (page != p || g) return;
    queue = all.filter((x) => x.due * 1000 <= Date.now());
    $("content").innerHTML =
      '<section><div class="row"><h2>' +
      queue.length +
      " positions due</h2>" +
      (queue.length
        ? '<button class="primary" onclick="drill(0)">Start practice →</button>'
        : "") +
      "</div><p>" +
      all.length +
      " positions from your mistakes and blunders. Find the engine’s first choice. Correct answers return in 1, 3, 7, 14 and 30 days.</p>" +
      (all.length ? "" : "<p>Review a game first to generate exercises.</p>") +
      queue
        .map(
          (x, j) =>
            '<hr><div class="row"><div><b>' +
            esc(ids.get(x.id).name) +
            "</b><p>" +
            ids.get(x.id).side +
            " to play · Move " +
            (1 + Math.floor(x.i / 2)) +
            '</p></div><button onclick="drill(' +
            j +
            ')">Solve →</button></div>',
        )
        .join("") +
      "</section>";
    return;
  }
  const m = (await api("metrics")).filter((x) => ids.has(x[0]));
  if (page != p || g) return;
  if (!m.length) {
    $("content").innerHTML =
      "<section>Review a game to unlock insights.</section>";
    return;
  }
  const line = (label, a) =>
    "<tr><td>" +
    label +
    "</td><td>" +
    a.length +
    "</td><td>" +
    avg(a.map((x) => x[2])) +
    "</td><td>" +
    a.filter((x) => x[3] >= 10).length +
    "</td><td>" +
    pct(a.filter((x) => x[3] >= 10).length, a.length) +
    "</td></tr>";
  $("content").innerHTML =
    '<section><h2>Your move quality</h2><p>Based on reviewed games in this selection. Small samples can exaggerate differences.</p><div class="scroll"><table><thead><tr><th>Situation</th><th>Moves</th><th>Tempo accuracy</th><th>Mistakes + blunders</th><th>Error rate</th></tr></thead><tbody>' +
    line("All", m) +
    ["Opening", "Middlegame", "Endgame"]
      .map((t) =>
        line(
          t,
          m.filter((x) => x[1] == t),
        ),
      )
      .join("") +
    line(
      "Under 30s",
      m.filter((x) => x[4] != null && x[4] < 30),
    ) +
    line(
      "30s or more",
      m.filter((x) => x[4] >= 30),
    ) +
    "</tbody></table></div><small>Opening covers moves 1–10. Endgame begins at 20 or fewer total non-pawn material points. Clock groups use your previous recorded clock.</small>" +
    methodology +
    "</section><section><h2>Largest swings</h2>" +
    m
      .sort((a, b) => b[3] - a[3])
      .slice(0, 6)
      .map(
        (x) =>
          '<hr><div class="row"><div>' +
          esc(ids.get(x[0]).opp) +
          " · Move " +
          (1 + Math.floor(x[5] / 2)) +
          "<p>" +
          x[1] +
          " · " +
          x[3] +
          " points lost</p></div><button onclick=\"openGame('" +
          x[0] +
          "'," +
          x[5] +
          ')">Review →</button></div>',
      )
      .join("") +
    "</section>";
}
function drill(j) {
  let x = queue[j];
  openGame(x.id, x.i, true);
}
async function openGame(id, start = 0, practice = false) {
  g = await api("game/" + id);
  flip = g.side == "Black";
  trial = practice;
  i = start;
  selected = "";
  $("filters").innerHTML = "";
  $("title").innerHTML =
    '<button onclick="go(page,true)">← ' +
    page +
    "</button><h2>" +
    esc(g.name) +
    "</h2><small>" +
    esc(g.date.slice(0, 10)) +
    "</small>";
  $("content").innerHTML =
    '<div class="grid review"><section id="left"></section><section id="right"></section></div>';
  render();
  window.scrollTo(0, 0);
}
function jump(n) {
  i = Math.min(g.count, Math.max(0, n));
  trial = false;
  selected = "";
  render();
}
function square(j) {
  const n = flip ? 63 - j : j;
  return "abcdefgh"[n % 8] + (8 - Math.floor(n / 8));
}
function draw() {
  let a = g.positions[i]
      .replaceAll("/", "")
      .replace(/\d/g, (d) => ".".repeat(+d)),
    last = g.moves[i - 1]?.[1],
    best = g.review[i]?.best;
  const player = (s) => s + " · " + (s == g.side ? "suncity_2407" : esc(g.opp));
  $("left").innerHTML =
    "<b>" +
    player(flip ? "White" : "Black") +
    '</b><div id="board"></div><b>' +
    player(flip ? "Black" : "White") +
    '</b><hr><div class="controls"><button onclick="flip=!flip;draw()">Flip</button>' +
    (trial
      ? ""
      : '<button aria-label="Start" onclick="jump(0)">|‹</button><button aria-label="Previous" onclick="jump(i-1)">←</button> ' +
        i +
        " / " +
        g.count +
        ' <button aria-label="Next" onclick="jump(i+1)">→</button><button aria-label="End" onclick="jump(g.count)">›|</button>') +
    "</div>";
  let html = "",
    coords = {};
  for (let j = 0; j < 64; j++) {
    const s = square(j),
      p = a[flip ? 63 - j : j],
      x = j % 8,
      y = Math.floor(j / 8);
    coords[s] = [x + 0.5, y + 0.5];
    let bg =
      selected == s
        ? "#fbb955"
        : last?.includes(s)
          ? "#d6e681"
          : (x + y) % 2
            ? "#7da18b"
            : "#edf0db";
    html +=
      '<button aria-label="' +
      s +
      '" style="background:' +
      bg +
      '" onclick="pick(\'' +
      s +
      "')\">" +
      (p == "." ? "" : '<img alt="' + p + '" src="' + Tempo.piece(p) + '">') +
      "<small>" +
      (x == 0 ? s[1] : "") +
      (y == 7 ? s[0] : "") +
      "</small></button>";
  }
  if (!trial && best && i < g.count) {
    let [x, y] = coords[best.slice(0, 2)],
      [u, v] = coords[best.slice(2, 4)];
    html +=
      '<svg viewBox="0 0 8 8"><defs><marker id="tip" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0 0L4 2L0 4Z" fill="#ee8521"/></marker></defs><path d="M' +
      x +
      " " +
      y +
      "L" +
      u +
      " " +
      v +
      '" stroke="#ee8521" stroke-width=".14" opacity=".86" marker-end="url(#tip)"/></svg>';
  }
  $("board").innerHTML = html;
}
async function pick(s) {
  if (!trial) return;
  if (!selected || selected == s) {
    selected = selected ? "" : s;
    draw();
    return;
  }
  let u = selected + s;
  if (
    document
      .querySelector('#board [aria-label="' + selected + '"] img')
      ?.alt.toLowerCase() == "p" &&
    ["1", "8"].includes(s[1])
  )
    u += (prompt("Promotion piece (q, r, b, n)", "q") || "q").toLowerCase();
  const id = g.id,
    n = i;
  selected = "";
  draw();
  let r = await api(
    "try/" + id + "/" + i + "?move=" + encodeURIComponent(u),
    {},
  );
  if (!trial || g?.id != id || i != n) return;
  if (r.ok) {
    trial = false;
    render();
    $("right").insertAdjacentHTML(
      "afterbegin",
      '<div class="pill Best">Best move found! ' +
        esc(u) +
        '</div> <button class="link" onclick="go(\'Practice\')">Practice queue →</button><hr>',
    );
  } else $("feedback").textContent = r.message;
}
async function run() {
  if (loading) return;
  let id = g.id,
    depth = document.querySelector("#right select").value;
  loading = true;
  render();
  try {
    let updated = await api("review/" + id + "?depth=" + depth, {});
    data.find((x) => x.id == id).depth = updated.depth;
    metrics = await api("metrics");
    if (g?.id == id) g = updated;
  } finally {
    loading = false;
    if (g) render();
  }
}
function render() {
  draw();
  let r = g.review,
    p = r[i],
    m = g.moves[i],
    right = $("right");
  if (trial) {
    right.innerHTML =
      "<h2>" +
      (i % 2 ? "Black" : "White") +
      ' to move</h2><p>Choose a piece, then its destination. Find Stockfish’s top move.</p><hr><b id="feedback"></b><br><button onclick="jump(i)">Reveal answer</button>';
    return;
  }
  let controls = loading
    ? "<p>Stockfish is analysing locally. Deep reviews can take several minutes.</p>"
    : g.depth == 14
      ? "<small>Depth 14 saved</small>"
      : '<div class="controls">' +
        select(
          "Depth",
          ["8", "10", "14"].filter((n) => n > (g.depth || 0)),
          g.depth ? "14" : "10",
          "",
        ) +
        '<button class="primary" onclick="run()">' +
        (p ? "Deepen review" : "Analyse game") +
        "</button></div>";
  let html =
    '<div class="row"><b>Stockfish 18 ' +
    (p ? "· Depth " + g.depth : "") +
    "</b>" +
    controls +
    "</div>";
  if (p) {
    const y = (x) => 40 - 36 * Math.tanh(x.cp / 400);
    html +=
      '<hr><div class="row"><b>Tempo accuracy</b>' +
      ["White", "Black"]
        .map(
          (s, k) =>
            s +
            " " +
            avg(
              r
                .slice(0, -1)
                .filter((_, j) => j % 2 == k)
                .map((t) => t.accuracy),
            ) +
            "%",
        )
        .join(" · ") +
      '</div><svg style="width:100%;cursor:pointer;background:#f4f6ef;margin:12px 0" viewBox="0 0 400 80" onclick="jump(Math.round(event.offsetX/this.clientWidth*g.count))"><path stroke="#abb" d="M0 40h400"/><polyline fill="none" stroke="#178361" stroke-width="2" points="' +
      r.map((x, j) => (400 * j) / g.count + "," + y(x)).join(" ") +
      '"/><path stroke="#da8532" d="M' +
      (400 * i) / g.count +
      ' 0v80"/></svg><div class="row"><b>White eval ' +
      (p.mate ? "M" + p.mate : (p.cp / 100).toFixed(2)) +
      "</b>" +
      (m
        ? '<span class="pill ' +
          p.tag +
          '">' +
          (Math.floor(i / 2) + 1) +
          (i % 2 ? "… " : ". ") +
          m[0] +
          " · " +
          p.tag +
          "</span>"
        : "Game over") +
      "</div>";
    if (m) {
      let after = r[i + 1];
      html +=
        "<p>" +
        (p.loss >= 5
          ? (i % 2 ? "Black" : "White") +
            " lost " +
            p.loss +
            " points on Tempo’s scale. "
          : "") +
        (after.mate && Math.sign(after.mate) == (i % 2 ? 1 : -1)
          ? "The opponent can force mate in " + Math.abs(after.mate) + ". "
          : after.lines.length && p.loss >= 5
            ? "Best reply after " + m[0] + " is " + after.lines[0] + "."
            : "") +
        "</p><br><b>Suggested lines</b>" +
        p.lines.map((x) => "<p>" + x + "</p>").join("") +
        '<button class="link" onclick="trial=true;render()">Try this position →</button>';
    }
  } else
    html +=
      "<hr><p>Replay the game below or run a local review. Higher depth takes longer.</p>";
  html +=
    '<hr><div class="moves">' +
    g.moves
      .map(
        (x, j) =>
          (j % 2 ? "" : "<small>" + (1 + j / 2) + ".</small>") +
          '<button class="' +
          (j == i ? "active" : "") +
          '" onclick="jump(' +
          j +
          ')">' +
          x[0] +
          (r[j]
            ? '<span class="pill ' + r[j].tag + '">' + r[j].tag + "</span>"
            : "") +
          "</button>",
      )
      .join("") +
    "</div><small>Select a move to inspect the position before it. Use ← and → to step through.</small>" +
    methodology;
  right.innerHTML = html;
  const active = right.querySelector(".active");
  if (active)
    active.parentElement.scrollTop =
      active.offsetTop - active.parentElement.offsetTop - 90;
}
document.onkeydown = (e) => {
  if (
    g &&
    !trial &&
    !$("imports").open &&
    e.target.tagName != "SELECT" &&
    ["ArrowLeft", "ArrowRight"].includes(e.key)
  ) {
    e.preventDefault();
    jump(i + (e.key == "ArrowRight" ? 1 : -1));
  }
};
Tempo.init().catch((e) => {
  $("content").textContent = "Unable to open chess. " + e.message;
});
