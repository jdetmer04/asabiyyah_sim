import type { SimConfig } from "./config";
import type { EventLog } from "./events";
import { growth, migration } from "./rules/population";
import { production } from "./rules/production";
import type { SimContext } from "./state";

/**
 * One tick = one year. Rules are separate modules (sim/rules/) called here in
 * a fixed order; adding a rule means adding a module and a slot below.
 * Polities are processed in id order and cells in index order.
 */
export function tick(ctx: SimContext, config: SimConfig, _log: EventLog): void {
  const year = ctx.state.year + 1;

  production(ctx, config); // 1. Production and surplus (Rule 1)
  growth(ctx, config); //     2. Population growth (Rule 2)
  migration(ctx, config); //  3. Migration via scratch buffer (Rule 2)
  // 4. Asabiyya update (Rule 5)                     — milestone 4
  if (year % config.fieldInterval === 0) {
    // 5. Recompute Power and cost-distance fields (Rule 3)        — milestone 3
    // 6. Allegiance, fission, polity formation (Rules 3–5)        — milestones 3–4
  }
  // 7. Events are emitted by the rules above via `_log`.

  ctx.state.year = year;
}
