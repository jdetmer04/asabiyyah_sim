import type { SimConfig } from "./config";
import type { EventLog } from "./events";
import { allegiance } from "./rules/allegiance";
import { growth, migration } from "./rules/population";
import { computePower, founding, projectFields } from "./rules/power";
import { production } from "./rules/production";
import type { SimContext } from "./state";

/**
 * One tick = one year. Rules are separate modules (sim/rules/) called here in
 * a fixed order; adding a rule means adding a module and a slot below.
 * Polities are processed in id order and cells in index order.
 */
export function tick(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const year = ctx.state.year + 1;

  production(ctx, config); // 1. Production and surplus (Rule 1)
  growth(ctx, config); //     2. Population growth (Rule 2)
  migration(ctx, config); //  3. Migration via scratch buffer (Rule 2)
  // 4. Asabiyya update (Rule 5)                     — milestone 4
  ctx.state.year = year;
  if (year % config.fieldInterval === 0) {
    computePower(ctx, config); //  5. Power (Rule 3) ...
    projectFields(ctx, config); //    ... and cost-distance fields (Rule 3)
    allegiance(ctx, config, log); // 6. Allegiance (Rule 4), then
    //                                  fission (Rule 5)          — milestone 4
    founding(ctx, config, log); //      polity formation (Rule 3)
  }
  // 7. Events are emitted by the rules above via `log`.
}
