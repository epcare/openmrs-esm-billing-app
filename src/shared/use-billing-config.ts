import { getDefaultsFromConfigSchema, useConfig } from '@openmrs/esm-framework';
import { configSchema, type BillingConfig } from '../config-schema';

/**
 * Deployment config layered over the schema defaults, so every config key is
 * always present (mocked environments often return a bare {}).
 */
export function useBillingConfig(): BillingConfig {
  const deploymentConfig = useConfig<BillingConfig>();
  return { ...getDefaultsFromConfigSchema(configSchema), ...deploymentConfig };
}
