const express = require('express');
const cors = require('cors');
const {
  getDevices,
  getDeviceById,
  registerDevice,
  insertVibrationData,
  insertVibrationDataBatch,
  getRealtimeData,
  getLatestDataPerDevice,
  getHistoryData,
  deleteDevice,
  MAX_HISTORY_POINTS,
  insertLog,
  insertLogBatch,
  searchLogs,
  getLogLevels,
  getAlertRules,
  saveAlertRule,
  deleteAlertRule,
  getAlertRecords,
  getNotifyChannels,
  saveNotifyChannel,
  deleteNotifyChannel,
  getSchedules,
  getScheduleById,
  saveSchedule,
  deleteSchedule
} = require('./db');

const { processAlerts } = require('./alertEngine');
const scheduler = require('./scheduler');

const app = express();
const PORT = process.env.PORT || 3006;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ============ 设备管理 ============

app.get('/api/devices', (req, res) => {
  try {
    const devices = getDevices();
    res.json({ success: true, data: devices });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/devices/:deviceId', (req, res) => {
  try {
    const device = getDeviceById(req.params.deviceId);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }
    res.json({ success: true, data: device });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/devices/register', (req, res) => {
  try {
    const { device_id, name, location, description } = req.body;
    if (!device_id || !name) {
      return res.status(400).json({ success: false, message: '设备ID和名称为必填项' });
    }
    const device = registerDevice({
      device_id,
      name,
      location: location || '',
      description: description || ''
    });
    res.json({ success: true, data: device, message: '设备注册成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/devices/:deviceId', (req, res) => {
  try {
    const result = deleteDevice(req.params.deviceId);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }
    res.json({ success: true, message: '设备删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ 振动数据 ============

app.post('/api/vibration/report', async (req, res) => {
  try {
    const {
      device_id,
      timestamp,
      frequency,
      amplitude_x,
      amplitude_y,
      amplitude_z,
      velocity_x,
      velocity_y,
      velocity_z,
      temperature,
      status
    } = req.body;

    if (!device_id || frequency === undefined) {
      return res.status(400).json({ success: false, message: '设备ID和频率为必填项' });
    }

    const device = getDeviceById(device_id);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备未注册，请先注册设备' });
    }

    const vibrationData = {
      device_id,
      timestamp: timestamp || new Date().toISOString(),
      frequency: parseFloat(frequency),
      amplitude_x: parseFloat(amplitude_x) || 0,
      amplitude_y: parseFloat(amplitude_y) || 0,
      amplitude_z: parseFloat(amplitude_z) || 0,
      velocity_x: parseFloat(velocity_x) || 0,
      velocity_y: parseFloat(velocity_y) || 0,
      velocity_z: parseFloat(velocity_z) || 0,
      temperature: temperature !== undefined ? parseFloat(temperature) : null,
      status: status || 'normal'
    };

    const result = insertVibrationData(vibrationData);

    if (result.duplicated) {
      return res.json({ success: true, duplicated: true, message: '数据已存在，跳过重复上报' });
    }

    let alerts = [];
    if (result.data) {
      alerts = await processAlerts(device_id, result.data);
    }

    res.json({ success: true, data: result.data, alerts, message: '数据上报成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/vibration/report-batch', async (req, res) => {
  try {
    const { device_id, data_list } = req.body;

    if (!device_id || !Array.isArray(data_list) || data_list.length === 0) {
      return res.status(400).json({ success: false, message: '设备ID和数据列表为必填项' });
    }

    const device = getDeviceById(device_id);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备未注册，请先注册设备' });
    }

    const MAX_BATCH_SIZE = 1000;
    if (data_list.length > MAX_BATCH_SIZE) {
      return res.status(400).json({
        success: false,
        message: `单次批量上报不能超过 ${MAX_BATCH_SIZE} 条`
      });
    }

    const formattedList = data_list.map(item => ({
      device_id,
      timestamp: item.timestamp || new Date().toISOString(),
      frequency: parseFloat(item.frequency) || 0,
      amplitude_x: parseFloat(item.amplitude_x) || 0,
      amplitude_y: parseFloat(item.amplitude_y) || 0,
      amplitude_z: parseFloat(item.amplitude_z) || 0,
      velocity_x: parseFloat(item.velocity_x) || 0,
      velocity_y: parseFloat(item.velocity_y) || 0,
      velocity_z: parseFloat(item.velocity_z) || 0,
      temperature: item.temperature !== undefined ? parseFloat(item.temperature) : null,
      status: item.status || 'normal'
    }));

    const result = insertVibrationDataBatch(formattedList);

    let alerts = [];
    if (result.inserted > 0 && formattedList.length > 0) {
      const lastData = formattedList[formattedList.length - 1];
      alerts = await processAlerts(device_id, lastData);
    }

    res.json({
      success: true,
      inserted: result.inserted,
      skipped: result.skipped,
      total: data_list.length,
      alerts,
      message: `批量上报完成：新增 ${result.inserted} 条，跳过重复 ${result.skipped} 条`
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/vibration/realtime', (req, res) => {
  try {
    const { device_id, limit } = req.query;
    const data = getRealtimeData(device_id, parseInt(limit) || 50);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/vibration/latest', (req, res) => {
  try {
    const data = getLatestDataPerDevice();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/vibration/history', (req, res) => {
  try {
    const { device_id, start_time, end_time, max_points } = req.query;
    const mp = max_points ? parseInt(max_points) : MAX_HISTORY_POINTS;
    const result = getHistoryData(device_id, start_time, end_time, mp);
    res.json({
      success: true,
      data: result.data,
      total: result.total,
      sampled: result.sampled,
      bucket_size: result.bucketSize,
      returned: result.data.length
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ 日志管理 ============

app.post('/api/logs/report', (req, res) => {
  try {
    const { device_id, node_id, level, message, tag, timestamp } = req.body;
    if (!message) {
      return res.status(400).json({ success: false, message: '日志消息为必填项' });
    }
    const log = insertLog({
      device_id: device_id || null,
      node_id: node_id || null,
      level: level || 'info',
      message,
      tag: tag || null,
      timestamp: timestamp || new Date().toISOString()
    });
    res.json({ success: true, data: log, message: '日志上报成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/logs/report-batch', (req, res) => {
  try {
    const { logs } = req.body;
    if (!Array.isArray(logs) || logs.length === 0) {
      return res.status(400).json({ success: false, message: '日志列表为必填项' });
    }
    const count = insertLogBatch(logs);
    res.json({ success: true, count, message: `批量上报 ${count} 条日志` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/logs/search', (req, res) => {
  try {
    const { device_id, node_id, level, keyword, start_time, end_time, limit, offset } = req.query;
    const result = searchLogs({
      device_id,
      node_id,
      level,
      keyword,
      start_time,
      end_time,
      limit: parseInt(limit) || 100,
      offset: parseInt(offset) || 0
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/logs/levels', (req, res) => {
  try {
    const levels = getLogLevels();
    res.json({ success: true, data: levels });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ 告警规则 ============

app.get('/api/alerts/rules', (req, res) => {
  try {
    const { device_id } = req.query;
    const rules = getAlertRules(device_id);
    res.json({ success: true, data: rules });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/alerts/rules', (req, res) => {
  try {
    const { device_id, metric, warning_threshold, danger_threshold, enabled } = req.body;
    if (!device_id || !metric) {
      return res.status(400).json({ success: false, message: '设备ID和指标为必填项' });
    }
    const rule = saveAlertRule({
      device_id,
      metric,
      warning_threshold: warning_threshold !== undefined ? parseFloat(warning_threshold) : null,
      danger_threshold: danger_threshold !== undefined ? parseFloat(danger_threshold) : null,
      enabled: enabled !== undefined ? enabled : 1
    });
    res.json({ success: true, data: rule, message: '告警规则保存成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/alerts/rules/:id', (req, res) => {
  try {
    const { warning_threshold, danger_threshold, enabled } = req.body;
    const rule = saveAlertRule({
      id: req.params.id,
      warning_threshold: warning_threshold !== undefined ? parseFloat(warning_threshold) : null,
      danger_threshold: danger_threshold !== undefined ? parseFloat(danger_threshold) : null,
      enabled
    });
    res.json({ success: true, data: rule, message: '告警规则更新成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/alerts/rules/:id', (req, res) => {
  try {
    deleteAlertRule(req.params.id);
    res.json({ success: true, message: '告警规则删除成功' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ 告警记录 ============

app.get('/api/alerts/records', (req, res) => {
  try {
    const { device_id, level, start_time, end_time, limit, offset } = req.query;
    const result = getAlertRecords({
      device_id,
      level,
      start_time,
      end_time,
      limit: parseInt(limit) || 50,
      offset: parseInt(offset) || 0
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ 通知渠道 ============

app.get('/api/alerts/channels', (req, res) => {
  try {
    const channels = getNotifyChannels();
    res.json({ success: true, data: channels });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.post('/api/alerts/channels', (req, res) => {
  try {
    const { name, type, config, enabled } = req.body;
    if (!name || !type || !config) {
      return res.status(400).json({ success: false, message: '名称、类型和配置为必填项' });
    }
    const channel = saveNotifyChannel({
      name,
      type,
      config,
      enabled: enabled !== undefined ? enabled : 1
    });
    res.json({ success: true, data: channel, message: '通知渠道保存成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.put('/api/alerts/channels/:id', (req, res) => {
  try {
    const { name, type, config, enabled } = req.body;
    const channel = saveNotifyChannel({
      id: req.params.id,
      name,
      type,
      config,
      enabled
    });
    res.json({ success: true, data: channel, message: '通知渠道更新成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.delete('/api/alerts/channels/:id', (req, res) => {
  try {
    deleteNotifyChannel(req.params.id);
    res.json({ success: true, message: '通知渠道删除成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// ============ 定时任务 ============

app.get('/api/schedules', (req, res) => {
  try {
    const schedules = getSchedules();
    res.json({ success: true, data: schedules });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.get('/api/schedules/cron-presets', (req, res) => {
  res.json({ success: true, data: scheduler.CRON_PRESETS });
});

app.post('/api/schedules', (req, res) => {
  try {
    const { name, device_id, cron_start, cron_stop, action, enabled, description } = req.body;
    if (!name || !cron_start) {
      return res.status(400).json({ success: false, message: '名称和启动Cron为必填项' });
    }
    const schedule = saveSchedule({
      name,
      device_id: device_id || null,
      cron_start,
      cron_stop: cron_stop || null,
      action: action || 'collect',
      enabled: enabled !== undefined ? enabled : 1,
      description: description || ''
    });
    if (schedule.enabled) {
      scheduler.reloadSchedule(schedule.id);
    }
    res.json({ success: true, data: schedule, message: '定时任务创建成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.put('/api/schedules/:id', (req, res) => {
  try {
    const { name, device_id, cron_start, cron_stop, action, enabled, description } = req.body;
    const schedule = saveSchedule({
      id: req.params.id,
      name,
      device_id,
      cron_start,
      cron_stop,
      action,
      enabled,
      description
    });
    scheduler.reloadSchedule(schedule.id);
    res.json({ success: true, data: schedule, message: '定时任务更新成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.delete('/api/schedules/:id', (req, res) => {
  try {
    scheduler.stopSchedule(req.params.id);
    deleteSchedule(req.params.id);
    res.json({ success: true, message: '定时任务删除成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.post('/api/schedules/:id/execute', async (req, res) => {
  try {
    const schedule = getScheduleById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: '定时任务不存在' });
    }
    const result = await scheduler.executeSchedule(schedule);
    res.json({ success: true, data: result, message: '定时任务执行成功' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// ============ 健康检查 ============

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: '服务运行正常', timestamp: new Date().toISOString() });
});

// ============ 错误处理 ============

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'API 路径不存在' });
});

app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ success: false, message: '服务器内部错误' });
});

// ============ 启动服务 ============

app.listen(PORT, () => {
  scheduler.loadAndStartAll();

  console.log(`\n=== 车间振动数据采集系统 ===`);
  console.log(`后端服务已启动: http://localhost:${PORT}`);
  console.log(`\n=== 设备管理 ===`);
  console.log(`  GET  /api/devices                      - 获取设备列表`);
  console.log(`  GET  /api/devices/:deviceId            - 获取设备详情`);
  console.log(`  POST /api/devices/register             - 注册设备`);
  console.log(`  DELETE /api/devices/:deviceId          - 删除设备`);
  console.log(`\n=== 振动数据 ===`);
  console.log(`  POST /api/vibration/report             - 上报振动数据(支持去重+告警)`);
  console.log(`  POST /api/vibration/report-batch       - 批量上报振动数据`);
  console.log(`  GET  /api/vibration/realtime           - 获取实时数据`);
  console.log(`  GET  /api/vibration/latest             - 获取各设备最新数据`);
  console.log(`  GET  /api/vibration/history            - 查询历史数据(自动降采样)`);
  console.log(`\n=== 日志管理 ===`);
  console.log(`  POST /api/logs/report                  - 上报日志`);
  console.log(`  POST /api/logs/report-batch            - 批量上报日志`);
  console.log(`  GET  /api/logs/search                  - 关键词检索日志`);
  console.log(`  GET  /api/logs/levels                  - 获取日志级别列表`);
  console.log(`\n=== 告警管理 ===`);
  console.log(`  GET  /api/alerts/rules                 - 获取告警规则`);
  console.log(`  POST /api/alerts/rules                 - 创建/更新告警规则`);
  console.log(`  PUT  /api/alerts/rules/:id             - 更新告警规则`);
  console.log(`  DELETE /api/alerts/rules/:id           - 删除告警规则`);
  console.log(`  GET  /api/alerts/records               - 获取告警记录`);
  console.log(`  GET  /api/alerts/channels              - 获取通知渠道`);
  console.log(`  POST /api/alerts/channels              - 创建通知渠道`);
  console.log(`  PUT  /api/alerts/channels/:id          - 更新通知渠道`);
  console.log(`  DELETE /api/alerts/channels/:id        - 删除通知渠道`);
  console.log(`\n=== 定时任务 ===`);
  console.log(`  GET  /api/schedules                    - 获取定时任务列表`);
  console.log(`  GET  /api/schedules/cron-presets       - 获取Cron预设`);
  console.log(`  POST /api/schedules                    - 创建定时任务`);
  console.log(`  PUT  /api/schedules/:id                - 更新定时任务`);
  console.log(`  DELETE /api/schedules/:id              - 删除定时任务`);
  console.log(`  POST /api/schedules/:id/execute        - 手动执行定时任务`);
  console.log(`==============================\n`);
});
