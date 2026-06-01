const { v4: uuidv4 } = require("uuid");
const { docClient } = require("../lib/db");
const { sendDiscordAlert } = require("../lib/notify");

const LOGS_TABLE = process.env.LOGS_TABLE;

async function writeLog(level, message, meta) {
  const logItem = {
    logId: uuidv4(),
    createdAt: Date.now(),
    level,
    message,
    meta: meta || {},
  };

  await docClient
    .put({
      TableName: LOGS_TABLE,
      Item: logItem,
    })
    .promise();
}

module.exports.sendAlerts = async (event) => {
  const records = event.Records || [];

  for (const record of records) {
    const payload = JSON.parse(record.body || "{}");
    const { deviceId, alert } = payload;

    await writeLog("alert", `notification for ${alert.type}`, payload);
    await sendDiscordAlert(deviceId, alert.type, alert.value);
  }

  return { statusCode: 200 };
};
