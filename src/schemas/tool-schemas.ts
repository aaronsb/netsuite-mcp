export const toolSchemas = {
  manage_netsuite_record: {
    description:
      "Manage NetSuite records (customers, invoices, sales orders, etc.). " +
      "Supports CRUD operations on any record type via the SuiteTalk REST API. " +
      "Before probing, read the `netsuite://capabilities` resource for available " +
      "record types, and `netsuite://records/{recordType}/fields` for a type's fields.",
    inputSchema: {
      type: "object" as const,
      properties: {
        operation: {
          type: "string",
          enum: ["get", "list", "create", "update", "delete", "transform"],
          description:
            "Operation to perform. " +
            "get: retrieve a single record by ID. " +
            "list: list records of a type with optional filters. " +
            "create: create a new record. " +
            "update: update an existing record. " +
            "delete: delete a record by ID. " +
            "transform: transform a record (e.g., sales order to invoice).",
        },
        recordType: {
          type: "string",
          description:
            "NetSuite record type (e.g., customer, invoice, salesOrder, purchaseOrder, vendorBill, journalEntry, inventoryItem, employee).",
        },
        id: {
          type: "string",
          description: "Record internal ID. Required for get, update, delete, transform.",
        },
        body: {
          type: "object",
          description:
            "Record fields for create/update operations. Field names use NetSuite REST API camelCase format.",
        },
        transformTo: {
          type: "string",
          description: "Target record type for transform operation (e.g., 'invoice' when transforming a salesOrder).",
        },
        query: {
          type: "string",
          description: "Filter query string for list operation (e.g., 'email IS \"test@example.com\"').",
        },
        limit: {
          type: "number",
          description: "Maximum number of records to return for list operation. Default: 100.",
        },
        offset: {
          type: "number",
          description: "Offset for pagination in list operation. Default: 0.",
        },
        expand: {
          type: "array",
          items: { type: "string" },
          description: "Sublists or fields to expand (e.g., ['item', 'addressbook']).",
        },
      },
      required: ["operation", "recordType"],
    },
  },

  run_suiteql: {
    description:
      "Execute a SuiteQL query against NetSuite. SuiteQL is a SQL-92 based query language " +
      "that supports joins, aggregations, and complex filters across all NetSuite record types. " +
      "Read `netsuite://capabilities` first for available tables, and " +
      "`netsuite://records/{recordType}/fields` for a record type's columns.",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            'The SuiteQL query to execute. Example: SELECT id, companyname, email FROM customer WHERE isinactive = \'F\' ORDER BY companyname',
        },
        limit: {
          type: "number",
          description: "Maximum number of results per page. Default: 100, Max: 1000.",
        },
        offset: {
          type: "number",
          description: "Offset for pagination. Default: 0.",
        },
      },
      required: ["query"],
    },
  },

  manage_saved_search: {
    description:
      "List or run NetSuite saved searches. Saved searches are pre-configured queries " +
      "that can be executed to retrieve filtered and formatted results. " +
      "`netsuite://capabilities` already lists discovered public saved searches with their IDs.",
    inputSchema: {
      type: "object" as const,
      properties: {
        operation: {
          type: "string",
          enum: ["list", "run"],
          description: "Operation to perform. list: list available saved searches. run: execute a saved search by ID.",
        },
        id: {
          type: "string",
          description: "Saved search internal ID. Required for run operation.",
        },
        recordType: {
          type: "string",
          description: "Filter saved searches by record type when listing.",
        },
        limit: {
          type: "number",
          description: "Maximum number of results. Default: 100.",
        },
        offset: {
          type: "number",
          description: "Offset for pagination. Default: 0.",
        },
      },
      required: ["operation"],
    },
  },

  get_record_metadata: {
    description:
      "Get metadata about NetSuite record types including field definitions, " +
      "sublists, and field types. Useful for understanding record structure before creating or querying records. " +
      "For routine field lookups prefer reading the `netsuite://records/{recordType}/fields` resource.",
    inputSchema: {
      type: "object" as const,
      properties: {
        operation: {
          type: "string",
          enum: ["get", "list"],
          description: "Operation to perform. get: get metadata for a specific record type. list: list all available record types.",
        },
        recordType: {
          type: "string",
          description: "Record type to get metadata for. Required for get operation.",
        },
      },
      required: ["operation"],
    },
  },
} as const;
