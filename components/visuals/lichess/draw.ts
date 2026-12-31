// Colors and small helpers shared by the figures.

// Same palette as the figures in the last few posts.
export const C = {
    ink: '#1d1d27',
    dark: '#41414d',
    muted: '#73738b',
    faint: '#b6b6c2',
    grid: '#e6e6ec',
    accent: '#e2703a',
    accentOff: '#f7ddd0',
    light: '#f0d9b5',
    square: '#b58863',
};

export type Board = string[]; // 64 squares, a1 = 0, '' when empty

export function parse(placement: string): Board {
    const b: Board = Array(64).fill('');
    placement.split('/').forEach((row, i) => {
        let f = 0;
        for (const c of row) {
            if (c >= '1' && c <= '8') f += Number(c);
            else b[(7 - i) * 8 + f++] = c;
        }
    });
    return b;
}

export const bit = (v: number, i: number, n = 24) => Math.floor(v / 2 ** (n - 1 - i)) % 2 === 1;
