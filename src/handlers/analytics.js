const { docClient } = require("../lib/db");
const { ok, badRequest, serverError } = require("../lib/response");

const SENSOR_TABLE = process.env.SENSOR_TABLE;

module.exports.history = async (event) => {
  try {
    const params = event.queryStringParameters || {};
    const deviceId = params.deviceId || "device-1";
    const limit = params.limit ? Number(params.limit) : 20;

    if (!deviceId) {
      return badRequest("deviceId is required");
    }

    const result = await docClient
      .query({
        TableName: SENSOR_TABLE,
        KeyConditionExpression: "deviceId = :deviceId",
        ExpressionAttributeValues: {
          ":deviceId": deviceId,
        },
        ScanIndexForward: false,
        Limit: Number.isNaN(limit) ? 20 : limit,
      })
      .promise();

    return ok({ deviceId, items: result.Items || [] });
  } catch (error) {
    return serverError("history failed");
  }
};

module.exports.statistics = async (event) => {
  try {
    const params = event.queryStringParameters || {};
    const deviceId = params.deviceId || "device-1";
    const limit = params.limit ? Number(params.limit) : 100;

    const result = await docClient
      .query({
        TableName: SENSOR_TABLE,
        KeyConditionExpression: "deviceId = :deviceId",
        ExpressionAttributeValues: {
          ":deviceId": deviceId,
        },
        ScanIndexForward: false,
        Limit: Number.isNaN(limit) ? 100 : limit,
      })
      .promise();

    const items = result.Items || [];
    if (items.length === 0) {
      return ok({ deviceId, count: 0, averages: null });
    }

    const totals = items.reduce(
      (acc, item) => {
        acc.temperature += item.temperature;
        acc.humidity += item.humidity;
        acc.soilMoisture += item.soilMoisture;
        return acc;
      },
      { temperature: 0, humidity: 0, soilMoisture: 0 }
    );

    const averages = {
      temperature: totals.temperature / items.length,
      humidity: totals.humidity / items.length,
      soilMoisture: totals.soilMoisture / items.length,
    };

    return ok({ deviceId, count: items.length, averages });
  } catch (error) {
    return serverError("statistics failed");
  }
};
