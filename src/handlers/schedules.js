const AWS = require("aws-sdk");

const { docClient } = require("../lib/db");

const SENSOR_TABLE = process.env.SENSOR_TABLE;
const ALERTS_QUEUE_URL = process.env.ALERTS_QUEUE_URL;

const sqs = new AWS.SQS({
  region: "eu-central-1",
  endpoint: process.env.SQS_ENDPOINT || "http://localhost:9324",
  accessKeyId: "fake",
  secretAccessKey: "fake",
});

module.exports.checkThresholds = async () => {
  const result = await docClient
    .scan({
      TableName: SENSOR_TABLE,
      ProjectionExpression: "deviceId, ts",
    })
    .promise();

  const latestByDevice = new Map();
  for (const item of result.Items || []) {
    const current = latestByDevice.get(item.deviceId);
    if (!current || item.ts > current.ts) {
      latestByDevice.set(item.deviceId, item);
    }
  }

  const now = Date.now();
  for (const [deviceId, item] of latestByDevice.entries()) {
    if (now - item.ts > 10 * 60 * 1000) {
      await sqs
        .sendMessage({
          QueueUrl: ALERTS_QUEUE_URL,
          MessageBody: JSON.stringify({
            deviceId,
            ts: item.ts,
            alert: { type: "SENSOR_STALE", value: now - item.ts },
          }),
        })
        .promise();
    }
  }

  return { statusCode: 200 };
};
