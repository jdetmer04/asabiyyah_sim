/**
 * Typed sim events. `center` on absorbed/died is the polity's last capital,
 * so every event has a place on the map. All events are emitted through one EventLog so the UI,
 * and later diplomacy, characters and an LLM chronicle, consume one stream.
 */
export type SimEvent =
  | { year: number; type: "founded"; polity: number; center: number }
  | { year: number; type: "split"; polity: number; parent: number; cells: number[] }
  | { year: number; type: "absorbed"; polity: number; by: number; center: number }
  | { year: number; type: "died"; polity: number; center: number }
  | { year: number; type: "centerMoved"; polity: number; from: number; to: number }
  | { year: number; type: "sacked"; city: number; polity: number; from: number; center: number; lost: number }
  /** Herders took cells of `parent` (all of it if `whole`) and founded `polity` there (pastoralists-design.md, 6.3) */
  | { year: number; type: "takeover"; polity: number; parent: number; center: number; cells: number; whole: boolean };

export type SimEventType = SimEvent["type"];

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
