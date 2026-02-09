import { DataSourceSetupContract } from './types';

export const postgresContract: DataSourceSetupContract = {
  // ── Identity ─────────────────────────────────────────────
  id: 'postgres',
  name: 'PostgreSQL',
  shortDescription: 'Connect to any PostgreSQL database for reporting on relational data — including cloud-hosted instances (RDS, Cloud SQL, Supabase).',
  longDescription:
    'PostgreSQL is an open-source relational database known for its reliability and feature set. This connector supports direct SQL queries against any PostgreSQL instance, including Amazon RDS, Google Cloud SQL, Azure Database, Supabase, and self-hosted servers.',
  icon: '🐘',
  category: 'database',
  vendor: 'PostgreSQL Global Development Group',
  documentationUrl: 'https://www.postgresql.org/docs/',

  // ── Stakeholders ─────────────────────────────────────────
  stakeholders: [
    {
      role: 'Database Administrator (DBA)',
      responsibility: 'Create a read-only user, grant schema/table access, and configure network access (firewall, SSL).',
      urgency: 'required',
    },
    {
      role: 'IT / DevOps',
      responsibility: 'Open firewall rules or configure VPN/SSH tunnels if the database is in a private network.',
      urgency: 'required',
    },
    {
      role: 'IT Security / Compliance',
      responsibility: 'Approve external access to the database and review SSL/encryption requirements.',
      urgency: 'recommended',
    },
  ],

  // ── Authentication ───────────────────────────────────────
  authentication: {
    methods: [
      {
        id: 'connection_string',
        name: 'Connection String',
        description: 'A full PostgreSQL connection string. Simplest for most setups.',
        fields: [
          {
            key: 'connectionString',
            label: 'Connection String',
            type: 'password',
            required: true,
            placeholder: 'postgresql://user:password@host:5432/database?sslmode=require',
            helpText: 'Full PostgreSQL connection URI. Include sslmode=require for cloud-hosted databases.',
          },
        ],
      },
      {
        id: 'individual_fields',
        name: 'Individual Fields',
        description: 'Enter host, port, database, username, and password separately.',
        recommended: true,
        fields: [
          {
            key: 'host',
            label: 'Host',
            type: 'text',
            required: true,
            placeholder: 'db.example.com',
            helpText: 'Database server hostname or IP address.',
          },
          {
            key: 'port',
            label: 'Port',
            type: 'text',
            required: true,
            placeholder: '5432',
            helpText: 'Default PostgreSQL port is 5432.',
          },
          {
            key: 'database',
            label: 'Database Name',
            type: 'text',
            required: true,
            placeholder: 'analytics',
            helpText: 'The name of the database to connect to.',
          },
          {
            key: 'username',
            label: 'Username',
            type: 'text',
            required: true,
            placeholder: 'bi_readonly',
            helpText: 'A read-only database user.',
          },
          {
            key: 'password',
            label: 'Password',
            type: 'password',
            required: true,
            helpText: 'The password for the database user.',
          },
          {
            key: 'ssl',
            label: 'SSL Mode',
            type: 'select',
            required: false,
            helpText: 'SSL encryption mode. Use "require" for cloud databases.',
            options: [
              { value: 'disable', label: 'Disable (not recommended)' },
              { value: 'prefer', label: 'Prefer (use if available)' },
              { value: 'require', label: 'Require (recommended for cloud)' },
              { value: 'verify-ca', label: 'Verify CA (most secure)' },
              { value: 'verify-full', label: 'Verify Full (strictest)' },
            ],
          },
          {
            key: 'schema',
            label: 'Default Schema',
            type: 'text',
            required: false,
            placeholder: 'public',
            helpText: 'The default schema to query. Leave blank for "public".',
          },
        ],
      },
    ],
  },

  // ── Permissions ──────────────────────────────────────────
  permissions: [
    {
      name: 'CONNECT on Database',
      description: 'The user must be able to connect to the target database.',
      required: true,
      grantCommand: 'GRANT CONNECT ON DATABASE analytics TO bi_readonly;',
      audience: 'Database Administrator',
    },
    {
      name: 'USAGE on Schema',
      description: 'The user must have USAGE permission on the schemas containing the tables.',
      required: true,
      grantCommand: 'GRANT USAGE ON SCHEMA public TO bi_readonly;',
      audience: 'Database Administrator',
    },
    {
      name: 'SELECT on Tables',
      description: 'Read-only access to the tables and views needed for reporting.',
      required: true,
      grantCommand: 'GRANT SELECT ON ALL TABLES IN SCHEMA public TO bi_readonly;\nALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO bi_readonly;',
      audience: 'Database Administrator',
    },
    {
      name: 'Network Access',
      description: 'The BI platform server must be able to reach the database host and port through the firewall.',
      required: true,
      audience: 'IT / DevOps',
    },
  ],

  // ── Validation ───────────────────────────────────────────
  validationTests: [
    {
      id: 'pg-connection',
      name: 'Connection Test',
      description: 'Verify credentials, host, and network connectivity.',
      type: 'connection',
      expectedBehavior: 'Establishes a TCP connection and authenticates.',
      failureMessage: 'Unable to connect to PostgreSQL.',
      suggestedFix: 'Check host, port, username, and password. Verify firewall rules allow connections from this server.',
    },
    {
      id: 'pg-query',
      name: 'Query Execution Test',
      description: 'Execute a simple query to verify read access.',
      type: 'permission',
      query: 'SELECT 1 AS test;',
      expectedBehavior: 'Returns one row.',
      failureMessage: 'Cannot execute queries.',
      suggestedFix: 'Verify the user has CONNECT and USAGE permissions.',
    },
    {
      id: 'pg-tables',
      name: 'Table Discovery Test',
      description: 'List tables to verify schema access.',
      type: 'permission',
      query: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' LIMIT 5;",
      expectedBehavior: 'Returns a list of tables.',
      failureMessage: 'Cannot discover tables.',
      suggestedFix: 'Grant USAGE on the schema and SELECT on information_schema to the user.',
    },
  ],

  // ── Setup Steps ──────────────────────────────────────────
  setupSteps: [
    {
      step: 1,
      title: 'Identify Your Database Location',
      description: 'Determine where your PostgreSQL database is hosted and how to connect.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Identify if your database is: self-hosted, Amazon RDS, Google Cloud SQL, Azure Database, Supabase, or other.',
        'Gather the hostname, port, and database name.',
        'Check if SSL is required (almost always yes for cloud-hosted databases).',
      ],
    },
    {
      step: 2,
      title: 'Request a Read-Only User from Your DBA',
      description: 'Send the request template below to your database administrator.',
      audience: 'Database Administrator',
      estimatedTime: '10-20 minutes',
      actions: [
        'Create a read-only user for the BI platform.',
        'Grant CONNECT, USAGE, and SELECT permissions.',
        'Configure default privileges for future tables.',
      ],
      copyPasteTemplate: `Hi [DBA Name],

We are setting up a BI Reporting Platform that needs read-only access to our PostgreSQL database.

Could you please run the following SQL commands:

\`\`\`sql
-- 1. Create a read-only user
CREATE USER bi_readonly WITH PASSWORD '[SECURE_PASSWORD]';

-- 2. Grant connection
GRANT CONNECT ON DATABASE [DATABASE_NAME] TO bi_readonly;

-- 3. Grant schema access
GRANT USAGE ON SCHEMA public TO bi_readonly;

-- 4. Grant read access to all existing tables
GRANT SELECT ON ALL TABLES IN SCHEMA public TO bi_readonly;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO bi_readonly;

-- 5. Grant access to future tables automatically
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO bi_readonly;
\`\`\`

Also, please ensure:
- The database accepts connections from our server IP: [SERVER_IP]
- SSL is enabled (sslmode=require)

This integration is READ-ONLY and will not modify any data.

Thank you!`,
      externalLink: 'https://www.postgresql.org/docs/current/sql-grant.html',
      externalLinkLabel: 'PostgreSQL GRANT Documentation',
    },
    {
      step: 3,
      title: 'Verify Network Connectivity',
      description: 'Ensure the BI platform can reach the database through firewalls and security groups.',
      audience: 'IT / DevOps',
      estimatedTime: '5-15 minutes',
      actions: [
        'If using AWS RDS: Add the BI server IP to the Security Group inbound rules (port 5432).',
        'If using Google Cloud SQL: Add the IP to Authorized Networks.',
        'If self-hosted: Open port 5432 in the firewall for the BI server IP.',
        'If in a private network: Consider using an SSH tunnel or VPN.',
      ],
      warningNote: 'Never expose a database directly to the internet without IP restrictions and SSL.',
    },
    {
      step: 4,
      title: 'Enter Credentials in the BI Platform',
      description: 'Enter the database credentials and test the connection.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Choose connection method: Connection String or Individual Fields.',
        'Enter the host, port, database, username, and password.',
        'Set SSL mode to "require" for cloud databases.',
        'Click "Test Connection" to validate.',
        'Click "Save" to complete setup.',
      ],
    },
  ],

  // ── Capabilities ─────────────────────────────────────────
  capabilities: [
    { feature: 'Live Data Queries', supported: true, notes: 'Queries execute against PostgreSQL in real-time.' },
    { feature: 'SQL Aggregation (GROUP BY, SUM, AVG)', supported: true, notes: 'Full SQL pushdown.' },
    { feature: 'Joins (INNER, LEFT, RIGHT, FULL)', supported: true, notes: 'All standard SQL joins.' },
    { feature: 'Cross-Source Joins', supported: true, notes: 'Application-level joins with other data sources.' },
    { feature: 'Window Functions', supported: true, notes: 'PostgreSQL supports advanced window functions.' },
    { feature: 'JSONB Queries', supported: true, notes: 'Can query JSONB columns using PostgreSQL operators.' },
    { feature: 'Full-Text Search', supported: true, notes: 'Supports tsvector and tsquery for text search.' },
    { feature: 'Write / Update Data', supported: false, notes: 'This platform is read-only by design.' },
  ],
  maxRowsPerQuery: 50000,
  supportsLiveQuery: true,

  // ── Risks & Limitations ──────────────────────────────────
  risks: [
    {
      category: 'performance',
      severity: 'high',
      title: 'Impact on Production Database',
      description: 'Running complex analytical queries on a production database can impact application performance.',
      mitigation: 'Use a read replica for reporting queries. Set statement_timeout to prevent long-running queries. Schedule heavy reports during off-peak hours.',
    },
    {
      category: 'security',
      severity: 'high',
      title: 'Network Exposure',
      description: 'Opening database ports to external networks increases attack surface.',
      mitigation: 'Use SSL, IP allowlisting, VPN, or SSH tunnels. Never use default passwords.',
    },
    {
      category: 'data_volume',
      severity: 'medium',
      title: 'Large Table Scans',
      description: 'Querying tables with millions of rows without indexes can be very slow.',
      mitigation: 'Ensure frequently queried columns have indexes. Use LIMIT and WHERE clauses.',
    },
    {
      category: 'availability',
      severity: 'low',
      title: 'Connection Limits',
      description: 'PostgreSQL has a maximum number of concurrent connections. BI queries consume connections.',
      mitigation: 'Use connection pooling (e.g., PgBouncer). Set a connection timeout.',
    },
  ],

  // ── Error Translations ───────────────────────────────────
  errorTranslations: [
    {
      pattern: 'ECONNREFUSED',
      userMessage: 'Cannot reach the database server.',
      suggestedAction: 'Check that the host and port are correct, and that firewall rules allow connections from this server.',
      contactRole: 'IT / DevOps',
      severity: 'error',
    },
    {
      pattern: 'password authentication failed',
      userMessage: 'The database username or password is incorrect.',
      suggestedAction: 'Double-check the credentials. Ask your DBA to reset the password if needed.',
      contactRole: 'Database Administrator',
      severity: 'error',
    },
    {
      pattern: 'permission denied for table',
      userMessage: 'Your database user doesn\'t have read access to this table.',
      suggestedAction: 'Ask your DBA to run: GRANT SELECT ON [table_name] TO bi_readonly;',
      contactRole: 'Database Administrator',
      severity: 'error',
    },
    {
      pattern: 'relation .* does not exist',
      userMessage: 'The table or view you\'re trying to query doesn\'t exist.',
      suggestedAction: 'Check the table name and schema. Table names are case-sensitive if quoted.',
      severity: 'error',
    },
    {
      pattern: 'SSL connection is required',
      userMessage: 'The database requires an SSL-encrypted connection.',
      suggestedAction: 'Set SSL mode to "require" in the connection settings.',
      severity: 'error',
    },
    {
      pattern: 'timeout expired',
      userMessage: 'The query took too long and timed out.',
      suggestedAction: 'Add filters to narrow results. Check for missing indexes on filtered columns.',
      severity: 'warning',
    },
  ],

  // ── Internal Request Template ────────────────────────────
  internalRequestTemplate: `# PostgreSQL Access Request for BI Platform

## What We Need
Read-only SQL access to our PostgreSQL database for the BI reporting platform.

## Technical Requirements

### Read-Only User
- **Username**: bi_readonly
- **Permissions**: CONNECT, USAGE, SELECT (no write)

### Database Details
- **Host**: [HOST]
- **Port**: 5432
- **Database**: [DATABASE_NAME]
- **Schema(s)**: [SCHEMA_NAMES]

### Network Access
- Server IP: [YOUR_SERVER_IP]
- SSL required: Yes

### Security Notes
- **READ-ONLY** integration — no data will be modified
- We recommend using a read replica if available
- Credentials will be stored encrypted

## Deliverables Needed
1. Database hostname and port
2. Read-only user credentials
3. Confirmation of firewall rules
4. SSL certificate (if using verify-ca mode)

## Timeline
Please complete within [X business days].
`,
};

