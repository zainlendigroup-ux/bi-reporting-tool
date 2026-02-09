import { DataSourceSetupContract } from './types';

export const snowflakeContract: DataSourceSetupContract = {
  // ── Identity ─────────────────────────────────────────────
  id: 'snowflake',
  name: 'Snowflake',
  shortDescription: 'Connect to Snowflake Data Cloud for high-performance analytics on structured and semi-structured data.',
  longDescription:
    'Snowflake is a cloud-native data warehouse supporting structured and semi-structured data. This connector uses the Snowflake SQL API to execute read-only queries against your tables and views. It supports both username/password and key-pair authentication.',
  icon: '❄️',
  category: 'warehouse',
  vendor: 'Snowflake Inc.',
  documentationUrl: 'https://docs.snowflake.com/en/developer-guide/sql-api/index',

  // ── Stakeholders ─────────────────────────────────────────
  stakeholders: [
    {
      role: 'Snowflake Administrator',
      responsibility: 'Create a read-only service account, grant warehouse and database access, and configure network policies.',
      urgency: 'required',
    },
    {
      role: 'Data Engineering Lead',
      responsibility: 'Identify relevant schemas, tables, and views for reporting. Advise on query performance.',
      urgency: 'required',
    },
    {
      role: 'IT Security / Compliance',
      responsibility: 'Approve service account creation and review network access policies.',
      urgency: 'recommended',
    },
    {
      role: 'Finance / Cost Owner',
      responsibility: 'Approve warehouse size and auto-suspend settings (Snowflake charges per compute-second).',
      urgency: 'recommended',
    },
  ],

  // ── Authentication ───────────────────────────────────────
  authentication: {
    methods: [
      {
        id: 'password',
        name: 'Username & Password',
        description: 'Standard username/password authentication. Simpler to set up but less secure for production.',
        fields: [
          {
            key: 'account',
            label: 'Account Identifier',
            type: 'text',
            required: true,
            placeholder: 'xy12345.us-east-1',
            helpText: 'Your Snowflake account identifier. Found in your Snowflake URL: https://<account>.snowflakecomputing.com',
            validationRegex: '^[a-zA-Z0-9._-]+$',
            validationMessage: 'Account identifier should not include the .snowflakecomputing.com suffix.',
          },
          {
            key: 'username',
            label: 'Username',
            type: 'text',
            required: true,
            placeholder: 'BI_SERVICE_USER',
            helpText: 'The Snowflake username for the service account.',
          },
          {
            key: 'password',
            label: 'Password',
            type: 'password',
            required: true,
            helpText: 'The password for the service account.',
          },
          {
            key: 'warehouse',
            label: 'Warehouse',
            type: 'text',
            required: true,
            placeholder: 'BI_REPORTING_WH',
            helpText: 'The virtual warehouse to use for queries. Use a small, auto-suspending warehouse to minimize costs.',
          },
          {
            key: 'database',
            label: 'Database',
            type: 'text',
            required: true,
            placeholder: 'ANALYTICS_DB',
            helpText: 'The default database to query.',
          },
          {
            key: 'schema',
            label: 'Schema',
            type: 'text',
            required: false,
            placeholder: 'PUBLIC',
            helpText: 'The default schema. Leave blank to use all accessible schemas.',
          },
          {
            key: 'role',
            label: 'Role',
            type: 'text',
            required: false,
            placeholder: 'BI_READONLY_ROLE',
            helpText: 'The Snowflake role to use. Should have read-only permissions.',
          },
        ],
      },
      {
        id: 'keypair',
        name: 'Key-Pair Authentication',
        description: 'More secure authentication using RSA key pairs. Recommended for production environments.',
        recommended: true,
        fields: [
          {
            key: 'account',
            label: 'Account Identifier',
            type: 'text',
            required: true,
            placeholder: 'xy12345.us-east-1',
            helpText: 'Your Snowflake account identifier.',
          },
          {
            key: 'username',
            label: 'Username',
            type: 'text',
            required: true,
            placeholder: 'BI_SERVICE_USER',
          },
          {
            key: 'privateKey',
            label: 'Private Key (PEM)',
            type: 'textarea',
            required: true,
            placeholder: '-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----',
            helpText: 'The RSA private key in PEM format. Generate with: openssl genrsa 2048 | openssl pkcs8 -topk8 -inform PEM -out rsa_key.p8 -nocrypt',
          },
          {
            key: 'passphrase',
            label: 'Private Key Passphrase',
            type: 'password',
            required: false,
            helpText: 'If your private key is encrypted, enter the passphrase here.',
          },
          {
            key: 'warehouse',
            label: 'Warehouse',
            type: 'text',
            required: true,
            placeholder: 'BI_REPORTING_WH',
          },
          {
            key: 'database',
            label: 'Database',
            type: 'text',
            required: true,
            placeholder: 'ANALYTICS_DB',
          },
          {
            key: 'schema',
            label: 'Schema',
            type: 'text',
            required: false,
            placeholder: 'PUBLIC',
          },
          {
            key: 'role',
            label: 'Role',
            type: 'text',
            required: false,
            placeholder: 'BI_READONLY_ROLE',
          },
        ],
      },
    ],
  },

  // ── Permissions ──────────────────────────────────────────
  permissions: [
    {
      name: 'USAGE on Warehouse',
      description: 'The service account must have USAGE permission on the designated warehouse.',
      required: true,
      grantCommand: 'GRANT USAGE ON WAREHOUSE BI_REPORTING_WH TO ROLE BI_READONLY_ROLE;',
      verifyCommand: 'SHOW GRANTS TO ROLE BI_READONLY_ROLE;',
      audience: 'Snowflake Administrator',
    },
    {
      name: 'USAGE on Database',
      description: 'The service account must have USAGE permission on the target database.',
      required: true,
      grantCommand: 'GRANT USAGE ON DATABASE ANALYTICS_DB TO ROLE BI_READONLY_ROLE;',
      audience: 'Snowflake Administrator',
    },
    {
      name: 'USAGE on Schema(s)',
      description: 'The service account must have USAGE on the schemas containing the tables to report on.',
      required: true,
      grantCommand: 'GRANT USAGE ON ALL SCHEMAS IN DATABASE ANALYTICS_DB TO ROLE BI_READONLY_ROLE;',
      audience: 'Snowflake Administrator',
    },
    {
      name: 'SELECT on Tables/Views',
      description: 'Read access to the specific tables and views needed for reporting.',
      required: true,
      grantCommand: 'GRANT SELECT ON ALL TABLES IN SCHEMA ANALYTICS_DB.PUBLIC TO ROLE BI_READONLY_ROLE;\nGRANT SELECT ON ALL VIEWS IN SCHEMA ANALYTICS_DB.PUBLIC TO ROLE BI_READONLY_ROLE;',
      audience: 'Snowflake Administrator',
    },
    {
      name: 'Network Policy (IP Allowlist)',
      description: 'If Snowflake has network policies, the BI platform\'s IP must be allowed.',
      required: false,
      audience: 'Snowflake Administrator',
    },
  ],

  // ── Validation ───────────────────────────────────────────
  validationTests: [
    {
      id: 'sf-connection',
      name: 'Connection Test',
      description: 'Verify credentials and network connectivity.',
      type: 'connection',
      expectedBehavior: 'Successfully authenticates and returns session info.',
      failureMessage: 'Unable to connect to Snowflake.',
      suggestedFix: 'Verify Account Identifier, Username, and Password/Key. Check network policies.',
    },
    {
      id: 'sf-warehouse',
      name: 'Warehouse Access',
      description: 'Verify the user can use the specified warehouse.',
      type: 'permission',
      query: 'SELECT CURRENT_WAREHOUSE();',
      expectedBehavior: 'Returns the warehouse name.',
      failureMessage: 'Cannot use the specified warehouse.',
      suggestedFix: 'Ask your Snowflake Admin to grant USAGE on the warehouse to your role.',
    },
    {
      id: 'sf-query',
      name: 'Query Test',
      description: 'Execute a simple read query to verify data access.',
      type: 'permission',
      query: 'SELECT 1 AS test;',
      expectedBehavior: 'Returns one row with value 1.',
      failureMessage: 'Cannot execute queries.',
      suggestedFix: 'Check that the role has SELECT permission on the required tables.',
    },
  ],

  // ── Setup Steps ──────────────────────────────────────────
  setupSteps: [
    {
      step: 1,
      title: 'Identify Your Snowflake Account Details',
      description: 'Gather your Snowflake account identifier, region, and target database information.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Find your Account Identifier from the Snowflake URL: https://<account>.snowflakecomputing.com',
        'Identify the database and schema(s) you want to report on.',
        'Check if there\'s an existing read-only warehouse, or if a new one is needed.',
      ],
    },
    {
      step: 2,
      title: 'Request Service Account from Snowflake Admin',
      description: 'Send the request template below to your Snowflake administrator.',
      audience: 'Snowflake Administrator',
      estimatedTime: '30-60 minutes',
      actions: [
        'Create a dedicated service account user.',
        'Create a read-only role (e.g., BI_READONLY_ROLE).',
        'Grant USAGE on the warehouse, database, and schemas.',
        'Grant SELECT on required tables/views.',
        'Assign the role to the service account.',
      ],
      copyPasteTemplate: `Hi [Snowflake Admin Name],

We are setting up a BI Reporting Platform that needs read-only access to Snowflake.

Could you please run the following SQL commands:

\`\`\`sql
-- 1. Create a dedicated role
CREATE ROLE IF NOT EXISTS BI_READONLY_ROLE;

-- 2. Create a service account
CREATE USER IF NOT EXISTS BI_SERVICE_USER
  PASSWORD = '[SECURE_PASSWORD]'
  DEFAULT_ROLE = BI_READONLY_ROLE
  DEFAULT_WAREHOUSE = BI_REPORTING_WH;

-- 3. Create a small auto-suspending warehouse (or use existing)
CREATE WAREHOUSE IF NOT EXISTS BI_REPORTING_WH
  WAREHOUSE_SIZE = 'XSMALL'
  AUTO_SUSPEND = 60
  AUTO_RESUME = TRUE;

-- 4. Grant permissions
GRANT USAGE ON WAREHOUSE BI_REPORTING_WH TO ROLE BI_READONLY_ROLE;
GRANT USAGE ON DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;
GRANT USAGE ON ALL SCHEMAS IN DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;
GRANT SELECT ON ALL TABLES IN DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;
GRANT SELECT ON ALL VIEWS IN DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;
GRANT SELECT ON FUTURE TABLES IN DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;
GRANT SELECT ON FUTURE VIEWS IN DATABASE [DATABASE_NAME] TO ROLE BI_READONLY_ROLE;

-- 5. Assign role to user
GRANT ROLE BI_READONLY_ROLE TO USER BI_SERVICE_USER;
\`\`\`

Please share the following securely:
1. Account Identifier
2. Username & Password (or public key for key-pair auth)
3. Warehouse name
4. Database and Schema names

This integration is READ-ONLY.

Thank you!`,
      externalLink: 'https://docs.snowflake.com/en/user-guide/admin-user-management',
      externalLinkLabel: 'Snowflake User Management Docs',
    },
    {
      step: 3,
      title: 'Configure Key-Pair Authentication (Optional but Recommended)',
      description: 'For production, key-pair authentication is more secure than passwords.',
      audience: 'You (BI Admin) + Snowflake Administrator',
      estimatedTime: '10 minutes',
      actions: [
        'Generate an RSA key pair:',
        '  openssl genrsa 2048 | openssl pkcs8 -topk8 -inform PEM -out rsa_key.p8 -nocrypt',
        '  openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub',
        'Send the PUBLIC key (rsa_key.pub) to your Snowflake Admin.',
        'Admin runs: ALTER USER BI_SERVICE_USER SET RSA_PUBLIC_KEY=\'<public_key_content>\';',
        'Keep the PRIVATE key (rsa_key.p8) secure — you\'ll paste it in the connection form.',
      ],
    },
    {
      step: 4,
      title: 'Enter Credentials in the BI Platform',
      description: 'Enter the Snowflake credentials and test the connection.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Select your authentication method (Password or Key-Pair).',
        'Enter the Account Identifier, Username, and credentials.',
        'Enter the Warehouse, Database, and optionally Schema and Role.',
        'Click "Test Connection" to validate.',
        'Click "Save" to complete setup.',
      ],
    },
  ],

  // ── Capabilities ─────────────────────────────────────────
  capabilities: [
    { feature: 'Live Data Queries', supported: true, notes: 'Queries execute in real-time against Snowflake.' },
    { feature: 'SQL Aggregation (GROUP BY, SUM, AVG)', supported: true, notes: 'Full SQL pushdown to Snowflake engine.' },
    { feature: 'Joins (INNER, LEFT, CROSS)', supported: true, notes: 'Native SQL joins within Snowflake.' },
    { feature: 'Cross-Source Joins (with Salesforce)', supported: true, notes: 'Application-level joins between Snowflake and Salesforce data.' },
    { feature: 'Semi-Structured Data (JSON, Parquet)', supported: true, notes: 'Snowflake natively supports VARIANT columns.' },
    { feature: 'Time Travel Queries', supported: false, notes: 'Not exposed through the BI platform.' },
    { feature: 'Write / Update Data', supported: false, notes: 'This platform is read-only by design.' },
    { feature: 'Stored Procedures', supported: false, notes: 'Only SELECT queries are supported.' },
  ],
  maxRowsPerQuery: 10000,
  supportsLiveQuery: true,

  // ── Risks & Limitations ──────────────────────────────────
  risks: [
    {
      category: 'cost',
      severity: 'high',
      title: 'Compute Costs',
      description: 'Snowflake charges per second of compute. Large or frequent queries can incur significant costs.',
      mitigation: 'Use an X-Small warehouse with 60-second auto-suspend. Set row limits on reports. Monitor usage in Snowflake\'s Usage dashboard.',
    },
    {
      category: 'performance',
      severity: 'medium',
      title: 'Cold Warehouse Startup',
      description: 'If the warehouse is suspended, the first query may take 5-15 seconds to resume.',
      mitigation: 'This is normal Snowflake behavior. Consider keeping the warehouse active during business hours if latency is critical.',
    },
    {
      category: 'data_volume',
      severity: 'medium',
      title: 'Large Result Sets',
      description: 'Returning millions of rows will consume bandwidth and browser memory.',
      mitigation: 'The platform enforces a default limit of 10,000 rows. Use aggregation and filters to reduce result sets.',
    },
    {
      category: 'security',
      severity: 'medium',
      title: 'Credential Security',
      description: 'Service account credentials provide access to all granted data.',
      mitigation: 'Use key-pair authentication. Grant minimal permissions. Rotate credentials regularly.',
    },
  ],

  // ── Error Translations ───────────────────────────────────
  errorTranslations: [
    {
      pattern: 'Incorrect username or password',
      userMessage: 'The Snowflake username or password is incorrect.',
      suggestedAction: 'Double-check the credentials. If using key-pair auth, ensure the private key matches the public key registered in Snowflake.',
      severity: 'error',
    },
    {
      pattern: 'insufficient privileges',
      userMessage: 'Your Snowflake user doesn\'t have permission for this operation.',
      suggestedAction: 'Ask your Snowflake Admin to grant the necessary permissions to your role.',
      contactRole: 'Snowflake Administrator',
      severity: 'error',
    },
    {
      pattern: 'Warehouse .* does not exist',
      userMessage: 'The specified warehouse doesn\'t exist or isn\'t accessible.',
      suggestedAction: 'Check the warehouse name. Ask your Snowflake Admin to verify it exists and your role has USAGE permission.',
      contactRole: 'Snowflake Administrator',
      severity: 'error',
    },
    {
      pattern: 'Database .* does not exist',
      userMessage: 'The specified database doesn\'t exist or isn\'t accessible.',
      suggestedAction: 'Check the database name. Ask your Snowflake Admin to verify USAGE is granted.',
      contactRole: 'Snowflake Administrator',
      severity: 'error',
    },
    {
      pattern: 'IP .* is not allowed',
      userMessage: 'Your IP address is blocked by Snowflake network policy.',
      suggestedAction: 'Ask your Snowflake Admin to add your server\'s IP to the network policy allowlist.',
      contactRole: 'Snowflake Administrator',
      severity: 'critical',
    },
  ],

  // ── Internal Request Template ────────────────────────────
  internalRequestTemplate: `# Snowflake Access Request for BI Platform

## What We Need
Read-only query access to Snowflake for our Business Intelligence reporting platform.

## Technical Requirements

### Service Account
- **Username**: BI_SERVICE_USER (or as determined by your team)
- **Authentication**: Key-pair (preferred) or password
- **Default Role**: BI_READONLY_ROLE (read-only)
- **Default Warehouse**: BI_REPORTING_WH (X-Small, auto-suspend 60s)

### Permissions Needed
- USAGE on Warehouse: BI_REPORTING_WH
- USAGE on Database: [DATABASE_NAME]
- USAGE on Schema(s): [SCHEMA_NAMES]
- SELECT on all tables and views in the above schemas
- SELECT on FUTURE tables and views (for new tables)

### Network Access
- Server IP: [YOUR_SERVER_IP]
- Ensure IP is allowlisted in Snowflake network policies

### Security Notes
- This integration is **READ-ONLY** — no data will be modified
- We recommend key-pair authentication over passwords
- Credentials will be stored encrypted in our platform database

## Deliverables Needed
1. Account Identifier
2. Service account credentials (username + password or public key registration)
3. Warehouse, Database, and Schema names
4. Confirmation of granted permissions

## Cost Implications
- We will use an **X-Small** warehouse with **60-second auto-suspend**
- Estimated usage: [X queries/day, Y seconds avg per query]

## Timeline
Please complete within [X business days].
`,
};

