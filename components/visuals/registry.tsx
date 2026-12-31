// Interactive visuals embedded in posts via `<div class="<family>" id="<id>">`.
//
// Each family is loaded with next/dynamic so a post only downloads the code for
// the visuals it actually uses. Pages are still server-rendered with the visual
// in place (dynamic() defaults to ssr: true), so the HTML is unchanged.
import React from "react";
import dynamic from "next/dynamic";

export type VisualProps = {
  id: string;
  caption?: string;
  text?: string;
  canvas?: unknown;
  withOptimizations?: unknown;
};

type Family = {
  // When set, only these ids render the visual. Unknown ids fall back to a plain <div>.
  ids?: string[];
  Component: React.ComponentType<VisualProps>;
};

function pick<T extends Record<string, React.ComponentType>>(components: T) {
  return function Picked({ id }: VisualProps) {
    const Component = components[id];
    return <Component />;
  };
}

export const VISUALS: Record<string, Family> = {
  mazes: {
    ids: ["randomDFS", "introMaze", "aldousBroder", "wilsonsAlgorithm", "treeDiameter"],
    Component: dynamic(() =>
      import("./mazes/components").then((m) =>
        pick({
          randomDFS: m.RandomDFS,
          introMaze: m.IntroMaze,
          aldousBroder: m.AldousBroder,
          wilsonsAlgorithm: m.WilsonsAlgorithm,
          treeDiameter: m.TreeDiameter,
        }),
      ),
    ),
  },
  icepath: {
    ids: ["fibonacci", "helloWorld", "ladder"],
    Component: dynamic(() =>
      import("./icepath/components").then((m) =>
        pick({ fibonacci: m.Fibonacci, helloWorld: m.HelloWorld, ladder: m.Ladder }),
      ),
    ),
  },
  bitboards: {
    ids: ["whitePawnAttacks", "knightAttack"],
    Component: dynamic(() =>
      import("./bitboards/components").then((m) =>
        pick({ whitePawnAttacks: m.WhitePawnAttacks, knightAttack: m.KnightAttack }),
      ),
    ),
  },
  forth: {
    ids: ["tokenizer", "compiler", "vm"],
    Component: dynamic(() =>
      import("./forth/components").then((m) =>
        pick({ tokenizer: m.Tokenizer, compiler: m.Compiler, vm: m.VM }),
      ),
    ),
  },
  pips: {
    ids: ["easy", "medium", "hard"],
    Component: dynamic(() =>
      import("./pips/components").then((m) => {
        const solvers = {
          easy: m.Easy16thOct25Solver,
          medium: m.Medium14thOct25Solver,
          hard: m.Hard16thOct25Solver,
        };
        return function Pips({ id, text, canvas, withOptimizations }: VisualProps) {
          const Solver = solvers[id as keyof typeof solvers];
          // Passed through as-is from the markdown attributes (strings), matching
          // how these props have always been handed to the solvers.
          return (
            <Solver showCanvas={canvas as boolean} withOptimizations={withOptimizations as boolean}>
              {text ? <p>{text}</p> : null}
            </Solver>
          );
        };
      }),
    ),
  },
  sokoban: {
    Component: dynamic(() => import("./sokoban/components").then((m) => m.SokobanVisual)),
  },
  surf: {
    Component: dynamic(() => import("./surf/components").then((m) => m.SurfVisual)),
  },
  chess: {
    Component: dynamic(() => import("./chess/components").then((m) => m.ChessVisual)),
  },
  tsp: {
    Component: dynamic(() => import("./tsp/components").then((m) => m.TspVisual)),
  },
  astigmo: {
    Component: dynamic(() => import("./astigmo/components").then((m) => m.AstigmoVisual)),
  },
  agc: {
    Component: dynamic(() => import("./agc/components").then((m) => m.AgcVisual)),
  },
  lichess: {
    Component: dynamic(() => import("./lichess/components").then((m) => m.LichessVisual)),
  },
};

export function renderVisual(props: Record<string, unknown>): React.ReactElement | null {
  const className = typeof props.className === "string" ? props.className : undefined;
  const id = typeof props.id === "string" ? props.id : undefined;
  const family = className ? VISUALS[className] : undefined;
  if (!family || id === undefined || (family.ids && !family.ids.includes(id))) {
    return null;
  }
  const { Component } = family;
  return (
    <Component
      key={id}
      id={id}
      caption={typeof props.caption === "string" ? props.caption : undefined}
      text={typeof props.text === "string" ? props.text : undefined}
      canvas={props.canvas}
      withOptimizations={props.withOptimizations}
    />
  );
}
