import type { SimConfig } from "../config";

/**
 * Nucleation (step 5, `nucleation`, docs/cities-design.md): a share
 * nucleationMax x min(1, I / nucleationInsecurity) of the farmers within
 * commuteKm of a city live in it, I being the mean insecurity of its
 * catchment now. Farmers move in when war is near and drift out when peace
 * returns, even if old walls still stand. They still farm (and count in P),
 * but they make the city big: the hypothesis that insecurity drives
 * urbanization (contested Sumer vs secure Egypt).
 *
 * tribute.ts counts the farmers within a commute of each destination; this
 * gives the share of them that live in town.
 */
export function nucleationShare(config: SimConfig, insecurity: number): number {
  return config.nucleationMax * Math.min(1, insecurity / config.nucleationInsecurity);
}
