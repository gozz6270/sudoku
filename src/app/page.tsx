"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type Difficulty = "easy" | "medium" | "hard";
type Grid = number[][]; // 0 = empty, 1..9
type Notes = boolean[][][]; // [r][c][n-1]

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}

function cloneGrid(g: Grid): Grid {
  return g.map((row) => row.slice());
}

function makeEmptyGrid(): Grid {
  return range(9).map(() => range(9).map(() => 0));
}

function makeEmptyNotes(): Notes {
  return range(9).map(() => range(9).map(() => range(9).map(() => false)));
}

function shuffle<T>(arr: T[], rng: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function boxIndex(r: number, c: number) {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3);
}

function isValidPlacement(grid: Grid, r: number, c: number, v: number) {
  for (let i = 0; i < 9; i++) {
    if (grid[r][i] === v) return false;
    if (grid[i][c] === v) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      if (grid[rr][cc] === v) return false;
    }
  }
  return true;
}

function findEmpty(grid: Grid): [number, number] | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) return [r, c];
    }
  }
  return null;
}

function solveGrid(grid: Grid, rng?: () => number): boolean {
  const pos = findEmpty(grid);
  if (!pos) return true;
  const [r, c] = pos;
  const nums = range(9).map((i) => i + 1);
  if (rng) shuffle(nums, rng);
  for (const v of nums) {
    if (!isValidPlacement(grid, r, c, v)) continue;
    grid[r][c] = v;
    if (solveGrid(grid, rng)) return true;
    grid[r][c] = 0;
  }
  return false;
}

function countSolutions(grid: Grid, limit = 2): number {
  // backtracking solution counter (stops after reaching limit)
  const pos = findEmpty(grid);
  if (!pos) return 1;
  const [r, c] = pos;
  let count = 0;
  for (let v = 1; v <= 9; v++) {
    if (!isValidPlacement(grid, r, c, v)) continue;
    grid[r][c] = v;
    count += countSolutions(grid, limit - count);
    grid[r][c] = 0;
    if (count >= limit) return count;
  }
  return count;
}

function generateSolved(rng: () => number): Grid {
  const g = makeEmptyGrid();
  // Fill diagonal boxes first for better randomness
  for (let b = 0; b < 3; b++) {
    const br = b * 3;
    const bc = b * 3;
    const nums = shuffle(range(9).map((i) => i + 1), rng);
    let k = 0;
    for (let r = br; r < br + 3; r++) {
      for (let c = bc; c < bc + 3; c++) {
        g[r][c] = nums[k++];
      }
    }
  }
  solveGrid(g, rng);
  return g;
}

function generatePuzzle(solution: Grid, difficulty: Difficulty, rng: () => number): { puzzle: Grid; solution: Grid } {
  const puzzle = cloneGrid(solution);
  const targets = {
    easy: { minGivens: 40, maxGivens: 46 },
    medium: { minGivens: 32, maxGivens: 38 },
    hard: { minGivens: 26, maxGivens: 31 },
  }[difficulty];

  const targetGivens = Math.floor(lerp(targets.minGivens, targets.maxGivens, rng()));
  let givens = 81;
  const cells = shuffle(range(81), rng);

  for (const idx of cells) {
    if (givens <= targetGivens) break;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    if (puzzle[r][c] === 0) continue;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    // Ensure unique solution (or keep if not unique)
    const test = cloneGrid(puzzle);
    const sols = countSolutions(test, 2);
    if (sols !== 1) {
      puzzle[r][c] = backup;
      continue;
    }
    givens--;
  }

  return { puzzle, solution: cloneGrid(solution) };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function gridConflicts(grid: Grid): boolean[][] {
  const bad = range(9).map(() => range(9).map(() => false));

  // rows
  for (let r = 0; r < 9; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < 9; c++) {
      const v = grid[r][c];
      if (!v) continue;
      const arr = seen.get(v) ?? [];
      arr.push(c);
      seen.set(v, arr);
    }
    for (const [, cols] of seen) if (cols.length > 1) for (const c of cols) bad[r][c] = true;
  }
  // cols
  for (let c = 0; c < 9; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < 9; r++) {
      const v = grid[r][c];
      if (!v) continue;
      const arr = seen.get(v) ?? [];
      arr.push(r);
      seen.set(v, arr);
    }
    for (const [, rows] of seen) if (rows.length > 1) for (const r of rows) bad[r][c] = true;
  }
  // boxes
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const seen = new Map<number, Array<[number, number]>>();
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) {
          const v = grid[r][c];
          if (!v) continue;
          const arr = seen.get(v) ?? [];
          arr.push([r, c]);
          seen.set(v, arr);
        }
      }
      for (const [, cells] of seen) if (cells.length > 1) for (const [r, c] of cells) bad[r][c] = true;
    }
  }

  return bad;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

type NotePatch = { r: number; c: number; prev: boolean[]; next: boolean[] };
type Move = { r: number; c: number; prev: number; next: number; notePatches: NotePatch[] };

export default function Page() {
  const rngRef = useRef<() => number>(() => Math.random());
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [pendingDifficulty, setPendingDifficulty] = useState<Difficulty>("easy");
  const [given, setGiven] = useState<boolean[][]>(() => range(9).map(() => range(9).map(() => false)));
  const [grid, setGrid] = useState<Grid>(() => makeEmptyGrid());
  const [solution, setSolution] = useState<Grid>(() => makeEmptyGrid());
  const [notes, setNotes] = useState<Notes>(() => makeEmptyNotes());
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [showMistakes, setShowMistakes] = useState(true);
  const [moves, setMoves] = useState<Move[]>([]);
  const [redo, setRedo] = useState<Move[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [mistakes, setMistakes] = useState(0); // made mistakes (max 5)
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [endModalOpen, setEndModalOpen] = useState(false);

  const focusRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<Grid>(grid);
  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);
  const notesRef = useRef<Notes>(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const applyNotePatches = (base: Notes, patches: NotePatch[]) => {
    if (!patches.length) return base;
    const next = base.map((row) => row.map((cell) => cell.slice())) as Notes;
    for (const p of patches) next[p.r][p.c] = p.next.slice();
    return next;
  };

  const computePatchesForPlace = (r: number, c: number, v: number): NotePatch[] => {
    // Clear the placed cell notes, and remove candidate v from all peers.
    const curNotes = notesRef.current;
    const patches: NotePatch[] = [];

    const cellPrev = curNotes[r][c].slice();
    const cellNext = range(9).map(() => false);
    if (cellPrev.some(Boolean)) patches.push({ r, c, prev: cellPrev, next: cellNext });
    else patches.push({ r, c, prev: cellPrev, next: cellNext }); // keep deterministic for undo

    const touch = (rr: number, cc: number) => {
      if (rr === r && cc === c) return;
      if (gridRef.current[rr][cc] !== 0) return; // only affect empty cells
      const prev = curNotes[rr][cc];
      if (!prev[v - 1]) return;
      const next = prev.slice();
      next[v - 1] = false;
      patches.push({ r: rr, c: cc, prev: prev.slice(), next });
    };

    for (let i = 0; i < 9; i++) {
      touch(r, i);
      touch(i, c);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) touch(rr, cc);

    return patches;
  };

  const conflicts = useMemo(() => (showMistakes ? gridConflicts(grid) : range(9).map(() => range(9).map(() => false))), [grid, showMistakes]);

  const selectedValue = useMemo(() => {
    if (!selected) return 0;
    return grid[selected.r][selected.c];
  }, [grid, selected]);

  const completion = useMemo(() => {
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (grid[r][c] === 0) return false;
    // also no conflicts and matches solution
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (grid[r][c] !== solution[r][c]) return false;
    return true;
  }, [grid, solution]);

  useEffect(() => {
    if (status !== "playing") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (status === "playing" && completion) setStatus("won");
  }, [completion, status]);

  useEffect(() => {
    if (status === "playing" && mistakes >= 5) setStatus("lost");
  }, [mistakes, status]);

  useEffect(() => {
    if (status === "won" || status === "lost") setEndModalOpen(true);
    if (status === "playing") setEndModalOpen(false);
  }, [status]);

  const newGame = (d: Difficulty) => {
    const rng = () => Math.random();
    rngRef.current = rng;
    const solved = generateSolved(rng);
    const { puzzle, solution } = generatePuzzle(solved, d, rng);
    const giv = range(9).map((r) => range(9).map((c) => puzzle[r][c] !== 0));
    // Keep refs in sync immediately (mobile rapid-tap can happen before effects run)
    gridRef.current = puzzle;
    notesRef.current = makeEmptyNotes();
    setDifficulty(d);
    setPendingDifficulty(d);
    setGrid(puzzle);
    setSolution(solution);
    setGiven(giv);
    setNotes(makeEmptyNotes());
    setSelected(null);
    setNoteMode(false);
    setMoves([]);
    setRedo([]);
    setSeconds(0);
    setMistakes(0);
    setStatus("playing");
    setEndModalOpen(false);
    requestAnimationFrame(() => focusRef.current?.focus());
  };

  useEffect(() => {
    // initial game
    newGame("easy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyMove = (r: number, c: number, next: number, nextNotes?: boolean[]) => {
    const prevVal = gridRef.current[r][c];
    const prevCellNotes = notesRef.current[r][c].slice();
    let notePatches: NotePatch[] = [];

    if (typeof nextNotes !== "undefined") {
      const newCellNotes = nextNotes.slice();
      notePatches = [{ r, c, prev: prevCellNotes, next: newCellNotes }];
    } else if (next !== 0) {
      notePatches = computePatchesForPlace(r, c, next);
    } else {
      // clearing: clear notes for the cell
      const cleared = range(9).map(() => false);
      notePatches = [{ r, c, prev: prevCellNotes, next: cleared }];
    }

    // Push move immediately (fixes "need to press undo twice")
    setMoves((ms) => [...ms, { r, c, prev: prevVal, next, notePatches }]);
    setRedo([]);

    // Apply immediately to refs so rapid taps don't read stale values/notes
    const nextGrid = cloneGrid(gridRef.current);
    nextGrid[r][c] = next;
    gridRef.current = nextGrid;
    const nextAllNotes = applyNotePatches(notesRef.current, notePatches);
    notesRef.current = nextAllNotes;
    setGrid(nextGrid);
    setNotes(nextAllNotes);
  };

  const toggleNote = (r: number, c: number, v: number) => {
    if (status !== "playing") return;
    if (given[r][c]) return;
    if (gridRef.current[r][c] !== 0) return;
    const prevCellNotes = notesRef.current[r][c].slice();
    const nextCellNotes = prevCellNotes.slice();
    nextCellNotes[v - 1] = !nextCellNotes[v - 1];
    const curVal = 0;

    const patches = [{ r, c, prev: prevCellNotes, next: nextCellNotes }];
    setMoves((ms) => [...ms, { r, c, prev: curVal, next: curVal, notePatches: patches }]);
    setRedo([]);

    // Keep refs in sync immediately for rapid multi-note tapping
    const nextAllNotes = applyNotePatches(notesRef.current, patches);
    notesRef.current = nextAllNotes;
    setNotes(nextAllNotes);
  };

  const onInputNumber = (v: number) => {
    if (status !== "playing") return;
    if (!selected) return;
    const { r, c } = selected;
    if (given[r][c]) return;

    if (noteMode) {
      if (grid[r][c] !== 0) return;
      toggleNote(r, c, v);
      return;
    }

    if (grid[r][c] === v) return;
    if (v !== solution[r][c]) setMistakes((m) => Math.min(5, m + 1));
    applyMove(r, c, v);
  };

  const clearCell = () => {
    if (status !== "playing") return;
    if (!selected) return;
    const { r, c } = selected;
    if (given[r][c]) return;
    // Clear value AND notes
    applyMove(r, c, 0, range(9).map(() => false));
  };

  const doUndo = () => {
    if (status !== "playing") return;
    if (!moves.length) return;
    const m = moves[moves.length - 1];
    setMoves((ms) => ms.slice(0, -1));
    setRedo((rs) => [...rs, m]);

    const nextGrid = cloneGrid(gridRef.current);
    nextGrid[m.r][m.c] = m.prev;
    gridRef.current = nextGrid;

    const nextNotes = notesRef.current.map((row) => row.map((cell) => cell.slice())) as Notes;
    for (const p of m.notePatches) nextNotes[p.r][p.c] = p.prev.slice();
    notesRef.current = nextNotes;

    setGrid(nextGrid);
    setNotes(nextNotes);
    setSelected({ r: m.r, c: m.c });
  };

  const doRedo = () => {
    if (status !== "playing") return;
    if (!redo.length) return;
    const m = redo[redo.length - 1];
    setRedo((rs) => rs.slice(0, -1));
    setMoves((ms) => [...ms, m]);

    const nextGrid = cloneGrid(gridRef.current);
    nextGrid[m.r][m.c] = m.next;
    gridRef.current = nextGrid;

    const nextNotes = notesRef.current.map((row) => row.map((cell) => cell.slice())) as Notes;
    for (const p of m.notePatches) nextNotes[p.r][p.c] = p.next.slice();
    notesRef.current = nextNotes;

    setGrid(nextGrid);
    setNotes(nextNotes);
    setSelected({ r: m.r, c: m.c });
  };

  const hint = () => {
    if (status !== "playing") return;
    // pick a random empty non-given cell and fill correctly
    const empties: Array<[number, number]> = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!given[r][c] && grid[r][c] === 0) empties.push([r, c]);
    if (!empties.length) return;
    const [r, c] = empties[(Math.random() * empties.length) | 0];
    applyMove(r, c, solution[r][c]);
    setSelected({ r, c });
  };

  const moveSelection = (dr: number, dc: number) => {
    setSelected((sel) => {
      const r = clamp((sel?.r ?? 0) + dr, 0, 8);
      const c = clamp((sel?.c ?? 0) + dc, 0, 8);
      return { r, c };
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // avoid interfering with browser shortcuts
      const key = e.key;
      if (key === "Tab") return;

      if (e.ctrlKey || e.metaKey) {
        if (key.toLowerCase() === "z") {
          e.preventDefault();
          if (e.shiftKey) doRedo();
          else doUndo();
        }
        if (key.toLowerCase() === "y") {
          e.preventDefault();
          doRedo();
        }
        return;
      }

      if (key === "ArrowUp") {
        e.preventDefault();
        moveSelection(-1, 0);
        return;
      }
      if (key === "ArrowDown") {
        e.preventDefault();
        moveSelection(1, 0);
        return;
      }
      if (key === "ArrowLeft") {
        e.preventDefault();
        moveSelection(0, -1);
        return;
      }
      if (key === "ArrowRight") {
        e.preventDefault();
        moveSelection(0, 1);
        return;
      }

      if (key === "Backspace" || key === "Delete" || key === "0") {
        e.preventDefault();
        clearCell();
        return;
      }
      if (key === "n" || key === "N") {
        setNoteMode((v) => !v);
        return;
      }
      if (key === "h" || key === "H") {
        hint();
        return;
      }

      if (/^[1-9]$/.test(key)) {
        e.preventDefault();
        onInputNumber(parseInt(key, 10));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, noteMode, grid, given, status, moves, redo]);

  const counts = useMemo(() => {
    const cnt = range(10).map(() => 0);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) cnt[grid[r][c]]++;
    return cnt;
  }, [grid]);

  const selectedPeers = useMemo(() => {
    if (!selected) return range(9).map(() => range(9).map(() => false));
    const { r, c } = selected;
    const peer = range(9).map(() => range(9).map(() => false));
    for (let i = 0; i < 9; i++) {
      peer[r][i] = true;
      peer[i][c] = true;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) peer[rr][cc] = true;
    return peer;
  }, [selected]);

  const isSelectedValueMatch = (v: number) => v !== 0 && selectedValue === v;
  const difficultyKo = useMemo(() => {
    return difficulty === "easy" ? "초급" : difficulty === "medium" ? "중급" : "고급";
  }, [difficulty]);

  const canUndo = status === "playing" && moves.length > 0;
  const canDelete =
    status === "playing" &&
    !!selected &&
    !given[selected.r][selected.c] &&
    (grid[selected.r][selected.c] !== 0 || notes[selected.r][selected.c].some(Boolean));

  return (
    <div className="page">
      <div className="app" ref={focusRef} tabIndex={-1}>
        <header className="header">
          <div className="headerTop">
            <div className="logo">Sudoku</div>
          </div>

          <div className="headerBar">
            <div className="meta">
              <span className="pill">{difficultyKo}</span>
              <span className="pill">⏱ {formatTime(seconds)}</span>
              <span className={`pill ${mistakes >= 5 ? "pillBad" : ""}`}>실수 {mistakes}/5</span>
            </div>

            <div className="actions">
              <select
                className="pill pillControl pillInteractive"
                value={pendingDifficulty}
                onChange={(e) => setPendingDifficulty(e.target.value as Difficulty)}
                aria-label="difficulty"
              >
                <option value="easy">초급</option>
                <option value="medium">중급</option>
                <option value="hard">고급</option>
              </select>
              <button className="pill pillButton pillInteractive" onClick={() => newGame(pendingDifficulty)}>
                재시작
              </button>
            </div>
          </div>
        </header>

        <main className="main">
          <section className="boardCard" aria-label="sudoku board">
            <div className="board">
              {range(9).map((r) =>
                range(9).map((c) => {
                  const v = grid[r][c];
                  const isGiven = given[r][c];
                  const sel = selected?.r === r && selected?.c === c;
                  const peer = selectedPeers[r][c];
                  const bad = conflicts[r][c] && v !== 0 && !isGiven;
                  const match = isSelectedValueMatch(v);
                  const cellNotes = notes[r][c];
                  const hasNotes = v === 0 && cellNotes.some(Boolean);
                  const isWrong = !isGiven && v !== 0 && v !== solution[r][c];

                  return (
                    <button
                      key={`${r}-${c}`}
                      className={[
                        "cell",
                        sel ? "cellSel" : "",
                        peer ? "cellPeer" : "",
                        match ? "cellMatch" : "",
                        isGiven ? "cellGiven" : "",
                        bad ? "cellBad" : "",
                      ].join(" ")}
                      onClick={() => setSelected({ r, c })}
                      aria-label={`cell ${r + 1},${c + 1}`}
                    >
                      {v !== 0 ? (
                        <span className={`cellVal ${isGiven ? "cellValGiven" : isWrong ? "cellValWrong" : "cellValUser"}`}>
                          {v}
                        </span>
                      ) : hasNotes ? (
                        <span className="cellNotes" aria-hidden="true">
                          {range(9).map((i) => (
                            <span key={i} className={`note ${cellNotes[i] ? "noteOn" : ""}`}>
                              {cellNotes[i] ? i + 1 : ""}
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="cellEmpty" aria-hidden="true" />
                      )}
                    </button>
                  );
                }),
              )}
            </div>
          </section>

          <section className="padActions" aria-label="actions">
            <button className="padActionBtn" onClick={doUndo} disabled={!canUndo}>
              실행 취소
            </button>
            <button className="padActionBtn" onClick={clearCell} disabled={!canDelete}>
              삭제
            </button>
            <button
              className={`padActionBtn ${noteMode ? "padActionOn" : ""}`}
              onClick={() => setNoteMode((v) => !v)}
              disabled={status !== "playing"}
            >
              노트 {noteMode ? "ON" : "OFF"}
            </button>
          </section>

          <section className="padRow" aria-label="number pad">
            {range(9).map((i) => {
              const v = i + 1;
              const done = counts[v] >= 9;
              const active = selectedValue === v;
              return (
                <button
                  key={v}
                  className={`padKey ${active ? "padKeyOn" : ""}`}
                  onClick={() => onInputNumber(v)}
                  disabled={status !== "playing" || done}
                >
                  {v}
                </button>
              );
            })}
          </section>
        </main>
      </div>

      {status === "lost" && endModalOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-label="game over">
          <div className="modalCard">
            <div className="modalTitle">게임 오버</div>
            <div className="modalText">다시 한번 도전해 보세요!</div>
            <button className="btnPrimary modalBtn" onClick={() => setEndModalOpen(false)}>
              닫기
            </button>
        </div>
        </div>
      ) : null}

      {status === "won" && endModalOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-label="clear">
          <div className="modalCard">
            <div className="modalTitle">완벽 클리어!</div>
            <div className="modalText">두뇌 풀가동이 완료되었습니다.</div>
            <button className="btnPrimary modalBtn" onClick={() => setEndModalOpen(false)}>
              닫기
            </button>
          </div>
        </div>
      ) : null}

      <style jsx global>{`
        :root {
          --sky0: #7dd3fc;
          --sky1: #bae6fd;
          --sky2: #e0f2fe;
          --card: rgba(255, 255, 255, 0.80);
          --card2: rgba(255, 255, 255, 0.94);
          --stroke: rgba(2, 6, 23, 0.10);
          --stroke2: rgba(2, 6, 23, 0.14);
          --text: rgba(7, 18, 34, 0.92);
          --muted: rgba(7, 18, 34, 0.70);
          --muted2: rgba(7, 18, 34, 0.52);
          --accent: #34d399;
          --accent2: #60a5fa;
          --good: #22c55e;
          --bad: #ef4444;
          --shadow: 0 26px 80px rgba(0, 0, 0, 0.18);
          --shadow2: 0 14px 40px rgba(0, 0, 0, 0.14);
          --radius: 18px;
          --cell: clamp(30px, 9.2vw, 46px);
          --pill-h: clamp(32px, 7.5vw, 36px);
        }

        html,
        body {
          height: 100%;
          margin: 0;
          overflow-x: hidden;
          background: radial-gradient(900px 520px at 18% 22%, rgba(255, 255, 255, 0.55) 0%, transparent 55%),
            radial-gradient(900px 560px at 84% 16%, rgba(255, 255, 255, 0.45) 0%, transparent 58%),
            linear-gradient(180deg, var(--sky0) 0%, var(--sky1) 55%, var(--sky2) 100%);
          color: var(--text);
          font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji",
            "Segoe UI Emoji";
        }
        * {
          box-sizing: border-box;
        }

        .page {
          min-height: 100dvh;
          display: grid;
          place-items: center;
          padding: clamp(12px, 2.6vw, 18px) clamp(10px, 2.6vw, 14px) clamp(16px, 3vw, 24px);
        }
        .app {
          width: min(1100px, 100%);
          outline: none;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .header {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          justify-content: flex-start;
          gap: clamp(8px, 1.8vw, 12px);
          padding: clamp(10px, 2.2vw, 14px);
          border-radius: var(--radius);
          background: linear-gradient(180deg, var(--card2) 0%, var(--card) 100%);
          border: 1px solid var(--stroke);
          box-shadow: var(--shadow2);
          backdrop-filter: blur(10px);
          flex-wrap: nowrap;
        }
        .headerTop {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-width: 0;
        }
        .headerBar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: clamp(8px, 1.8vw, 12px);
          flex-wrap: wrap;
        }
        .logo {
          font-size: clamp(18px, 4.8vw, 26px);
          font-weight: 900;
          letter-spacing: 0.2px;
          white-space: nowrap;
        }
        .meta {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
          min-width: 0;
        }
        .pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: var(--pill-h);
          padding: 0 12px;
          line-height: 1;
          border-radius: 999px;
          border: 1px solid var(--stroke2);
          background: rgba(255, 255, 255, 0.70);
          font-weight: 800;
          color: var(--muted);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .pillInteractive {
          border-radius: 14px;
        }
        .pillWin {
          border-color: rgba(52, 211, 153, 0.55);
          background: rgba(52, 211, 153, 0.28);
          color: rgba(7, 18, 34, 0.92);
        }
        .pillBad {
          border-color: rgba(239, 68, 68, 0.45);
          background: rgba(239, 68, 68, 0.18);
          color: rgba(7, 18, 34, 0.92);
        }

        .actions {
          display: flex;
          flex-wrap: nowrap;
          gap: clamp(6px, 1.6vw, 8px);
          justify-content: flex-end;
          align-items: center;
          flex-shrink: 0;
        }
        .pillControl {
          cursor: pointer;
          outline: none;
          width: auto;
          appearance: none;
          -webkit-appearance: none;
          padding-right: 30px;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'%3E%3Cpath fill='%23071222' fill-opacity='0.65' d='M5.6 7.6a1 1 0 0 1 1.4 0L10 10.6l3-3a1 1 0 1 1 1.4 1.4l-3.7 3.7a1 1 0 0 1-1.4 0L5.6 9a1 1 0 0 1 0-1.4Z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 8px center;
          background-size: 16px 16px;
          -webkit-tap-highlight-color: transparent;
        }
        .pillButton {
          cursor: pointer;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
          border-color: rgba(52, 211, 153, 0.55);
          background: rgba(52, 211, 153, 0.22);
        }
        .pillButton:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .btn,
        .btnPrimary {
          appearance: none;
          border: 1px solid var(--stroke2);
          border-radius: 12px;
          padding: 8px 12px;
          background: rgba(255, 255, 255, 0.78);
          color: var(--text);
          font-weight: 900;
          cursor: pointer;
          transition: transform 0.06s ease, background 0.18s ease, border-color 0.18s ease, opacity 0.18s ease;
          box-shadow: 0 10px 22px rgba(0, 0, 0, 0.14);
          -webkit-tap-highlight-color: transparent;
        }
        .btn:active,
        .btnPrimary:active {
          transform: translateY(1px) scale(0.98);
        }
        .btn:disabled,
        .btnPrimary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .btnOn {
          border-color: rgba(124, 58, 237, 0.55);
          background: rgba(124, 58, 237, 0.18);
        }
        .btnPrimary {
          border-color: rgba(52, 211, 153, 0.65);
          background: rgba(52, 211, 153, 0.32);
        }
        .toggle {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-weight: 800;
          color: var(--muted);
          user-select: none;
        }
        .toggle input {
          width: 18px;
          height: 18px;
          accent-color: var(--accent);
        }

        .main {
          display: flex;
          flex-direction: column;
          gap: 14px;
          align-items: start;
        }

        .boardCard {
          border-radius: var(--radius);
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.84) 100%);
          border: 1px solid var(--stroke);
          box-shadow: var(--shadow);
          padding: clamp(10px, 2.2vw, 14px);
          backdrop-filter: blur(10px);
          width: 100%;
        }
        .board {
          display: grid;
          grid-template-columns: repeat(9, var(--cell));
          grid-template-rows: repeat(9, var(--cell));
          gap: 0;
          justify-content: center;
          align-content: center;
          margin: 0 auto;
          touch-action: manipulation;
          user-select: none;
          position: relative;
          --lineThin: 1px;
          --lineThick: 3px;
          --lineThinColor: rgba(2, 6, 23, 0.10);
          --lineThickColor: rgba(2, 6, 23, 0.22);
          /* Reduce subpixel rendering artifacts on some mobile browsers */
          transform: translateZ(0);
        }
        /* Draw grid lines ONCE on the board to avoid thin/thick overlap */
        .board::before,
        .board::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .board::before {
          z-index: 3;
          /* Thin lines only at 1,2,4,5,7,8 (avoid overlap with thick 3x3 borders at 3,6) */
          background:
            /* vertical thin */
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 1) 0 / var(--lineThin) 100% no-repeat,
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 2) 0 / var(--lineThin) 100% no-repeat,
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 4) 0 / var(--lineThin) 100% no-repeat,
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 5) 0 / var(--lineThin) 100% no-repeat,
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 7) 0 / var(--lineThin) 100% no-repeat,
            linear-gradient(to right, var(--lineThinColor), var(--lineThinColor)) calc(var(--cell) * 8) 0 / var(--lineThin) 100% no-repeat,
            /* horizontal thin */
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 1) / 100% var(--lineThin) no-repeat,
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 2) / 100% var(--lineThin) no-repeat,
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 4) / 100% var(--lineThin) no-repeat,
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 5) / 100% var(--lineThin) no-repeat,
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 7) / 100% var(--lineThin) no-repeat,
            linear-gradient(var(--lineThinColor), var(--lineThinColor)) 0 calc(var(--cell) * 8) / 100% var(--lineThin) no-repeat;
        }
        .board::after {
          z-index: 4;
          background:
            linear-gradient(var(--lineThickColor), var(--lineThickColor)) 0 0 / 100% var(--lineThick) no-repeat,
            linear-gradient(var(--lineThickColor), var(--lineThickColor)) 0 calc(var(--cell) * 3) / 100% var(--lineThick) no-repeat,
            linear-gradient(var(--lineThickColor), var(--lineThickColor)) 0 calc(var(--cell) * 6) / 100% var(--lineThick) no-repeat,
            linear-gradient(var(--lineThickColor), var(--lineThickColor)) 0 calc(var(--cell) * 9 - var(--lineThick)) / 100% var(--lineThick) no-repeat,
            linear-gradient(to right, var(--lineThickColor), var(--lineThickColor)) 0 0 / var(--lineThick) 100% no-repeat,
            linear-gradient(to right, var(--lineThickColor), var(--lineThickColor)) calc(var(--cell) * 3) 0 / var(--lineThick) 100% no-repeat,
            linear-gradient(to right, var(--lineThickColor), var(--lineThickColor)) calc(var(--cell) * 6) 0 / var(--lineThick) 100% no-repeat,
            linear-gradient(to right, var(--lineThickColor), var(--lineThickColor)) calc(var(--cell) * 9 - var(--lineThick)) 0 / var(--lineThick) 100% no-repeat;
          /* crisp edges (best effort across browsers) */
          image-rendering: -webkit-optimize-contrast;
        }

        .cell {
          width: var(--cell);
          height: var(--cell);
          border: none;
          background: rgba(255, 255, 255, 0.95);
          color: rgba(7, 18, 34, 0.92);
          padding: 0;
          margin: 0;
          cursor: pointer;
          display: grid;
          place-items: center;
          position: relative;
          overflow: hidden;
        }
        .cell:hover {
          background: rgba(96, 165, 250, 0.16);
        }
        .cellPeer {
          background: rgba(96, 165, 250, 0.10);
        }
        .cellSel {
          outline: 3px solid rgba(52, 211, 153, 0.85);
          outline-offset: -2px;
          background: rgba(52, 211, 153, 0.18);
          z-index: 2;
        }
        .cellMatch {
          background: rgba(52, 211, 153, 0.12);
        }
        .cellGiven .cellVal {
          color: rgba(7, 18, 34, 0.92);
          font-weight: 950;
        }
        .cellBad {
          background: rgba(239, 68, 68, 0.14);
          outline: 2px solid rgba(239, 68, 68, 0.65);
          outline-offset: -2px;
        }

        /* (bTop/bLeft/...) classes removed; lines are drawn by .board pseudo-elements */

        .cellVal {
          font-size: 20px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
        }
        .cellValGiven {
          color: rgba(7, 18, 34, 0.92);
        }
        .cellValUser {
          color: #2563eb;
        }
        .cellValWrong {
          color: #ef4444;
        }
        .cellNotes {
          width: 100%;
          height: 100%;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          grid-template-rows: repeat(3, 1fr);
          padding: clamp(1px, calc(var(--cell) * 0.08), 4px);
          gap: clamp(0px, calc(var(--cell) * 0.02), 1px);
        }
        .note {
          font-size: clamp(6px, calc(var(--cell) * 0.22), 10px);
          line-height: 1;
          color: rgba(0, 0, 0, 0);
          display: grid;
          place-items: center;
          font-weight: 900;
          width: 100%;
          height: 100%;
        }
        .noteOn {
          color: rgba(7, 18, 34, 0.60);
        }

        .cellEmpty {
          width: 100%;
          height: 100%;
          display: block;
        }

        .padRow {
          width: 100%;
          display: grid;
          grid-template-columns: repeat(9, 1fr);
          gap: clamp(4px, 1.6vw, 10px);
          padding: clamp(8px, 2.2vw, 12px);
          border-radius: var(--radius);
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 255, 255, 0.84) 100%);
          border: 1px solid var(--stroke);
          box-shadow: var(--shadow2);
          backdrop-filter: blur(10px);
        }
        .padActions {
          width: 100%;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: clamp(6px, 1.6vw, 10px);
        }
        .padActionBtn {
          --btn-bg: rgba(255, 255, 255, 0.88);
          --btn-bd: var(--stroke2);
          --btn-shadow: 0 10px 18px rgba(0, 0, 0, 0.10);
          appearance: none;
          border: 1px solid var(--btn-bd);
          background-color: var(--btn-bg);
          border-radius: 16px;
          padding: 12px 0;
          color: rgba(7, 18, 34, 0.92);
          cursor: pointer;
          display: grid;
          place-items: center;
          transition: transform 0.06s ease, border-color 0.18s ease;
          will-change: transform;
          backface-visibility: hidden;
          min-height: 46px;
          font-size: clamp(14px, 3.4vw, 16px);
          font-weight: 950;
          box-shadow: var(--btn-shadow);
          user-select: none;
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
          touch-action: manipulation;
          outline: none;
        }
        .padActionBtn,
        .padKey {
          user-select: none;
        }
        .padActionBtn:active {
          transform: translate3d(0, 1px, 0);
          background-color: var(--btn-bg);
          border-color: var(--btn-bd);
          box-shadow: var(--btn-shadow);
          filter: none;
        }
        .padActionBtn:focus {
          outline: none;
        }
        .padActionBtn:focus-visible {
          outline: 2px solid rgba(52, 211, 153, 0.55);
          outline-offset: 2px;
        }
        .padActionBtn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .padActionOn {
          border-color: rgba(52, 211, 153, 0.80);
          background: rgba(52, 211, 153, 0.30);
        }
        .padActionOn.padActionBtn {
          --btn-bg: rgba(52, 211, 153, 0.30);
          --btn-bd: rgba(52, 211, 153, 0.80);
        }
        .padKey {
          --key-bg: rgba(255, 255, 255, 0.92);
          --key-bd: var(--stroke2);
          --key-shadow: 0 10px 18px rgba(0, 0, 0, 0.10);
          appearance: none;
          border: 1px solid var(--key-bd);
          background-color: var(--key-bg);
          border-radius: 16px;
          padding: 12px 0;
          color: rgba(7, 18, 34, 0.92);
          cursor: pointer;
          display: grid;
          place-items: center;
          transition: transform 0.06s ease, background 0.18s ease, border-color 0.18s ease;
          will-change: transform;
          backface-visibility: hidden;
          min-height: clamp(44px, 10vw, 50px);
          font-size: clamp(14px, 4.4vw, 18px);
          font-weight: 950;
          box-shadow: var(--key-shadow);
          -webkit-tap-highlight-color: transparent;
          -webkit-touch-callout: none;
          touch-action: manipulation;
          outline: none;
        }
        .padKey:active {
          transform: translate3d(0, 1px, 0);
          background-color: var(--key-bg);
          border-color: var(--key-bd);
          box-shadow: var(--key-shadow);
          filter: none;
        }
        .padKey:focus {
          outline: none;
        }
        .padKey:focus-visible {
          outline: 2px solid rgba(96, 165, 250, 0.55);
          outline-offset: 2px;
        }

        .modal {
          position: fixed;
          inset: 0;
          display: grid;
          place-items: center;
          padding: 18px;
          background: rgba(2, 6, 23, 0.30);
          z-index: 50;
        }
        .modalCard {
          width: min(360px, 92vw);
          background: #ffffff;
          border: 1px solid rgba(2, 6, 23, 0.12);
          border-radius: 18px;
          box-shadow: var(--shadow);
          padding: 16px;
          text-align: center;
        }
        .modalTitle {
          font-size: 22px;
          font-weight: 950;
        }
        .modalText {
          margin-top: 8px;
          color: rgba(7, 18, 34, 0.75);
          font-weight: 800;
        }
        .modalBtn {
          margin-top: 12px;
          width: 100%;
          justify-content: center;
        }
        .padKey:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .padKeyOn {
          border-color: rgba(52, 211, 153, 0.65);
          background: rgba(52, 211, 153, 0.26);
        }
        .padKeyOn.padKey {
          --key-bg: rgba(52, 211, 153, 0.26);
          --key-bd: rgba(52, 211, 153, 0.65);
        }

        @media (max-width: 520px) {
          .header {
            align-items: center;
          }
          .actions {
            justify-content: flex-start;
          }
        }
      `}</style>
    </div>
  );
}


