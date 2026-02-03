import { DataSourceConnector, QueryPlan, ConnectorCapabilities } from './types';
import * as jsforce from 'jsforce';
import { redis, CACHE_TTL } from '../redis';
import crypto from 'crypto';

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

  constructor(config: { accessToken: string; instanceUrl: string }) {
    this.conn = new jsforce.Connection({
      accessToken: config.accessToken,
      instanceUrl: config.instanceUrl,
    });
  }

  /**
   * Discovers objects, fields, and their relationships.
   * This is the "Metadata Discovery" phase that powers the report builder.
   */
  async discoverMetadata(objectName?: string): Promise<SalesforceObjectMetadata | any> {
    if (!objectName) {
      const res = await this.conn.describeGlobal();
      return res.sobjects; // Return list of all objects
    }

    const cacheKey = `metadata:sf:${this.conn.instanceUrl}:${objectName}`;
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
  }

  async execute(plan: QueryPlan) {
    const soql = this.buildSOQL(plan);
    const result = await this.conn.query(soql);
    return {
      data: result.records,
      total: result.totalSize,
    };
  }

  private buildSOQL(plan: QueryPlan) {
    // plan.fields can contain relationship paths like "Account.Owner.Name"
    const selectClause = plan.fields.join(', ');
    const whereClause = this.buildWhereClause(plan.filters);
    return `SELECT ${selectClause} FROM ${plan.baseObject}${whereClause} LIMIT ${plan.limit || 100}`;
  }

  private buildWhereClause(filters: QueryPlan['filters']) {
    if (!filters.length) return '';
    const conditions = filters.map(f => `${f.field} ${f.operator} '${f.value}'`);
    return ` WHERE ${conditions.join(' AND ')}`;
  }
}
