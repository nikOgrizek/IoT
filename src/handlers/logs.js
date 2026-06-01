const { docClient } = require("../lib/db");

const LOGS_TABLE = process.env.LOGS_TABLE;

module.exports.monitorLogs = async () => {
  const since = Date.now() - 10 * 60 * 1000;

  const result = await docClient
    .scan({
      TableName: LOGS_TABLE,
      FilterExpression: "#level = :level and createdAt >= :since",
      ExpressionAttributeNames: { "#level": "level" },
      ExpressionAttributeValues: {
        ":level": "error",
        ":since": since,
      },
    })
    .promise();

  if ((result.Items || []).length > 0) {
    console.log("Recent errors", result.Items.length);
  }

  return { statusCode: 200 };
};
