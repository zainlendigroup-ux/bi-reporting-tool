import { DataSourceConnector, QueryPlan, ConnectorCapabilities, VirtualJoin } from './types';
import * as jsforce from 'jsforce';
import { redis, CACHE_TTL } from '../redis';
import crypto from 'crypto';

export interface SalesforceConfig {
  accessToken: string;
  instanceUrl: string;
  refreshToken?: string;
  clientId?: string;      // Optional - falls back to SALESFORCE_CLIENT_ID env var
  clientSecret?: string;  // Optional - falls back to SALESFORCE_CLIENT_SECRET env var
}

// Get OAuth credentials from config or environment variables
function getOAuthCredentials(config: SalesforceConfig) {
  return {
    clientId: config.clientId || process.env.SALESFORCE_CLIENT_ID || '',
    clientSecret: config.clientSecret || process.env.SALESFORCE_CLIENT_SECRET || '',
  };
}

export interface SalesforceObjectMetadata {
  name: string;
  label: string;
  fields: Array<{
    name: string;
    label: string;
    type: string;
    relationshipName: string | null;
    referenceTo: string[] | null;
  }>;
    relationships: Array<{
    name: string | null;
    childObject: string | null;
    field: string | null;
  }>;
}

export class SalesforceConnector implements DataSourceConnector {
  id = 'salesforce';
  capabilities: ConnectorCapabilities = {
    supportsJoins: true,
    supportsAggregates: true,
    maxRowsPerRequest: 2000,
    isReadOnly: true,
  };

  private conn: jsforce.Connection;
  private config: SalesforceConfig;
  private onTokenRefresh?: (newAccessToken: string) => Promise<void>;

  constructor(config: SalesforceConfig, onTokenRefresh?: (newAccessToken: string) => Promise<void>) {
    this.config = config;
    this.onTokenRefresh = onTokenRefresh;
    
    // Initialize connection WITHOUT oauth2 config to prevent jsforce's auto-refresh
    // We handle token refresh manually via refreshAccessToken()
    this.conn = new jsforce.Connection({
      accessToken: config.accessToken,
      instanceUrl: config.instanceUrl,
    });
  }

  /**
   * Refresh the access token using the refresh token
   * Returns the new access token or throws an error
   */
  async refreshAccessToken(): Promise<string> {
    const { clientId, clientSecret } = getOAuthCredentials(this.config);
    
    if (!this.config.refreshToken) {
      throw new Error('Refresh token not configured. Please update your data source with a refresh token.');
    }
    
    if (!clientId || !clientSecret) {
      throw new Error('OAuth credentials not configured. Set SALESFORCE_CLIENT_ID and SALESFORCE_CLIENT_SECRET environment variables, or provide them in data source settings.');
    }

    console.log('Attempting to refresh Salesforce access token...');
    
    // Determine the correct token endpoint
    // If instanceUrl contains 'sandbox', try test.salesforce.com, otherwise login.salesforce.com
    // Or use the instance URL directly if it's a My Domain
    let tokenUrl = `${this.config.instanceUrl}/services/oauth2/token`;
    
    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: this.config.refreshToken,
        }),
      });

      const data = await response.json();
      
      if (data.error) {
        // If first attempt failed, try the generic endpoints based on instance URL
        if (this.config.instanceUrl.includes('sandbox')) {
           tokenUrl = 'https://test.salesforce.com/services/oauth2/token';
        } else {
           tokenUrl = 'https://login.salesforce.com/services/oauth2/token';
        }
        
        console.log(`First refresh attempt failed (${data.error}), retrying with generic endpoint: ${tokenUrl}`);
        
        const retryResponse = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'refresh_token',
                client_id: clientId,
                client_secret: clientSecret,
                refresh_token: this.config.refreshToken,
            }),
        });
        
        const retryData = await retryResponse.json();
        if (retryData.error) {
             throw new Error(`Token refresh failed: ${retryData.error_description || retryData.error}`);
        }
        // If retry succeeded, use retryData
        data.access_token = retryData.access_token;
        data.instance_url = retryData.instance_url;
      }

      const newAccessToken = data.access_token;
      console.log('Successfully refreshed Salesforce access token');

      // Update the connection with new token (without oauth2 config to prevent auto-refresh)
      this.conn = new jsforce.Connection({
        instanceUrl: data.instance_url || this.config.instanceUrl,
        accessToken: newAccessToken,
      });

      // Update stored config
      this.config.accessToken = newAccessToken;
      if (data.instance_url) {
        this.config.instanceUrl = data.instance_url;
      }

      // Callback to persist the new token
      if (this.onTokenRefresh) {
        await this.onTokenRefresh(newAccessToken);
      }

      return newAccessToken;
    } catch (error: any) {
      console.error('Failed to refresh access token:', error);
      throw new Error(`Token refresh failed: ${error.message}`);
    }
  }

  /**
   * Execute a Salesforce API call with automatic token refresh on expiry
   */
  private async withAutoRefresh<T>(operation: () => Promise<T>, retryCount = 0): Promise<T> {
    const MAX_RETRIES = 2;
    
    try {
      return await operation();
    } catch (error: any) {
      const errorMessage = error.message || '';
      const errorCode = error.errorCode || '';
      
      console.log('Salesforce API Error:', errorCode, errorMessage);
      
      // Transient errors - just retry without token refresh
      const isTransientError = 
        errorMessage.includes('retry your request') ||
        errorMessage.includes('UNABLE_TO_LOCK_ROW') ||
        errorMessage.includes('REQUEST_RUNNING_TOO_LONG') ||
        errorCode === 'SERVER_UNAVAILABLE';
      
      if (isTransientError && retryCount < MAX_RETRIES) {
        console.log(`Transient error, retrying (attempt ${retryCount + 1})...`);
        await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1))); // Exponential backoff
        return this.withAutoRefresh(operation, retryCount + 1);
      }
      
      // Check if error is due to expired/invalid session (NOT transient errors)
      const isSessionError = 
        errorCode === 'INVALID_SESSION_ID' || 
        errorMessage.includes('INVALID_SESSION_ID') ||
        errorMessage.includes('Session expired') ||
        errorMessage.includes('invalid_grant') ||
        errorMessage.includes('expired access/refresh token');
      
      if (isSessionError) {
        // Get OAuth credentials from config or env vars
        const { clientId, clientSecret } = getOAuthCredentials(this.config);
        
        // Only try refresh if ALL OAuth components are properly configured
        const canRefresh = this.config.refreshToken && 
                          this.config.refreshToken.length > 10 && // Valid refresh token
                          clientId && clientId.length > 10 &&      // Valid client ID
                          clientSecret && clientSecret.length > 5; // Valid client secret
        
        if (canRefresh) {
          console.log('Session expired, attempting automatic token refresh...');
          try {
            await this.refreshAccessToken();
            // Retry the operation with new token
            return await operation();
          } catch (refreshError: any) {
            // If refresh fails, don't retry - just tell user to update access token
            console.error('Token refresh failed:', refreshError);
            const errorMsg = refreshError?.message || (typeof refreshError === 'string' ? refreshError : 'Unknown error');
            throw new Error(
              `Access token expired. Please get a new access token from Salesforce and update it in Data Sources. ` +
              `(Auto-refresh failed: ${errorMsg})`
            );
          }
        } else {
          // No valid refresh token configured - simple clear message
          throw new Error(
            `Salesforce access token expired. Please get a new access token and update it in Data Sources.`
          );
        }
      }
      throw error;
    }
  }

  async discoverMetadata(objectName?: string): Promise<SalesforceObjectMetadata | any> {
    try {
      return await this.withAutoRefresh(async () => {
        if (!objectName || objectName === 'undefined') {
          const res = await this.conn.describeGlobal();
          // Include standard objects, custom objects, and Data Cloud objects
          const filtered = res.sobjects.filter(s => 
            !s.name.includes('__share') && 
            !s.name.includes('__feed') &&
            (s.custom || s.name.endsWith('__dlm') || !s.name.includes('__'))
          );
          console.log(`Discovered ${filtered.length} objects from Salesforce`);
          return filtered;
        }

        const cacheKey = `metadata:sf:${this.config.instanceUrl}:${objectName}`;
        const cached = redis ? await redis.get(cacheKey) : null;
        if (cached) return cached;

        const describe = await this.conn.describe(objectName);
        
        const metadata: SalesforceObjectMetadata = {
          name: describe.name,
          label: describe.label,
          fields: describe.fields.map(f => ({
            name: f.name,
            label: f.label,
            type: f.type,
            relationshipName: f.relationshipName ?? null,
            referenceTo: f.referenceTo ?? null
          })),
          relationships: describe.childRelationships.map(r => ({
            name: r.relationshipName ?? null,
            childObject: r.childSObject ?? null,
            field: r.field ?? null
          }))
        };

        if (redis) {
          await redis.set(cacheKey, metadata, { ex: 3600 });
        }
        return metadata;
      });
    } catch (error: any) {
      console.error('Salesforce Metadata Error:', error);
      return { error: error.message || 'Failed to connect to Salesforce' };
    }
  }

  async execute(plan: QueryPlan): Promise<{ data: any[]; total: number }> {
    return await this.withAutoRefresh(async () => {
      const soql = plan.queryType === 'aggregate'
        ? this.buildAggregateSOQL(plan)
        : this.buildSOQL(plan);
      console.log('Executing SOQL:', soql);
      const result = await this.conn.query(soql);

      let records = result.records;
      // Flatten aggregate results (they have nested parent objects)
      if (plan.queryType === 'aggregate') {
        records = records.map((r: any) => this.flattenRecord(r));
      }

      return {
        data: records,
        total: result.totalSize
      };
    });
  }

  private buildSOQL(plan: QueryPlan) {
    // Salesforce SOQL Rules:
    // 1. PARENT LOOKUP (Child-to-Parent): Use dot notation - SELECT Account.Name FROM Contact
    // 2. CHILD RELATIONSHIP (Parent-to-Child): Use subquery - SELECT (SELECT Subject FROM Cases) FROM Account
    
    const baseFields: Set<string> = new Set();
    const childQueries: Map<string, Set<string>> = new Map();

    // Standard Salesforce child relationship names (these NEVER use __r in subqueries)
    const STANDARD_CHILD_RELS = [
      'Cases', 'Contacts', 'Opportunities', 'Leads', 'Tasks', 'Events', 
      'Notes', 'Attachments', 'AccountContactRoles', 'OpportunityLineItems',
      'ActivityHistories', 'OpenActivities', 'CampaignMembers', 'Assets',
      'Contracts', 'Orders', 'Quotes', 'ChildAccounts'
    ];

    console.log('Building SOQL with fieldMetadata:', JSON.stringify(plan.fieldMetadata, null, 2));

    // Helper to determine if a relationship path is a child relationship
    const isChildRelationship = (relPath: string, fullFieldName: string): boolean => {
      // 1. Check explicit metadata first
      if (plan.fieldMetadata?.[fullFieldName]?.isChild === true) {
        return true;
      }

      // 2. Check if it's a standard child relationship (with or without __r suffix that was incorrectly added)
      const cleanPath = relPath.replace(/__r$/, '');
      if (STANDARD_CHILD_RELS.includes(cleanPath)) {
        return true;
      }

      // 3. For custom child relationships: if it ends with __r but is NOT a lookup field pattern
      // Custom child relationships in Salesforce are named like "My_Custom_Children__r" 
      // But lookups are like "My_Lookup__r.Name" where the __r object has its own fields
      // This is tricky - we'll rely on metadata for custom ones
      
      return false;
    };

    // Helper to add fields uniquely
    const addField = (f: string) => {
      if (!f) return;
      
      if (f.includes('.')) {
        const parts = f.split('.');
        
        // Check if the FIRST part is a child relationship
        // e.g., "Cases.RecordType.Name" -> "Cases" is the child, "RecordType.Name" is a field within
        const firstPart = parts[0];
        const isFirstPartChild = plan.fieldMetadata?.[f]?.isChild === true || 
                                 STANDARD_CHILD_RELS.includes(firstPart) ||
                                 STANDARD_CHILD_RELS.includes(firstPart.replace(/__r$/, ''));
        
        console.log(`Processing field: ${f}, firstPart: ${firstPart}, isFirstPartChild: ${isFirstPartChild}`);

        if (isFirstPartChild) {
          // CHILD RELATIONSHIP: The first part is the child relationship
          // Everything after the first part is the field path within that child
          // e.g., "Cases.RecordType.Name" -> subquery: (SELECT RecordType.Name FROM Cases)
          const childRel = firstPart.replace(/__r$/, ''); // Clean the relationship name
          const fieldPath = parts.slice(1).join('.'); // "RecordType.Name" or just "Name"
          
          console.log(`  -> Detected as CHILD relationship, subquery: SELECT ${fieldPath} FROM ${childRel}`);
          
          if (!childQueries.has(childRel)) childQueries.set(childRel, new Set());
          childQueries.get(childRel)!.add(fieldPath);
        } else {
          // PARENT LOOKUP: Keep as dot notation
          // e.g., "Account.Name" or "RecordType.Name"
          console.log(`  -> Detected as PARENT lookup, keeping dot notation: ${f}`);
          baseFields.add(f);
        }
      } else {
        // Direct field on base object - query exactly what was selected
        // Do NOT auto-convert __c fields to __r.Name because:
        // - Picklist fields end in __c but are NOT relationships
        // - The user should explicitly select the Name field if they want it
        baseFields.add(f);
      }
    };

    // Add all fields from columns and groups
    plan.fields.forEach(addField);
    if (plan.groupRows) {
      plan.groupRows.forEach(addField);
    }

    const subQueries = Array.from(childQueries.entries()).map(([rel, fields]) => {
      return `(SELECT ${Array.from(fields).join(', ')} FROM ${rel})`;
    });

    const allSelectFields = [...Array.from(baseFields), ...subQueries].join(', ');
    const whereClause = this.buildWhereClause(plan.filters || []);
    
    // ORDER BY (detail queries)
    let orderByClause = '';
    if (plan.sorting?.length) {
      orderByClause = ` ORDER BY ${plan.sorting.map(s => `${s.field} ${s.direction}`).join(', ')}`;
    }

    const soql = `SELECT ${allSelectFields} FROM ${plan.baseObject}${whereClause}${orderByClause} LIMIT ${plan.limit || 100}`;
    console.log('Final SOQL:', soql);
    return soql;
  }

  private buildWhereClause(filters: Array<{ field: string; operator: string; value: any }> = []) {
    if (!filters || !filters.length) return '';

    const conditions = filters.map(f => {
      // NULL checks
      if (f.value === null || f.value === undefined) {
        return `${f.field} ${f.operator === '!=' ? '!=' : '='} null`;
      }
      // IN / NOT IN
      if (f.operator === 'IN' || f.operator === 'NOT IN') {
        const values = Array.isArray(f.value) ? f.value : [f.value];
        const formatted = values.map((v: any) => `'${String(v).replace(/'/g, "\\'")}'`).join(', ');
        return `${f.field} ${f.operator} (${formatted})`;
      }
      // LIKE
      if (f.operator === 'LIKE') {
        return `${f.field} LIKE '${String(f.value).replace(/'/g, "\\'")}'`;
      }
      // Numeric / boolean (don't quote)
      if (typeof f.value === 'number' || typeof f.value === 'boolean') {
        return `${f.field} ${f.operator} ${f.value}`;
      }
      // SOQL date literals (TODAY, LAST_N_DAYS:7, etc.)
      const dateLiterals = [
        'TODAY', 'YESTERDAY', 'TOMORROW', 'THIS_WEEK', 'LAST_WEEK',
        'THIS_MONTH', 'LAST_MONTH', 'THIS_QUARTER', 'LAST_QUARTER',
        'THIS_YEAR', 'LAST_YEAR', 'LAST_N_DAYS:', 'NEXT_N_DAYS:',
      ];
      if (typeof f.value === 'string') {
        if (dateLiterals.some(dl => f.value.toUpperCase().startsWith(dl))) {
          return `${f.field} ${f.operator} ${f.value}`;
        }
        // ISO date (don't quote)
        if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}.*)?$/.test(f.value)) {
          return `${f.field} ${f.operator} ${f.value}`;
        }
      }
      // Default: quoted string
      return `${f.field} ${f.operator} '${String(f.value).replace(/'/g, "\\'")}'`;
    });

    return ` WHERE ${conditions.join(' AND ')}`;
  }

  /**
   * Build SOQL for aggregate queries (GROUP BY)
   */
  private buildAggregateSOQL(plan: QueryPlan): string {
    const dimensions = plan.fields; // In aggregate mode, fields = dimensions

    // Aggregate expressions
    const aggregates = (plan.measures || []).map(m => {
      const alias = m.alias || `${m.aggregation}_${m.field === '*' || m.field === 'Id' ? 'Records' : m.field.replace(/\./g, '_')}`;
      if (m.field === '*' || m.field === 'Id') {
        return `COUNT(Id) ${alias}`;
      }
      return `${m.aggregation}(${m.field}) ${alias}`;
    });

    const selectParts = [...dimensions, ...aggregates];
    const whereClause = this.buildWhereClause(plan.filters || []);
    const groupByClause = dimensions.length > 0 ? ` GROUP BY ${dimensions.join(', ')}` : '';

    // ORDER BY (prefer sorting spec, else default to first aggregate DESC)
    let orderByClause = '';
    if (plan.sorting?.length) {
      orderByClause = ` ORDER BY ${plan.sorting.map(s => `${s.field} ${s.direction}`).join(', ')}`;
    } else if (aggregates.length > 0 && plan.measures?.[0]) {
      const first = plan.measures[0];
      const expr = first.field === '*' || first.field === 'Id'
        ? 'COUNT(Id)' : `${first.aggregation}(${first.field})`;
      orderByClause = ` ORDER BY ${expr} DESC`;
    }

    const soql = `SELECT ${selectParts.join(', ')} FROM ${plan.baseObject}${whereClause}${groupByClause}${orderByClause} LIMIT ${plan.limit || 2000}`;
    console.log('Aggregate SOQL:', soql);
    return soql;
  }

  /**
   * Flatten a record: resolve nested parent lookups into dot-notation keys
   */
  private flattenRecord(record: any): any {
    const flat: any = {};
    const walk = (obj: any, prefix: string) => {
      Object.keys(obj).forEach(key => {
        if (key === 'attributes') return;
        const val = obj[key];
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (val && typeof val === 'object' && !Array.isArray(val) && !val.records) {
          walk(val, fullKey);
        } else {
          flat[fullKey] = val;
        }
      });
    };
    walk(record, '');
    return flat;
  }

  /**
   * Execute query with virtual joins (for DMO/Data Cloud objects)
   * This method handles relationships that don't exist natively in Salesforce
   */
  async executeWithVirtualJoins(plan: QueryPlan): Promise<{ data: any[]; total: number }> {
    console.log('Executing with Virtual Joins:', JSON.stringify(plan.virtualJoins, null, 2));

    // Step 1: Separate fields into primary (native) and virtual join fields
    const primaryFields: string[] = [];
    const virtualFieldsByJoin: Map<string, string[]> = new Map();

    plan.fields.forEach(field => {
      const metadata = plan.fieldMetadata?.[field];
      if (metadata?.isVirtual && metadata?.virtualJoinId) {
        // This field belongs to a virtual join
        const joinId = metadata.virtualJoinId;
        if (!virtualFieldsByJoin.has(joinId)) {
          virtualFieldsByJoin.set(joinId, []);
        }
        // Remove the join prefix to get the actual field name
        // e.g., "FieldTracker.Status__c" -> "Status__c"
        const parts = field.split('.');
        const actualField = parts.slice(1).join('.');
        virtualFieldsByJoin.get(joinId)!.push(actualField);
      } else {
        // This is a primary (native) field
        primaryFields.push(field);
      }
    });

    // Step 2: Execute primary query
    const primaryPlan: QueryPlan = {
      ...plan,
      fields: primaryFields,
      virtualJoins: undefined // Don't pass to native execution
    };

    // Make sure we always fetch the localKey for joining
    if (plan.virtualJoins?.length) {
      plan.virtualJoins.forEach(vj => {
        if (!primaryFields.includes(vj.localKey)) {
          primaryPlan.fields.push(vj.localKey);
        }
      });
    }

    console.log('Executing primary query with fields:', primaryPlan.fields);
    const primaryResult = await this.execute(primaryPlan);
    let mergedData = primaryResult.data;

    // Step 3: Execute virtual join queries
    if (plan.virtualJoins?.length) {
      for (const virtualJoin of plan.virtualJoins) {
        const joinFields = virtualFieldsByJoin.get(virtualJoin.id) || [];
        
        if (joinFields.length === 0) {
          console.log(`No fields selected for virtual join: ${virtualJoin.name}`);
          continue;
        }

        // Always include the foreign key for matching
        if (!joinFields.includes(virtualJoin.foreignKey)) {
          joinFields.push(virtualJoin.foreignKey);
        }

        // Extract join keys from primary results
        const joinKeys = mergedData
          .map(record => record[virtualJoin.localKey])
          .filter(key => key != null);

        if (joinKeys.length === 0) {
          console.log(`No join keys found for virtual join: ${virtualJoin.name}`);
          continue;
        }

        console.log(`Executing virtual join "${virtualJoin.name}" with ${joinKeys.length} keys`);

        // Build and execute the virtual join query
        const vjResult = await this.executeVirtualJoinQuery(
          virtualJoin,
          joinFields,
          joinKeys
        );

        // Merge results with application-level join
        mergedData = this.mergeVirtualJoinResults(
          mergedData,
          vjResult,
          virtualJoin
        );

        // Handle nested children (multi-level joins)
        if (virtualJoin.children?.length) {
          mergedData = await this.executeNestedVirtualJoins(
            mergedData,
            virtualJoin.children,
            virtualFieldsByJoin,
            virtualJoin.name
          );
        }
      }
    }

    return {
      data: mergedData,
      total: primaryResult.total
    };
  }

  /**
   * Execute a single virtual join query with chunking for large datasets
   * Salesforce SOQL has a ~100k character limit and IN clause best practices suggest 200-500 items max
   */
  private async executeVirtualJoinQuery(
    virtualJoin: VirtualJoin,
    fields: string[],
    joinKeys: any[]
  ): Promise<any[]> {
    const CHUNK_SIZE = 400; // Safe limit for IN clause (Salesforce ID is 18 chars + quotes + comma = ~22 chars, 400 * 22 = ~8800 chars)
    
    // Remove duplicates and null values
    const uniqueKeys = Array.from(new Set(joinKeys.filter(k => k != null)));
    
    // If small enough, execute single query
    if (uniqueKeys.length <= CHUNK_SIZE) {
      return this.executeSingleVirtualJoinQuery(virtualJoin, fields, uniqueKeys);
    }

    // Chunk large datasets
    console.log(`Chunking virtual join "${virtualJoin.name}": ${uniqueKeys.length} keys into ${Math.ceil(uniqueKeys.length / CHUNK_SIZE)} batches`);
    
    const allResults: any[] = [];
    const chunks: any[][] = [];
    
    for (let i = 0; i < uniqueKeys.length; i += CHUNK_SIZE) {
      chunks.push(uniqueKeys.slice(i, i + CHUNK_SIZE));
    }

    // Execute chunks in parallel (max 5 concurrent to avoid rate limits)
    const CONCURRENT_LIMIT = 5;
    for (let i = 0; i < chunks.length; i += CONCURRENT_LIMIT) {
      const batch = chunks.slice(i, i + CONCURRENT_LIMIT);
      const batchResults = await Promise.all(
        batch.map(chunk => this.executeSingleVirtualJoinQuery(virtualJoin, fields, chunk))
      );
      allResults.push(...batchResults.flat());
    }

    console.log(`Virtual join "${virtualJoin.name}" returned ${allResults.length} total records from ${chunks.length} chunks`);
    return allResults;
  }

  /**
   * Execute a single chunk of virtual join query
   */
  private async executeSingleVirtualJoinQuery(
    virtualJoin: VirtualJoin,
    fields: string[],
    joinKeys: any[]
  ): Promise<any[]> {
    const formattedKeys = joinKeys.map(k => `'${String(k).replace(/'/g, "\\'")}'`).join(', ');
    
    const soql = `SELECT ${fields.join(', ')} FROM ${virtualJoin.targetObject} WHERE ${virtualJoin.foreignKey} IN (${formattedKeys})`;
    
    console.log(`Virtual Join SOQL (${joinKeys.length} keys):`, soql.substring(0, 200) + '...');
    
    try {
      const result = await this.conn.query(soql);
      console.log(`Virtual join "${virtualJoin.name}" returned ${result.totalSize} records`);
      if (result.totalSize > 0) {
        console.log('Sample virtual join record:', JSON.stringify(result.records[0], null, 2));
      }
      return result.records;
    } catch (error: any) {
      console.error(`Virtual join query failed for ${virtualJoin.name}:`, error.message);
      console.error('Full error:', error);
      return [];
    }
  }

  /**
   * Merge virtual join results with primary data using application-level join
   */
  private mergeVirtualJoinResults(
    primaryData: any[],
    virtualJoinData: any[],
    virtualJoin: VirtualJoin
  ): any[] {
    console.log(`Merging virtual join "${virtualJoin.name}": ${primaryData.length} primary records, ${virtualJoinData.length} virtual join records`);
    
    // Create a lookup map for faster matching
    const lookupMap = new Map<string, any[]>();
    
    virtualJoinData.forEach(record => {
      const key = String(record[virtualJoin.foreignKey] || '');
      if (!lookupMap.has(key)) {
        lookupMap.set(key, []);
      }
      lookupMap.get(key)!.push(record);
    });

    console.log(`Lookup map has ${lookupMap.size} unique foreign keys`);
    if (lookupMap.size > 0) {
      console.log('Sample foreign keys in lookup:', Array.from(lookupMap.keys()).slice(0, 3));
    }
    if (primaryData.length > 0) {
      console.log('Sample local keys from primary:', primaryData.slice(0, 3).map(r => r[virtualJoin.localKey]));
    }

    // Merge based on join type
    const result = primaryData.map(primaryRecord => {
      const key = String(primaryRecord[virtualJoin.localKey] || '');
      const matchedRecords = lookupMap.get(key) || [];

      if (virtualJoin.joinType === 'INNER' && matchedRecords.length === 0) {
        // INNER JOIN: Skip records without matches
        return null;
      }

      // Merge the first matched record (for 1:1 or first of 1:N)
      const merged = { ...primaryRecord };
      
      if (matchedRecords.length > 0) {
        const matchedRecord = matchedRecords[0];
        // Add virtual join fields with prefix
        Object.keys(matchedRecord).forEach(field => {
          if (field !== 'attributes') {
            merged[`${virtualJoin.name}.${field}`] = matchedRecord[field];
          }
        });
        
        // Store all matched records for potential multi-row handling
        merged[`_${virtualJoin.name}_all`] = matchedRecords;
      }

      return merged;
    }).filter(record => record !== null);
    
    console.log(`After merge: ${result.length} records (joinType: ${virtualJoin.joinType})`);
    return result;
  }

  /**
   * Execute nested virtual joins (multi-level relationships)
   */
  private async executeNestedVirtualJoins(
    data: any[],
    children: VirtualJoin[],
    virtualFieldsByJoin: Map<string, string[]>,
    parentPrefix: string
  ): Promise<any[]> {
    let result = data;

    for (const childJoin of children) {
      const childFields = virtualFieldsByJoin.get(childJoin.id) || [];
      
      if (childFields.length === 0) {
        console.log(`No fields selected for nested virtual join: ${childJoin.name}`);
        continue;
      }

      // Always include foreign key
      if (!childFields.includes(childJoin.foreignKey)) {
        childFields.push(childJoin.foreignKey);
      }

      // Extract join keys from parent virtual join results
      const joinKeys = result
        .map(record => record[`${parentPrefix}.${childJoin.localKey}`])
        .filter(key => key != null);

      if (joinKeys.length === 0) {
        console.log(`No join keys found for nested virtual join: ${childJoin.name}`);
        continue;
      }

      console.log(`Executing nested virtual join "${childJoin.name}" with ${joinKeys.length} keys`);

      const childResult = await this.executeVirtualJoinQuery(
        childJoin,
        childFields,
        joinKeys
      );

      // Merge child results
      const childLookup = new Map<string, any[]>();
      childResult.forEach(record => {
        const key = record[childJoin.foreignKey];
        if (!childLookup.has(key)) {
          childLookup.set(key, []);
        }
        childLookup.get(key)!.push(record);
      });

      result = result.map(record => {
        const parentKey = record[`${parentPrefix}.${childJoin.localKey}`];
        const matchedRecords = childLookup.get(parentKey) || [];

        if (childJoin.joinType === 'INNER' && matchedRecords.length === 0) {
          return null;
        }

        const merged = { ...record };
        if (matchedRecords.length > 0) {
          const matchedRecord = matchedRecords[0];
          Object.keys(matchedRecord).forEach(field => {
            if (field !== 'attributes') {
              merged[`${childJoin.name}.${field}`] = matchedRecord[field];
            }
          });
        }

        return merged;
      }).filter(record => record !== null);

      // Recursively handle deeper nesting
      if (childJoin.children?.length) {
        result = await this.executeNestedVirtualJoins(
          result,
          childJoin.children,
          virtualFieldsByJoin,
          childJoin.name
        );
      }
    }

    return result;
  }
}

