# Snowflake Access Request
## BI Reporting Platform - READ-ONLY Data Access

---

**Requested By:** BI Reporting Team  
**Date:** February 5, 2026  
**Purpose:** Analytics & Reporting Integration  
**Access Level:** READ-ONLY (SELECT only)

---

## 1. Executive Summary

We are implementing a Business Intelligence Reporting Platform that needs to connect to Snowflake for analytics and cross-source reporting. The platform will:

- **Query data** from Snowflake tables/views for reporting
- **Join Snowflake data** with Salesforce CRM data for unified analytics
- **Only perform SELECT queries** - no data modifications

**⚠️ IMPORTANT: This is a READ-ONLY integration. No INSERT, UPDATE, or DELETE operations will be performed.**

---

## 2. Required Information

Please provide the following details for our integration:

### 2.1 Account Information

| Item | Value (to be filled) | Notes |
|------|---------------------|-------|
| **Account Identifier** | ___________________ | Format: `account.region` (e.g., `xy12345.us-east-1`) |
| **Snowflake URL** | ___________________ | e.g., `https://xy12345.us-east-1.snowflakecomputing.com` |
| **Cloud Provider** | ☐ AWS  ☐ Azure  ☐ GCP | |

### 2.2 Warehouse Configuration

| Item | Value (to be filled) | Notes |
|------|---------------------|-------|
| **Warehouse Name** | ___________________ | e.g., `COMPUTE_WH`, `ANALYTICS_WH` |
| **Warehouse Size** | ___________________ | Recommended: X-Small or Small for BI queries |
| **Auto-Suspend** | ___________________ | Recommended: 5-10 minutes |

### 2.3 Database & Schema Access

| Database | Schema(s) | Description |
|----------|-----------|-------------|
| ___________________ | ___________________ | Primary analytics data |
| ___________________ | ___________________ | (Additional if needed) |

### 2.4 Service Account Credentials

**Option A: Username/Password** (Simpler - recommended for initial setup)

| Item | Value (to be filled) |
|------|---------------------|
| **Username** | ___________________ |
| **Password** | (Provide securely via password manager/vault) |

**Option B: Key-Pair Authentication** (More secure - recommended for production)

| Item | Value (to be filled) |
|------|---------------------|
| **Username** | ___________________ |
| **Public Key Fingerprint** | ___________________ |
| **Private Key** | (Provide securely via password manager/vault) |

### 2.5 Role Assignment

| Item | Value (to be filled) |
|------|---------------------|
| **Role Name** | ___________________ |
| **Role Description** | READ-ONLY access for BI Reporting |

---

## 3. Required Permissions (SQL Script)

Please execute the following SQL to create the service account with appropriate permissions:

```sql
-- ============================================================
-- BI REPORTING PLATFORM - SERVICE ACCOUNT SETUP
-- READ-ONLY ACCESS ONLY
-- ============================================================

-- Step 1: Create a dedicated role for BI Reporting
CREATE ROLE IF NOT EXISTS BI_REPORTING_ROLE
  COMMENT = 'Read-only role for BI Reporting Platform';

-- Step 2: Grant warehouse usage
GRANT USAGE ON WAREHOUSE <WAREHOUSE_NAME> TO ROLE BI_REPORTING_ROLE;

-- Step 3: Grant database access
GRANT USAGE ON DATABASE <DATABASE_NAME> TO ROLE BI_REPORTING_ROLE;

-- Step 4: Grant schema access (repeat for each schema as needed)
GRANT USAGE ON SCHEMA <DATABASE_NAME>.<SCHEMA_NAME> TO ROLE BI_REPORTING_ROLE;

-- Step 5: Grant SELECT on all existing tables (READ-ONLY)
GRANT SELECT ON ALL TABLES IN SCHEMA <DATABASE_NAME>.<SCHEMA_NAME> 
  TO ROLE BI_REPORTING_ROLE;

-- Step 6: Grant SELECT on all existing views (READ-ONLY)
GRANT SELECT ON ALL VIEWS IN SCHEMA <DATABASE_NAME>.<SCHEMA_NAME> 
  TO ROLE BI_REPORTING_ROLE;

-- Step 7: Grant SELECT on future tables (optional but recommended)
GRANT SELECT ON FUTURE TABLES IN SCHEMA <DATABASE_NAME>.<SCHEMA_NAME> 
  TO ROLE BI_REPORTING_ROLE;

GRANT SELECT ON FUTURE VIEWS IN SCHEMA <DATABASE_NAME>.<SCHEMA_NAME> 
  TO ROLE BI_REPORTING_ROLE;

-- Step 8: Create the service account user
-- Option A: Password Authentication
CREATE USER IF NOT EXISTS BI_REPORTING_USER 
  PASSWORD = '<SECURE_PASSWORD>'
  DEFAULT_ROLE = BI_REPORTING_ROLE
  DEFAULT_WAREHOUSE = <WAREHOUSE_NAME>
  MUST_CHANGE_PASSWORD = FALSE
  COMMENT = 'Service account for BI Reporting Platform';

-- Option B: Key-Pair Authentication (alternative - more secure)
-- ALTER USER BI_REPORTING_USER SET RSA_PUBLIC_KEY = '<PUBLIC_KEY>';

-- Step 9: Grant the role to the user
GRANT ROLE BI_REPORTING_ROLE TO USER BI_REPORTING_USER;

-- ============================================================
-- VERIFICATION QUERIES (Run to verify setup)
-- ============================================================

-- Verify role grants
SHOW GRANTS TO ROLE BI_REPORTING_ROLE;

-- Verify user can access warehouse
SHOW GRANTS ON WAREHOUSE <WAREHOUSE_NAME>;

-- Test connection as the new user
-- USE ROLE BI_REPORTING_ROLE;
-- SELECT CURRENT_VERSION();
```

---

## 4. Cross-Source Join Requirements

Our platform will join Snowflake data with Salesforce CRM data. To enable this, we need to know:

### 4.1 Tables with Salesforce Identifiers

Please list any tables that contain Salesforce record IDs:

| Snowflake Table | Salesforce ID Column | Salesforce Object | Description |
|-----------------|---------------------|-------------------|-------------|
| ___________________ | ___________________ | Opportunity | |
| ___________________ | ___________________ | Account | |
| ___________________ | ___________________ | Contact | |
| ___________________ | ___________________ | (Other) | |

### 4.2 Example Join Scenario

```
┌─────────────────────┐         ┌──────────────────────────┐
│     SALESFORCE      │         │        SNOWFLAKE         │
│                     │         │                          │
│   Opportunity       │◄───────►│   revenue_metrics        │
│   - Id              │  JOIN   │   - sf_opportunity_id    │
│   - Name            │   ON    │   - actual_revenue       │
│   - Amount          │         │   - forecast_accuracy    │
│   - CloseDate       │         │   - pipeline_score       │
└─────────────────────┘         └──────────────────────────┘
```

---

## 5. Network & Security Requirements

### 5.1 Network Access

| Question | Response |
|----------|----------|
| **Is IP allowlisting required?** | ☐ Yes  ☐ No |
| **If yes, which IPs to whitelist?** | We will provide Vercel deployment IPs |
| **Is Private Link/VPN required?** | ☐ Yes  ☐ No |

### 5.2 Security Compliance

| Requirement | Supported |
|-------------|-----------|
| **MFA for service accounts** | ☐ Required  ☐ Not Required |
| **Password rotation policy** | ___________________ days |
| **Audit logging enabled** | ☐ Yes  ☐ No |

---

## 6. Technical Specifications

### 6.1 Connection Method

Our platform will connect using:

- **Snowflake SQL API v2** (REST API)
- **Authentication:** OAuth 2.0 / JWT or Username/Password
- **Protocol:** HTTPS (TLS 1.2+)

### 6.2 Query Patterns

| Pattern | Frequency | Description |
|---------|-----------|-------------|
| Metadata Discovery | On-demand | `SHOW TABLES`, `DESCRIBE TABLE` |
| Report Queries | User-initiated | `SELECT` with filters, joins |
| Data Export | On-demand | Large `SELECT` queries with pagination |

### 6.3 Expected Load

| Metric | Estimate |
|--------|----------|
| **Concurrent Users** | 5-20 |
| **Queries per Hour** | 50-200 |
| **Average Query Size** | < 10,000 rows |
| **Peak Query Size** | < 100,000 rows |

---

## 7. Deliverables Checklist

Please provide the following once the account is set up:

| Item | Status |
|------|--------|
| ☐ Account identifier | |
| ☐ Warehouse name | |
| ☐ Database name(s) | |
| ☐ Schema name(s) | |
| ☐ Service account username | |
| ☐ Service account password/key (via secure channel) | |
| ☐ Role name | |
| ☐ List of tables with Salesforce IDs | |
| ☐ Network requirements confirmed | |

---

## 8. Contact Information

**BI Platform Team:**

| Role | Name | Email |
|------|------|-------|
| Technical Lead | ___________________ | ___________________ |
| Project Manager | ___________________ | ___________________ |

**Snowflake Team:**

| Role | Name | Email |
|------|------|-------|
| DBA/Admin | ___________________ | ___________________ |
| Security | ___________________ | ___________________ |

---

## 9. Timeline

| Milestone | Target Date |
|-----------|-------------|
| Access request submitted | ___________________ |
| Credentials provided | ___________________ |
| Connection tested | ___________________ |
| Integration complete | ___________________ |

---

## Appendix A: Sample Queries

These are examples of queries our platform will execute:

```sql
-- List all tables in schema
SELECT TABLE_NAME, TABLE_TYPE 
FROM INFORMATION_SCHEMA.TABLES 
WHERE TABLE_SCHEMA = 'REPORTING';

-- Describe table columns
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE 
FROM INFORMATION_SCHEMA.COLUMNS 
WHERE TABLE_NAME = 'REVENUE_METRICS';

-- Sample report query
SELECT 
  sf_opportunity_id,
  actual_revenue,
  forecast_accuracy,
  created_date
FROM REPORTING.REVENUE_METRICS
WHERE created_date >= '2025-01-01'
LIMIT 1000;
```

---

**Document Version:** 1.0  
**Last Updated:** February 5, 2026


