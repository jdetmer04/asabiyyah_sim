import { canals } from "./rules/canals";
import type { SimConfig } from "./config";
import type { EventLog } from "./events";
import { allegiance, settlePolities } from "./rules/allegiance";
import { asabiyya } from "./rules/asabiyya";
import { climate } from "./rules/climate";
import { cities } from "./rules/cities";
import { updateInsecurity } from "./rules/walls";
import { culture } from "./rules/culture";
import { fission } from "./rules/fission";
import { herders, raidHarvest, raidShares, switching, takeovers } from "./rules/herders";
import { growth, migration } from "./rules/population";
import { computePower, founding, projectFields } from "./rules/power";
import { overstretched } from "./rules/governors";
import { production } from "./rules/production";
import { settleVassals, vassals } from "./rules/vassals";
import { warLosses } from "./rules/war";
import { TRADE_YEARS } from "./constants";
import { addEarnings, collectTolls } from "./rules/trade";
import type { SimContext } from "./state";

/**
 * One tick = one year. Rules are separate modules (sim/rules/) called here in
 * a fixed order; adding a rule means adding a module and a slot below.
 * Polities are processed in id order and cells in index order.
 */
export function tick(ctx: SimContext, config: SimConfig, log: EventLog): void {
  const year = ctx.state.year + 1;

  if (config.harvests) climate(ctx, config); // 0. This year's weather and harvests (read by production)
  production(ctx, config); // 1. Production and surplus (Rule 1)
  if (config.pastoralists && config.raids) raidHarvest(ctx, config); // ... less what raiders take
  if (config.harvests) averageSurplus(ctx, config); // ... and its moving average, which the field pass reads
  growth(ctx, config); //     2. Population growth (Rule 2)
  migration(ctx, config); //  3. Migration via scratch buffer (Rule 2)
  if (config.pastoralists) herders(ctx, config); // ... and herders' growth and migration
  if (config.pastoralists && config.switching) switching(ctx, config); // ... and switching between farming and herding
  if (config.rule5) asabiyya(ctx, config); // 4. Asabiyya update (Rule 5)
  ctx.state.year = year;
  if (year % config.fieldInterval === 0) {
    if (config.harvests) ctx.state.S.set(ctx.state.surplusMean!); // the field pass reads the average surplus
    if (config.tolls && config.cities) addEarnings(ctx); //  ... and what trade earns
    computePower(ctx); //  5. Power (Rule 3) ...
    vassals(ctx, config, log); //    ... levies, submissions, defections and annexations
    projectFields(ctx, config); //    ... and cost-distance fields (Rule 3)
    const takenBy = allegiance(ctx, config, log); // 6. Allegiance (Rule 4),
    if (config.rule5) fission(ctx, config, log); // fission (Rule 5),
    if (config.pastoralists && config.takeovers) takeovers(ctx, config, log); // outsider takeovers,
    settlePolities(ctx, config, log, takenBy); // deaths and center moves,
    overstretched(ctx, config, log); //            cities nobody can govern get kings,
    settleVassals(ctx, config, log); //            vassals of the dead and of new vassals freed,
    if (config.warCost) warLosses(ctx, config); //  war losses in conquerors' heartlands
    founding(ctx, config, log); //                polity formation (Rule 3)
    if (config.pastoralists && config.raids) raidShares(ctx, config); //   raids on farmland next to herders
    if ((config.cities && config.walls) || config.devastation) updateInsecurity(ctx, config);
    if (config.canals) canals(ctx, config); //   canals built or lost (Rule 1's irrigation stock)
    if (config.cities) cities(ctx, config, log); //     cities: capitals, tribute, urban people, walls
    if (config.tolls && config.cities && year % TRADE_YEARS === 0) collectTolls(ctx, config); // tolls and mines' earnings from here on
    if (config.culture) culture(ctx, config); // 7. Culture: contact, drift, assimilation
  }
  // 8. Events are emitted by the rules above via `log`.
}

/**
 * With harvests: a moving average of each cell's surplus over ~surplusMemory
 * years, which the field pass reads instead of this year's (power, tribute,
 * founding, fission). Surplus is the thin margin above subsistence (about a
 * fifth of output), so a harvest 15% short cuts it by three quarters; a
 * state's power rests on stores and loyalty built up over years, not on one
 * season's margin. A 5-year mean (as first designed) tripled polity births
 * and halved stasis; ~30 years (a generation) keeps stasis near today's
 * (docs/history/2026-10-21-phase2-step2-harvests.md). Production overwrites
 * S next year. Starts from the first year's surplus.
 */
function averageSurplus(ctx: SimContext, config: SimConfig): void {
  const { S } = ctx.state;
  const avg = ctx.state.surplusMean;
  if (!avg || avg.length !== S.length) {
    ctx.state.surplusMean = S.slice();
    return;
  }
  const a = 1 / Math.max(1, config.surplusMemory);
  for (let i = 0; i < S.length; i++) avg[i] += (S[i] - avg[i]) * a;
}

