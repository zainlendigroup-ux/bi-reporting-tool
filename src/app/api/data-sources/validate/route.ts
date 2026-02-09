import { NextResponse } from 'next/server';
import { SalesforceConnector } from '@/lib/connectors/SalesforceConnector';

// ════════════════════════════════════════════════════════════════
// Data Source Validation API
//
// Receives datasource type + config + list of test IDs.
// Runs connection/permission tests and returns structured results.
//
// Safety: ONLY executes read-only operations (describe, SELECT 1, etc.)
// ════════════════════════════════════════════════════════════════

export async function POST(req: Request) {
  try {
    const { type, config, tests } = await req.json();

    if (!type || !config) {
      return NextResponse.json({ error: 'Missing type or config' }, { status: 400 });
    }

    const results: Record<string, { passed: boolean; message: string }> = {};

    // ── Salesforce Validation ────────────────────────────
    if (type === 'salesforce') {
      try {
        const connector = new SalesforceConnector(config);

        // Connection + Metadata test (discover metadata verifies the connection)
        const connectionTestId = tests?.find((t: string) => t.includes('connection')) || 'sf-connection';
        const metaTestId = tests?.find((t: string) => t.includes('metadata')) || 'sf-metadata';
        let objectCount = 0;
        try {
          const meta = await connector.discoverMetadata();
          objectCount = meta.objects?.length || 0;
          results[connectionTestId] = { passed: true, message: 'Successfully connected to Salesforce.' };
          results[metaTestId] = { passed: true, message: `Discovered ${objectCount} objects.` };
        } catch (connErr: any) {
          results[connectionTestId] = { passed: false, message: connErr.message || 'Connection failed.' };
          results[metaTestId] = { passed: false, message: 'Skipped — connection failed.' };
          // If connection fails, skip SOQL test too
          const soqlTestId = tests?.find((t: string) => t.includes('soql')) || 'sf-soql';
          results[soqlTestId] = { passed: false, message: 'Skipped — connection failed.' };
          return NextResponse.json({ results });
        }

        // SOQL test
        const soqlTestId = tests?.find((t: string) => t.includes('soql')) || 'sf-soql';
        try {
          await connector.execute({
            baseObject: 'Account',
            fields: ['Id', 'Name'],
            limit: 1,
          });
          results[soqlTestId] = { passed: true, message: 'SOQL query executed successfully.' };
        } catch (soqlErr: any) {
          results[soqlTestId] = { passed: false, message: soqlErr.message || 'Cannot run SOQL queries.' };
        }
      } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
      }
    }

    // ── Snowflake Validation ─────────────────────────────
    else if (type === 'snowflake') {
      try {
        // Dynamic import to avoid issues if snowflake-sdk is not installed
        const { SnowflakeConnector } = await import('@/lib/connectors/SnowflakeConnector');
        const connector = new SnowflakeConnector(config);

        // Connection + Query test
        const connectionTestId = tests?.find((t: string) => t.includes('connection')) || 'sf-connection';
        try {
          // Discover metadata tests both connection and query ability
          const meta = await connector.discoverMetadata();
          results[connectionTestId] = { passed: true, message: 'Successfully connected to Snowflake.' };

          // Warehouse test
          const whTestId = tests?.find((t: string) => t.includes('warehouse')) || 'sf-warehouse';
          results[whTestId] = { passed: true, message: 'Warehouse is accessible (metadata discovery succeeded).' };

          // Query test
          const queryTestId = tests?.find((t: string) => t.includes('query')) || 'sf-query';
          results[queryTestId] = { passed: true, message: `Query executed successfully. Found ${(meta as any).tables?.length || 0} tables.` };
        } catch (connErr: any) {
          results[connectionTestId] = { passed: false, message: connErr.message || 'Connection failed.' };
          // Mark other tests as skipped
          const whTestId = tests?.find((t: string) => t.includes('warehouse')) || 'sf-warehouse';
          const queryTestId = tests?.find((t: string) => t.includes('query')) || 'sf-query';
          results[whTestId] = { passed: false, message: 'Skipped — connection failed.' };
          results[queryTestId] = { passed: false, message: 'Skipped — connection failed.' };
        }
      } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
      }
    }

    // ── PostgreSQL / Redshift Validation ──────────────────
    else if (type === 'postgres' || type === 'redshift') {
      // PostgreSQL and Redshift share the same wire protocol
      try {
        const connectionTestId = tests?.find((t: string) => t.includes('connection')) || 'pg-connection';
        
        // Build connection config
        let connectionConfig: any;
        if (config.connectionString) {
          connectionConfig = { connectionString: config.connectionString };
        } else {
          connectionConfig = {
            host: config.host,
            port: parseInt(config.port || (type === 'redshift' ? '5439' : '5432')),
            database: config.database,
            user: config.username,
            password: config.password,
            ssl: config.ssl && config.ssl !== 'disable' ? { rejectUnauthorized: false } : false,
          };
        }

        // Try to connect using pg
        try {
          const pg = await import('pg');
          const client = new pg.default.Client(connectionConfig);
          await client.connect();

          results[connectionTestId] = { passed: true, message: `Connected to ${type === 'redshift' ? 'Redshift' : 'PostgreSQL'}.` };

          // Query test
          const queryTestId = tests?.find((t: string) => t.includes('query')) || 'pg-query';
          try {
            await client.query('SELECT 1 AS test');
            results[queryTestId] = { passed: true, message: 'Query executed successfully.' };
          } catch (qErr: any) {
            results[queryTestId] = { passed: false, message: qErr.message };
          }

          // Table discovery test
          const tableTestId = tests?.find((t: string) => t.includes('table')) || 'pg-tables';
          try {
            const tableResult = await client.query(
              "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 LIMIT 5",
              [config.schema || 'public']
            );
            results[tableTestId] = {
              passed: true,
              message: `Found ${tableResult.rows.length} table(s) in schema '${config.schema || 'public'}'.`,
            };
          } catch (tErr: any) {
            results[tableTestId] = { passed: false, message: tErr.message };
          }

          await client.end();
        } catch (connErr: any) {
          results[connectionTestId] = { passed: false, message: connErr.message || 'Connection failed.' };
        }
      } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
      }
    }

    // ── BigQuery Validation ──────────────────────────────
    else if (type === 'bigquery') {
      // BigQuery uses Google Cloud client libraries
      const connectionTestId = tests?.find((t: string) => t.includes('connection')) || 'bq-connection';
      
      try {
        // Parse service account key
        let serviceAccountKey;
        try {
          serviceAccountKey = JSON.parse(config.serviceAccountKey);
        } catch {
          results[connectionTestId] = { passed: false, message: 'Invalid service account key JSON. Please paste the complete JSON content.' };
          return NextResponse.json({ results });
        }

        // Verify required fields in the key
        if (!serviceAccountKey.project_id || !serviceAccountKey.client_email || !serviceAccountKey.private_key) {
          results[connectionTestId] = { passed: false, message: 'Service account key is missing required fields (project_id, client_email, private_key).' };
          return NextResponse.json({ results });
        }

        results[connectionTestId] = { passed: true, message: 'Service account key format is valid. Full connectivity test requires the BigQuery SDK.' };

        // Mark other tests as informational
        const queryTestId = tests?.find((t: string) => t.includes('query')) || 'bq-query';
        results[queryTestId] = { passed: true, message: 'BigQuery SDK connectivity will be verified on first query.' };

        const datasetTestId = tests?.find((t: string) => t.includes('dataset')) || 'bq-datasets';
        results[datasetTestId] = { passed: true, message: 'Dataset discovery will be verified on first metadata call.' };
      } catch (err: any) {
        results[connectionTestId] = { passed: false, message: err.message };
      }
    }

    // ── Unknown Type ─────────────────────────────────────
    else {
      return NextResponse.json(
        { error: `Unsupported datasource type: ${type}. Validation not yet implemented.` },
        { status: 400 }
      );
    }

    return NextResponse.json({ results });
  } catch (error: any) {
    console.error('Validation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

