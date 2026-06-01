// Za lokalno testiranje koristi mock po defaultu
const useMock = process.env.USE_REAL_DYNAMODB !== "true";

if (useMock) {
  console.log("Using in-memory mock database");
  module.exports = require("./db-mock");
} else {
  const AWS = require("aws-sdk");

  const dynamoOptions = process.env.DYNAMODB_ENDPOINT
    ? {
        region: "eu-central-1",
        endpoint: process.env.DYNAMODB_ENDPOINT,
        accessKeyId: "fake",
        secretAccessKey: "fake",
      }
    : {};

  const docClient = new AWS.DynamoDB.DocumentClient(dynamoOptions);

  module.exports = {
    docClient,
  };
}
