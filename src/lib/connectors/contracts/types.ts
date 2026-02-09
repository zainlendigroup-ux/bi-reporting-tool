// ════════════════════════════════════════════════════════════════
// Universal Data Source Setup Contract
//
// Every connector exposes this contract so the Admin Copilot can
// guide any non-technical admin through setup — without hardcoding
// datasource-specific logic in the UI.
// ════════════════════════════════════════════════════════════════

// ── Stakeholder who needs to be involved ─────────────────────
export interface Stakeholder {
  role: string;            // e.g. "Salesforce Administrator"
  responsibility: string;  // What they need to do
  urgency: 'required' | 'recommended';
}

// ── Authentication field ─────────────────────────────────────
export interface AuthField {
  key: string;              // Config key, e.g. "accessToken"
  label: string;            // Human-readable, e.g. "Access Token"
  type: 'text' | 'password' | 'textarea' | 'select' | 'file' | 'toggle';
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ value: string; label: string }>;
  envVar?: string;          // Optional environment variable fallback
  group?: string;           // Group name for conditional display
  showWhen?: { field: string; value: string }; // Conditional visibility
  validationRegex?: string;
  validationMessage?: string;
}

// ── Authentication method ────────────────────────────────────
export interface AuthenticationSpec {
  methods: Array<{
    id: string;
    name: string;
    description: string;
    recommended?: boolean;
    fields: AuthField[];
  }>;
}

// ── Permission requirement ───────────────────────────────────
export interface PermissionSpec {
  name: string;
  description: string;
  required: boolean;
  grantCommand?: string;    // SQL / CLI command to grant
  verifyCommand?: string;   // SQL / CLI command to verify
  audience: string;         // Who grants this (role name)
}

// ── Validation test ──────────────────────────────────────────
export interface ValidationTest {
  id: string;
  name: string;
  description: string;
  type: 'connection' | 'permission' | 'performance';
  query?: string;           // SQL or API call for validation
  expectedBehavior: string;
  failureMessage: string;
  suggestedFix: string;
}

// ── Setup step ───────────────────────────────────────────────
export interface SetupStep {
  step: number;
  title: string;
  description: string;
  audience: string;         // Who performs this step (role)
  estimatedTime?: string;   // e.g. "5 minutes"
  actions: string[];        // Ordered list of actions
  copyPasteTemplate?: string; // Ready-to-send message template
  warningNote?: string;
  externalLink?: string;
  externalLinkLabel?: string;
}

// ── Risk / limitation ────────────────────────────────────────
export interface RiskItem {
  category: 'performance' | 'security' | 'data_volume' | 'api_limits' | 'cost' | 'availability';
  severity: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  mitigation?: string;
}

// ── Reporting capability ─────────────────────────────────────
export interface ReportingCapability {
  feature: string;
  supported: boolean;
  notes?: string;
}

// ── Error translation ────────────────────────────────────────
export interface ErrorTranslation {
  pattern: string;          // Regex pattern to match error messages
  userMessage: string;      // Plain-English explanation
  suggestedAction: string;  // What the admin should do
  contactRole?: string;     // Who to contact
  severity: 'info' | 'warning' | 'error' | 'critical';
}

// ════════════════════════════════════════════════════════════════
// MASTER CONTRACT
// ════════════════════════════════════════════════════════════════
export interface DataSourceSetupContract {
  // ── Identity ───────────────────────────────────────────────
  id: string;
  name: string;
  shortDescription: string;
  longDescription: string;
  icon: string;             // Emoji or icon key
  category: 'crm' | 'warehouse' | 'database' | 'lake' | 'api';
  vendor: string;
  documentationUrl: string;

  // ── Stakeholders ───────────────────────────────────────────
  stakeholders: Stakeholder[];

  // ── Authentication ─────────────────────────────────────────
  authentication: AuthenticationSpec;

  // ── Permissions ────────────────────────────────────────────
  permissions: PermissionSpec[];

  // ── Validation ─────────────────────────────────────────────
  validationTests: ValidationTest[];

  // ── Setup steps ────────────────────────────────────────────
  setupSteps: SetupStep[];

  // ── Capabilities ───────────────────────────────────────────
  capabilities: ReportingCapability[];
  maxRowsPerQuery: number;
  supportsLiveQuery: boolean;

  // ── Risks & limitations ────────────────────────────────────
  risks: RiskItem[];

  // ── Error translations ─────────────────────────────────────
  errorTranslations: ErrorTranslation[];

  // ── Internal request template ──────────────────────────────
  internalRequestTemplate: string; // Markdown template for requesting access
}

