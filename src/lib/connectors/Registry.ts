import { SalesforceConnector } from './SalesforceConnector';
import { PostgresConnector } from './PostgresConnector';
import { DataSourceConnector } from './types';

export type ConnectorType = 'salesforce' | 'postgres';

export class ConnectorRegistry {
  private static connectors: Map<string, any> = new Map();

  static register() {
    this.connectors.set('salesforce', SalesforceConnector);
    this.connectors.set('postgres', PostgresConnector);
  }

  static getConnector(type: ConnectorType, config: any): DataSourceConnector {
    const ConnectorClass = this.connectors.get(type);
    if (!ConnectorClass) {
      throw new Error(`Connector type ${type} not supported`);
    }
    return new ConnectorClass(config);
  }
}

// Initialize registry
ConnectorRegistry.register();

