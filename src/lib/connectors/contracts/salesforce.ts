import { DataSourceSetupContract } from './types';

export const salesforceContract: DataSourceSetupContract = {
  // ── Identity ─────────────────────────────────────────────
  id: 'salesforce',
  name: 'Salesforce',
  shortDescription: 'Connect to Salesforce CRM and Data Cloud for live reporting on your sales, service, and custom objects.',
  longDescription:
    'Salesforce is a cloud-based CRM platform. This connector uses the Salesforce REST API (SOQL) to query objects like Accounts, Contacts, Opportunities, Cases, and custom objects. It also supports Data Cloud (DMO) objects via virtual joins. All data is fetched live — nothing is stored in this platform.',
  icon: '☁️',
  category: 'crm',
  vendor: 'Salesforce, Inc.',
  documentationUrl: 'https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/',

  // ── Stakeholders ─────────────────────────────────────────
  stakeholders: [
    {
      role: 'Salesforce Administrator',
      responsibility: 'Create a Connected App (or External Client App), generate API credentials, and configure OAuth scopes.',
      urgency: 'required',
    },
    {
      role: 'IT Security / Compliance',
      responsibility: 'Approve API access for a read-only integration and review OAuth scopes.',
      urgency: 'recommended',
    },
    {
      role: 'Salesforce Data Cloud Admin',
      responsibility: 'If using Data Cloud objects (__dlm), ensure the API user has CDP API scope and Data Cloud permissions.',
      urgency: 'recommended',
    },
  ],

  // ── Authentication ───────────────────────────────────────
  authentication: {
    methods: [
      {
        id: 'token',
        name: 'Access Token + Refresh Token',
        description: 'Use an OAuth access token and refresh token for automatic session renewal. Recommended for production.',
        recommended: true,
        fields: [
          {
            key: 'instanceUrl',
            label: 'Instance URL',
            type: 'text',
            required: true,
            placeholder: 'https://yourorg.my.salesforce.com',
            helpText: 'Your Salesforce org URL. For sandboxes, use the sandbox-specific URL (e.g., https://yourorg--sandbox.sandbox.my.salesforce.com).',
            validationRegex: '^https://.+\\.salesforce\\.com$',
            validationMessage: 'Must be a valid Salesforce URL starting with https://',
          },
          {
            key: 'accessToken',
            label: 'Access Token',
            type: 'password',
            required: true,
            placeholder: '00D...',
            helpText: 'The OAuth access token. This will be auto-refreshed when it expires if a refresh token is provided.',
          },
          {
            key: 'refreshToken',
            label: 'Refresh Token',
            type: 'password',
            required: false,
            placeholder: '5Aep...',
            helpText: 'Enables automatic token refresh. Obtain via OAuth Authorization Code flow or Salesforce CLI. Set "Refresh token is valid until revoked" in Connected App settings.',
          },
          {
            key: 'clientId',
            label: 'Consumer Key (Client ID)',
            type: 'password',
            required: false,
            helpText: 'Required for auto-refresh. Found in your Connected App / External Client App settings. Can also be set via SALESFORCE_CLIENT_ID environment variable.',
            envVar: 'SALESFORCE_CLIENT_ID',
          },
          {
            key: 'clientSecret',
            label: 'Consumer Secret (Client Secret)',
            type: 'password',
            required: false,
            helpText: 'Required for auto-refresh. Found in your Connected App / External Client App settings. Can also be set via SALESFORCE_CLIENT_SECRET environment variable.',
            envVar: 'SALESFORCE_CLIENT_SECRET',
          },
        ],
      },
      {
        id: 'token_only',
        name: 'Access Token Only',
        description: 'Use a single access token. Simpler but requires manual renewal when the token expires.',
        fields: [
          {
            key: 'instanceUrl',
            label: 'Instance URL',
            type: 'text',
            required: true,
            placeholder: 'https://yourorg.my.salesforce.com',
            helpText: 'Your Salesforce org URL.',
          },
          {
            key: 'accessToken',
            label: 'Access Token',
            type: 'password',
            required: true,
            placeholder: '00D...',
            helpText: 'Obtain from Salesforce CLI: sf org display --target-org <alias> --verbose',
          },
        ],
      },
    ],
  },

  // ── Permissions ──────────────────────────────────────────
  permissions: [
    {
      name: 'API Enabled',
      description: 'The integration user\'s profile must have "API Enabled" permission.',
      required: true,
      audience: 'Salesforce Administrator',
    },
    {
      name: 'Read Access to Objects',
      description: 'The user must have read access (via Profile or Permission Set) to all objects you want to report on (Accounts, Contacts, Opportunities, Cases, custom objects).',
      required: true,
      audience: 'Salesforce Administrator',
    },
    {
      name: 'Field-Level Security',
      description: 'Ensure the integration user can read all fields needed for reports. Restricted fields will silently return null.',
      required: true,
      audience: 'Salesforce Administrator',
    },
    {
      name: 'Connected App / External Client App',
      description: 'A Connected App (or External Client App) must be created with the "api" and "refresh_token" OAuth scopes.',
      required: true,
      grantCommand: 'Setup → App Manager → New Connected App → Enable OAuth Settings → Scopes: api, refresh_token',
      audience: 'Salesforce Administrator',
    },
    {
      name: 'Data Cloud (CDP) API Scope',
      description: 'If reporting on Data Cloud objects (__dlm), add the "cdp_api" scope to the Connected App.',
      required: false,
      audience: 'Salesforce Data Cloud Admin',
    },
  ],

  // ── Validation ───────────────────────────────────────────
  validationTests: [
    {
      id: 'sf-connection',
      name: 'Connection Test',
      description: 'Verify the access token and instance URL are valid.',
      type: 'connection',
      expectedBehavior: 'Returns organization information.',
      failureMessage: 'Unable to connect to Salesforce.',
      suggestedFix: 'Check that the Instance URL is correct and the Access Token is valid. Run: sf org display --target-org <alias>',
    },
    {
      id: 'sf-soql',
      name: 'SOQL Query Test',
      description: 'Execute a simple read-only query to verify API access.',
      type: 'permission',
      query: 'SELECT Id, Name FROM Account LIMIT 1',
      expectedBehavior: 'Returns one Account record.',
      failureMessage: 'Cannot execute SOQL queries.',
      suggestedFix: 'Ensure the API user has "API Enabled" permission and read access to the Account object.',
    },
    {
      id: 'sf-metadata',
      name: 'Metadata Discovery Test',
      description: 'Verify the user can describe objects and discover fields.',
      type: 'permission',
      expectedBehavior: 'Returns list of available objects.',
      failureMessage: 'Cannot discover Salesforce metadata.',
      suggestedFix: 'The user profile may be missing "View Setup and Configuration" permission.',
    },
  ],

  // ── Setup Steps ──────────────────────────────────────────
  setupSteps: [
    {
      step: 1,
      title: 'Identify Your Salesforce Org Type',
      description: 'Determine if you are connecting to a Production org, Sandbox, or Developer org. This affects the login URL and credentials.',
      audience: 'You (BI Admin)',
      estimatedTime: '1 minute',
      actions: [
        'Check with your Salesforce Admin which org you want to connect.',
        'Production orgs use: https://login.salesforce.com',
        'Sandboxes use: https://test.salesforce.com or your sandbox-specific URL.',
      ],
    },
    {
      step: 2,
      title: 'Request a Connected App from Your Salesforce Admin',
      description: 'A Connected App is needed for secure API access. Send the request template below to your Salesforce Admin.',
      audience: 'Salesforce Administrator',
      estimatedTime: '15-30 minutes',
      actions: [
        'Go to Salesforce Setup → App Manager → New Connected App.',
        'Enable OAuth Settings.',
        'Set Callback URL to: http://localhost:3000/api/auth/callback (or your production URL).',
        'Select scopes: "api", "refresh_token", and optionally "cdp_api" for Data Cloud.',
        'Enable "Refresh token is valid until revoked" under Token Policy.',
        'Note the Consumer Key and Consumer Secret.',
      ],
      copyPasteTemplate: `Hi [Salesforce Admin Name],

We are setting up a BI Reporting Platform that needs read-only API access to our Salesforce org.

Could you please:

1. Create a Connected App (or External Client App) with these OAuth scopes:
   - api (for SOQL queries)
   - refresh_token (for automatic session renewal)
   - cdp_api (only if we need Data Cloud / DMO objects)

2. Set the Callback URL to: [YOUR_CALLBACK_URL]

3. Under Token Policy, enable "Refresh token is valid until revoked"

4. Share the Consumer Key and Consumer Secret with me securely.

5. Ensure my integration user profile has:
   - "API Enabled" permission
   - Read access to the objects we need for reporting

This integration is READ-ONLY and will not modify any data.

Thank you!`,
      externalLink: 'https://help.salesforce.com/s/articleView?id=sf.connected_app_create.htm',
      externalLinkLabel: 'Salesforce Connected App Documentation',
    },
    {
      step: 3,
      title: 'Obtain Access Token and Refresh Token',
      description: 'Get your initial tokens using the Salesforce CLI or OAuth Authorization Code flow.',
      audience: 'You (BI Admin)',
      estimatedTime: '5-10 minutes',
      actions: [
        'Option A — Salesforce CLI:',
        '  1. Install Salesforce CLI: npm install -g @salesforce/cli',
        '  2. Authorize your org: sf org login web --alias my-org --instance-url https://yourorg.my.salesforce.com',
        '  3. Get tokens: sf org display --target-org my-org --verbose',
        '  4. Copy the "Access Token" and "Sfdx Auth Url" (contains refresh token).',
        '',
        'Option B — Manual OAuth Flow:',
        '  1. Open this URL in your browser (replace values):',
        '     https://login.salesforce.com/services/oauth2/authorize?client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_CALLBACK_URL&response_type=code',
        '  2. Authorize the app and copy the "code" from the redirect URL.',
        '  3. Exchange the code for tokens using curl (see documentation).',
      ],
    },
    {
      step: 4,
      title: 'Enter Credentials in the BI Platform',
      description: 'Enter your Salesforce credentials in the form below. The system will validate the connection automatically.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Enter your Salesforce Instance URL.',
        'Paste the Access Token.',
        'Paste the Refresh Token (recommended for auto-renewal).',
        'Optionally enter Client ID and Client Secret for auto-refresh.',
        'Click "Test Connection" to validate.',
        'Click "Save" to complete setup.',
      ],
    },
  ],

  // ── Capabilities ─────────────────────────────────────────
  capabilities: [
    { feature: 'Live Data Queries', supported: true, notes: 'All reports fetch data directly from Salesforce in real-time.' },
    { feature: 'SOQL Aggregation (GROUP BY, COUNT, SUM)', supported: true, notes: 'Pushed down to Salesforce when possible.' },
    { feature: 'Parent-Child Relationships', supported: true, notes: 'Supports parent lookups and child subqueries.' },
    { feature: 'Data Cloud (DMO) Objects', supported: true, notes: 'Via virtual joins — application-level merging.' },
    { feature: 'Cross-Object Reporting', supported: true, notes: 'Multi-level relationships defined in Report Types.' },
    { feature: 'Field-Level Security Respect', supported: true, notes: 'Only fields visible to the API user are returned.' },
    { feature: 'Bulk Data Export', supported: false, notes: 'Limited to 2,000 rows per query. Use Salesforce Data Loader for bulk exports.' },
    { feature: 'Real-Time Streaming', supported: false, notes: 'Not supported. Data is fetched on-demand.' },
    { feature: 'Write / Update Data', supported: false, notes: 'This platform is read-only by design.' },
  ],
  maxRowsPerQuery: 2000,
  supportsLiveQuery: true,

  // ── Risks & Limitations ──────────────────────────────────
  risks: [
    {
      category: 'api_limits',
      severity: 'high',
      title: 'Salesforce API Rate Limits',
      description: 'Salesforce enforces daily API call limits based on your edition. Enterprise Edition typically allows 100,000 calls/day.',
      mitigation: 'The platform caches metadata. Avoid running reports excessively. Monitor API usage in Salesforce Setup → System Overview.',
    },
    {
      category: 'performance',
      severity: 'medium',
      title: 'Large Object Queries',
      description: 'Querying objects with millions of records (e.g., Tasks, Events) can be slow and may time out.',
      mitigation: 'Always use filters to narrow results. Set row limits on reports. Consider indexing frequently queried fields in Salesforce.',
    },
    {
      category: 'security',
      severity: 'medium',
      title: 'Token Security',
      description: 'Access tokens and refresh tokens provide full API access as the authenticated user.',
      mitigation: 'Use a dedicated integration user with minimal permissions. Store tokens securely. Rotate tokens regularly.',
    },
    {
      category: 'data_volume',
      severity: 'medium',
      title: 'SOQL Character Limit',
      description: 'SOQL queries have a 100,000 character limit. Large IN clauses (e.g., for virtual joins) can exceed this.',
      mitigation: 'The platform automatically chunks large queries. For very large datasets, consider using Salesforce Reports or Data Cloud.',
    },
    {
      category: 'availability',
      severity: 'low',
      title: 'Salesforce Maintenance Windows',
      description: 'Salesforce has scheduled maintenance windows that may temporarily make the API unavailable.',
      mitigation: 'Check trust.salesforce.com for scheduled maintenance. Plan report runs outside maintenance windows.',
    },
  ],

  // ── Error Translations ───────────────────────────────────
  errorTranslations: [
    {
      pattern: 'INVALID_SESSION_ID',
      userMessage: 'Your Salesforce session has expired.',
      suggestedAction: 'The system will try to auto-refresh. If this persists, update your Access Token in Data Sources.',
      severity: 'warning',
    },
    {
      pattern: 'INVALID_TYPE',
      userMessage: 'The Salesforce object you\'re trying to query doesn\'t exist or isn\'t accessible.',
      suggestedAction: 'Check that the object API name is correct and that your user has read access to it.',
      contactRole: 'Salesforce Administrator',
      severity: 'error',
    },
    {
      pattern: 'MALFORMED_QUERY',
      userMessage: 'The report query has a syntax error.',
      suggestedAction: 'This usually means a field name is incorrect. Check field API names in the Report Type configuration.',
      severity: 'error',
    },
    {
      pattern: 'INSUFFICIENT_ACCESS',
      userMessage: 'Your Salesforce user doesn\'t have permission to access this data.',
      suggestedAction: 'Ask your Salesforce Admin to grant read access to the required objects and fields.',
      contactRole: 'Salesforce Administrator',
      severity: 'error',
    },
    {
      pattern: 'REQUEST_LIMIT_EXCEEDED',
      userMessage: 'You\'ve hit the Salesforce daily API limit.',
      suggestedAction: 'Wait until the limit resets (midnight in your org\'s timezone) or ask your Admin to increase the limit.',
      contactRole: 'Salesforce Administrator',
      severity: 'critical',
    },
    {
      pattern: 'QUERY_TIMEOUT',
      userMessage: 'The query took too long and Salesforce timed out.',
      suggestedAction: 'Add filters to narrow results, reduce the number of fields, or set a lower row limit.',
      severity: 'warning',
    },
    {
      pattern: 'expired access/refresh token',
      userMessage: 'Both your access token and refresh token have expired.',
      suggestedAction: 'You need to re-authenticate. Use Salesforce CLI: sf org login web --alias my-org',
      severity: 'critical',
    },
    {
      pattern: 'redirect_uri_mismatch',
      userMessage: 'The OAuth callback URL doesn\'t match what\'s configured in Salesforce.',
      suggestedAction: 'Ensure the Callback URL in your Connected App exactly matches the one used by this platform.',
      contactRole: 'Salesforce Administrator',
      severity: 'error',
    },
  ],

  // ── Internal Request Template ────────────────────────────
  internalRequestTemplate: `# Salesforce API Access Request for BI Platform

## What We Need
Read-only API access to Salesforce for our Business Intelligence reporting platform.

## Technical Requirements

### Connected App Configuration
- **OAuth Scopes**: \`api\`, \`refresh_token\`, \`cdp_api\` (if Data Cloud needed)
- **Callback URL**: \`[YOUR_PRODUCTION_URL]/api/auth/callback\`
- **Token Policy**: Refresh token valid until revoked
- **IP Relaxation**: Enforce IP restrictions (recommended)

### Integration User
- **Profile**: Minimum permissions — Read-Only access
- **API Enabled**: Yes
- **Objects**: [List the objects you need]
- **Fields**: All fields on the above objects (or specify restricted fields)

### Security Notes
- This integration is **READ-ONLY** — no data will be created, updated, or deleted
- Tokens will be stored encrypted in our platform database
- We recommend a dedicated integration user (not a personal account)

## Deliverables Needed
1. Consumer Key (Client ID)
2. Consumer Secret (Client Secret)
3. Confirmation that the integration user has the required permissions
4. Instance URL for the org

## Timeline
Please complete within [X business days].

## Contact
[Your Name] — [Your Email]
`,
};

