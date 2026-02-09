import { DataSourceSetupContract } from './types';

export const redshiftContract: DataSourceSetupContract = {
  // ── Identity ─────────────────────────────────────────────
  id: 'redshift',
  name: 'Amazon Redshift',
  shortDescription: 'Connect to Amazon Redshift for analytics on your cloud data warehouse with columnar storage and massively parallel processing.',
  longDescription:
    'Amazon Redshift is a fully managed cloud data warehouse by AWS. It uses columnar storage and massively parallel processing (MPP) for fast analytical queries. This connector uses the PostgreSQL wire protocol to execute read-only SQL queries against your Redshift cluster or Serverless instance.',
  icon: '🔴',
  category: 'warehouse',
  vendor: 'Amazon Web Services',
  documentationUrl: 'https://docs.aws.amazon.com/redshift/latest/dg/welcome.html',

  // ── Stakeholders ─────────────────────────────────────────
  stakeholders: [
    {
      role: 'AWS Administrator',
      responsibility: 'Create a Redshift user, configure VPC security groups, and set up IAM roles if needed.',
      urgency: 'required',
    },
    {
      role: 'Data Engineering Lead',
      responsibility: 'Identify relevant schemas, tables, and views. Advise on sort keys and distribution for query performance.',
      urgency: 'required',
    },
    {
      role: 'IT Security / Compliance',
      responsibility: 'Approve VPC access, review network routing, and validate encryption settings.',
      urgency: 'recommended',
    },
    {
      role: 'Finance / Cost Owner',
      responsibility: 'Approve Redshift cluster costs (provisioned) or Serverless RPU capacity.',
      urgency: 'recommended',
    },
  ],

  // ── Authentication ───────────────────────────────────────
  authentication: {
    methods: [
      {
        id: 'credentials',
        name: 'Username & Password',
        description: 'Standard database username and password. Works with both Provisioned and Serverless Redshift.',
        recommended: true,
        fields: [
          {
            key: 'host',
            label: 'Cluster Endpoint',
            type: 'text',
            required: true,
            placeholder: 'my-cluster.abc123.us-east-1.redshift.amazonaws.com',
            helpText: 'The Redshift cluster endpoint. Found in the AWS Console → Redshift → Clusters → your cluster → Properties.',
          },
          {
            key: 'port',
            label: 'Port',
            type: 'text',
            required: true,
            placeholder: '5439',
            helpText: 'Default Redshift port is 5439.',
          },
          {
            key: 'database',
            label: 'Database Name',
            type: 'text',
            required: true,
            placeholder: 'analytics',
            helpText: 'The database name within the Redshift cluster.',
          },
          {
            key: 'username',
            label: 'Username',
            type: 'text',
            required: true,
            placeholder: 'bi_readonly',
            helpText: 'A database user with read-only permissions.',
          },
          {
            key: 'password',
            label: 'Password',
            type: 'password',
            required: true,
            helpText: 'The password for the database user.',
          },
          {
            key: 'schema',
            label: 'Default Schema',
            type: 'text',
            required: false,
            placeholder: 'public',
            helpText: 'The default schema to query.',
          },
          {
            key: 'ssl',
            label: 'SSL',
            type: 'toggle',
            required: false,
            helpText: 'Enable SSL encryption. Recommended and often required by AWS.',
          },
        ],
      },
      {
        id: 'iam',
        name: 'IAM Authentication',
        description: 'Use AWS IAM credentials for temporary database access. Most secure for AWS-native environments.',
        fields: [
          {
            key: 'host',
            label: 'Cluster Endpoint',
            type: 'text',
            required: true,
            placeholder: 'my-cluster.abc123.us-east-1.redshift.amazonaws.com',
          },
          {
            key: 'port',
            label: 'Port',
            type: 'text',
            required: true,
            placeholder: '5439',
          },
          {
            key: 'database',
            label: 'Database Name',
            type: 'text',
            required: true,
            placeholder: 'analytics',
          },
          {
            key: 'awsAccessKeyId',
            label: 'AWS Access Key ID',
            type: 'password',
            required: true,
            helpText: 'IAM access key with permission to call redshift:GetClusterCredentials.',
          },
          {
            key: 'awsSecretAccessKey',
            label: 'AWS Secret Access Key',
            type: 'password',
            required: true,
          },
          {
            key: 'awsRegion',
            label: 'AWS Region',
            type: 'text',
            required: true,
            placeholder: 'us-east-1',
          },
          {
            key: 'dbUser',
            label: 'Database User',
            type: 'text',
            required: true,
            placeholder: 'bi_readonly',
            helpText: 'The Redshift database user to impersonate via IAM.',
          },
        ],
      },
    ],
  },

  // ── Permissions ──────────────────────────────────────────
  permissions: [
    {
      name: 'Database User',
      description: 'A Redshift database user with restricted read-only access.',
      required: true,
      grantCommand: 'CREATE USER bi_readonly PASSWORD \'[SECURE_PASSWORD]\';',
      audience: 'AWS Administrator',
    },
    {
      name: 'Schema USAGE',
      description: 'The user must have USAGE on the schemas containing the target tables.',
      required: true,
      grantCommand: 'GRANT USAGE ON SCHEMA public TO bi_readonly;',
      audience: 'AWS Administrator',
    },
    {
      name: 'SELECT on Tables',
      description: 'Read-only access to the tables and views for reporting.',
      required: true,
      grantCommand: 'GRANT SELECT ON ALL TABLES IN SCHEMA public TO bi_readonly;\nALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO bi_readonly;',
      audience: 'AWS Administrator',
    },
    {
      name: 'VPC Security Group',
      description: 'The Redshift cluster\'s VPC security group must allow inbound connections from the BI platform IP on port 5439.',
      required: true,
      audience: 'AWS Administrator',
    },
    {
      name: 'Publicly Accessible (or VPN/PrivateLink)',
      description: 'If the cluster is not publicly accessible, a VPN, VPC Peering, or PrivateLink must be configured.',
      required: false,
      audience: 'AWS Administrator',
    },
  ],

  // ── Validation ───────────────────────────────────────────
  validationTests: [
    {
      id: 'rs-connection',
      name: 'Connection Test',
      description: 'Verify credentials and network access to the Redshift cluster.',
      type: 'connection',
      expectedBehavior: 'Successfully connects and authenticates.',
      failureMessage: 'Unable to connect to Amazon Redshift.',
      suggestedFix: 'Check the endpoint, port, credentials, and VPC security group rules. Ensure the cluster is publicly accessible or the server IP is allowed.',
    },
    {
      id: 'rs-query',
      name: 'Query Execution Test',
      description: 'Execute a simple read query.',
      type: 'permission',
      query: 'SELECT 1 AS test;',
      expectedBehavior: 'Returns one row.',
      failureMessage: 'Cannot execute queries.',
      suggestedFix: 'Verify the user has USAGE on the schema and SELECT on tables.',
    },
    {
      id: 'rs-tables',
      name: 'Table Discovery Test',
      description: 'List tables to verify schema access.',
      type: 'permission',
      query: "SELECT tablename FROM pg_tables WHERE schemaname = 'public' LIMIT 5;",
      expectedBehavior: 'Returns a list of table names.',
      failureMessage: 'Cannot list tables.',
      suggestedFix: 'Grant USAGE on the schema to the user.',
    },
  ],

  // ── Setup Steps ──────────────────────────────────────────
  setupSteps: [
    {
      step: 1,
      title: 'Identify Your Redshift Cluster',
      description: 'Locate your Redshift cluster endpoint and note whether it\'s Provisioned or Serverless.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Open the AWS Console → Amazon Redshift → Clusters.',
        'Find your cluster and copy the Endpoint (host:port).',
        'Note the database name (usually "dev" or "analytics").',
        'Check if the cluster is "Publicly Accessible" in the Properties tab.',
      ],
    },
    {
      step: 2,
      title: 'Request a Read-Only User from Your AWS Admin',
      description: 'Send the request template below to your AWS administrator.',
      audience: 'AWS Administrator',
      estimatedTime: '15-30 minutes',
      actions: [
        'Connect to Redshift as a superuser.',
        'Create a read-only user and grant permissions.',
        'Update the VPC security group to allow connections from the BI server IP.',
      ],
      copyPasteTemplate: `Hi [AWS Admin Name],

We are setting up a BI Reporting Platform that needs read-only access to our Amazon Redshift cluster.

Could you please:

1. Create a read-only user by running these SQL commands on the Redshift cluster:

\`\`\`sql
-- Create read-only user
CREATE USER bi_readonly PASSWORD '[SECURE_PASSWORD]';

-- Grant schema access
GRANT USAGE ON SCHEMA public TO bi_readonly;

-- Grant read access to all tables
GRANT SELECT ON ALL TABLES IN SCHEMA public TO bi_readonly;

-- Grant access to future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO bi_readonly;
\`\`\`

2. Update the VPC Security Group for the cluster:
   - Add inbound rule: TCP port 5439 from IP [BI_SERVER_IP]/32

3. Share the following with me securely:
   - Cluster endpoint (host)
   - Port (usually 5439)
   - Database name
   - Username & password

This integration is READ-ONLY and will not modify any data.

Thank you!`,
      externalLink: 'https://docs.aws.amazon.com/redshift/latest/mgmt/managing-clusters-console.html',
      externalLinkLabel: 'Redshift Cluster Management Docs',
    },
    {
      step: 3,
      title: 'Enter Credentials in the BI Platform',
      description: 'Enter the Redshift credentials and test the connection.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Choose authentication method (Username/Password or IAM).',
        'Enter the cluster endpoint, port, database, and credentials.',
        'Enable SSL (recommended).',
        'Click "Test Connection" to validate.',
        'Click "Save" to complete setup.',
      ],
    },
  ],

  // ── Capabilities ─────────────────────────────────────────
  capabilities: [
    { feature: 'Live Data Queries', supported: true, notes: 'Queries execute against Redshift in real-time.' },
    { feature: 'SQL Aggregation (GROUP BY, SUM, AVG)', supported: true, notes: 'Full SQL pushdown to MPP engine.' },
    { feature: 'Joins', supported: true, notes: 'All standard SQL joins with distributed execution.' },
    { feature: 'Cross-Source Joins', supported: true, notes: 'Application-level joins with other data sources.' },
    { feature: 'Window Functions', supported: true, notes: 'Full window function support.' },
    { feature: 'Spectrum (S3 External Tables)', supported: true, notes: 'Can query Redshift Spectrum external tables.' },
    { feature: 'Materialized Views', supported: true, notes: 'Can query materialized views.' },
    { feature: 'Write / Update Data', supported: false, notes: 'This platform is read-only by design.' },
  ],
  maxRowsPerQuery: 50000,
  supportsLiveQuery: true,

  // ── Risks & Limitations ──────────────────────────────────
  risks: [
    {
      category: 'cost',
      severity: 'high',
      title: 'Cluster Compute Costs',
      description: 'Provisioned Redshift clusters charge by the hour regardless of usage. Serverless charges by RPU-seconds.',
      mitigation: 'Use Serverless for intermittent reporting workloads. Pause provisioned clusters when not in use.',
    },
    {
      category: 'performance',
      severity: 'medium',
      title: 'Concurrency Limits',
      description: 'Redshift has a WLM (Workload Management) queue with limited concurrency (default: 5 queries).',
      mitigation: 'Create a separate WLM queue for BI queries with limited memory allocation to avoid impacting production workloads.',
    },
    {
      category: 'security',
      severity: 'medium',
      title: 'Network Access',
      description: 'Opening VPC security groups exposes the cluster to external connections.',
      mitigation: 'Use IP allowlisting, VPC Peering, or PrivateLink. Enable SSL. Enable audit logging.',
    },
    {
      category: 'performance',
      severity: 'low',
      title: 'Leader Node Queries',
      description: 'Some metadata queries run on the leader node only and may be slow.',
      mitigation: 'This affects only metadata discovery, not reporting queries.',
    },
  ],

  // ── Error Translations ───────────────────────────────────
  errorTranslations: [
    {
      pattern: 'ECONNREFUSED',
      userMessage: 'Cannot reach the Redshift cluster.',
      suggestedAction: 'Check the endpoint and port. Verify the VPC security group allows inbound connections on port 5439.',
      contactRole: 'AWS Administrator',
      severity: 'error',
    },
    {
      pattern: 'password authentication failed',
      userMessage: 'The Redshift username or password is incorrect.',
      suggestedAction: 'Double-check credentials. Ask your AWS Admin to reset the password if needed.',
      contactRole: 'AWS Administrator',
      severity: 'error',
    },
    {
      pattern: 'permission denied for relation',
      userMessage: 'Your database user doesn\'t have read access to this table.',
      suggestedAction: 'Ask your AWS Admin to run: GRANT SELECT ON [table] TO bi_readonly;',
      contactRole: 'AWS Administrator',
      severity: 'error',
    },
    {
      pattern: 'timeout expired',
      userMessage: 'The query took too long and timed out.',
      suggestedAction: 'Add filters to narrow results. Check sort keys on frequently filtered columns.',
      severity: 'warning',
    },
    {
      pattern: 'disk full',
      userMessage: 'The Redshift cluster is running low on disk space.',
      suggestedAction: 'This doesn\'t affect read queries, but the cluster may need resizing.',
      contactRole: 'AWS Administrator',
      severity: 'critical',
    },
  ],

  // ── Internal Request Template ────────────────────────────
  internalRequestTemplate: `# Amazon Redshift Access Request for BI Platform

## What We Need
Read-only SQL access to our Amazon Redshift cluster for the BI reporting platform.

## Technical Requirements

### Read-Only User
- **Username**: bi_readonly
- **Permissions**: USAGE on schemas, SELECT on tables (no write)

### Cluster Details
- **Endpoint**: [CLUSTER_ENDPOINT]
- **Port**: 5439
- **Database**: [DATABASE_NAME]
- **VPC**: [VPC_ID]

### Network Access
- BI Server IP: [SERVER_IP]
- Security Group needs inbound rule: TCP 5439 from [SERVER_IP]/32

### Security Notes
- **READ-ONLY** integration — no data will be modified
- SSL will be enabled for all connections
- Consider creating a separate WLM queue for BI queries

## Deliverables Needed
1. Cluster endpoint and port
2. Database name
3. Read-only user credentials
4. Confirmation of VPC security group update

## Timeline
Please complete within [X business days].
`,
};

