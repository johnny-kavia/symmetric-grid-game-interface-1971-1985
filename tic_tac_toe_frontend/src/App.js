import React, { useEffect, useMemo, useRef, useState } from "react";
import "./styles/app.css";

const LS_KEYS = {
  theme: "ttt.theme",
  scores: "ttt.scores",
};

const THEMES = {
  light: {
    name: "light",
    vars: {
      "--bg": "#f9fafb",
      "--surface": "#ffffff",
      "--text": "#111827",
      "--muted-text": "#6b7280",
      "--border": "rgba(17,24,39,.12)",
      "--shadow": "0 10px 30px rgba(17,24,39,.08)",
      "--primary": "#3B82F6",
      "--secondary": "#10B981",
      "--accent": "#F59E0B",
      "--danger": "#EF4444",
      "--focus": "rgba(59,130,246,.35)",
      "--cell-hover": "rgba(59,130,246,.08)",
      "--cell-press": "rgba(59,130,246,.14)",
    },
  },
  dark: {
    name: "dark",
    vars: {
      "--bg": "#0b1220",
      "--surface": "#0f1a2b",
      "--text": "#e5e7eb",
      "--muted-text": "#9ca3af",
      "--border": "rgba(229,231,235,.14)",
      "--shadow": "0 12px 40px rgba(0,0,0,.35)",
      "--primary": "#60A5FA",
      "--secondary": "#34D399",
      "--accent": "#FBBF24",
      "--danger": "#F87171",
      "--focus": "rgba(96,165,250,.35)",
      "--cell-hover": "rgba(96,165,250,.10)",
      "--cell-press": "rgba(96,165,250,.16)",
    },
  },
};

function makeEmptyBoard() {
  return Array.from({ length: 9 }, () => null);
}

function lineTriples() {
  return [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
}

function calculateWinner(board) {
  for (const triple of lineTriples()) {
    const [a, b, c] = triple;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: triple };
    }
  }
  return { winner: null, line: null };
}

function isDraw(board) {
  return board.every((v) => v !== null);
}

/**
 * PUBLIC_INTERFACE
 * @returns {JSX.Element} Tic Tac Toe single-page app.
 */
export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = window.localStorage.getItem(LS_KEYS.theme);
    return saved && (saved === "light" || saved === "dark") ? saved : "light";
  });

  const [scores, setScores] = useState(() => {
    try {
      const raw = window.localStorage.getItem(LS_KEYS.scores);
      if (!raw) return { X: 0, O: 0, draws: 0 };
      const parsed = JSON.parse(raw);
      return {
        X: Number(parsed?.X ?? 0),
        O: Number(parsed?.O ?? 0),
        draws: Number(parsed?.draws ?? 0),
      };
    } catch {
      return { X: 0, O: 0, draws: 0 };
    }
  });

  const [board, setBoard] = useState(() => makeEmptyBoard());
  const [nextPlayer, setNextPlayer] = useState("X");
  const [roundResult, setRoundResult] = useState({ status: "playing", winner: null, line: null });

  // Used for keyboard navigation focus management.
  const cellRefs = useRef(Array.from({ length: 9 }, () => null));
  const [activeIndex, setActiveIndex] = useState(0);

  // Apply theme via CSS variables (no hardcoding in CSS other than fallbacks).
  useEffect(() => {
    const selected = THEMES[theme] ?? THEMES.light;
    const root = document.documentElement;

    root.setAttribute("data-theme", selected.name);
    Object.entries(selected.vars).forEach(([k, v]) => root.style.setProperty(k, v));

    window.localStorage.setItem(LS_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(LS_KEYS.scores, JSON.stringify(scores));
  }, [scores]);

  const winnerInfo = useMemo(() => calculateWinner(board), [board]);
  const gameStatus = useMemo(() => {
    if (winnerInfo.winner) return { status: "won", winner: winnerInfo.winner, line: winnerInfo.line };
    if (isDraw(board)) return { status: "draw", winner: null, line: null };
    return { status: "playing", winner: null, line: null };
  }, [board, winnerInfo]);

  // When gameStatus changes from playing -> terminal, update scores exactly once.
  useEffect(() => {
    // Prevent double increment by only applying if our stored roundResult isn't already terminal.
    if (roundResult.status !== "playing") return;

    if (gameStatus.status === "won") {
      setScores((s) => ({ ...s, [gameStatus.winner]: (s[gameStatus.winner] ?? 0) + 1 }));
      setRoundResult(gameStatus);
    } else if (gameStatus.status === "draw") {
      setScores((s) => ({ ...s, draws: (s.draws ?? 0) + 1 }));
      setRoundResult(gameStatus);
    }
  }, [gameStatus, roundResult.status]);

  function announceText() {
    if (gameStatus.status === "playing") return `Turn: ${nextPlayer}. Use arrow keys to move, Enter or Space to place.`;
    if (gameStatus.status === "won") return `${gameStatus.winner} wins! Press New Round to play again.`;
    return "Draw. Press New Round to play again.";
  }

  function canPlaceAt(index) {
    return gameStatus.status === "playing" && board[index] === null;
  }

  function placeAt(index) {
    if (!canPlaceAt(index)) return;

    setBoard((prev) => {
      const next = prev.slice();
      next[index] = nextPlayer;
      return next;
    });

    setNextPlayer((p) => (p === "X" ? "O" : "X"));
  }

  function newRound() {
    setBoard(makeEmptyBoard());
    setNextPlayer("X");
    setRoundResult({ status: "playing", winner: null, line: null });
    setActiveIndex(0);
    // restore focus to first cell
    requestAnimationFrame(() => cellRefs.current[0]?.focus());
  }

  function resetScores() {
    setScores({ X: 0, O: 0, draws: 0 });
  }

  function toggleTheme() {
    setTheme((t) => (t === "light" ? "dark" : "light"));
  }

  function handleCellKeyDown(e, index) {
    const key = e.key;

    // Place using keyboard
    if (key === "Enter" || key === " ") {
      e.preventDefault();
      placeAt(index);
      return;
    }

    // Roving tabindex navigation within 3x3 grid.
    const row = Math.floor(index / 3);
    const col = index % 3;

    let next = null;
    if (key === "ArrowRight") next = row * 3 + ((col + 1) % 3);
    else if (key === "ArrowLeft") next = row * 3 + ((col + 2) % 3);
    else if (key === "ArrowDown") next = ((row + 1) % 3) * 3 + col;
    else if (key === "ArrowUp") next = ((row + 2) % 3) * 3 + col;
    else if (key === "Home") next = row * 3;
    else if (key === "End") next = row * 3 + 2;

    if (next !== null) {
      e.preventDefault();
      setActiveIndex(next);
      requestAnimationFrame(() => cellRefs.current[next]?.focus());
    }
  }

  const topTurnLabel =
    gameStatus.status === "playing"
      ? `Turn: ${nextPlayer}`
      : gameStatus.status === "won"
        ? `${gameStatus.winner} wins`
        : "Draw";

  return (
    <div className="app">
      <a className="skipLink" href="#board">
        Skip to game board
      </a>

      <main className="shell" aria-label="Tic Tac Toe">
        <header className="topbar" role="region" aria-label="Game status and controls">
          <div className="brand">
            <div className="logo" aria-hidden="true">
              <span className="logoDot" />
              <span className="logoDot logoDot2" />
            </div>
            <div className="brandText">
              <div className="title">Tic Tac Toe</div>
              <div className="subtitle">Local two-player • keyboard friendly</div>
            </div>
          </div>

          <div className="statusPill" aria-live="polite" aria-atomic="true">
            <span className="statusDot" data-state={gameStatus.status} aria-hidden="true" />
            <span className="statusText">{topTurnLabel}</span>
          </div>

          <div className="scores" role="group" aria-label="Scoreboard">
            <div className="scoreCard">
              <div className="scoreLabel">X</div>
              <div className="scoreValue">{scores.X}</div>
            </div>
            <div className="scoreCard">
              <div className="scoreLabel">O</div>
              <div className="scoreValue">{scores.O}</div>
            </div>
            <div className="scoreCard">
              <div className="scoreLabel">Draws</div>
              <div className="scoreValue">{scores.draws}</div>
            </div>
          </div>

          <div className="controls" role="group" aria-label="Controls">
            <button type="button" className="btn ghost" onClick={toggleTheme} aria-pressed={theme === "dark"}>
              Theme: {theme === "light" ? "Light" : "Dark"}
            </button>
            <button type="button" className="btn" onClick={newRound}>
              New round
            </button>
            <button type="button" className="btn danger" onClick={resetScores}>
              Reset score
            </button>
          </div>
        </header>

        <section className="content">
          <section className="boardWrap">
            <div className="boardHeader">
              <div className="hint">
                <strong>Keyboard:</strong> Arrow keys to move • <kbd>Enter</kbd>/<kbd>Space</kbd> to place •{" "}
                <kbd>Home</kbd>/<kbd>End</kbd> to jump.
              </div>
            </div>

            <div
              id="board"
              className="board"
              role="grid"
              aria-label="Tic Tac Toe board"
              aria-describedby="sr-announce"
            >
              {board.map((value, index) => {
                const isWinning =
                  Array.isArray(gameStatus.line) && gameStatus.line.includes(index) && gameStatus.status === "won";

                const disabled = !canPlaceAt(index);
                const ariaLabel = value
                  ? `Cell ${index + 1}, ${value}`
                  : `Cell ${index + 1}, empty${gameStatus.status === "playing" ? ", press to place" : ""}`;

                return (
                  <button
                    key={index}
                    type="button"
                    className={[
                      "cell",
                      value ? "filled" : "",
                      isWinning ? "winning" : "",
                      disabled ? "disabled" : "",
                    ].join(" ")}
                    role="gridcell"
                    aria-label={ariaLabel}
                    aria-disabled={disabled}
                    disabled={disabled}
                    onClick={() => placeAt(index)}
                    onKeyDown={(e) => handleCellKeyDown(e, index)}
                    tabIndex={index === activeIndex ? 0 : -1}
                    ref={(el) => {
                      cellRefs.current[index] = el;
                    }}
                    data-value={value ?? ""}
                    data-index={index}
                  >
                    <span className="mark" aria-hidden="true">
                      {value ?? ""}
                    </span>
                  </button>
                );
              })}
            </div>

            <div id="sr-announce" className="srOnly" aria-live="polite" aria-atomic="true">
              {announceText()}
            </div>

            <div className="footerBar" role="region" aria-label="Round controls">
              <button type="button" className="btn subtle" onClick={newRound}>
                {gameStatus.status === "playing" ? "Restart round" : "Play again"}
              </button>
            </div>
          </section>
        </section>
      </main>
    </div>
  );
}
