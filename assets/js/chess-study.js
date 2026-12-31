const marks = {
  Best: "★",
  Excellent: "◆",
  Good: "✓",
  Great: "!",
  Brilliant: "!!",
  Book: "▤",
  Inaccuracy: "?!",
  Mistake: "?",
  Blunder: "??",
  Miss: "×",
  Forced: "□",
};
const badgeText = (t) => (marks[t] || "") + " " + t;
function decisionWeight(a, b) {
  if (a.cp * b.cp <= 0) return 1;
  return (
    0.1 + 0.9 / (1 + (Math.min(Math.abs(a.cp), Math.abs(b.cp)) / 300) ** 2)
  );
}
function metricAccuracy(rows) {
  if (!rows.length) return "—";
  return (
    rows.reduce((s, x) => s + x[2] * x[6], 0) /
    rows.reduce((s, x) => s + x[6], 0)
  ).toFixed(1);
}
function sideAccuracy(r, k) {
  return metricAccuracy(
    r
      .slice(0, -1)
      .map((p, j) => [0, 0, p.accuracy, 0, 0, 0, decisionWeight(p, r[j + 1])])
      .filter((_, j) => j % 2 === k),
  );
}
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function classifyGame(game) {
  if (!game.review.length) return;
  const b = new ChessRules.Chess();
  game.moves.forEach(([san, u], j) => {
    const p = game.review[j],
      after = game.review[j + 1],
      sign = j % 2 ? -1 : 1;
    const best = p.best === u;
    const mv = b.move(san);
    const gain = values[mv.captured] || 0;
    const critical =
      Math.abs(p.cp) < 600 &&
      (p.second != null
        ? sign * (p.cp - p.second) >= 145
        : game.review[j - 1]?.loss >= 15 &&
          Math.abs(p.cp) < 300 &&
          (mv.captured || mv.san.includes("+")));
    const offer =
      best &&
      values[mv.piece] >= 3 &&
      gain < values[mv.piece] - 1 &&
      sign * after.cp >= -30 &&
      sign * p.cp < 350 &&
      !mv.san.endsWith("#") &&
      b
        .moves({ verbose: true })
        .some(
          (m) =>
            m.to === mv.to &&
            m.captured &&
            (values[m.piece] < values[mv.piece] - gain ||
              !b.isAttacked(mv.to, mv.color)),
        );
    const missed =
      sign * p.cp >= 140 &&
      sign * after.cp <= 35 &&
      p.loss >= 10 &&
      p.loss < 20;
    p.tag =
      p.loss >= 20
        ? "Blunder"
        : missed
          ? "Miss"
          : p.loss >= 10
            ? "Mistake"
            : p.loss >= 5
              ? "Inaccuracy"
              : j < game.book
                ? "Book"
                : offer
                  ? "Brilliant"
                  : best &&
                      (critical ||
                        mv.san.endsWith("#") ||
                        (after.mate && sign * after.mate > 0 && !p.mate))
                    ? "Great"
                    : best
                      ? "Best"
                      : p.loss < 2
                        ? "Excellent"
                        : "Good";
  });
}
const palettes = {
  Green: ["#eeeed2", "#769656"],
  Brown: ["#f0d9b5", "#b58863"],
  Blue: ["#eae9d2", "#4b7399"],
  Purple: ["#efefef", "#8877b7"],
  Red: ["#f0d8bf", "#ba5546"],
  Tempo: ["#edf0db", "#7da18b"],
};
let palette = localStorage.getItem("tempoTheme") || "Green";
if (!Object.hasOwn(palettes, palette)) palette = "Green";
let lessonOrigin = null,
  branch = [],
  arrows = [],
  outlines = [],
  drawMode = false,
  showHint = true,
  positionBoard,
  positionEval,
  studyVersion = 0,
  arrowFrom = "",
  thinking = false;
const liveCache = new Map();
function resetStudy() {
  lessonOrigin = null;
  coachMarks = [];
  studyVersion++;
  branch = [];
  selected = "";
  arrows = [];
  outlines = [];
  arrowFrom = "";
  drawMode = false;
  positionEval = null;
  positionBoard = null;
}
function prepareStudy() {
  coachMarks = [];
  studyVersion++;
  positionBoard = Tempo.board(g, i);
  for (const san of branch) positionBoard.move(san);
  positionEval = trial
    ? null
    : (!branch.length && g.review[i]) || liveCache.get(positionBoard.fen());
}
async function liveStudy(version) {
  if (trial || positionEval || !positionBoard || version !== studyVersion)
    return;
  if (thinking || loading) {
    setTimeout(() => liveStudy(version), 300);
    return;
  }
  thinking = true;
  const fen = positionBoard.fen();
  try {
    const evalRow = await analyseChess(null, 10, new ChessRules.Chess(fen));
    liveCache.set(fen, evalRow);
    if (version !== studyVersion) return;
    positionEval = evalRow;
    draw();
    refreshAdvice();
  } catch (e) {
    if (version === studyVersion)
      $("evalText").textContent = "Engine unavailable · reconnect and retry";
  } finally {
    thinking = false;
  }
}
function evalLabel(p) {
  if (!p) return "Evaluating…";
  if (p.mate) return (p.mate > 0 ? "+" : "−") + "M" + Math.abs(p.mate);
  if (Math.abs(p.cp) >= 10000) return p.cp > 0 ? "1–0" : "0–1";
  return (p.cp > 0 ? "+" : "") + (p.cp / 100).toFixed(2);
}
function studyPick(s) {
  if (drawMode) return;
  const piece = positionBoard.get(s);
  if (!selected || piece?.color === positionBoard.turn()) {
    selected = s === selected || piece?.color !== positionBoard.turn() ? "" : s;
    if (!selected) clearMarks();
    draw();
    return;
  }
  let move = selected + s;
  if (positionBoard.get(selected)?.type === "p" && /[18]$/.test(s))
    move += (prompt("Promote to q, r, b or n", "q") || "q").toLowerCase();
  playStudy(move);
}
function playStudy(move) {
  let m;
  try {
    m = positionBoard.move(move);
  } catch {
    $("evalText").textContent = "Illegal move. Pick a highlighted square.";
    return;
  }
  branch.push(m.san);
  selected = "";
  clearMarks();
  render();
}
function clearMarks() {
  coachMarks = [];
  arrows = [];
  outlines = [];
  arrowFrom = "";
  paintMarks();
}
function draw() {
  const a = positionBoard
    .fen()
    .split(" ")[0]
    .replaceAll("/", "")
    .replace(/\d/g, (d) => ".".repeat(+d));
  const last = positionBoard.history({ verbose: true }).at(-1)?.lan;
  const player = (s) =>
    s + " · " + (s === g.side ? "suncity_2407" : esc(g.opp));
  const p = positionEval;
  const white = p
    ? Math.min(100, Math.max(0, 50 + 50 * Math.tanh(p.cp / 500)))
    : 50;
  const label = evalLabel(p);
  const bar = trial
    ? ""
    : '<div class="evalTrack" role="img" title="White evaluation ' +
      label +
      '" aria-label="White evaluation ' +
      label +
      '"><div style="height:' +
      white +
      "%;" +
      (flip ? "top" : "bottom") +
      ':0"></div></div>';
  $("left").innerHTML =
    '<div class="row"><b>' +
    player(flip ? "White" : "Black") +
    "</b>" +
    select(
      "Board theme",
      Object.keys(palettes),
      palette,
      "palette=this.value;localStorage.setItem('tempoTheme',palette);draw()",
    ) +
    "</div>" +
    '<div class="arena">' +
    bar +
    '<div id="board"></div></div><div class="row"><b>' +
    player(flip ? "Black" : "White") +
    '</b><b id="evalText">' +
    (trial
      ? ""
      : (branch.length || !g.depth ? "Live" : "White") + " · " + label) +
    "</b></div>" +
    '<div class="controls tools"><button onclick="flip=!flip;draw()">Flip</button>' +
    (trial
      ? ""
      : branch.length
        ? '<button onclick="if(branch.length===1&&lessonOrigin!==null){jump(lessonOrigin);return}branch.pop();selected=\'\';clearMarks();render()">Undo</button><button onclick="jump(lessonOrigin??i)">Back to game</button>'
        : '<button aria-label="Start" onclick="jump(0)">|‹</button><button aria-label="Previous" onclick="jump(i-1)">←</button> ' +
          i +
          " / " +
          g.count +
          ' <button aria-label="Next" onclick="jump(i+1)">→</button><button aria-label="End" onclick="jump(g.count)">›|</button>') +
    '</div><div class="controls tools"><button aria-pressed="' +
    drawMode +
    '" onclick="drawMode=!drawMode;selected=\'\';draw()">Draw arrows</button><button onclick="clearMarks()">Clear</button>' +
    (trial
      ? ""
      : '<button aria-pressed="' +
        showHint +
        '" onclick="showHint=!showHint;paintMarks()">Best arrow</button>') +
    "</div><small>Right-drag to draw or use Draw on touch. Right-click to mark a square. " +
    (trial ? "" : "Select a piece and destination to explore a line.") +
    "</small>";
  const legal =
    selected && !trial
      ? positionBoard
          .moves({ square: selected, verbose: true })
          .map((x) => x.to)
      : [];
  let html = "";
  for (let j = 0; j < 64; j++) {
    const s = square(j),
      piece = a[flip ? 63 - j : j],
      x = j % 8,
      y = Math.floor(j / 8),
      dark = (x + y) % 2;
    const bg = palettes[palette][dark],
      ink = palettes[palette][1 - dark];
    const prev = !trial && !branch.length && i && g.review[i - 1];
    const badge =
      prev && last?.slice(2, 4) === s
        ? '<span title="' +
          prev.tag +
          '" class="badge ' +
          prev.tag +
          '">' +
          marks[prev.tag] +
          "</span>"
        : "";
    html +=
      '<button aria-label="' +
      s +
      '" data-square="' +
      s +
      '" class="' +
      (selected === s ? "chosen " : last?.includes(s) ? "recent " : "") +
      (legal.includes(s) ? "legal" : "") +
      '" style="background-color:' +
      bg +
      ";--ink:" +
      ink +
      '" onclick="pick(\'' +
      s +
      "')\">" +
      (piece === "."
        ? ""
        : '<img draggable="false" alt="' +
          piece +
          '" src="' +
          Tempo.piece(piece) +
          '">') +
      (x === 0 ? '<small class="rank">' + s[1] + "</small>" : "") +
      (y === 7 ? "<small>" + s[0] + "</small>" : "") +
      badge +
      "</button>";
  }
  const el = $("board");
  el.innerHTML = html + '<svg id="ink" viewBox="0 0 8 8"></svg>';
  el.style.touchAction = drawMode ? "none" : "pan-y";
  el.oncontextmenu = (e) => e.preventDefault();
  const hit = (e) => {
    const box = el.getBoundingClientRect(),
      x = Math.floor(((e.clientX - box.left) * 8) / box.width),
      y = Math.floor(((e.clientY - box.top) * 8) / box.height);
    return x >= 0 && x < 8 && y >= 0 && y < 8 ? square(y * 8 + x) : "";
  };
  el.onpointerdown = (e) => {
    if (e.button !== 2 && !drawMode) return;
    e.preventDefault();
    arrowFrom = hit(e);
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (arrowFrom) paintMarks(hit(e));
  };
  el.onpointercancel = () => {
    arrowFrom = "";
    paintMarks();
  };
  el.onpointerup = (e) => {
    if (!arrowFrom) return;
    const end = hit(e);
    if (end) {
      const key = arrowFrom === end ? end : arrowFrom + end,
        list = key.length === 2 ? outlines : arrows,
        index = list.indexOf(key);
      if (index >= 0) list.splice(index, 1);
      else list.push(key);
    }
    arrowFrom = "";
    paintMarks();
  };
  paintMarks();
  if (!p && !trial) {
    const v = studyVersion;
    setTimeout(() => liveStudy(v), 180);
  }
}
function paintMarks(end) {
  const ink = $("ink");
  if (!ink) return;
  const point = (s) => {
    const x = s.charCodeAt(0) - 96.5,
      y = 8.5 - Number(s[1]);
    return flip ? [8 - x, 8 - y] : [x, y];
  };
  function arrow(u, color) {
    if (!u) return "";
    const [x, y] = point(u),
      [a, b] = point(u.slice(2));
    const angle = (Math.atan2(b - y, a - x) * 180) / Math.PI,
      len = Math.hypot(b - y, a - x);
    return (
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      angle +
      ')" fill="' +
      color +
      '" opacity=".86"><path d="M0 -.085 H' +
      (len - 0.38) +
      " V-.23 L" +
      len +
      " 0 L" +
      (len - 0.38) +
      ' .23 V.085 H0Z"/></g>'
    );
  }
  ink.innerHTML =
    (!trial && showHint ? arrow(positionEval?.best, "#f99922") : "") +
    arrows.map((u) => arrow(u, "#0378e5")).join("") +
    (end && arrowFrom && end !== arrowFrom
      ? arrow(arrowFrom + end, "#0378e5")
      : "") +
    outlines
      .map((s) => {
        const [x, y] = point(s);
        return (
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r=".445" stroke="#ce2346" stroke-width=".08" fill="none"/>'
        );
      })
      .join("") +
    coachMarks.map((u) => arrow(u, "#da2556")).join("");
}
function showBranch() {
  $("right").innerHTML =
    '<div class="row"><h2>Analysis line</h2><button onclick="jump(lessonOrigin??i)">Back to game</button></div><p>' +
    branch.join(" · ") +
    '</p><div id="branchLines"></div>' +
    coachPanel();
  startCoach();
}
