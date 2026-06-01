// In-memory mock za DynamoDB - za lokalno testiranje bez Java-e
// GLOBALNI storage da bi ostao između lambda poziva!
global.__MOCK_STORAGE__ = global.__MOCK_STORAGE__ || {
  users: [],
  sensors: [],
  logs: [],
};

const storage = global.__MOCK_STORAGE__;

class MockDocClient {
  query(params) {
    const self = this;
    return {
      promise: async () => {
        console.log("MOCK QUERY:", { 
          TableName: params.TableName,
          IndexName: params.IndexName,
          values: params.ExpressionAttributeValues 
        });
        console.log("Storage users:", storage.users);
        
        const { KeyConditionExpression, ExpressionAttributeValues, IndexName, TableName } =
          params;

        if (IndexName === "EmailIndex" && TableName && TableName.includes("users")) {
          const email = ExpressionAttributeValues[":email"];
          console.log("Filtering by email:", email);
          const items = storage.users.filter((u) => u.email === email);
          console.log("Filtered items:", items);
          return { Items: items };
        }

        if (TableName && TableName.includes("sensor")) {
          const deviceId = ExpressionAttributeValues[":deviceId"];
          const items = storage.sensors
            .filter((s) => s.deviceId === deviceId)
            .sort((a, b) => b.ts - a.ts)
            .slice(0, params.Limit || 20);
          return { Items: items };
        }

        return { Items: [] };
      },
    };
  }

  get(params) {
    return {
      promise: async () => {
        const { Key, TableName } = params;
        if (TableName && TableName.includes("users")) {
          const user = storage.users.find((u) => u.userId === Key.userId);
          return { Item: user };
        }
        return { Item: null };
      },
    };
  }

  put(params) {
    return {
      promise: async () => {
        const { Item, TableName } = params;
        console.log("MOCK PUT:", { TableName, Item });

        if (TableName && TableName.includes("users")) {
          console.log("Saving user to storage:", Item);
          const idx = storage.users.findIndex((u) => u.userId === Item.userId);
          if (idx >= 0) {
            storage.users[idx] = Item;
          } else {
            storage.users.push(Item);
          }
          console.log("Storage users after save:", storage.users);
        } else if (TableName && TableName.includes("sensor")) {
          storage.sensors.push(Item);
        } else if (TableName && TableName.includes("logs")) {
          storage.logs.push(Item);
        }

        return {};
      },
    };
  }

  scan(params) {
    return {
      promise: async () => {
        const { TableName, FilterExpression, ExpressionAttributeValues } = params;
        
        if (TableName && TableName.includes("sensor")) {
          return { Items: storage.sensors };
        }

        if (TableName && TableName.includes("logs")) {
          if (FilterExpression && FilterExpression.includes("error")) {
            const since = ExpressionAttributeValues[":since"];
            const items = storage.logs.filter(
              (l) => l.level === "error" && l.createdAt >= since
            );
            return { Items: items };
          }
          return { Items: storage.logs };
        }

        return { Items: [] };
      },
    };
  }
}

module.exports = {
  docClient: new MockDocClient(),
};
