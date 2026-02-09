import { SalesforceConnector } from './SalesforceConnector';
import { PostgresConnector } from './PostgresConnector';
import { SnowflakeConnector } from './SnowflakeConnector';
import { DataSourceConnector } from './types';

export type ConnectorType = 'salesforce' | 'postgres' | 'snowflake';

export class ConnectorRegistry {
  private static connectors: Map<string, any> = new Map();

  static register() {
    this.connectors.set('salesforce', SalesforceConnector);
    this.connectors.set('postgres', PostgresConnector);
    this.connectors.set('snowflake', SnowflakeConnector);
  }

  static getConnector(type: ConnectorType, config: any): DataSourceConnector {
    const ConnectorClass = this.connectors.get(type);
    if (!ConnectorClass) {
      throw new Error(`Connector type ${type} not supported`);
    }
    return new ConnectorClass(config);
  }

  static getSupportedTypes(): { type: ConnectorType; label: string; icon: string }[] {
    return [
      { type: 'salesforce', label: 'Salesforce', icon: '☁️' },
      { type: 'snowflake', label: 'Snowflake', icon: '❄️' },
      { type: 'postgres', label: 'PostgreSQL', icon: '🐘' },
    ];
  }
}

// Initialize registry
ConnectorRegistry.register();

