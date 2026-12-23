/**
 * Typed sim events. `center` on absorbed/died is the polity's last capital,
 * so every event has a place on the map. All events are emitted through one EventLog so the UI,
 * and later diplomacy, characters and an LLM chronicle, consume one stream.
 */
export type SimEvent =
  | { year: number; type: "founded"; polity: number; center: number }
  | { year: number; type: "split"; polity: number; parent: number; cells: number[]; /** Not a revolt (governors.ts): the city was beaten by a state with no governor to spare, or its own governor made himself king */ cause?: "spared" | "governor" }
  | { year: number; type: "absorbed"; polity: number; by: number; center: number; /** A vassal taken over by its overlord without war */ annexed?: true }
  | { year: number; type: "died"; polity: number; center: number }
  | { year: number; type: "centerMoved"; polity: number; from: number; to: number }
  | { year: number; type: "sacked"; city: number; polity: number; from: number; center: number; lost: number }
  /** A town nobody rules outgrew its institutions (towns.ts): `left` people founded a daughter town at cell `daughter`, or went back to farming (-1) */
  | { year: number; type: "townSplit"; /** 0: nobody rules it */ polity: 0; city: number; center: number; daughter: number; left: number }
  /** Vassals (vassals.ts): `polity` now pays `to` (before, `from`; 0 = it was free). `people`: its farmers; `foreign`: cultural distance, 0..1 */
  | { year: number; type: "submitted"; polity: number; to: number; from: number; center: number; people: number; foreign: number }
  /** It broke free of `from`, or `from` fell or submitted to another; a vassal since `since` */
  | { year: number; type: "freed"; polity: number; from: number; center: number; cause: "broke" | "fell"; people: number; since: number; foreign: number; /** Its overlord had come to the throne within the last few years */ heir?: true }
  /** Herders took cells of `parent` (all of it if `whole`) and founded `polity` there (pastoralists-design.md, 6.3) */
  | { year: number; type: "takeover"; polity: number; parent: number; center: number; cells: number; whole: boolean };

export class EventLog {
  readonly events: SimEvent[] = [];

  emit(event: SimEvent): void {
    this.events.push(event);
  }

  /** Drop events after `year` (used when restoring a snapshot). */
  truncateAfter(year: number): void {
    let k = this.events.length;
    while (k > 0 && this.events[k - 1].year > year) k--;
    this.events.length = k;
  }
}
