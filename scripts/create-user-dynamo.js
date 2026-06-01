const AWS = require('aws-sdk');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const REGION = process.env.AWS_REGION || 'eu-central-1';
const ddb = new AWS.DynamoDB.DocumentClient({ region: REGION, endpoint: process.env.DYNAMODB_ENDPOINT, accessKeyId: 'fake', secretAccessKey: 'fake' });

async function main() {
  const table = process.env.USERS_TABLE || 'greenhouse-iot-users-dev';
  const email = process.argv[2] || 'test@example.com';
  const password = process.argv[3] || 'Secret123';

  const hash = await bcrypt.hash(password, 10);
  const user = {
    userId: uuidv4(),
    email,
    passwordHash: hash,
    createdAt: Date.now(),
  };

  await ddb.put({ TableName: table, Item: user }).promise();
  console.log('Inserted user into', table, user.userId, user.email);
}

main().catch(err => { console.error(err); process.exit(1); });
