// Figures for posts/a-rare-lichess-bug-is-turning-wins-into-draws.md
//
// Embed in the post with:  <div className="lichess" id="hash" caption="..."></div>
//
// Plain HTML and SVG, so they're in the page before any script runs.
// lichess.org/... in a caption becomes a link.

import React from 'react';
import DATA from './data';
import { PIECES } from './pieces';
import { Board as Squares, bit, C, parse } from './draw';

type View = { f0: number; nf: number; r0: number; nr: number };
const FULL: View = { f0: 0, nf: 8, r0: 0, nr: 8 };
const CLOSE: View = { f0: 2, nf: 6, r0: 2, nr: 6 }; // c3 to h8

function Piece({ name, x = 0, y = 0 }: { name: string; x?: number; y?: number }) {
    return <g transform={`translate(${x} ${y}) scale(${1 / 45})`} dangerouslySetInnerHTML={{ __html: PIECES[name] }} />;
}

function Board({ squares, view = FULL, mark = [], label }: { squares: Squares; view?: View; mark?: number[]; label: string }) {
    const { f0, nf, r0, nr } = view;
    const cells: React.ReactNode[] = [];
    const over: React.ReactNode[] = [];
    for (let r = 0; r < nr; r++) {
        for (let f = 0; f < nf; f++) {
            const s = (r0 + nr - 1 - r) * 8 + f0 + f;
            if ((r0 + nr - 1 - r + f0 + f) % 2 === 0) cells.push(<rect key={s} x={f} y={r} width={1} height={1} fill={C.square} />);
            if (mark.includes(s)) cells.push(<rect key={`m${s}`} x={f} y={r} width={1} height={1} fill={C.accent} opacity={0.75} />);
            if (squares[s]) over.push(<Piece key={`p${s}`} name={squares[s]} x={f} y={r} />);
        }
    }
    return (
        <svg className="lc-board" viewBox={`0 0 ${nf} ${nr}`} role="img" aria-label={label}>
            <rect width={nf} height={nr} fill={C.light} />
            {cells}
            {over}
        </svg>
    );
}

// A hash as a row of cells, filled for 1.
function Strip({ v, n = 24, from = 0, to = n, accent = false }: { v: number; n?: number; from?: number; to?: number; accent?: boolean }) {
    const w = to - from;
    return (
        <svg className="lc-strip" viewBox={`0 0 ${w * 10} 10`} preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: w }, (_, i) => (
                <rect key={i} x={i * 10} y={0} width={9} height={10} fill={bit(v, from + i, n) ? (accent ? C.accent : C.dark) : accent ? C.accentOff : C.grid} />
            ))}
        </svg>
    );
}

const pieceSquares = (b: Squares) => b.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);

// ---- Three positions Lichess counted as one

function Three({ data, odd, view, says }: { data: { boards: string[]; moves: number[]; hash: number }; odd: number; view: View; says: string[] }) {
    const boards = data.boards.map(parse);
    const other = boards[odd === 0 ? 1 : 0];
    const moved = pieceSquares(boards[odd]).filter((s) => boards[odd][s] !== other[s]);
    return (
        <div className="lc-three">
            {boards.map((b, i) => (
                <div key={i}>
                    <div className="lc-head">
                        <b>{i + 1}</b> <span className="lc-muted">Move {data.moves[i]}</span>
                    </div>
                    <Board squares={b} view={view} mark={i === odd ? moved : []} label={`Position ${i + 1}, move ${data.moves[i]}, ${says[i]}`} />
                    <div className={i === odd ? 'lc-says lc-accent' : 'lc-says lc-muted'}>{says[i]}</div>
                    <Strip v={data.hash} accent />
                </div>
            ))}
            <div className="lc-same">
                <span>Same hash so Lichess counts three</span>
            </div>
        </div>
    );
}

// ---- The list of hashes Lichess keeps for one game

function Memory() {
    let seen = 0;
    return (
        <div className="lc-memory">
            {DATA.memory.map((row, i) => {
                const [move, san, hash] = row as [number, string, number];
                const hit = hash === DATA.hero.hash;
                if (hit) seen++;
                return (
                    <React.Fragment key={i}>
                        <span className={hit ? 'lc-mono' : 'lc-mono lc-muted'}>
                            {move}. {san}
                        </span>
                        <Strip v={hash} accent={hit} />
                        <span className="lc-hit">{hit ? <><b>{seen}</b>{seen === 3 ? <span className="lc-draw">Draw</span> : null}</> : null}</span>
                    </React.Fragment>
                );
            })}
        </div>
    );
}

// ---- Three patterns make a hash, for both positions

const PAIR = DATA.pair.map(parse);

// Cells from..to of an n-bit hash, with the digits.
function Bits({ v, n = 24, from = 0, to = n, accent = false, className = '' }: { v: number; n?: number; from?: number; to?: number; accent?: boolean; className?: string }) {
    return (
        <span className={`lc-bits${accent ? ' lc-bits-accent' : ''} ${className}`} style={{ gridTemplateColumns: `repeat(${to - from}, 1fr)` }}>
            {Array.from({ length: to - from }, (_, i) => (
                <i key={i} className={bit(v, from + i, n) ? 'on' : undefined}>
                    {bit(v, from + i, n) ? 1 : 0}
                </i>
            ))}
        </span>
    );
}

function Hash() {
    return (
        <div className="lc-hash">
            {PAIR.map((b, k) => (
                <div className="lc-build" key={k}>
                    <Board squares={b} view={CLOSE} label={k ? 'King f5, rook g4, king h5' : 'King d4, rook d5, king f6'} />
                    <div className="lc-rows">
                        {DATA.pieces.map((p) => (
                            <React.Fragment key={p.p}>
                                <span className="lc-mono lc-piece">
                                    <svg viewBox="0 0 1 1" aria-hidden="true"><Piece name={p.p} /></svg>
                                    {k ? p.b : p.a}
                                </span>
                                <Bits v={k ? p.hb : p.ha} />
                            </React.Fragment>
                        ))}
                        <span className="lc-hashname">Hash</span>
                        <Bits v={DATA.hero.hash} accent className="lc-bits-hash" />
                        <span className="lc-track" aria-hidden="true"><span className="lc-sweep" /></span>
                    </div>
                </div>
            ))}
        </div>
    );
}

// ---- Games per year above, every known false draw below

const MAX = Math.max(...DATA.played.map(([, n]) => n));

function History() {
    return (
        <div className="lc-history">
            <div className="lc-head"><b>Rated games per year</b></div>
            <div className="lc-years">
                {DATA.played.map(([y, n]) => (
                    <div className="lc-year" key={y}>
                        <div className="lc-bar">
                            <div style={{ height: `${Math.max(1, (100 * n) / MAX).toFixed(1)}%` }}>
                                {y === 2014 || y === 2023 ? <span>{y === 2014 ? '12M' : '1.2B'}</span> : null}
                            </div>
                        </div>
                        <div className="lc-tick"><span className="lc-century">20</span>{y % 100}</div>
                        <div className="lc-dots">
                            {DATA.games.filter((g) => g[1] === y).map(([id, , won]) => (
                                <a key={id} href={`https://lichess.org/${id}`} tabIndex={-1} aria-label={`Lichess game ${id}`} className={won ? 'won' : undefined} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
            <div className="lc-rate">
                <span>At 2014&apos;s number of games: one every <b>~3.5 years</b></span>
                <span>2026: one every <b>~10 days</b></span>
            </div>
            <div className="lc-legend">
                <span><b className="lc-key won" /> False draw, one side was winning (at least 80)</span>
                <span><b className="lc-key" /> Other false draws (123)</span>
            </div>
        </div>
    );
}

// ---- Two ways to make it less likely

const CROP: View = { f0: 3, nf: 5, r0: 3, nr: 4 }; // d4 to h7

function Fix() {
    return (
        <div className="lc-fix">
            <div>
                <div className="lc-head"><b>1. Use a longer hash</b></div>
                <div className="lc-longer">
                    {DATA.pair32.map((v, i) => (
                        <React.Fragment key={i}>
                            <Board squares={PAIR[i]} view={CROP} label={`Position ${i + 1}`} />
                            <Bits v={v} n={32} to={24} accent />
                            <Bits v={v} n={32} from={24} />
                        </React.Fragment>
                    ))}
                    <span />
                    <span className="lc-under lc-accent">3 bytes: same</span>
                    <span className="lc-under"><b>4th: different</b></span>
                </div>
            </div>
            <div>
                <div className="lc-head"><b>2. Check the board too</b></div>
                <div className="lc-check">
                    <div className="lc-pair">
                        <Bits v={DATA.hero.hash} accent />
                        <Bits v={DATA.hero.hash} accent />
                    </div>
                    <span className="lc-arrow" aria-hidden="true">→</span>
                    <div className="lc-two">
                        {PAIR.map((b, i) => <Board key={i} squares={b} view={CROP} mark={pieceSquares(b)} label={`Position ${i + 1}`} />)}
                    </div>
                    <span className="lc-under lc-accent">Same hash</span>
                    <span />
                    <span className="lc-under"><b>Different board</b>, so keep playing</span>
                </div>
            </div>
        </div>
    );
}

const FIGURES: Record<string, () => React.ReactElement> = {
    hero: () => <Three data={DATA.hero} odd={2} view={CLOSE} says={['First time', 'Same position', 'Different position']} />,
    high: () => <Three data={DATA.high} odd={0} view={FULL} says={['Different position', 'First time', 'Same position']} />,
    memory: Memory,
    hash: Hash,
    history: History,
    fix: Fix,
};

function linked(caption: string) {
    return caption.split(/(lichess\.org\/\w+)/).map((s, i) => (i % 2 ? <a key={i} href={`https://${s}`}>{s}</a> : s));
}

export function LichessVisual({ id, caption }: { id: string; caption?: string }) {
    const Figure = FIGURES[id];
    if (!Figure) return null;
    return (
        <div className="lc-fig">
            <Styles />
            <Figure />
            {caption ? <p className="lc-cap">{linked(caption)}</p> : null}
        </div>
    );
}

function Styles() {
    return (
        <style jsx global>{`
            .lc-fig { margin: 32px 0; color: ${C.ink}; font-size: 13px; line-height: 1.4; letter-spacing: 0; container-type: inline-size; font-variant-numeric: tabular-nums; }
            .lc-fig b { font-weight: 600; }
            .lc-fig p.lc-cap { font-size: 14px; line-height: 1.5; color: ${C.muted}; margin: 10px 0 0; }
            .lc-muted { color: ${C.muted}; }
            .lc-accent { color: #c4551f; }
            .lc-mono { font-family: var(--font-mono), monospace; font-size: 12px; }
            .lc-head { margin-bottom: 6px; white-space: nowrap; }
            .lc-board { display: block; width: 100%; border-radius: 2px; }
            .lc-strip { display: block; width: 100%; height: 10px; }

            .lc-three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 20px; }
            .lc-says { margin: 6px 0; font-weight: 500; }
            .lc-says.lc-muted { font-weight: 400; }
            .lc-same { grid-column: 1 / -1; margin-top: 14px; height: 9px; border: 1px solid ${C.faint}; border-top: 0; text-align: center; margin-bottom: 14px; }
            .lc-same span { position: relative; top: -1px; background: #fff; padding: 0 10px; }

            .lc-memory { display: grid; grid-template-columns: 64px minmax(0, 1fr) 52px; gap: 3px 12px; align-items: center; line-height: 1.15; white-space: nowrap; }
            .lc-hit b { display: inline-block; width: 16px; color: #c4551f; }
            .lc-draw { color: #c4551f; }

            .lc-hash { display: grid; gap: 22px; }
            .lc-build { display: grid; grid-template-columns: 132px 1fr; gap: 20px; align-items: center; }
            .lc-rows { position: relative; display: grid; grid-template-columns: 46px 1fr; row-gap: 5px; align-items: center; }
            .lc-piece { display: flex; align-items: center; gap: 4px; }
            .lc-piece svg { width: 20px; height: 20px; flex: none; }
            .lc-hashname { font-weight: 600; padding-top: 6px; }
            .lc-bits { display: grid; }
            .lc-bits i { font-family: var(--font-mono), monospace; font-size: 11px; font-style: normal; line-height: 20px; height: 20px; text-align: center; color: ${C.muted}; background: #f1f1f5; border-right: 1px solid #fff; overflow: hidden; }
            .lc-bits i.on { background: ${C.dark}; color: #fff; }
            .lc-bits-hash { padding-top: 6px; }
            .lc-bits-accent i { background: ${C.accentOff}; color: #c4551f; }
            .lc-bits-accent i.on { background: ${C.accent}; }
            .lc-track { position: absolute; left: 46px; right: 0; top: -3px; bottom: -3px; overflow: hidden; pointer-events: none; }
            .lc-sweep { display: block; height: 100%; width: calc(100% / 24); border: 1.5px solid ${C.ink}; border-radius: 2px; animation: lc-sweep 19.2s steps(24) infinite; }
            @keyframes lc-sweep { to { transform: translateX(2400%); } }

            .lc-years { position: relative; display: grid; grid-template-columns: repeat(13, minmax(0, 1fr)); gap: 5px; }
            .lc-bar { height: 120px; margin-top: 14px; display: flex; flex-direction: column; justify-content: flex-end; }
            .lc-bar span { position: absolute; bottom: 100%; left: 0; font-size: 12px; font-weight: 500; }
            .lc-bar div { position: relative; background: #c9c9d3; }
            .lc-tick { border-top: 1px solid ${C.dark}; font-size: 12px; color: ${C.muted}; padding: 3px 0 5px; }
            .lc-dots { display: grid; grid-template-columns: repeat(4, 10px); gap: 1.5px; align-content: start; }
            .lc-dots a, .lc-key { display: block; width: 9px; height: 9px; border-radius: 50%; background: ${C.faint}; }
            .lc-dots a.won, .lc-key.won { background: ${C.accent}; }
            .lc-rate { display: flex; justify-content: space-between; gap: 12px; margin-top: 12px; }
            .lc-legend { display: flex; flex-wrap: wrap; gap: 2px 20px; margin-top: 10px; color: ${C.muted}; }
            .lc-legend span { display: inline-flex; align-items: center; gap: 6px; }
            .lc-key { flex: none; }

            .lc-fix { display: grid; gap: 28px; }
            .lc-fix .lc-head { margin-bottom: 10px; }
            .lc-longer { display: grid; grid-template-columns: 84px 24fr 8fr; gap: 10px 14px; align-items: center; }
            .lc-check { display: grid; grid-template-columns: 1fr auto 300px; gap: 10px 16px; align-items: center; }
            .lc-pair { display: grid; gap: 12px; }
            .lc-pair i { font-size: 10px; }
            .lc-two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
            .lc-under { border-top: 1px solid ${C.faint}; padding-top: 5px; text-align: center; white-space: nowrap; }
            .lc-arrow { color: ${C.muted}; font-size: 16px; }

            @container (max-width: 559.98px) {
                .lc-three { gap: 0 10px; }
                .lc-says { font-size: 12px; }
                .lc-memory { grid-template-columns: 60px minmax(0, 1fr) 46px; gap: 3px 6px; }
                .lc-memory .lc-mono { font-size: 11px; letter-spacing: -0.2px; }
                .lc-hit b { width: 13px; }
                .lc-build { grid-template-columns: 84px 1fr; gap: 10px; }
                .lc-rows { grid-template-columns: 38px 1fr; }
                .lc-piece { gap: 1px; font-size: 11px; }
                .lc-piece svg { width: 18px; height: 18px; }
                .lc-track { left: 38px; }
                .lc-bits i { font-size: 0; line-height: 16px; height: 16px; }
                .lc-years { gap: 3px; }
                .lc-century { display: none; }
                .lc-tick { text-align: center; }
                .lc-dots { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; }
                .lc-dots a { width: auto; height: auto; aspect-ratio: 1; }
                .lc-rate b { display: block; }
                .lc-longer { grid-template-columns: 56px 24fr 8fr; gap: 8px; }
                .lc-check { grid-template-columns: 1fr auto 1.2fr; gap: 8px; }
                .lc-two { gap: 6px; }
                .lc-under { font-size: 12px; white-space: normal; align-self: start; }
            }
        `}</style>
    );
}
