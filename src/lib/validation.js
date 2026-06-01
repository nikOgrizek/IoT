function isNumber(value) {
  return typeof value === "number" && !Number.isNaN(value);
}

function validateSensorPayload(payload) {
  if (!payload) {
    return "Missing payload";
  }

  const { temperature, humidity, soilMoisture, light } = payload;
  if (!isNumber(temperature)) {
    return "temperature must be a number";
  }
  if (!isNumber(humidity)) {
    return "humidity must be a number";
  }
  if (!isNumber(soilMoisture)) {
    return "soilMoisture must be a number";
  }
  if (light !== undefined && !isNumber(light)) {
    return "light must be a number";
  }

  return null;
}

module.exports = {
  validateSensorPayload,
};
