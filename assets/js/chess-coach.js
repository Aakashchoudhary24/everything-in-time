// Local, position-grounded tutor. All move suggestions are checked on a copy of the board.
let coachMarks = [],
  coachRequest = 0,
  coachIntent = "Explain";
const pieceNames = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const sideName = (c) => (c === "w" ? "White" : "Black");
const otherSide = (c) => (c === "w" ? "b" : "w");
const lessons = [
  [
    /london/i,
    "London System",
    "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3",
    "Develop the dark-square bishop before e3 closes its diagonal. Support d4 with c3 and watch for …Qb6 attacking b2.",
  ],
  [
    /sicilian/i,
    "Sicilian Defence",
    "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3",
    "Black trades a flank pawn for a central pawn. White uses the lead in development while Black puts a rook on the half-open c-file.",
  ],
  [
    /italian/i,
    "Italian Game",
    "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4",
    "The bishop eyes f7. Prepare d4 with c3, but calculate the consequences of opening the centre before castling.",
  ],
  [
    /ruy|spanish/i,
    "Ruy Lopez",
    "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O",
    "Pressure the knight that defends e5. Castle before committing the centre. Taking the knight does not automatically win the pawn.",
  ],
  [
    /queen.?s gambit/i,
    "Queen’s Gambit",
    "d4 d5 c4 e6 Nc3 Nf6 Bg5",
    "Use the c-pawn to challenge d5. If Black holds the centre with e6, develop the knights and pressure d5 again.",
  ],
  [
    /caro/i,
    "Caro-Kann Defence",
    "e4 c6 d4 d5 e5 Bf5",
    "The c-pawn supports d5. Bring the light-square bishop outside the pawn chain before playing e6.",
  ],
  [
    /french/i,
    "French Defence",
    "e4 e6 d4 d5 e5 c5",
    "Attack the base of White’s central pawn chain on d4 with c5, Nc6 and sometimes Qb6.",
  ],
  [
    /scandinavian/i,
    "Scandinavian Defence",
    "e4 d5 exd5 Qxd5 Nc3 Qa5",
    "White develops with tempo by attacking the queen. Black should finish development instead of hunting more pawns.",
  ],
  [
    /scotch/i,
    "Scotch Game",
    "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
    "White opens the centre early. Develop quickly and check whether trades on d4 help the opponent gain time.",
  ],
  [
    /king.?s indian/i,
    "King’s Indian Defence",
    "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O",
    "Black allows a broad centre and plans a break with e5 or c5. White should complete development before pushing more pawns.",
  ],
];
function coachPanel() {
  return (
    '<div class="coach"><div class="row"><b>Tempo coach</b><small>Local · Position analysis</small></div><div class="topics">' +
    ["Explain", "Threats", "Opening", "Hint"]
      .map(
        (t) => "<button onclick=\"askCoach('" + t + "')\">" + t + "</button>",
      )
      .join("") +
    '</div><div id="answer" aria-live="polite"></div><form onsubmit="event.preventDefault();askCoach(this.elements.question.value);this.reset()"><input name="question" aria-label="Ask coach" maxlength="160" placeholder="Why this move? What if Nf3?" required><button type="submit">Ask</button></form></div>'
  );
}
function startCoach() {
  coachIntent = "Explain";
  coachMarks = [];
  refreshAdvice();
}
function refreshAdvice() {
  if (!$("answer") || trial) return;
  if ($("branchLines"))
    $("branchLines").innerHTML = (positionEval?.lines || [])
      .map((x) => "<p>" + esc(x) + "</p>")
      .join("");
  askCoach(coachIntent);
}
function purpose(b, m) {
  const next = new ChessRules.Chess(m.after),
    them = otherSide(m.color),
    name = pieceNames[m.piece];
  if (m.san.endsWith("#"))
    return "It is checkmate. The king has no legal escape, capture or block.";
  const points = [];
  if (m.captured)
    points.push(
      "takes the " +
        pieceNames[m.captured] +
        " on " +
        (m.flags.includes("e") ? m.to[0] + m.from[1] : m.to),
    );
  if (m.san.startsWith("O-O"))
    points.push("castles and brings the rook closer to the centre");
  if (m.promotion) points.push("promotes to a " + pieceNames[m.promotion]);
  if (next.inCheck()) points.push("gives check");
  const targets = next
    .board()
    .flat()
    .filter(
      (x) =>
        x &&
        x.color === them &&
        x.type !== "k" &&
        next.attackers(x.square, m.color).includes(m.to),
    )
    .sort((a, b) => values[b.type] - values[a.type]);
  if (targets.length)
    points.push(
      "attacks the " +
        targets
          .slice(0, 2)
          .map((x) => pieceNames[x.type] + " on " + x.square)
          .join(" and the "),
    );
  if (
    ["n", "b"].includes(m.piece) &&
    m.from[1] === (m.color === "w" ? "1" : "8") &&
    b.moveNumber() < 15
  )
    points.push("develops a piece off its home rank");
  const center = ["d4", "e4", "d5", "e5"].filter((s) =>
    next.attackers(s, m.color).includes(m.to),
  );
  if (center.length) points.push("controls " + center.join(" and "));
  if (b.inCheck()) points.unshift("gets the king out of check");
  if (
    !points.length &&
    b.isAttacked(m.from, them) &&
    !next.isAttacked(m.to, them)
  )
    points.push("moves the " + name + " out of attack");
  return points.length
    ? "It " + points.slice(0, 3).join(", ") + "."
    : "The " +
        name +
        " moves from " +
        m.from +
        " to " +
        m.to +
        ". Compare the opponent’s strongest reply before deciding.";
}
function threats(b) {
  const us = b.turn(),
    them = otherSide(us);
  if (b.inCheck()) {
    const king = b
      .board()
      .flat()
      .find((x) => x?.type === "k" && x.color === us);
    coachMarks = b.attackers(king.square, them).map((s) => s + king.square);
    return (
      sideName(us) +
      " is in check. First consider a capture, a block or a king move. Legal replies include " +
      b.moves().slice(0, 4).join(", ") +
      "."
    );
  }
  const fen = b.fen().split(" ");
  fen[1] = them;
  fen[3] = "-";
  const probe = new ChessRules.Chess(fen.join(" "));
  const moves = probe.moves({ verbose: true });
  const mates = moves.filter((x) => x.san.endsWith("#"));
  const captures = moves
    .filter((x) => x.captured)
    .sort((a, b) => values[b.captured] - values[a.captured]);
  const list = (
    mates.length
      ? mates
      : captures.length
        ? captures
        : moves.filter((x) => x.san.endsWith("+"))
  ).slice(0, 3);
  coachMarks = list.map((x) => x.lan);
  if (!list.length)
    return (
      "If " +
      sideName(us) +
      " passed, the opponent would have no immediate check or capture. Look for a pawn break or an improvement to your least active piece."
    );
  if (mates.length)
    return (
      "Mate threat! If you ignore it, " +
      sideName(them) +
      " can play " +
      mates.map((m) => m.san).join(" or ") +
      ". Stop the mating move, create an escape square or look for a forcing check."
    );
  return (
    "If " +
    sideName(us) +
    " passed, " +
    sideName(them) +
    " could play " +
    list
      .map(
        (m) =>
          m.san +
          (m.captured
            ? " against the " +
              pieceNames[m.captured] +
              (b.isAttacked(m.to, us) ? " (defended)" : " (undefended)")
            : ""),
      )
      .join(", ") +
    ". The red arrows show threats to check. A defended capture may lose material."
  );
}
function explanation(b, p, brief) {
  const m = b.moves({ verbose: true }).find((x) => x.lan === p?.best);
  if (!m) return "Checking the position with Stockfish…";
  if (brief)
    return (
      "Look at the " +
      pieceNames[m.piece] +
      " on " +
      m.from +
      ". " +
      (m.san.includes("#")
        ? "Can you end the game now?"
        : m.captured
          ? "Check what it can capture safely."
          : "Which square improves its activity?")
    );
  const played = !branch.length && g.moves[i],
    after = played && g.review[i + 1];
  let answer =
    sideName(b.turn()) +
    " to move. " +
    m.san +
    " is Stockfish’s first choice. " +
    purpose(b, m);
  if (played && played[1] !== p.best && after) {
    const reply = new ChessRules.Chess(b.fen());
    reply.move(played[0]);
    const response = reply
      .moves({ verbose: true })
      .find((x) => x.lan === after.best);
    if (response)
      answer +=
        " After " +
        played[0] +
        ", watch for " +
        response.san +
        ". " +
        purpose(reply, response);
    if (p.loss >= 5)
      answer +=
        " The evaluation moves from " +
        evalLabel(p) +
        " to " +
        evalLabel(after) +
        " for White.";
  } else if (played && played[1] === p.best)
    answer += " That matches the game.";
  return answer;
}
async function openingAdvice(b, q) {
  const current = b.fen().split(" ").slice(0, 4).join(" ");
  const book = await Tempo.openings();
  const name = book[current]?.[1];
  const exact = lessons.find((x) => x[0].test(q));
  const lesson =
    exact ||
    lessons.find((x) => x[0].test(g.name)) ||
    lessons.find((x) => x[0].test(name || ""));
  const moves = b
    .moves({ verbose: true })
    .filter((m) => book[m.after.split(" ").slice(0, 4).join(" ")]);
  const priority = ["e4", "d4", "Nf3", "c4", "e5", "c5", "d5", "Nf6"];
  moves.sort(
    (x, y) =>
      (priority.includes(x.san) ? priority.indexOf(x.san) : 99) -
      (priority.includes(y.san) ? priority.indexOf(y.san) : 99),
  );
  const example = lesson
    ? lesson[2].split(" ")
    : g.moves.slice(0, Math.min(g.book, 12)).map((x) => x[0]);
  const prefix = name
    ? "This position is " + name + ". "
    : i || branch.length
      ? "This exact position is outside the opening book. "
      : "";
  const text =
    prefix +
    (lesson
      ? lesson[1] + ". " + lesson[3]
      : g.name +
        ". Look for control of d4, e4, d5 and e5. Develop the minor pieces and find a safe time to castle.") +
    (!exact && moves.length
      ? " Book continuations here include " +
        moves
          .slice(0, 4)
          .map((m) => m.san)
          .join(", ") +
        "."
      : "");
  return { text, example };
}
let lessonMoves = [],
  lessonTopic = "";
function previewLesson(n) {
  if (n === 0) {
    jump(0);
    return;
  }
  const origin = lessonOrigin ?? i;
  resetStudy();
  lessonOrigin = origin;
  i = 0;
  branch = lessonMoves.slice(0, n);
  render();
  askCoach(lessonTopic);
}
async function askCoach(raw) {
  if (!positionBoard || trial || !$("answer")) return;
  const q = raw.trim(),
    v = ++coachRequest,
    version = studyVersion,
    b = positionBoard,
    p = positionEval;
  coachIntent = q;
  coachMarks = [];
  paintMarks();
  const reply = (text, extra = "") => {
    if (v !== coachRequest || version !== studyVersion || !$("answer")) return;
    $("answer").innerHTML = "<p>" + esc(text) + "</p>" + extra;
    paintMarks();
  };
  try {
    if (
      /opening|theory|book|teach|defen[cs]e|gambit/i.test(q) ||
      lessons.some((x) => x[0].test(q))
    ) {
      const { text, example } = await openingAdvice(b, q);
      if (v !== coachRequest || version !== studyVersion) return;
      lessonMoves = example;
      lessonTopic = q;
      reply(
        text,
        example.length
          ? '<small>Explore from the start</small><div class="topics">' +
              example
                .map(
                  (s, k) =>
                    '<button onclick="previewLesson(' +
                    (k + 1) +
                    ')">' +
                    (k % 2 ? "" : 1 + k / 2 + ". ") +
                    esc(s) +
                    "</button>",
                )
                .join("") +
              "</div>"
          : "",
      );
      return;
    }
    if (b.isGameOver()) {
      reply(
        b.isCheckmate()
          ? "Checkmate. " +
              sideName(otherSide(b.turn())) +
              " wins. Go back one move to study the finish."
          : "Drawn position. Step back to compare earlier choices.",
      );
      return;
    }
    if (/fork|double attack/i.test(q)) {
      const forks = [];
      for (const m of b.moves({ verbose: true })) {
        const next = new ChessRules.Chess(m.after);
        const targets = next
          .board()
          .flat()
          .filter(
            (t) =>
              t &&
              t.color !== m.color &&
              t.type !== "p" &&
              next.attackers(t.square, m.color).includes(m.to),
          );
        if (targets.length >= 2) forks.push([m, targets]);
      }
      if (!forks.length) {
        reply(
          "I see no legal move that attacks two opposing non-pawns with the moving piece. Try forcing checks and captures first.",
        );
        return;
      }
      const [mv, targets] = forks.find(([m]) => m.lan === p?.best) || forks[0];
      coachMarks = [mv.lan];
      reply(
        mv.san +
          " attacks " +
          targets
            .map((t) => pieceNames[t.type] + " on " + t.square)
            .join(" and ") +
          ". " +
          (mv.lan === p?.best
            ? "Stockfish prefers this move."
            : "This is a potential fork. Check whether the opponent can capture the attacker first."),
      );
      return;
    }
    if (
      /threat|danger|hang|attack|defend|unsafe|vulnerable|under fire/i.test(q)
    ) {
      reply(threats(b));
      return;
    }
    const tokens = q.replace(/[?,!]/g, "").split(/\s+/);
    const candidate = b
      .moves({ verbose: true })
      .find((m) =>
        tokens.some(
          (t) =>
            t === m.lan ||
            t.toLowerCase() === m.san.replace(/[+#]/g, "").toLowerCase() ||
            t === m.san,
        ),
      );
    if (candidate) {
      coachMarks = [candidate.lan];
      const text = candidate.san + ". " + purpose(b, candidate);
      reply(text + " Checking the reply…");
      const test = new ChessRules.Chess(b.fen());
      test.move(candidate.lan);
      const result =
        liveCache.get(test.fen()) || (await analyseChess(null, 10, test));
      liveCache.set(test.fen(), result);
      reply(
        text +
          " White evaluation after this move is " +
          evalLabel(result) +
          ". " +
          (result.lines.length
            ? "Stockfish continues " + result.lines[0] + "."
            : "The game ends here."),
        "<button onclick=\"playStudy('" +
          candidate.lan +
          "')\">Explore " +
          esc(candidate.san) +
          "</button>",
      );
      return;
    }
    if (/what if|can i play|instead|^[KQRBN]?[a-h][1-8]$/i.test(q)) {
      reply(
        "I could not match that to a legal move here. Try notation like Nf3 or g1f3.",
      );
      return;
    }
    if (/hint|clue/i.test(q)) {
      showHint = false;
      reply(explanation(b, p, true));
      return;
    }
    if (/material|ahead|winning|losing|evaluation|score/i.test(q)) {
      const diff = b
        .board()
        .flat()
        .reduce(
          (n, x) => n + (x ? values[x.type] * (x.color === "w" ? 1 : -1) : 0),
          0,
        );
      reply(
        (diff
          ? (diff > 0 ? "White" : "Black") +
            " leads by " +
            Math.abs(diff) +
            " material points."
          : "Material is level.") +
          " White evaluation is " +
          evalLabel(p) +
          ". King safety and tactics can outweigh the material count.",
      );
      return;
    }
    if (
      /why|explain|best|move|plan|mistake|blunder|play|help|better|wrong|recommend|should|mate/i.test(
        q,
      )
    ) {
      reply(explanation(b, p, false));
      return;
    }
    reply(
      "Ask me about this position. Try “What is hanging?”, “Why this move?”, “What if " +
        b.moves()[0] +
        "?”, “Who is ahead?” or “Teach me the London”.",
    );
  } catch {
    reply(
      "I couldn’t check that line. Try another move or reconnect to load the opening book and engine.",
    );
  }
}
