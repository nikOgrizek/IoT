const { v4: uuidv4 } = require("uuid");
const { docClient } = require("../lib/db");
const { hashPassword, comparePassword, signToken, verifyToken } = require("../lib/auth");
const { ok, badRequest, unauthorized, serverError } = require("../lib/response");

const USERS_TABLE = process.env.USERS_TABLE;

async function getUserByEmail(email) {
  console.log("Searching user by email:", email);
  const result = await docClient
    .query({
      TableName: USERS_TABLE,
      IndexName: "EmailIndex",
      KeyConditionExpression: "email = :email",
      ExpressionAttributeValues: { ":email": email },
      Limit: 1,
    })
    .promise();

  console.log("Query result:", result);
  const user = result.Items && result.Items[0];
  console.log("Found user:", user);
  return user;
}

module.exports.register = async (event) => {
  try {
    let body = event.body;
    if (typeof body === "string") {
      body = JSON.parse(body);
    }
    const { email, password } = body || {};

    if (!email || !password) {
      return badRequest("email and password are required");
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return badRequest("email already registered");
    }

    const passwordHash = await hashPassword(password);
    const user = {
      userId: uuidv4(),
      email,
      passwordHash,
      createdAt: Date.now(),
    };

    await docClient
      .put({
        TableName: USERS_TABLE,
        Item: user,
      })
      .promise();

    return ok({ userId: user.userId, email: user.email });
  } catch (error) {
    console.error("Register error:", error);
    return serverError("registration failed");
  }
};

module.exports.login = async (event) => {
  try {
    let body = event.body;
    if (typeof body === "string") {
      body = JSON.parse(body);
    }
    const { email, password } = body || {};

    if (!email || !password) {
      return badRequest("email and password are required");
    }

    const user = await getUserByEmail(email);
    if (!user) {
      return unauthorized("invalid credentials");
    }

    const match = await comparePassword(password, user.passwordHash);
    if (!match) {
      return unauthorized("invalid credentials");
    }

    const token = signToken({ userId: user.userId, email: user.email });

    return ok({ token });
  } catch (error) {
    console.error("Login error:", error);
    return serverError("login failed");
  }
};

module.exports.profile = async (event) => {
  try {
    const authHeader = event.headers.authorization || event.headers.Authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return unauthorized("missing token");
    }

    const token = authHeader.replace("Bearer ", "");
    const payload = verifyToken(token);

    const userResult = await docClient
      .get({
        TableName: USERS_TABLE,
        Key: { userId: payload.userId },
      })
      .promise();

    if (!userResult.Item) {
      return unauthorized("user not found");
    }

    return ok({ userId: userResult.Item.userId, email: userResult.Item.email });
  } catch (error) {
    return unauthorized("invalid token");
  }
};

module.exports.logout = async () => {
  return ok({ message: "logged out" });
};
