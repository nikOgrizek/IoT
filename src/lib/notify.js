const axios = require('axios');

const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

function getAlertColor(alertType) {
  const colors = {
    TEMP_HIGH: 16711680,
    HUMID_LOW: 16744960,
    SOIL_LOW: 8323199,
    SENSOR_STALE: 9807270,
  };
  return colors[alertType] || 9807270;
}

function getAlertEmoji(alertType) {
  const emojis = {
    TEMP_HIGH: '🔥',
    HUMID_LOW: '💧',
    SOIL_LOW: '🌱',
    SENSOR_STALE: '⚠️',
  };
  return emojis[alertType] || '🚨';
}

async function sendDiscordAlert(deviceId, alertType, value) {
  if (!DISCORD_WEBHOOK_URL) {
    console.log('Discord webhook URL not configured');
    return;
  }

  const embed = {
    title: `${getAlertEmoji(alertType)} Greenhouse Alert`,
    color: getAlertColor(alertType),
    fields: [
      { name: 'Device ID', value: deviceId, inline: true },
      { name: 'Alert Type', value: alertType, inline: true },
      { name: 'Value', value: String(value), inline: true },
    ],
    timestamp: new Date().toISOString(),
  };

  try {
    await axios.post(DISCORD_WEBHOOK_URL, {
      embeds: [embed],
      username: 'Greenhouse Monitor',
      avatar_url:
        'https://cdn-icons-png.flaticon.com/512/3050/3050159.png',
    });
    console.log('Discord notification sent');
  } catch (error) {
    console.error('Failed to send Discord notification:', error.message);
  }
}

module.exports = { sendDiscordAlert };
