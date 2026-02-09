export interface ConnectorCapabilities {
  supportsJoins: boolean;
  supportsAggregates: boolean;
  maxRowsPerRequest: number;
  isReadOnly: boolean;
}

// Virtual Join - for relationships that don't exist natively in Salesforce
// Used to connect CRM objects with Data Cloud (DMO) objects
export interface VirtualJoin {
  id: string;                      // Unique identifier for this join
  name: string;                    // User-defined display name (e.g., "FieldTracker")
  targetObject: string;            // Target object API name (e.g., "Field_Tracker__dlm")
  localKey: string;                // Field on parent object (e.g., "Id")
  foreignKey: string;              // Field on target object (e.g., "Opportunity_Id__c")
  joinType: 'LEFT' | 'INNER';      // LEFT = include all parent records, INNER = only matches
  isDataCloud?: boolean;           // Flag for DMO objects (optional, auto-detected via __dlm)
  parentId?: string;               // Parent virtual join ID (for multi-level nesting)
  children?: VirtualJoin[];        // Nested virtual joins (for multi-level relationships)
}

// Native Salesforce relationship (existing)
export interface NativeJoin {
  relationshipName: string;        // Salesforce relationship name
  relatedObject: string;           // Related object API name
  childObject?: string;            // Child object (for compatibility)
  name?: string;                   // Display name
  isChild: boolean;                // true = child subquery, false = parent lookup
}

// Report Type configuration stored in Supabase
export interface ReportTypeConfig {
  joins?: NativeJoin[];            // Native Salesforce relationships
  virtualJoins?: VirtualJoin[];    // Custom virtual relationships (DMO)
}

export interface QueryPlan {
  baseObject: string;
  fields: string[]; // e.g., "Name", "Account.Owner.Name", "FieldTracker.Status__c"
  filters?: Array<{ field: string; operator: string; value: any }>;
  groupBy?: string[];
  groupRows?: string[];
  fieldMetadata?: Record<string, { isChild: boolean; isVirtual?: boolean; virtualJoinId?: string }>;
  virtualJoins?: VirtualJoin[];    // Virtual joins to execute
  limit?: number;
  offset?: number;

  // V2 — Tableau Foundations
  queryType?: 'detail' | 'aggregate';
  measures?: Array<{ field: string; aggregation: string; alias?: string }>;
  sorting?: Array<{ field: string; direction: string }>;
}

// Result from virtual join execution
export interface VirtualJoinResult {
  joinId: string;                  // Which virtual join this belongs to
  data: any[];                     // Records from the virtual join query
  keyField: string;                // The foreign key field used for matching
}

export interface DataSourceConnector {
  id: string;
  capabilities: ConnectorCapabilities;
  discoverMetadata(objectName?: string): Promise<any>;
  execute(plan: QueryPlan): Promise<{ data: any[]; total: number }>;
  executeWithVirtualJoins?(plan: QueryPlan): Promise<{ data: any[]; total: number }>;
  extractBulk?(plan: QueryPlan): Promise<any>;
  testConnection?(): Promise<{ success: boolean; message: string }>;
}

// Cross-Source Join - for joining data between different data sources
// E.g., Salesforce Opportunity -> Snowflake Revenue Metrics
export interface CrossSourceJoin {
  id: string;
  name: string;
  sourceDataSourceId: string;        // Primary data source ID
  targetDataSourceId: string;        // Secondary data source ID
  sourceObject: string;              // Object in source (e.g., "Opportunity")
  targetObject: string;              // Object in target (e.g., "REVENUE_METRICS")
  sourceKey: string;                 // Join key in source (e.g., "Id")
  targetKey: string;                 // Join key in target (e.g., "SALESFORCE_OPPORTUNITY_ID")
  joinType: 'LEFT' | 'INNER';
}

// Snowflake configuration
export interface SnowflakeConfig {
  account: string;
  username: string;
  password?: string;
  privateKey?: string;
  privateKeyPass?: string;
  warehouse: string;
  database: string;
  schema?: string;
  role?: string;
  timeout?: number;
}

// Salesforce configuration
export interface SalesforceConfig {
  accessToken: string;
  instanceUrl: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
}

