const axios = require('axios');
const { getAlertRules, insertAlertRecord, getNotifyChannels, updateAlertPushResult } = require('./db');

const METRIC_CONFIG = {
  frequency: { name: '频率', unit: 'Hz', field: 'frequency' },
  amplitude_x: { name: 'X轴振幅', unit: '', field: 'amplitude_x' },
  amplitude_y: { name: 'Y轴振幅', unit: '', field: 'amplitude_y' },
  amplitude_z: { name: 'Z轴振幅', unit: '', field: 'amplitude_z' },
  velocity_x: { name: 'X轴速度', unit: '', field: 'velocity_x' },
  velocity_y: { name: 'Y轴速度', unit: '', field: 'velocity_y' },
  velocity_z: { name: 'Z轴速度', unit: '', field: 'velocity_z' },
  temperature: { name: '温度', unit: '°C', field: 'temperature' }
};

const evaluateAlert = (deviceId, data) => {
  const rules = getAlertRules(deviceId);
  const triggered = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;

    const metric = METRIC_CONFIG[rule.metric];
    if (!metric) continue;

    const value = data[metric.field];
    if (value === undefined || value === null) continue;

    let level = null;
    let threshold = null;

    if (rule.danger_threshold !== null && value >= rule.danger_threshold) {
      level = 'danger';
      threshold = rule.danger_threshold;
    } else if (rule.warning_threshold !== null && value >= rule.warning_threshold) {
      level = 'warning';
      threshold = rule.warning_threshold;
    }

    if (level) {
      triggered.push({
        rule,
        metric,
        value,
        threshold,
        level
      });
    }
  }

  return triggered;
};

const buildAlertMessage = (alert) => {
  const { metric, value, threshold, level, rule } = alert;
  const levelText = level === 'danger' ? '危险' : '警告';
  return `[${levelText}] 设备 ${rule.device_id} ${metric.name}异常: 当前值 ${value.toFixed(4)}${metric.unit}, 阈值 ${threshold}${metric.unit}`;
};

const pushToChannel = async (channel, message, level) => {
  try {
    const config = typeof channel.config === 'string' ? JSON.parse(channel.config) : channel.config;

    switch (channel.type) {
      case 'webhook': {
        await axios.post(config.url, {
          title: `[振动告警] ${level === 'danger' ? '危险' : '警告'}`,
          content: message,
          level,
          timestamp: new Date().toISOString()
        }, { timeout: 5000 });
        return { success: true };
      }

      case 'dingtalk': {
        const webhookUrl = config.webhook_url || config.url;
        await axios.post(webhookUrl, {
          msgtype: 'text',
          text: { content: message }
        }, { timeout: 5000 });
        return { success: true };
      }

      case 'serverchan': {
        const sendKey = config.send_key || config.key;
        await axios.get(`https://sctapi.ftqq.com/${sendKey}.send`, {
          params: {
            title: `振动告警-${level === 'danger' ? '危险' : '警告'}`,
            desp: message
          },
          timeout: 5000
        });
        return { success: true };
      }

      case 'email': {
        console.log(`[Email] To: ${config.to}, Subject: 振动告警, Body: ${message}`);
        return { success: true, note: 'Email logged (no SMTP configured)' };
      }

      case 'log': {
        console.log(`[Alert Log] ${message}`);
        return { success: true };
      }

      default:
        return { success: false, error: `Unknown channel type: ${channel.type}` };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
};

const processAlerts = async (deviceId, data) => {
  const triggered = evaluateAlert(deviceId, data);
  if (triggered.length === 0) return [];

  const channels = getNotifyChannels().filter(c => c.enabled);
  const results = [];

  for (const alert of triggered) {
    const message = buildAlertMessage(alert);
    const channelResults = [];

    for (const channel of channels) {
      const result = await pushToChannel(channel, message, alert.level);
      channelResults.push({
        channel: channel.name,
        type: channel.type,
        success: result.success,
        error: result.error
      });
    }

    const record = insertAlertRecord({
      device_id: deviceId,
      metric: alert.metric.field,
      value: alert.value,
      threshold: alert.threshold,
      level: alert.level,
      message,
      channels: JSON.stringify(channelResults),
      pushed: channelResults.some(r => r.success) ? 1 : 0,
      push_error: channelResults.filter(r => !r.success).map(r => `${r.channel}: ${r.error}`).join('; ') || null
    });

    results.push({
      alert: { level: alert.level, metric: alert.metric.field, value: alert.value, threshold: alert.threshold },
      record,
      pushResults: channelResults
    });
  }

  return results;
};

module.exports = {
  evaluateAlert,
  processAlerts,
  pushToChannel,
  buildAlertMessage,
  METRIC_CONFIG
};
