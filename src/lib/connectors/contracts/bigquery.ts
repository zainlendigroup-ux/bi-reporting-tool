import { DataSourceSetupContract } from './types';

export const bigqueryContract: DataSourceSetupContract = {
  // ── Identity ─────────────────────────────────────────────
  id: 'bigquery',
  name: 'Google BigQuery',
  shortDescription: 'Connect to Google BigQuery for serverless, highly scalable analytics on petabyte-scale datasets.',
  longDescription:
    'BigQuery is Google Cloud\'s fully managed, serverless data warehouse. It supports SQL queries on massive datasets with built-in machine learning and geospatial analysis. This connector uses a service account for authentication and executes read-only SQL queries.',
  icon: '🔷',
  category: 'warehouse',
  vendor: 'Google Cloud',
  documentationUrl: 'https://cloud.google.com/bigquery/docs',

  // ── Stakeholders ─────────────────────────────────────────
  stakeholders: [
    {
      role: 'Google Cloud Administrator',
      responsibility: 'Create a service account, grant BigQuery roles, and download the key file.',
      urgency: 'required',
    },
    {
      role: 'Data Engineering Lead',
      responsibility: 'Identify relevant projects, datasets, and tables for reporting.',
      urgency: 'required',
    },
    {
      role: 'IT Security / Compliance',
      responsibility: 'Approve service account creation and review IAM permissions.',
      urgency: 'recommended',
    },
    {
      role: 'Finance / Cost Owner',
      responsibility: 'Approve BigQuery on-demand query costs or slot reservations.',
      urgency: 'recommended',
    },
  ],

  // ── Authentication ───────────────────────────────────────
  authentication: {
    methods: [
      {
        id: 'service_account',
        name: 'Service Account Key (JSON)',
        description: 'Upload a service account key file for server-to-server authentication. This is the standard method for backend integrations.',
        recommended: true,
        fields: [
          {
            key: 'projectId',
            label: 'GCP Project ID',
            type: 'text',
            required: true,
            placeholder: 'my-project-12345',
            helpText: 'The Google Cloud project ID that contains your BigQuery datasets.',
          },
          {
            key: 'serviceAccountKey',
            label: 'Service Account Key (JSON)',
            type: 'textarea',
            required: true,
            placeholder: '{\n  "type": "service_account",\n  "project_id": "...",\n  ...\n}',
            helpText: 'The full JSON content of the service account key file. Downloaded from GCP Console → IAM → Service Accounts → Keys.',
          },
          {
            key: 'defaultDataset',
            label: 'Default Dataset',
            type: 'text',
            required: false,
            placeholder: 'analytics',
            helpText: 'Optional default dataset. You can query across datasets if permissions allow.',
          },
          {
            key: 'location',
            label: 'Data Location',
            type: 'select',
            required: false,
            helpText: 'The geographic location of your BigQuery datasets.',
            options: [
              { value: 'US', label: 'US (Multi-region)' },
              { value: 'EU', label: 'EU (Multi-region)' },
              { value: 'us-central1', label: 'us-central1 (Iowa)' },
              { value: 'us-east1', label: 'us-east1 (South Carolina)' },
              { value: 'europe-west1', label: 'europe-west1 (Belgium)' },
              { value: 'asia-east1', label: 'asia-east1 (Taiwan)' },
              { value: 'australia-southeast1', label: 'australia-southeast1 (Sydney)' },
            ],
          },
        ],
      },
    ],
  },

  // ── Permissions ──────────────────────────────────────────
  permissions: [
    {
      name: 'BigQuery Data Viewer',
      description: 'Role: roles/bigquery.dataViewer — Grants read access to tables and views in datasets.',
      required: true,
      grantCommand: 'gcloud projects add-iam-policy-binding PROJECT_ID --member="serviceAccount:SA_EMAIL" --role="roles/bigquery.dataViewer"',
      audience: 'Google Cloud Administrator',
    },
    {
      name: 'BigQuery Job User',
      description: 'Role: roles/bigquery.jobUser — Required to run queries (create query jobs).',
      required: true,
      grantCommand: 'gcloud projects add-iam-policy-binding PROJECT_ID --member="serviceAccount:SA_EMAIL" --role="roles/bigquery.jobUser"',
      audience: 'Google Cloud Administrator',
    },
    {
      name: 'BigQuery Metadata Viewer',
      description: 'Role: roles/bigquery.metadataViewer — Allows listing datasets, tables, and schema information.',
      required: true,
      grantCommand: 'gcloud projects add-iam-policy-binding PROJECT_ID --member="serviceAccount:SA_EMAIL" --role="roles/bigquery.metadataViewer"',
      audience: 'Google Cloud Administrator',
    },
  ],

  // ── Validation ───────────────────────────────────────────
  validationTests: [
    {
      id: 'bq-connection',
      name: 'Authentication Test',
      description: 'Verify the service account key is valid and the project is accessible.',
      type: 'connection',
      expectedBehavior: 'Successfully authenticates and returns project info.',
      failureMessage: 'Unable to authenticate with Google BigQuery.',
      suggestedFix: 'Ensure the service account key JSON is complete and the project ID is correct.',
    },
    {
      id: 'bq-query',
      name: 'Query Execution Test',
      description: 'Execute a simple query to verify permissions.',
      type: 'permission',
      query: 'SELECT 1 AS test',
      expectedBehavior: 'Returns one row.',
      failureMessage: 'Cannot execute queries.',
      suggestedFix: 'Ensure the service account has the BigQuery Job User role.',
    },
    {
      id: 'bq-datasets',
      name: 'Dataset Discovery Test',
      description: 'List available datasets to verify metadata access.',
      type: 'permission',
      expectedBehavior: 'Returns a list of accessible datasets.',
      failureMessage: 'Cannot list datasets.',
      suggestedFix: 'Ensure the service account has the BigQuery Metadata Viewer role.',
    },
  ],

  // ── Setup Steps ──────────────────────────────────────────
  setupSteps: [
    {
      step: 1,
      title: 'Identify Your GCP Project and Datasets',
      description: 'Determine which Google Cloud project and BigQuery datasets contain the data you want to report on.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Open the Google Cloud Console: https://console.cloud.google.com',
        'Navigate to BigQuery and note the Project ID.',
        'Identify the datasets and tables you want to query.',
      ],
    },
    {
      step: 2,
      title: 'Request a Service Account from Your GCP Admin',
      description: 'Send the request template below to your Google Cloud administrator.',
      audience: 'Google Cloud Administrator',
      estimatedTime: '15-30 minutes',
      actions: [
        'Go to GCP Console → IAM & Admin → Service Accounts.',
        'Create a new service account (e.g., bi-reporting-sa).',
        'Grant roles: BigQuery Data Viewer, BigQuery Job User, BigQuery Metadata Viewer.',
        'Create and download a JSON key file.',
        'Share the key file securely with the BI admin.',
      ],
      copyPasteTemplate: `Hi [GCP Admin Name],

We are setting up a BI Reporting Platform that needs read-only access to BigQuery.

Could you please:

1. Create a service account in project [PROJECT_ID]:
   - Name: bi-reporting-sa
   - Description: "Service account for BI Reporting Platform (read-only)"

2. Grant the following roles at the project level:
   - BigQuery Data Viewer (roles/bigquery.dataViewer)
   - BigQuery Job User (roles/bigquery.jobUser)
   - BigQuery Metadata Viewer (roles/bigquery.metadataViewer)

3. Create a JSON key for the service account and share it securely.

4. If dataset-level permissions are preferred, grant the Data Viewer role on these specific datasets:
   - [DATASET_1]
   - [DATASET_2]

This integration is READ-ONLY and will not modify any data.

Estimated query volume: [X queries/day]
Estimated data scanned: [Y GB/day]

Thank you!`,
      externalLink: 'https://cloud.google.com/iam/docs/creating-managing-service-accounts',
      externalLinkLabel: 'GCP Service Account Documentation',
    },
    {
      step: 3,
      title: 'Enter Credentials in the BI Platform',
      description: 'Enter your BigQuery credentials and test the connection.',
      audience: 'You (BI Admin)',
      estimatedTime: '2 minutes',
      actions: [
        'Enter the GCP Project ID.',
        'Paste the entire JSON content of the service account key file.',
        'Optionally set a default dataset and data location.',
        'Click "Test Connection" to validate.',
        'Click "Save" to complete setup.',
      ],
    },
  ],

  // ── Capabilities ─────────────────────────────────────────
  capabilities: [
    { feature: 'Live Data Queries', supported: true, notes: 'Queries execute against BigQuery in real-time.' },
    { feature: 'SQL Aggregation (GROUP BY, SUM, AVG)', supported: true, notes: 'Full SQL pushdown to BigQuery engine.' },
    { feature: 'Joins', supported: true, notes: 'Native SQL joins within BigQuery.' },
    { feature: 'Cross-Source Joins', supported: true, notes: 'Application-level joins between BigQuery and other sources.' },
    { feature: 'Nested & Repeated Fields', supported: true, notes: 'BigQuery supports STRUCT and ARRAY types.' },
    { feature: 'Partitioned Tables', supported: true, notes: 'Queries automatically benefit from partition pruning.' },
    { feature: 'Materialized Views', supported: true, notes: 'Can query materialized views for faster results.' },
    { feature: 'Write / Update Data', supported: false, notes: 'This platform is read-only by design.' },
  ],
  maxRowsPerQuery: 50000,
  supportsLiveQuery: true,

  // ── Risks & Limitations ──────────────────────────────────
  risks: [
    {
      category: 'cost',
      severity: 'high',
      title: 'On-Demand Query Costs',
      description: 'BigQuery charges $5/TB of data scanned (on-demand pricing). Large table scans can be expensive.',
      mitigation: 'Use partitioned/clustered tables. Add filters to narrow scans. Set a custom cost limit in GCP. Monitor usage in the Billing dashboard.',
    },
    {
      category: 'performance',
      severity: 'low',
      title: 'Query Latency',
      description: 'BigQuery is optimized for large analytical queries, not sub-second OLTP queries. Expect 2-10 seconds for typical queries.',
      mitigation: 'Use BI Engine for sub-second queries on frequently accessed data. Cache results in the platform.',
    },
    {
      category: 'data_volume',
      severity: 'medium',
      title: 'Large Result Sets',
      description: 'Returning millions of rows consumes bandwidth and browser memory.',
      mitigation: 'The platform enforces row limits. Use aggregation to summarize data.',
    },
    {
      category: 'security',
      severity: 'medium',
      title: 'Service Account Key Security',
      description: 'The JSON key file provides full access as the service account.',
      mitigation: 'Store keys encrypted. Rotate keys regularly. Use Workload Identity Federation for keyless auth (advanced).',
    },
  ],

  // ── Error Translations ───────────────────────────────────
  errorTranslations: [
    {
      pattern: 'PERMISSION_DENIED',
      userMessage: 'Your service account doesn\'t have permission for this operation.',
      suggestedAction: 'Ask your GCP Admin to verify the service account roles (Data Viewer, Job User, Metadata Viewer).',
      contactRole: 'Google Cloud Administrator',
      severity: 'error',
    },
    {
      pattern: 'NOT_FOUND',
      userMessage: 'The dataset or table you\'re trying to query doesn\'t exist.',
      suggestedAction: 'Check the dataset and table names. They are case-sensitive in BigQuery.',
      severity: 'error',
    },
    {
      pattern: 'billingNotEnabled',
      userMessage: 'Billing is not enabled for this GCP project.',
      suggestedAction: 'BigQuery requires billing to be enabled. Ask your GCP Admin to enable billing for the project.',
      contactRole: 'Google Cloud Administrator',
      severity: 'critical',
    },
    {
      pattern: 'exceeded quota',
      userMessage: 'You\'ve exceeded a BigQuery quota (concurrent queries or daily bytes scanned).',
      suggestedAction: 'Wait and retry. If persistent, ask your GCP Admin to request a quota increase.',
      contactRole: 'Google Cloud Administrator',
      severity: 'warning',
    },
  ],

  // ── Internal Request Template ────────────────────────────
  internalRequestTemplate: `# BigQuery Access Request for BI Platform

## What We Need
Read-only query access to Google BigQuery for our BI reporting platform.

## Technical Requirements

### Service Account
- **Name**: bi-reporting-sa
- **Project**: [PROJECT_ID]
- **Roles**: BigQuery Data Viewer, Job User, Metadata Viewer

### Datasets Needed
- [DATASET_1]: [Description]
- [DATASET_2]: [Description]

### Cost Estimate
- Estimated queries/day: [X]
- Estimated data scanned/day: [Y GB]
- Monthly cost estimate: ~$[Z] (at $5/TB on-demand)

### Security Notes
- **READ-ONLY** integration — no data will be modified
- Service account key will be stored encrypted
- Consider using Workload Identity Federation for keyless auth

## Deliverables Needed
1. Service account JSON key file
2. Project ID
3. Dataset names and locations
4. Confirmation of granted roles

## Timeline
Please complete within [X business days].
`,
};

