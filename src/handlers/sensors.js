const AWS = require("aws-sdk");
const { v4: uuidv4 } = require("uuid");
const { docClient } = require("../lib/db");
const { validateSensorPayload } = require("../lib/validation");
const { ok, badRequest, serverError } = require("../lib/response");
const { sendDiscordAlert } = require("../lib/notify");

const SENSOR_TABLE = process.env.SENSOR_TABLE;
const LOGS_TABLE = process.env.LOGS_TABLE;
const ALERTS_QUEUE_URL = process.env.ALERTS_QUEUE_URL;

const sqs = new AWS.SQS({
  region: "eu-central-1",
  endpoint: process.env.SQS_ENDPOINT || "http://localhost:9324",
  accessKeyId: "fake",
  secretAccessKey: "fake",
});

function toNumber(value) {
  return typeof value === "string" ? Number(value) : value;
}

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

module.exports.ingestSensorData = async (event) => {
  try {
    const body = JSON.parse(event.body || "{}");
    const error = validateSensorPayload(body);
    if (error) {
      return badRequest(error);
    }

    const item = {
      deviceId: body.deviceId || "device-1",
      ts: Date.now(),
      temperature: toNumber(body.temperature),
      humidity: toNumber(body.humidity),
      soilMoisture: toNumber(body.soilMoisture),
      light: body.light !== undefined ? toNumber(body.light) : null,
    };

    await docClient
      .put({
        TableName: SENSOR_TABLE,
        Item: item,
      })
      .promise();

    await writeLog("info", "sensor data ingested", { deviceId: item.deviceId });

      // Immediately check thresholds and send Discord notifications for abnormal readings
      try {
        const tempHigh = Number(process.env.TEMP_HIGH || 35);
        const humidLow = Number(process.env.HUMID_LOW || 30);
        const soilLow = Number(process.env.SOIL_LOW || 25);

        const immediateAlerts = [];
        if (item.temperature > tempHigh) immediateAlerts.push({ type: 'TEMP_HIGH', value: item.temperature });
        if (item.humidity < humidLow) immediateAlerts.push({ type: 'HUMID_LOW', value: item.humidity });
        if (item.soilMoisture < soilLow) immediateAlerts.push({ type: 'SOIL_LOW', value: item.soilMoisture });

        for (const alert of immediateAlerts) {
          await writeLog('alert', `immediate notification for ${alert.type}`, { deviceId: item.deviceId, alert });
          await sendDiscordAlert(item.deviceId, alert.type, alert.value);
        }
      } catch (err) {
        // don't fail the ingest if notification fails
        console.error('Immediate alert error', err && err.message);
      }

    return ok({ status: "stored", ts: item.ts });
  } catch (error) {
    return serverError("ingest failed");
  }
};

module.exports.processSensorData = async (event) => {
  const tempHigh = Number(process.env.TEMP_HIGH || 35);
  const humidLow = Number(process.env.HUMID_LOW || 30);
  const soilLow = Number(process.env.SOIL_LOW || 25);

  const records = event.Records || [];

  for (const record of records) {
    if (record.eventName !== "INSERT" && record.eventName !== "MODIFY") {
      continue;
    }

    const image = AWS.DynamoDB.Converter.unmarshall(record.dynamodb.NewImage);
    const alerts = [];

    if (image.temperature > tempHigh) {
      alerts.push({ type: "TEMP_HIGH", value: image.temperature });
    }

    if (image.humidity < humidLow) {
      alerts.push({ type: "HUMID_LOW", value: image.humidity });
    }

    if (image.soilMoisture < soilLow) {
      alerts.push({ type: "SOIL_LOW", value: image.soilMoisture });
      await writeLog("warn", "watering triggered", { deviceId: image.deviceId });
    }

    for (const alert of alerts) {
      await sqs
        .sendMessage({
          QueueUrl: ALERTS_QUEUE_URL,
          MessageBody: JSON.stringify({
            deviceId: image.deviceId,
            ts: image.ts,
            alert,
          }),
        })
        .promise();
    }
  }

  return { statusCode: 200 };
};
