import { DataSourceConnector, QueryPlan, ConnectorCapabilities } from './types';
import { redis } from '../redis';

/**
 * Snowflake connection configuration
 * Supports both Username/Password and Key-Pair authentication
 */
export interface SnowflakeConfig {
  // Account Info
  account: string;           // e.g., 'xy12345.us-east-1'
  
  // Authentication - Option 1: Username/Password
  username: string;
  password?: string;
  
  // Authentication - Option 2: Key-Pair (more secure)
  privateKey?: string;       // RSA private key in PEM format
  privateKeyPass?: string;   // Passphrase if key is encrypted
  
  // Connection Details
  warehouse: string;         // e.g., 'COMPUTE_WH'
  database: string;          // e.g., 'ANALYTICS_DB'
  schema?: string;           // e.g., 'PUBLIC' or 'REPORTING'
  role?: string;             // e.g., 'ANALYST_ROLE'
  
  // Optional Settings
  timeout?: number;          // Query timeout in seconds
}

export interface SnowflakeObjectMetadata {
  name: string;
  label: string;
  type: 'TABLE' | 'VIEW';
  schema: string;
  database: string;
  fields: Array<{
    name: string;
    label: string;
    type: string;
    nullable: boolean;
  }>;
}

/**
 * Snowflake Data Warehouse Connector
 * 
 * Provides read-only access to Snowflake for analytics and reporting.
 * Supports both username/password and key-pair authentication.
 */
export class SnowflakeConnector implements DataSourceConnector {
  id = 'snowflake';
  capabilities: ConnectorCapabilities = {
    supportsJoins: true,
    supportsAggregates: true,
    maxRowsPerRequest: 10000,
    isReadOnly: true,
  };

  private config: SnowflakeConfig;
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  constructor(config: SnowflakeConfig) {
    this.config = config;
  }

  /**
   * Get Snowflake REST API base URL
   */
  private getBaseUrl(): string {
    // Snowflake account format: account_identifier or account_identifier.region.cloud
    const account = this.config.account.replace('.snowflakecomputing.com', '');
    return `https://${account}.snowflakecomputing.com`;
  }

  /**
   * Authenticate with Snowflake and get access token
   */
  private async authenticate(): Promise<string> {
    // Check if we have a valid cached token
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const baseUrl = this.getBaseUrl();
    
    try {
      // Use key-pair if available, otherwise username/password
      const authPayload = this.config.privateKey
        ? await this.getKeyPairAuthPayload()
        : this.getPasswordAuthPayload();

      const response = await fetch(`${baseUrl}/session/v1/login-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          data: {
            ...authPayload,
            ACCOUNT_NAME: this.config.account.split('.')[0].toUpperCase(),
            WAREHOUSE: this.config.warehouse,
            DATABASE: this.config.database,
            SCHEMA: this.config.schema || 'PUBLIC',
            ROLE: this.config.role,
          }
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Snowflake authentication failed');
      }

      this.accessToken = result.data.token;
      // Token typically valid for 4 hours, refresh at 3.5 hours
      this.tokenExpiry = Date.now() + (3.5 * 60 * 60 * 1000);

      console.log('Snowflake authentication successful');
      return this.accessToken!;
    } catch (error: any) {
      console.error('Snowflake authentication error:', error);
      throw new Error(`Snowflake authentication failed: ${error.message}`);
    }
  }

  /**
   * Get password authentication payload
   */
  private getPasswordAuthPayload() {
    return {
      LOGIN_NAME: this.config.username,
      PASSWORD: this.config.password,
    };
  }

  /**
   * Get key-pair authentication payload (JWT)
   * Note: Full implementation requires crypto library for JWT signing
   */
  private async getKeyPairAuthPayload() {
    // For key-pair auth, we need to generate a JWT token
    // This is a simplified version - full implementation would use crypto
    const crypto = await import('crypto');
    
    const account = this.config.account.split('.')[0].toUpperCase();
    const username = this.config.username.toUpperCase();
    const qualifiedUsername = `${account}.${username}`;
    
    // Create JWT header and payload
    const header = {
      alg: 'RS256',
      typ: 'JWT'
    };
    
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: qualifiedUsername,
      sub: qualifiedUsername,
      iat: now,
      exp: now + 3600, // 1 hour expiry
    };

    // Base64 encode header and payload
    const base64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
    const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signatureInput = `${base64Header}.${base64Payload}`;

    // Sign with private key
    const privateKey = this.config.privateKeyPass
      ? crypto.createPrivateKey({
          key: this.config.privateKey!,
          passphrase: this.config.privateKeyPass,
        })
      : crypto.createPrivateKey(this.config.privateKey!);

    const signature = crypto.sign('sha256', Buffer.from(signatureInput), privateKey);
    const base64Signature = signature.toString('base64url');

    const jwt = `${signatureInput}.${base64Signature}`;

    return {
      LOGIN_NAME: this.config.username,
      AUTHENTICATOR: 'SNOWFLAKE_JWT',
      TOKEN: jwt,
    };
  }

  /**
   * Execute a SQL query against Snowflake
   */
  private async executeQuery(sql: string): Promise<any> {
    const token = await this.authenticate();
    const baseUrl = this.getBaseUrl();

    console.log('Executing Snowflake SQL:', sql.substring(0, 200) + (sql.length > 200 ? '...' : ''));

    const response = await fetch(`${baseUrl}/api/v2/statements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Snowflake Token="${token}"`,
        'X-Snowflake-Authorization-Token-Type': 'KEYPAIR_JWT',
      },
      body: JSON.stringify({
        statement: sql,
        timeout: this.config.timeout || 60,
        database: this.config.database,
        schema: this.config.schema || 'PUBLIC',
        warehouse: this.config.warehouse,
        role: this.config.role,
      }),
    });

    const result = await response.json();

    if (result.code && result.code !== '090001') {
      throw new Error(result.message || `Snowflake query failed: ${result.code}`);
    }

    // Handle async query (poll for results if needed)
    if (result.statementStatusUrl) {
      return this.pollForResults(result.statementHandle, token);
    }

    return this.parseQueryResult(result);
  }

  /**
   * Poll for async query results
   */
  private async pollForResults(statementHandle: string, token: string): Promise<any> {
    const baseUrl = this.getBaseUrl();
    const maxAttempts = 60; // Max 5 minutes (60 * 5 seconds)
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const response = await fetch(
        `${baseUrl}/api/v2/statements/${statementHandle}`,
        {
          headers: {
            'Authorization': `Snowflake Token="${token}"`,
          },
        }
      );

      const result = await response.json();

      if (result.statementStatusCode === 'SUCCESS') {
        return this.parseQueryResult(result);
      }

      if (result.statementStatusCode === 'FAILED_WITH_ERROR') {
        throw new Error(result.message || 'Snowflake query failed');
      }

      // Wait 5 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 5000));
    }

    throw new Error('Snowflake query timed out');
  }

  /**
   * Parse Snowflake query result into standard format
   */
  private parseQueryResult(result: any): { data: any[]; total: number } {
    const columns = result.resultSetMetaData?.rowType || [];
    const rows = result.data || [];

    const records = rows.map((row: any[]) => {
      const record: any = {};
      columns.forEach((col: any, index: number) => {
        record[col.name] = row[index];
      });
      return record;
    });

    return {
      data: records,
      total: result.resultSetMetaData?.numRows || records.length,
    };
  }

  /**
   * Discover metadata - list tables/views or describe a specific table
   */
  async discoverMetadata(objectName?: string): Promise<SnowflakeObjectMetadata | any> {
    try {
      if (!objectName || objectName === 'undefined') {
        // List all tables and views
        const schema = this.config.schema || 'PUBLIC';
        const sql = `
          SELECT 
            TABLE_NAME as name,
            TABLE_TYPE as type,
            TABLE_SCHEMA as schema,
            TABLE_CATALOG as database,
            COMMENT as description
          FROM ${this.config.database}.INFORMATION_SCHEMA.TABLES
          WHERE TABLE_SCHEMA = '${schema}'
          ORDER BY TABLE_NAME
        `;

        const result = await this.executeQuery(sql);
        
        const objects = result.data.map((row: any) => ({
          name: row.NAME || row.name,
          label: row.NAME || row.name,
          type: row.TYPE || row.type,
          schema: row.SCHEMA || row.schema,
          database: row.DATABASE || row.database,
        }));

        console.log(`Discovered ${objects.length} objects from Snowflake`);
        return objects;
      }

      // Describe specific table/view
      const cacheKey = `metadata:snowflake:${this.config.account}:${this.config.database}:${objectName}`;
      const cached = redis ? await redis.get(cacheKey) : null;
      if (cached) return cached;

      const schema = this.config.schema || 'PUBLIC';
      const sql = `
        SELECT 
          COLUMN_NAME as name,
          DATA_TYPE as type,
          IS_NULLABLE as nullable,
          COMMENT as description
        FROM ${this.config.database}.INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = '${schema}'
          AND TABLE_NAME = '${objectName}'
        ORDER BY ORDINAL_POSITION
      `;

      const result = await this.executeQuery(sql);

      const metadata: SnowflakeObjectMetadata = {
        name: objectName,
        label: objectName,
        type: 'TABLE',
        schema: schema,
        database: this.config.database,
        fields: result.data.map((col: any) => ({
          name: col.NAME || col.name,
          label: col.NAME || col.name,
          type: this.mapSnowflakeType(col.TYPE || col.type),
          nullable: (col.NULLABLE || col.nullable) === 'YES',
        })),
      };

      if (redis) {
        await redis.set(cacheKey, metadata, { ex: 3600 });
      }

      return metadata;
    } catch (error: any) {
      console.error('Snowflake Metadata Error:', error);
      return { error: error.message || 'Failed to connect to Snowflake' };
    }
  }

  /**
   * Map Snowflake data types to simplified types
   */
  private mapSnowflakeType(sfType: string): string {
    const type = sfType.toUpperCase();
    if (type.includes('VARCHAR') || type.includes('STRING') || type.includes('TEXT')) return 'string';
    if (type.includes('NUMBER') || type.includes('INT') || type.includes('FLOAT') || type.includes('DECIMAL')) return 'number';
    if (type.includes('BOOLEAN')) return 'boolean';
    if (type.includes('DATE')) return 'date';
    if (type.includes('TIME') || type.includes('TIMESTAMP')) return 'datetime';
    if (type.includes('VARIANT') || type.includes('OBJECT') || type.includes('ARRAY')) return 'json';
    return 'string';
  }

  /**
   * Execute a query plan
   */
  async execute(plan: QueryPlan): Promise<{ data: any[]; total: number }> {
    const sql = this.buildSQL(plan);
    console.log('Executing Snowflake Query:', sql);
    return this.executeQuery(sql);
  }

  /**
   * Build SQL from query plan
   */
  private buildSQL(plan: QueryPlan): string {
    const schema = this.config.schema || 'PUBLIC';
    const fields = plan.fields.length > 0 ? plan.fields.join(', ') : '*';
    
    let sql = `SELECT ${fields} FROM ${schema}.${plan.baseObject}`;

    // Add WHERE clause
    if (plan.filters && plan.filters.length > 0) {
      const conditions = plan.filters.map(f => {
        const value = typeof f.value === 'string' ? `'${f.value}'` : f.value;
        return `${f.field} ${f.operator} ${value}`;
      });
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    // Add GROUP BY
    if (plan.groupBy && plan.groupBy.length > 0) {
      sql += ` GROUP BY ${plan.groupBy.join(', ')}`;
    }

    // Add LIMIT
    sql += ` LIMIT ${plan.limit || 1000}`;

    return sql;
  }

  /**
   * Test connection to Snowflake
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.authenticate();
      const result = await this.executeQuery('SELECT CURRENT_VERSION() as version');
      return {
        success: true,
        message: `Connected to Snowflake ${result.data[0]?.VERSION || result.data[0]?.version || 'successfully'}`,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Failed to connect to Snowflake',
      };
    }
  }
}

