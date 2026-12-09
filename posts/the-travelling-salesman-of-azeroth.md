---
title: "The Travelling Salesman of Azeroth"
date: "2026-12-09"
tags: ["python"]
description: "Optimizing a World of Warcraft tool-assisted speedrun."
image: "/posts/the-travelling-salesman-of-azeroth/og.png"
---

I have invented a new World of Warcraft speedrun, named after the eponymous problem in the field of computational complexity. The Travelling Salesman of Azeroth involves visiting each of the six capital cities (in any order) as a fresh level 1 character.

In this article, I'll explain how I solved the optimization problem this speedrun presents by building a route planner and a bot that uses human-like input to complete a real run inside Azeroth (my bot's best time was 2:51:18).

<div className="tsp" id="fig230" caption="All of my Salesmen bots running into Darnassus at the start of their run."></div>

Above is the real 1.12.1 world rendered from stacked recordings of bot-driven clients. The graphics have been processed/baked a bit for performance reasons (but more on that later).

## Why This Is/Isn't a Travelling Salesman Problem

Keen readers will note that the complexity here is very small. The start is fixed (race starting zone) and you visit the capitals in any order so 6! = 720 orders. So we can check that in <1 ms and then grab a `[Dwarven Stout]` in the Goldshire Inn, right?

It's actually not quite that simple. For one, it takes a significant amount of work to build confident estimates for the travel time between each city.

<div className="tsp" id="fig245"></div>

The classic Travelling Salesman problem makes a few assumptions that break when we enter Azeroth:

- Asymmetric: boats, hearthstoning, and death warps are one-way. In my travel model, Darnassus to Undercity takes 4,528 s but Undercity to Darnassus only takes 1,069 s.
- Time-dependent: boats, the tram, and the zeppelin all run on fixed timetables. The hearthstone cooldown is 3,600 s, and corpse-reclaim has progressively longer delay.
- Stateful: previous actions affect future actions like where your hearthstone is bound/if it's on cooldown.
- Stochastic: hostile mob patrols (and damage) contribute lots of RNG. In my final runs, the number of deaths ranged between 34-59.

Also, the capitals aren't actually points. They're more like a set of entry points. Thunder Bluff can be entered from anywhere down on the mesa (thankfully, you don't need to ride the elevator), and Undercity has its wide sewer outflow.

So the first step is accepting that distance is the wrong metric. It's very easy to prove: Orgrimmar to Ironforge are on opposite sides of the world but my best run did it in 12 min. But Thunder Bluff to Orgrimmar is a 5.4 km walk (on the same continent) but it took 49-91 min because the road crosses the Barrens!

Per second, dying is the fastest transport available to a level 1. A fatigue death takes 72 s but moves your ghost a median of 2.6 km, and dying to a monster takes a few sec and moves it 0.9 km. Counting the 15 s spirit rez that's roughly 30–46 yd/s against 7 yd/s running. But you gotta be smart about it because you don't get to choose the direction!

The majority of the solving work is then modelling the world correctly. The final graph I generated has 13,314 ways to get from one place to another, and 10,110 of them involve dying.

<div className="tsp" id="fig120" caption="This world model/graph is an input to the planner."></div>

The places are: 83 graveyards, 45 inns, 39 shore points (picked by the nearest calm-sea cell to a graveyard), 16 piers, 8 "race starts", 8 capital entries, 8 flight masters, 4 portal triggers, 4 transport landings, and 2 reclaim spots outside enemy gates.

And they're connected by: walks, swims, and combos like walk+death and swim+death which means going somewhere to die in order to appear at a specific graveyard.

All of this data was scraped from the server's database (I used VMaNGOS). Including the navigation mesh (navmesh) that monsters use to chase you. My model uses it to create walkable paths between nodes, and then later my bot uses it to pick movement directions.

## How a Level 1 Gets Around

There is a wealth of knowledge when it comes to "doing things quickly" in WoW, going back to Joana's 1-60 guides from 2006, and many of the techniques I used are more than 20 years old.

You can walk anywhere as a level 1 but almost everything will just kill you on sight. With ~50 HP, anything above level 10 is lethal, and monsters have an increased detection range (+1 yd for every level they have over you). Meaning city guards (level 55) will see you at 43 yd.

Night Elves have an edge in the run due to their wisp racial which makes their ghost form +1.7 yd/s faster than other Alliance ghosts. They also start with the Rut'theran and Auberdine flight paths unlocked which is ~5 min faster than the boat.

<div className="tsp" id="fig68"></div>

In my tests, the Horde races had a lot of trouble visiting the Alliance cities and often got stuck. Dying near Ironforge's gate puts a Horde character in a resurrection loop (the Kharanos graveyard in Dun Morogh has a guard in range). Even though they can walk into Darnassus, they then get stranded on Teldrassil as they can't board the boat. And they also miss out on the fast Deeprun Tram connection between Stormwind and Ironforge.

On the other hand, Alliance races can visit Thunder Bluff (down on the mesa) and Undercity (the sewer outflow) without even aggroing a guard. Which only leaves Orgrimmar, which can be entered by dying at the gate and reclaiming inside.

Some things that didn't work: in Classic, Rogues can learn `[Stealth]` at level 1 but monsters 15-30 levels above are able to see you so while it makes more edges of the graph viable it's actually slower. Being able to board Horde zeppelins as an Alliance would have saved ~27 min but the guards handily kill any level 1s that get close. Selling gear/found items to buy flight paths also didn't work out.

## Dying as Transport

Even though large parts of the opposing faction's zones are full of hostile mobs, they can still be traversed: by dying. Below, you can see the fast Night Elf wisp form, along with a death and resurrection in the Barrens.

<div className="tsp" id="fig69" caption="A Night Elf dying in the Barrens and travelling back (fast) as a wisp."></div>

When you die, you're teleported to a graveyard as a ghost, and your options are either to run back to your corpse, or to ask the graveyard's spirit healer to resurrect you. Sometimes it's advantageous to take the instant resurrection at the spirit healer (in this speedrun, we don't care about resurrection sickness), and other times it's better to come back alive within ~39 yd (of your choosing) by your dead body. Which is where "corpse hopping" comes from: at a minimum, you can hop ~39 yd each time even if you die instantly.

However, there's a corpse-reclaim delay that stacks up 30 s -> 60 s -> 120 s if you keep dying, and it only steps down after 5 min without a death. The Barrens were particularly tough with a death every 1-3 min across my final runs.

While I believe my graph + planner were able to make very good high-level optimization decisions, I have a strong suspicion that (even though my bot has mob-avoidance logic) a skilled human running through a zone would be able to die far less often. As well as potentially finding exploit-like paths that are off the navmesh.

### Where You Wake Up

When you die, the server sends you to the nearest friendly or neutral graveyard, or to the faction's default graveyard if none are available.

Unless you're standing on a 3D structure like a city interior, the server uses your current cell to decide your current zone. These 2D cells are ~33 yd/sq and allow us to draw a rather nice graveyard map to help us reason about some of the run's behavior.

<div className="tsp" id="fig140" caption="Azeroth death map. Each colored section sends you to the white dot (the local graveyard)."></div>

Large parts of this speedrun are spent trying to die in the right place in order to skip to specific graveyards that are closer nodes to the target capital.

<div className="tsp" id="fig238" caption="A Salesman's wisp being catapulted across the spiritworld, in order to cross the Barrens."></div>

Above, we can see Salesmanxii's chain of deaths to cross the Barrens, on the way to Thunder Bluff. Even though this recording is from my best run, it still feels very suboptimal. The best path here should involve 1-2 deaths instead of 5 (which cause repeat work), and I suspect a human speedrunner could optimize this.

### Dying on Purpose

Unfortunately, there isn't something like a `/die` command, so our world model needs to keep track of where it's possible to die, in order to connect up these "instant graveyard teleports":

- Fatigue in deep water takes 72 s (42% of the world).
- Drowning where water is >= 2.5 yd deep takes 73 s (8%).
- A hostile monster within reach takes ~3 s (14%).
- Falls of 69 yd or more are instant (approx. 0.7%).
- And the final 35% of the world has no quick way to die at all.

Most of my runs made use of the famous skip to avoid the long Wetlands and Loch Modan run between Menethil Harbor and Ironforge: by swimming down the coast and drowning in a strip of Dun Morogh. As seen below:

<div className="tsp" id="fig235" caption="The famous death skip from Menethil Harbor to Ironforge."></div>

The strength of this skip moved Ironforge and Stormwind to the end of the Alliance route (drown, Ironforge on foot, and then Deeprun Tram to Stormwind) and saves ~20 min.

Another strong find by the planner was a fatigue skip from Theramore to Ratchet. The boat from Menethil lands at Theramore (which isn't where we want to be). The planner's early ideas were to run or swim along the coast to Ratchet but the level 37 Mirefin Muckdwellers proved too deadly in practice. The next best path was swimming out to sea for the fatigue skip:

<div className="tsp" id="fig247" caption="Fatigue warp from Theramore to Ratchet."></div>

## Capitals

Death is the only way to reach Orgrimmar as a level 1 (barring some exploit, please let me know) as Grunts kill you ~35 yd short of the zone line. But! Remember that a ghost can reclaim its corpse from anywhere within reclaim range.

So it takes two deaths to edge closer to the Orgrimmar zone line, followed by the final reclaim that discovers the zone (marking the capital as visited in the speedrun).

<div className="tsp" id="fig147" caption="How to visit Orgrimmar as a level 1 Alliance character."></div>

Also seen for real in this recording of Salesmanxii:

<div className="tsp" id="fig101" caption="Walking into Orgrimmar as a ghost and coming back to life inside the gate."></div>

In comparison to this, Stormwind is the easiest capital to visit as Alliance with three different ways to enter (corner of the sea, tram, and front gate).

<div className="tsp" id="fig246" caption="The three ways to enter Stormwind as Alliance."></div>

I suppose Thunder Bluff is also not that bad once you make it deep into Mulgore. As I mentioned earlier, the zone extends beyond the city proper and there's no need to ride the elevators.

<div className="tsp" id="fig98" caption="Rezing below Thunder Bluff after a mob death, followed by a last climb up to the city."></div>

The capital zone markers are a little inconsistent and I found this wasn't that well documented (I suppose why would they be, this is a fringe speedrun after all). For example, Ironforge doesn't exist on the terrain grid and so you have to enter the city model by crossing the entrance.

## The Planner

A tool-assisted speedrun (TAS) usually inputs frame-by-frame controller inputs to a game. This works very well for deterministic games like Mario or even deterministic-ish games like Half Life 2 or Portal. However, WoW is quite far from being deterministic. While large parts of the world can be simulated and predicted, it quickly becomes unviable for a pure TAS speedrun (e.g. monster patrol routes, the boat time table, and death RNG).

So when I talk about a "full run", where a character is created and driven entirely by a bot, it's not following a linear step-by-step plan. Instead, it follows a policy which is encoded in a table that's worked out ahead of time. This allows the bot to read the current state and look up which leg to run next.

<div className="tsp" id="fig184" caption="The route depends on the current state and responds to unexpected events."></div>

In the planning stage, many parallel bots repeatedly attempt different legs from the map model to generate the cost of each leg (full runs also help collect this leg-cost data).

A leg here means "from Faol's Rest graveyard to Undercity's sewer outflow" or "from Ratchet, die your way north to Camp Taurajo". The practice daemon creates a level 1 character and uses a Game Master (GM) command to teleport it to the start of a leg, and then the bot drives the character to the end of the leg, logging data as it goes. On my M1 Pro, I ran ~16 bots at the same time for ~650 practice runs and 15 full runs.

Each leg has a cost in seconds. This starts as an estimate from theory (distance ÷ speed, timetable waits) and then is replaced by measured times and success rates as practice data arrives. At the beginning, this practice loop was able to kill many ideas very cheaply like long walks down paths busy with deadly mobs.

To handle the fact that legs sometimes fail (leaving you roughly back where you started), the risk of failure is folded into an expected cost: *T + F × (1 − p) / p*, where *T* is leg time, *F* is the time that a failure wastes, and *p* the success rate. Which means every edge gets a fixed cost, allowing (old faithful) shortest-path search (Dijkstra) to produce the table the bot looks up.

The character state is part of the decision process at the end of every leg. The bot works out its situation by checking things like the nearest known place within 300 yd, capitals visited, hearthstone timer, and so forth, and then looks up the table in order to find the best next leg.

When a bot begins a full run, the order of travel is known, so a predicted time can be tracked during practice runs. But as the run progresses, the order is dynamic and can change (even re-ordering capital visits) based on unplanned events like random deaths.

<div className="tsp" id="fig122" caption="The initial order that the final runs started with, based on the collected leg data."></div>

Just to reiterate, the order of which capital cities was not decided by me (or any agent). Instead it was based on this real data collected by bots. The best order that it settled on was Darnassus, Undercity, Thunder Bluff, Orgrimmar, Ironforge, Stormwind.

Early versions of the planner had wildly swinging forecasts ranging from 70 minutes to 25 hours as practice continued to disprove untested assumptions. The final forecast for the chosen order was 2:56 / 3:07 / 3:28 (p10 / p50 / p90).

## The Bot

It was important to me that the client was played like a person with real-ish inputs so that the speedrun was representative of what a human could theoretically do.

Unfortunately, my dev machine is a Mac (rather than a Windows machine, with much better support for WoW clients). So it runs the client on a bit of a stack.

<div className="tsp" id="fig164"></div>

You may be wondering: why the real client though? It comes down to the fact that, in WoW the client _is_ the physics engine. Which came as a surprise to me, as I'm more used to things like the Source-engine where the server simulates the movement. But no, in WoW, the client runs gravity, collision, jumping, swimming, etc., and sends the server its resulting position.

To increase performance, the bridge implements Direct3D as no-ops, and Wine has a null display driver. Another win came from fixing the performance of the x87 instruction set under Rosetta with athei's x87sidecar (one client went from 68% of a core down to 11%).

For input, the controls were the movement keys and the client's internal mouse-look function. The more interactive stuff like hearthing, release/reclaim, and NPC talk were driven through the client's Lua API and a right click.

### The Bot Loop

To execute one leg of a plan, the bot needs a certain amount of dynamism, and needs to make decisions based on a handful of observations like position, facing, health, map, dead or ghost, along with every unit within 150 yd.

A route is a list of steps and you can think of each step as a small program which runs some behavior and then checks that it worked. Like `walk`:

```json
{
  "name": "Auberdine flight master -> Menethil pier",
  "type": "walk",
  "map": 1,
  "wps": [
    [ 6355.7, 544.5, 15.9 ],
    [ 6357.3, 543.5, 15.2 ],
    ...
  ]
}
```

Or `flight`:

```json
{
  "name": "flight Rut'theran -> Auberdine",
  "type": "flight",
  "map": 1,
  "fp": [ 8643.6, 841.0, 23.5 ],
  "npc": "Vesprystus",
  "dest_name": "Auberdine",
  "dest": [ 6341.4, 557.7 ],
  ...
}
```

To walk around like a human, the bot holds W and aims at a point that's slightly ahead on the path (with rotation speed capped) and avoids obstacles with navmesh raycasting. It "sees" the world as a great big navmesh, like a monster does:

<div className="tsp" id="fig178" caption="The server's navmesh (converted for the bot)."></div>

### Patching VMaNGOS For Correctness

As well as ensuring my bot had human-like behavior, I also did a few audits of the client <-> server behavior to ensure that it worked exactly like real vanilla WoW. The server I used (VMaNGOS) is known to be very close in behavior and I only found a few bugs that had to be fixed with local patches.

For example, VMaNGOS is too kind to swimmers and skips proximity aggro when the height difference is > 3 yd for any target. Which meant that during early practice my bot was able to swim over mobs (in effect, cheating!).

The patch to match vanilla (3D radius + line of sight) was small:

```diff
-    if (!m_creature->CanFly() && m_creature->GetDistanceZ(pWho) > CREATURE_Z_ATTACK_RANGE)
+    if (!m_creature->CanFly() && pWho->IsLevitating() && m_creature->GetDistanceZ(pWho) > CREATURE_Z_ATTACK_RANGE)
         return;   // CREATURE_Z_ATTACK_RANGE = 3 yd
```

Another patch fixed water wading. It turns out that VMaNGOS counts 0.1 yd of water as "in water" making you immune to wolves! And then the final patches fixed default graveyard behavior, and making sure that when you die on the boat you don't arrive alive (matching vanilla behavior).

## The Full Runs

Once there was enough of a table for a bot to follow, I usually had a full run in progress that I monitored using a kind of "debug view" of a world map. Very similar to some of the graphics in this post.

Overall, 15 Salesmen entered Azeroth (Salesmani to Salesmanxv) and 10 were able to visit all six capital cities (five kinda got stuck in a loop and I had to manually kill the runs).

The project took three days from the initial idea with full runs going for most of that. With the first run taking just over 6 hours.

<div className="tsp" id="fig17" caption="A roughly representative selection of full runs."></div>

I was happy with the final run of 2:51:18 and decided to call it there. My guess is that a very skilled and practiced human could do this speedrun in ~1:30:00. If true, I think the difference in time would be due to 1) not being limited by the navmesh, and 2) better mob avoidance decisions.

Below, is the top-down view of the final fastest run of 2:51:18. It should be noted that this run had a good bit of luck as the planner predicted a 3:07:30 time when it began!

<div className="tsp" id="fig248" caption="The six parts of the fastest run."></div>

The splits were:
- Darnassus 10:31
- Undercity 1:03:14
- Thunder Bluff 1:45:08
- Orgrimmar 2:34:29
- Ironforge 2:46:48
- Stormwind 2:51:18

With 34 deaths, 23 corpse reclaims, and 11 spirit resurrections. Each death cost (roughly) between 1-3 min, which hints at some of the time a skilled human could reduce this by.

In terms of the most dangerous areas overall (practice + full runs), it was easily the Barrens which I suppose comes as no surprise to anyone that's travelled that far at a low level.

## The Renderer

During this project, I had many headless WoW clients running but nothing drawn on my screen. The render views in this post were originally built for my personal use, to let me check any part of the run to help with debugging and understanding.

All the assets and animations etc. were scraped from the 1.12.1 client's archives. The loop to chase down correctness was pretty simple: draw it in the browser and compare it against the game. I didn't need it to be perfect though. A kind of lofi vibe was fine.

<div className="tsp" id="fig204"></div>

I wanted the UI to show a bit more than the pure client, like a real speedrun-style time split that you may have already spotted. As well as quest text that surfaces the current plan (loosely worded to match real WoW-style text). I also had the mob avoidance data shown in/under the minimap.

<div className="tsp" id="fig242" caption="The last stretch of snow before the Ironforge gate!"></div>

The camera isn't fixed and can be dragged around on desktop and mobile, and the terrain collision handling works very closely to the real behavior.

When I started writing this post and testing the render view on my phone, it ran terribly. Downloading 35.8 MB for the initial Darnassus crowd (the first WoW view in this post) and then 29 s for the first frame to appear!

The main performance improvements were things like: bone optimizations (117 -> 55 joints), baking all scenery textures into one compressed texture array, fog culling (which is very vanilla-esque) to be able to draw less, and merging "doodads" (internal name for world objects) into static scenery. Also rendering at a lower resolution with upscaling applied.

All of this was able to: shrink the downloaded assets by 12x, cut time to first frame by 7x, and lower draw calls per frame by 8x.

## Behind The Scenes

For this project I worked with a long-running Opus 5.5 session (medium reasoning) with Fable 5.2 (high reasoning) subagents for things like client <-> server behavior audits, render performance improvements, and adversarial reviews to keep the speedrun results honest.

While Opus 5.5 was really great at getting the practice runs set up and running, and early on was very useful in manually fixing bots that were stuck somewhere unexpected, I pushed for getting the agent out of the core loop so that the practice loop could run at full speed without the bottleneck of LLM think-time. Overall, the bots played 238 hours of WoW over a few days with ~65% of that spent on leg practice.

Each diagram or animation in this post went through ~20 iterations (and for each iteration, 1-5 min of dictation), and to nail down the renderer, I had a kind of sandbox built with lots of toggles so I could pick and choose what I felt was necessary to represent WoW here in your browser.

<div className="tsp" id="fig250" caption="Render sandbox for taste tweaking."></div>

I love looking for opportunities to inject my own taste in agent-driven projects. I also believe that [you have to be disagreeable to use AI well](https://www.seangoedecke.com/you-have-to-be-disagreeable-to-use-ai-well/) and push all my agents to deliver the exact experience I'm chasing. This is of course the classic reward of personal projects, you can chase perfection for its own sake!

The slowest part of any of my software adventures is the writing part. I'm quite a fast writer but there's so much detail to tell. I often write 7/8k words only to cut 50%. The time it takes to get the animations right is hard to track because I try to spread it out so I can keep coming to them fresh. I also nitpick over every color, label, and arrow. I want it all to feel intentional.

Ultimately, I'm having a lot of fun on these agent-driven projects and indulging in my "very specific" ideas. One strange thing about this project was that the title came first and then I had to retrofit a project around it. "The Travelling Salesman of Azeroth". I'm still in awe of it. It's perfect.

Also, I'm sure one of you will be able to beat my bot's time of 2:51:18!
