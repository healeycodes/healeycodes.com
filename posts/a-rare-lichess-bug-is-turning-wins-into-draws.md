---
title: "A Rare Lichess Bug Is Turning Wins Into Draws"
date: "2026-12-31"
tags: ["algorithms"]
description: "Hash collisions in Lichess's threefold repetition check."
image: "/posts/a-rare-lichess-bug-is-turning-wins-into-draws/og.png"
---

One of the benefits of playing chess on a computer is that it handles the rules for you. And we've been writing chess programs [for 70 years](https://en.wikipedia.org/wiki/Los_Alamos_chess) so you would think that managing the game state was a completely solved problem.

But there's a rare bug on Lichess.org that ends games as a draw when they should have kept going, and the problem originated from a tradeoff made in favor of performance.

In chess, if the same position comes up three times with the same player to move, you can claim a draw (aka threefold repetition), and Lichess does that for you by default. But Lichess doesn't compare the boards. Instead, it turns each one into a short code (a hash) and compares those. And once in a while, two different positions have the same hash!

<div className="lichess" id="hero" caption="Bug: at the end of lichess.org/uooUUwED, the third position is different, and Black was three moves from winning!"></div>

xu-shawn [scanned the Lichess archive and found 203 games](https://github.com/lichess-org/scalachess/issues/909) where this has happened (roughly 1 in 41 million rated games) and at least 80 of them were winning for one side.

## Remembering Every Position

Lichess has to do this "previous positions check" after every move, in every game. When packed tightly, a board is about 32 bytes, whereas the hash we're discussing is stored as only 3 bytes.

<div className="lichess" id="memory" caption="The hashes Lichess compares after one move (108. Kh5) in the same game (each row is a position and each filled cell is a 1)."></div>

The list gets cleared by captures, pawn moves, and castling (because they all stop you from getting back to an older position). So this mostly happens in games where the pieces shuffle around for a long time. About half of the 203 games (104) ended with seven pieces or fewer (including kings) on the board.

This hash generation method is called [Zobrist hashing](https://en.wikipedia.org/wiki/Zobrist_hashing), and chess engines use a similar process so when they reach a position they've already worked out, they can reuse the answer. 

## How Two Positions Collide

To make the hash, every piece on every square has its own random pattern of 0s and 1s. These patterns land on top of each other, and every 1 flips what's underneath it (i.e. an XOR, and XORing the same pattern twice cancels out).

<div className="lichess" id="hash" caption="Real patterns from Lichess's code. All three pieces are on different squares but the hash comes out the same."></div>

The value of using this hash is that when a piece moves, you don't need to look at the whole board. You take the piece off its old square and put it down on the new one.

```python
def move_piece(hash, piece, start, end):
    hash ^= pattern[piece][start]  # pick it up
    hash ^= pattern[piece][end]    # put it down
    return hash
```

(Lichess doesn't use this shortcut, and rebuilds the hash from every piece after each move. But it's why chess engines like it.)

The hash also includes whose turn it is, castling rights, and en passant. Lichess calculates 32 bits and then keeps 24 of them.

Nearly every game is fine. But there are only 16.8 million possible hashes (and way more chess positions than that!) so once in a while you get a collision.

## The Same Two Positions

The two positions above (both king and rook against king) caused 51 of the 203 false draws. This is because both are normal steps when you're using a king and rook to push the other king to the edge, so people keep walking into them.

An [accidental experiment](https://github.com/lichess-org/scalachess/commit/af0211a025) ran from February to November 2024 when Lichess was keeping a different 24 of the 32 bits. This pair caused no false draws in that time. But other pairs did in 23 games! Given the much larger number of chess positions than can fit in 24 bits (by a factor of ~10<sup>37</sup>) it's impossible to make this work correctly by comparing 24 bits alone.

One of those 23 is the highest-rated game between humans that was affected by this bug. Black (2927) had a forced mate against a 3145-rated player and then the game was called a draw.

<div className="lichess" id="high" caption="The end of lichess.org/RvEppX2x. This time, the first position is the one that's different."></div>

## How Did It Get Like This?

In 2014, Lichess was pretty small, and they went from [2 bytes to 3](https://github.com/lichess-org/scalachess/commit/8777a6d0fc) for every position. In 2016, [they mentioned](https://github.com/lichess-org/scalachess/pull/56) the 3 bytes were to take pressure off the database.

They did consider this problem, because later that year, [someone sees that two hashes could collide](https://github.com/lichess-org/scalachess/pull/88), and they make a change to make it less likely (only compare positions where it's the same player's turn). It turns out it had already happened at least once, just 20 days earlier.

With 3 bytes, you'd expect this about once every three or four years at the number of games being played in 2014. But Lichess has about 100 times more games now, and this year it's been once every ten days.

<div className="lichess" id="history"></div>

Of the 123 gray dots, 26 were drawn anyway with perfect play (the rest had too many pieces to look up, or were about to run into the 50-move rule).

I think the story here is not someone making a mistake, because these tradeoffs are very hard to reason about! And I've run into similar decisions myself. In fact, I'm confident there are worse bugs than this in every chess website.

3 bytes was a reasonable performance tradeoff. And if they'd chased perfect correctness, maybe they wouldn't have shipped, and I wouldn't be writing this post. Decisions like this are part of their success, and the Lichess folk run a very good service.

## Making It Less Likely

There are two ways to make this less likely without comparing the full boards after every move. You can make the hash a bit longer (each extra bit adds entropy and lowers the collision chance). Or when two hashes do match (which happens a low amount of times per game) you can do a full board check (by storing the boards, or replaying the game).

<div className="lichess" id="fix"></div>

I replayed all 203 games with a 4-byte hash, and every false match went away. However, this wouldn't stop someone from building a collision on purpose.

Stockfish (strongest chess engine) avoids this issue by doing a board check. It [had the same bug](https://github.com/official-stockfish/Stockfish/issues/7279) with 8-byte hashes and was fixed in November. Like I described above, the check only runs when the hashes already match, so it costs very little (it did fail one of their playing-strength tests, by about 0.4 Elo, and they [merged it anyway](https://github.com/official-stockfish/Stockfish/pull/7305)).

The Lichess developers are [discussing solutions to the problem](https://github.com/lichess-org/scalachess/issues/909) at the moment. As far as I can tell, nothing's been decided, but one of them does say a longer hash would already be a big improvement.

So if you're ever chasing down a king, and it suddenly turns into a draw and you didn't expect it to, you might have hit this.

Or the other player is doing a 200-IQ play, and they walked you into this on purpose: for a bugged draw!
