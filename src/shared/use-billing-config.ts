import { getDefaultsFromConfigSchema, useConfig } from '@openmrs/esm-framework';
import { configSchema, type BillingConfig } from '../config-schema';

// Per-section merge so a deployment supplying one key (e.g.
// dashboardTabs.refundRequests) doesn't wipe sibling defaults
// (dashboardTabs.discountRequests). Non-object sections (strings like
// billingEpisodeMode) are replaced whole.
function mergeSection(defaultValue: unknown, deploymentValue: unknown): unknown {
  if (
    defaultValue &&
    deploymentValue &&
    typeof defaultValue === 'object' &&
    typeof deploymentValue === 'object' &&
    !Array.isArray(defaultValue) &&
    !Array.isArray(deploymentValue)
  ) {
    return { ...(defaultValue as object), ...(deploymentValue as object) };
  }
  return deploymentValue !== undefined ? deploymentValue : defaultValue;
}

/**
 * Deployment config layered over the schema defaults, so every config key is
 * always present (mocked environments often return a bare {}).
 */
export function useBillingConfig(): BillingConfig {
  const deploymentConfig = useConfig<BillingConfig>();
  const defaults = getDefaultsFromConfigSchema(configSchema);
  const merged = Object.fromEntries(
    Object.keys(defaults).map((key) => [key, mergeSection(defaults[key], deploymentConfig?.[key])]),
  );
  return merged as unknown as BillingConfig;
}
