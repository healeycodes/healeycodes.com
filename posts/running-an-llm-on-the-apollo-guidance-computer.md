---
title: "Running an LLM on the Apollo Guidance Computer"
date: "2026-12-20"
tags: ["python"]
description: "We could have run a GPT model in 1969."
image: "/posts/running-an-llm-on-the-apollo-guidance-computer/og.png"
---

I trained an LLM that runs on the Apollo Guidance Computer (AGC), which is the computer that flew the Apollo missions to the Moon.

[Apollo-81K-Instruct](https://github.com/healeycodes/apollo-81k-instruct) has 81,415 parameters. It's a genuine GPT with a tokenizer, four transformer layers and a sampler. Ask it very simple questions about space like: "how do rockets fly?", "is Mars red?", or "who made you?".

<div className="agc" id="hero"></div>

This terminal is wired to an emulated AGC running here in your browser. You can toggle it to run at real 1969-era speed and experience 14 sec per token (more on why it's slow later). The demo starts in fast mode (×128).

## Yes, It's an LLM

Okay, depending on the year, you may call this a Small Language Model (or even a Tiny Language Model). But it's built from the same parts as a frontier model. A byte-pair tokenizer, embeddings, attention, MLPs, and sampling from a probability distribution. There are no hardcoded "reply templates". If you inspect the core rope, the only text you'll find stored on the AGC is how to spell its 256 tokens.

<div className="agc" id="card"></div>

If you have some context on LLMs, the diagrams here should feel familiar. Rather than inventing new techniques or concepts, the work here is more: how to greatly compress some intelligence, and what we need to give up.

<div className="agc" id="fig1"></div>

## Comparing to 1960s SOTA Chatbots

[ELIZA](https://en.wikipedia.org/wiki/ELIZA) (1966) is often referenced as the first chatbot, and it works by matching input against patterns (written by hand) and fills in a reply template.

On the other hand, Apollo-81K has no patterns like this and its behavior comes from the 81,415 parameters that were set during training.

<div className="agc" id="fig2"></div>

I measured the difference in strength (Apollo-81K vs. ELIZA) by asking both the same 144 held-out prompts (twice, to capture two replies). These responses were shuffled and graded by an LLM judge, scoring on "does this reply engage with this specific message? is it generic? is it wrong?"

<div className="agc" id="eliza" caption="Real examples from the same run. Apollo-81K engaged 96 times, ELIZA 24."></div>

Apollo-81K engaged with 33.3% of the messages vs. ELIZA's 8.3%. Most of ELIZA's replies were generic like "Please go on". Most of Apollo-81K's misses were wrong answers.

## Prompts Outside of the Training Data

To push home the "very strong for the era" claim about Apollo-81K as a chatbot, I've got some example prompts here that are specifically not in the training data, with replies that feel quite good.

<div className="agc" id="tx1"></div>

## Directionally Correct But Wrong

Some of Apollo-81K's answers land near the right one, while ultimately being wrong. Meaning that the model finds the right topic but answers a different question about it.

<div className="agc" id="tx2"></div>

## What's Actually on the AGC

<div className="agc" id="img-nasa_agc_dsky_view_1600" caption="The Apollo Guidance Computer (left) and its display and keyboard, aka DSKY (right). NASA, PD."></div>

So, your message goes up one character at a time over the uplink (the same channel Mission Control uses to send commands). And then the reply comes back down over the downlink (telemetry channel). The terminal on the ground upper-cases the input and prints out the reply but otherwise does no computation.

<div className="agc" id="trip" caption="The tokenizer, model, RNG, and spelling of each token are on the AGC."></div>

The AGC has two kinds of memory. The rope is fixed memory, made of copper wire woven through magnetic cores (36,864 read-only words) which is where the weights and program live. RAM is 2,048 words (or 4 KB) and holds everything the model works out as it's running.

<div className="agc" id="mem" caption="The number of 15-bit words on the AGC."></div>

- **Weights (27,136 words):** all 81,408 weights (three to a word). The other 7 parameters are scales.
- **Code (3,700 words):** the forward pass is a 577-word script of calls into a 307-word matrix routine.
- **Tables (3,532 words):** tokenizer merge rules, token spellings, and related pointers and constants.
- **RAM:** contains the key/value cache, which Apollo-81K uses to let new tokens look back at earlier tokens (this takes 864 of the 2,048 words).

These weights are made to fit by squashing them down to one of nine values (-4 to +4). This is called quantization and is commonly used when getting large modern models to work on consumer devices (with a loss in accuracy). Three of these values are packed into every 15-bit word (which is 27,136 words, about 3/4 of the rope). As 32-bit floats, the same weights would need 5x the rope that the AGC contains!

## A Backwards Tech Tree

<div className="agc" id="fig10" caption="Apollo-81K can run in 1969 but you'd need a 1960s super computer running for 2.5 months to train it."></div>

Even though I was able to train Apollo-81K-Instruct in 21 minutes on my laptop, the mighty CDC 7600 (fastest computer of 1969) would need two and a half months of continuous use. And, just for scale, the AGC would need about 190 years!

But compute is the smaller problem here, the hardware already existed in 1969. The training data is 35,000 short conversations written by 2026 language models. And of course the architecture and method for training nine-level weights is very modern too. Conceivably, some time traveller could print all this out, convince Raytheon to weave the rope, convince NASA there's value in setting up a chatbot demo, all in order to blow Marvin Minsky's mind.

<div className="agc" id="img-nasm_weaving_core_ropes_13006h" caption="A woman weaving core rope at Raytheon. A wire through a core stores a 1 and a wire around it stores a 0. Smithsonian National Air and Space Museum (WEB15435-2016)."></div>

## Where It Falls Apart

On 144 held-out prompts, the LLM judge marked 49% of the replies as understood. On questions about space (which is the topic Apollo-81K-Instruct was trained for), it scored 11%. The held-out space questions ask for specifics (how thick are the walls? how fast are we going?), and it usually answers a nearby question it was trained on instead.

The most common failures are things like answering a different question and refusing a fair question.

<div className="agc" id="tx3"></div>

The model reads "kount to five" as a request to count in all 20 runs (good). But it never stops at five (bad).

<div className="agc" id="count"></div>

And then when sampling goes badly, it makes up words à la GPT-2 :)

<div className="agc" id="tx4"></div>

## The Chatbot Experience

Some of my early ideas were stuff like: what if the astronauts were given a second AGC in their ship, could they use plain language to get the ship to do stuff? Basically, implementing tool calling. But after I saw/felt the performance limitations, that idea lost some of its fun.

And then, I wanted the chatbot to feel as general as possible. Hoping to target a modern-day reader's experience of early ChatGPT and friends. But the memory is just so constrained that it felt so much better when grounded in a few topics (we ended up at ~150 topics). Luckily, the AGC has some very appropriate stuff that we can pick like space, rockets, the Moon, and astronauts.

When it came to the answers, I wanted variety rather than a "hardcoded feel" and this was achieved via temperature and several phrasings per topic. I'm really happy with how well the model handles typos (e.g. "are we tehere yet" gives a good response) because it shows the architecture towering over ELIZA. I also purposefully filled in two example prompts when you're greeted by the UI at the top of this post to steer the user towards asking about space and such (you can refresh, they come from a pool and run for real).

Early on in the project, the model ran a lot faster when set to AGC-speeds but I was unhappy with the quality. I really wanted it to be able to be used in real-time back in 1969 but chasing more strength was too tempting. Over the course of the project, the per-token time rose from ~3 sec to ~14 sec.

For the interface, I went with a Mission Control esque terminal. Astronauts interacted with the AGC via the DSKY by entering and reading back numbers. So I had to wrap this in a more accessible interface. I played with some "translation" ideas but they didn't feel as good as a terminal (which they had many of in 1969).

The name Apollo-81K-Instruct was chosen to follow the convention of `-Instruct` models which are better at chat and Q&A. Other runner-up candidates were `Rope-1`, `LLaMoon`, and `Eagle-81K`.

## Behind The Scenes

I ran this project using Claude Opus 5.5 (medium) and escalated to Fable 5.2 (high) when we got stuck and progress was slow. The iteration cycle was slower than I'd like because I needed to talk with newly trained models to measure the "feel" of it. And this loop wasn't just the ~21 min training run but commonly 2-3x that amount because of bugs. I had a little bit of success asking Claude to act like how Apollo-81K-Instruct would be if we trained it certain ways (but this wasn't perfect).

My initial prompt that kicked off the project was:

> train an LLM that could run on the apollo guidance computer. We need to run it for real. It must run/work at real speeds
>
> play around with the definition of LLM but I want people to accept that, yes, it's a real modern LLM running on the AGC
>
> any questions?

Claude had many questions! Overall, I typed/dictated 12,900 words to Claude over 48 hrs.

Broadly, I'm really happy with the results here. For the first ~12 hours or so of the project it really felt like any chatbot that could run on the AGC would feel really bad to a modern user but tightening the scope of the chatbot and then adding limits (on input/output size, and accepting lower performance) helped nudge the user-feel into a better place.

A big inspiration here was watching Benj Edwards [port SM64-like 3D platforming back to the NES](https://x.com/benjedwards/status/2133072064110043559). It really made me think what other software we could send back in time.
