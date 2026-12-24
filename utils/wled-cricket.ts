import type { IMatch } from "@/utils/websocket-helpers";
import type { WledRequest } from "@/utils/wled-request";

import { GameMode } from "@/utils/game-modes";

/**
 * WLED's *Cricket / Tactics URL* (`wledFx.cricketPrefix`): WLED can't draw a
 * Cricket board by itself, so every update of a Cricket or Tactics game calls
 * a link of the user's with the board's state in it, and something of theirs
 * (scripts/wled.py is an example) turns that into colours.
 *
 * `<prefix>/cricket/<15>/…/<20>/<bull>`, `<prefix>/tactics/<10>/…/<bull>`:
 * a field is the thrower's marks on it (`0`, `1`, `2`), `o` when it is open
 * for the thrower, `c` when every player has closed it.
 *
 * Pure, with no extension APIs: the settings build their test link with it too.
 */

export type CricketGame = "cricket" | "tactics";

/** A field's state in the link. */
export type CricketFieldState = "0" | "1" | "2" | "o" | "c";

/** The effects sent one after another before the board's state, on every update of such a game. */
export const CRICKET_DART_TRIGGERS = [ "cricket_first_dart", "cricket_second_dart", "cricket_third_dart" ] as const;

/** What lights instead of `gameon` while a link is set. */
export const CRICKET_GAMEON = "cricket_gameon";

/** The prefix as it goes in front of the path: trimmed, without its trailing slashes. Empty sends nothing. */
export function cricketPrefix(prefix: string | undefined): string {
  return (prefix ?? "").trim().replace(/\/+$/, "");
}

/** The link for a board in `game` whose fields, lowest number first and the bull last, are in `states`. */
export function cricketBoardLink(prefix: string, game: CricketGame, states: readonly string[]): string {
  return [ prefix, game, ...states ].join("/");
}

/**
 * The state of each of the match's fields for the player up, lowest number
 * first and the bull (25) last, as the link carries them.
 */
export function cricketFieldStates(match: IMatch): CricketFieldState[] {
  const segments: Record<string, number[]> = match.state?.segments ?? {};
  return Object.keys(segments)
    .sort((a, b) => Number(a) - Number(b))
    .map((field) => {
      const marks = segments[field] ?? [];
      if (marks.length && marks.every(count => count >= 3)) return "c";
      const own = marks[match.player] ?? 0;
      return own >= 3 ? "o" : (`${Math.max(0, Math.min(2, own))}` as CricketFieldState);
    });
}

/**
 * The link for an update of `match`, or nothing: when no prefix is set, when
 * it is no Cricket game, or when the state has no fields yet. Tactics is a
 * Cricket match to the site, with `settings.gameMode` saying so.
 */
export function cricketBoardUrl(prefix: string | undefined, match: IMatch): string | undefined {
  const start = cricketPrefix(prefix);
  if (!start || match.variant !== GameMode.CRICKET) return undefined;
  const states = cricketFieldStates(match);
  if (!states.length) return undefined;
  const game: CricketGame = (match.settings as { gameMode?: string } | undefined)?.gameMode === "Tactics" ? "tactics" : "cricket";
  return cricketBoardLink(start, game, states);
}

/** The link as a request, sent as WLED's own effects are (utils/wled-send.ts), so that Safari sends an `http://` one from the background. */
export function cricketBoardRequest(url: string): WledRequest {
  return {
    url,
    init: { mode: "no-cors", method: "GET", cache: "no-cache", credentials: "omit" },
    key: `GET ${url}\n`,
  };
}
