export interface ConnectorCapabilities {
  supportsJoins: boolean;
  supportsAggregates: boolean;
  maxRowsPerRequest: number;
  isReadOnly: boolean;
}

export interface QueryPlan {
  baseObject: string;
  fields: string[]; // e.g., "Name", "Account.Owner.Name"
  filters: Array<{ field: string; operator: string; value: any }>;
  groupBy?: string[];
  limit?: number;
  offset?: number;
}

export interface DataSourceConnector {
  id: string;
  capabilities: ConnectorCapabilities;
  discoverMetadata(): Promise<any>;
  execute(plan: QueryPlan): Promise<{ data: any[]; total: number }>;
  extractBulk?(plan: QueryPlan): Promise<any>;
}

