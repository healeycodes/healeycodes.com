---
title: "Evolving a Coding Font for Astigmatism"
date: "2026-12-13"
tags: ["python"]
description: "Modeling the blur I see without glasses and optimizing glyphs against it."
image: "/posts/evolving-a-coding-font-for-astigmatism/og.png"
---

I evolved a coding font to help with my astigmatism. It's called Astigmo and it has 538 glyphs and bold/italic support. It's a personal font that I made just for me. But if you have vertical astigmatism you might like it too. It's focused on legibility and easy-to-distinguish confusables like `il1I` and `0Oo`.

<div className="astigmo" id="terminal"></div>

One of my favorite working positions is by a sofa, on my side, with my laptop rotated, and my knee up on the sofa. But this means I can't wear my glasses and so after working for a while my eyes get tired because I have mild astigmatism. I'm too embarrassed to show you a photo of what this looks like so here's an accurate representation.

<div className="astigmo" id="floor2"></div>

Astigmatism is when your eye's cornea (or lens) isn't evenly curved, so light gets stretched in one direction. Depending on the axis, you get vertical streaking around lights, horizontal smearing, or a diagonal kinda distortion.

My astigmatism is mostly vertical and so it blurs incoming characters like below.

<div className="astigmo" id="eye-diagram"></div>

Every character that I see (without glasses) is (roughly) blurred like that streak. And the easier a character is to read through that blur, the less work/strain I need to put in. So with this project I'm chasing a more comfortable time at the computer screen when I'm on the floor.

In order to evolve a font into something that's (theoretically) optimal for my eyes, I needed a model of the distortion that happens between my screen and my brain.

So I came up with a kind of blur streak that is a short line at some angle that's near vertical (the angle gets a bit of randomization added to it, it's not fixed).

<div className="astigmo" id="psf"></div>

This streak is the "blur model" that all the different fonts I generated were scored through. Font strokes that run along the smear (vertical) fare better than strokes that go against it (horizontal).

So the horizontal bar of an `H` gets lost but the two vertical bars are easier for me to make out.

<div className="astigmo" id="hv"></div>

## Scoring a Font

In order to evolve a thing, you need to define what you're evolving *for*. Like the metrics you want to reward. So for me it's mostly legibility. Can a reader program name each character through the blur. And for the source text I used code from my own repos.

The penalties that I chose are things like: not looking like a real character, stray specks, odd holes, or it being too faint to see.

A font is good if both my simulated eye can easily read it and that it has some essential "font-ness".

<div className="astigmo" id="weights"></div>

Rather than reading single characters in isolation, we actually need to read the *middle character* of 3 characters. This is because my eye smears parts of neighboring characters into each other. The `l` in `il1` gets muddied by the `i` and `1` next to it.

So a strip of 3 characters is blurred and the reader attempts to name the middle character. A quarter of the neighbors are spaces so that starting/ending characters are covered too.

<div className="astigmo" id="windows"></div>

The "reader" I've been referring to is a small neural network. Here's an example of how a common strip of characters like `[i]` is scored across two fonts. The font I evolved, Astigmo, vs. JetBrains Mono.

<div className="astigmo" id="reader"></div>

This neural network has a very important job because it controls how the font's characters evolve. It was trained on 465 real fonts with each example set like a 3-letter strip, with my simulated blur applied (random angle + strength), at small pixel sizes (12, 16, 24px) with the label as the middle character.

This small image network guesses at the character, gets told the right answer, and then nudges its numbers to be less wrong on the next attempt. After many rounds of this, it knows what separates `i` and `1` and `l` after my blur is applied. And then the font grows from these hidden rules.

So the neural network understands how characters are generally drawn, as seen through my blur, which is why it rewards distinct, letter-like shapes. But it's hard to also encode my taste and so it was perfectly happy with e.g. a strange looking `d` that I had to fix outside of the loop.

## Pen Strokes Create Fonts

It was cool to build up more of an understanding about the building blocks of fonts. Like most things, it's both more and less simple than you think. For this article, the only mental model you need is that they're made up of pen strokes.

<div className="astigmo" id="strokes"></div>

These pen strokes swell to a pen width, and where these strokes overlap, the ink merges. And these paths are made up of numbers.

Without getting too into how the curves work, P0-P3 describe where the stroke starts, which way the stroke heads as it leaves the start, and which way it comes into the end, and then the end position. With the width defining the thickness of that stroke.

<div className="astigmo" id="numbers"></div>

You'll see that some of these strokes are *off* in the above `a` example. This is because (unlike a real human font designer) the optimiser needs a fixed data layout to work with. Simple letters don't need all six strokes, so each slot has an on/off switch.

(Technically, this on/off switch is a dial from 0 to 1, and during training the optimiser can fade a stroke in or out. But there are penalties to force it to settle at 0 or 1, along with a "stroke economy" penalty to encourage simpler design).

We started with random strokes and then followed the score downhill. By step 250, the characters become readable-ish.

<div className="astigmo" id="descent"></div>

You may now wonder: if it's just "random strokes" then why do they look so much like real letters?

This is because of the optimization algorithm (gradient descent) which iteratively nudges the stroke numbers in the direction of a good score from the reader (remember that it learned what characters are from 465 real fonts).

And the cheapest way for a group of strokes to read like `F` is for them to actually *be* like `F`. The penalties (kinks, uneven widths, too many strokes) help with keeping the characters tidy, and the letter-ness comes from the reader.

But this hit a dead end. The first run from random strokes ended up looking like a ransom note!

<div className="astigmo" id="evolve"></div>

So the later runs added a pull towards the nearest of six real fonts I like (Menlo, Monaco, IBM Plex Mono, Iosevka, Geist Mono and Atkinson Hyperlegible Mono), compared at low-res. This moved things away from squiggles and towards letters.

The result beat every real font on my scorer. But it looked too much like a blend of the six. I wanted something ... more special? More of "its own character". And the answer was *evolution*.

## The Evolution Loop

Claude Opus 5.5 (medium) ran the evolution loop. Each child is a copy of an existing font with a tweaked recipe, then 3 minutes of gradient descent, then a score. It's only kept if it beats the best font of its kind. Then the loop runs again.

The first fonts started as copies of real fonts. But about halfway through the project I removed the pull towards those fonts. I wanted to encourage more "wandering behavior" and more creativity. And this is when they started coming into their own shapes. Over this journey, there were 243 children over ~10 hours.

<div className="astigmo" id="loop"></div>

Some of the early ideas for this project had me inside the inner loop (adding a signal by selecting better/worse versions). But this took a lot of time and it was hard to tell how much I was helping. Plus, I wanted to move fast so I could try out all sorts of ideas.

So instead, I asked Claude to push a notification to me every few hours. Some screenshots of the font would be sent to my phone, and then I'd dictate some notes about which characters I liked/didn't like and why.

This is a good general lesson for working with agents: you have to pick which "tier" of loop is 1) the best use of your time, and 2) lets the model make better decisions about the things it knows better than you, and 3) to score against your taste/gut-feel/hidden requirements at the most impactful time.

<div className="astigmo" id="asyncloop"></div>

## Taste

The goal was to create a font factory that would result in my ideal coding font with very little direct steering from me. But I ended up wanting to steer the font a little bit (even though it sometimes caused the "score" to lower).

I found the `d`'s stalk to be too short. I think this happened because of the mostly-vertical blur which caused it to be stretched out to the reader's "eyes".

So I said:

> I think I want the stalk ... on 'd' to be a lil taller. Single quote should probably not be slanted / asterisk is missing the thing in the bot left

And Claude applied these fixes:

<div className="astigmo" id="taste"></div>

Another thing that needed to be fixed was how scuffed the font looked. I had grown to like the kind of strange, almost biological, vibe that the font had grown towards but it seemed messy around the edges.

Rather than trying to alter the evolution loop to steer towards "less scuffed" I just asked Claude to manually clean up the font by sanding/smoothing it a bit. This ended up being a useful polish step.

<div className="astigmo" id="export"></div>

Which brings us to the results.

## Andrew's Astigmatism Font Ranking

In order to score and rank my new font (Astigmo) against other fonts, Claude and I tried a few different strategies. One was this "flash test" that I grew to hate because it took forever and kinda felt like I was at the optometrist churning through data. Plus, it was hard to find a good signal there. It was very noisy.

<div className="astigmo" id="flashtest"></div>

But if you go by a second reader that the evolution never saw, Astigmo still comes out on top! But it's still my blur so it's designed to.

<div className="astigmo" id="leaderboard"></div>

The most important ranking for me is my comfort level when working in a terminal with the different fonts. But I'm biased and like Astigmo ha ha.

But! If you're looking for a more "production ready" font to help you with your astigmatism, I would recommend Atkinson Hyperlegible Mono. It's very good. I find it very easy and clean to read. Second to that, Fira Code is also good.

Anyway, here's all of Astigmo.

<div className="astigmo" id="charset"></div>

And it can be downloaded from [github.com/healeycodes/astigmo](https://github.com/healeycodes/astigmo).
