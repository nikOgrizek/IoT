const AWS = require('aws-sdk');
const fs = require('fs');

require('dotenv').config({ path: '.env' });

const DYNAMODB_ENDPOINT = process.env.DYNAMODB_ENDPOINT || 'http://localhost:8000';
const SQS_ENDPOINT = process.env.SQS_ENDPOINT || 'http://localhost:9324';
const REGION = process.env.AWS_REGION || 'eu-central-1';

const dynamodb = new AWS.DynamoDB({ region: REGION, endpoint: DYNAMODB_ENDPOINT, accessKeyId: 'fake', secretAccessKey: 'fake' });
const sqs = new AWS.SQS({ region: REGION, endpoint: SQS_ENDPOINT, accessKeyId: 'fake', secretAccessKey: 'fake' });

async function ensureTable(params) {
  try {
    await dynamodb.createTable(params).promise();
    console.log('Created table', params.TableName);
  } catch (err) {
    if (err.code === 'ResourceInUseException') {
      console.log('Table already exists:', params.TableName);
    } else {
      console.error('Error creating table', params.TableName, err.message);
      process.exit(1);
    }
  }
}

async function ensureQueue(name) {
  try {
    const res = await sqs.createQueue({ QueueName: name }).promise();
    console.log('Queue URL:', res.QueueUrl);
    return res.QueueUrl;
  } catch (err) {
    console.error('Error creating queue', err.message);
    process.exit(1);
  }
}

async function main() {
  console.log('Ensuring DynamoDB tables on', DYNAMODB_ENDPOINT);

  await ensureTable({
    TableName: process.env.USERS_TABLE || 'greenhouse-iot-users-dev',
    AttributeDefinitions: [
      { AttributeName: 'userId', AttributeType: 'S' },
      { AttributeName: 'email', AttributeType: 'S' },
    ],
    KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }],
    BillingMode: 'PAY_PER_REQUEST',
    GlobalSecondaryIndexes: [
      {
        IndexName: 'EmailIndex',
        KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  });

  await ensureTable({
    TableName: process.env.SENSOR_TABLE || 'greenhouse-iot-sensor-dev',
    AttributeDefinitions: [
      { AttributeName: 'deviceId', AttributeType: 'S' },
      { AttributeName: 'ts', AttributeType: 'N' },
    ],
    KeySchema: [
      { AttributeName: 'deviceId', KeyType: 'HASH' },
      { AttributeName: 'ts', KeyType: 'RANGE' },
    ],
    BillingMode: 'PAY_PER_REQUEST',
    StreamSpecification: { StreamEnabled: true, StreamViewType: 'NEW_IMAGE' },
  });

  await ensureTable({
    TableName: process.env.LOGS_TABLE || 'greenhouse-iot-logs-dev',
    AttributeDefinitions: [
      { AttributeName: 'logId', AttributeType: 'S' },
      { AttributeName: 'createdAt', AttributeType: 'N' },
    ],
    KeySchema: [
      { AttributeName: 'logId', KeyType: 'HASH' },
      { AttributeName: 'createdAt', KeyType: 'RANGE' },
    ],
    BillingMode: 'PAY_PER_REQUEST',
  });

  console.log('Ensuring SQS queue on', SQS_ENDPOINT);
  const queueName = `${process.env.SERVICE_NAME || 'greenhouse-iot'}-alerts-${process.env.STAGE || 'dev'}`;
  const queueUrl = await ensureQueue(queueName);

  console.log('\nAdd or update these lines in your .env file:');
  console.log(`ALERTS_QUEUE_URL=${queueUrl}`);
  console.log(`ALERTS_QUEUE_NAME=${queueName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
