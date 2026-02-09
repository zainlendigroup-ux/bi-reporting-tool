// ════════════════════════════════════════════════════════════════
// Data Source Contract Registry
//
// Single import point for all setup contracts.
// To add a new datasource: create a contract file and register here.
// The Admin Copilot UI automatically discovers all registered contracts.
// ════════════════════════════════════════════════════════════════

import { DataSourceSetupContract } from './types';
import { salesforceContract } from './salesforce';
import { snowflakeContract } from './snowflake';
import { bigqueryContract } from './bigquery';
import { postgresContract } from './postgres';
import { redshiftContract } from './redshift';

// ── Master registry ──────────────────────────────────────────
const contracts: DataSourceSetupContract[] = [
  salesforceContract,
  snowflakeContract,
  bigqueryContract,
  postgresContract,
  redshiftContract,
];

// ── Public API ───────────────────────────────────────────────

/** Get all registered data source contracts */
export function getAllContracts(): DataSourceSetupContract[] {
  return contracts;
}

/** Get a single contract by datasource ID */
export function getContract(id: string): DataSourceSetupContract | undefined {
  return contracts.find(c => c.id === id);
}

/** Get contracts by category */
export function getContractsByCategory(category: string): DataSourceSetupContract[] {
  return contracts.filter(c => c.category === category);
}

/** Translate an error message using the contract's error translations */
export function translateError(
  contractId: string,
  errorMessage: string
): { userMessage: string; suggestedAction: string; contactRole?: string; severity: string } | null {
  const contract = getContract(contractId);
  if (!contract) return null;

  for (const translation of contract.errorTranslations) {
    if (new RegExp(translation.pattern, 'i').test(errorMessage)) {
      return {
        userMessage: translation.userMessage,
        suggestedAction: translation.suggestedAction,
        contactRole: translation.contactRole,
        severity: translation.severity,
      };
    }
  }

  return null;
}

// Re-export types
export type { DataSourceSetupContract } from './types';
export type {
  Stakeholder,
  AuthField,
  AuthenticationSpec,
  PermissionSpec,
  ValidationTest,
  SetupStep,
  RiskItem,
  ReportingCapability,
  ErrorTranslation,
} from './types';

