import { DataSourceConnector, QueryPlan, ConnectorCapabilities } from './types';
import { Client } from 'pg';

export class PostgresConnector implements DataSourceConnector {
  id = 'postgres';
  capabilities: ConnectorCapabilities = {
    supportsJoins: true,
    supportsAggregates: true,
    maxRowsPerRequest: 5000,
    isReadOnly: true,
  };

  private client: Client;

  constructor(config: { connectionString: string }) {
    this.client = new Client({
      connectionString: config.connectionString,
      ssl: { rejectUnauthorized: false }
    });
  }

  async discoverMetadata() {
    await this.client.connect();
    const res = await this.client.query(`
      SELECT table_name, column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public'
    `);
    await this.client.end();
    
    // Group by table_name
    return res.rows.reduce((acc: any, row) => {
      if (!acc[row.table_name]) acc[row.table_name] = [];
      acc[row.table_name].push({ name: row.column_name, type: row.data_type });
      return acc;
    }, {});
  }

  async execute(plan: QueryPlan) {
    const sql = this.buildSQL(plan);
    await this.client.connect();
    try {
      const res = await this.client.query(sql);
      return {
        data: res.rows,
        total: res.rowCount || 0
      };
    } finally {
      await this.client.end();
    }
  }

  private buildSQL(plan: QueryPlan) {
    const select = plan.fields.join(', ');
    const from = plan.baseObject;
    const limit = plan.limit || 100;
    const offset = plan.offset || 0;
    
    let sql = `SELECT ${select} FROM ${from}`;
    
    if (plan.filters && plan.filters.length > 0) {
      const where = plan.filters.map(f => `${f.field} ${f.operator} '${f.value}'`).join(' AND ');
      sql += ` WHERE ${where}`;
    }
    
    if (plan.groupBy && plan.groupBy.length > 0) {
      sql += ` GROUP BY ${plan.groupBy.join(', ')}`;
    }
    
    sql += ` LIMIT ${limit} OFFSET ${offset}`;
    return sql;
  }
}

