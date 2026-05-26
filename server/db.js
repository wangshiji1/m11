const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'vibration.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    location TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS vibration_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    frequency REAL NOT NULL,
    amplitude_x REAL NOT NULL DEFAULT 0,
    amplitude_y REAL NOT NULL DEFAULT 0,
    amplitude_z REAL NOT NULL DEFAULT 0,
    velocity_x REAL NOT NULL DEFAULT 0,
    velocity_y REAL NOT NULL DEFAULT 0,
    velocity_z REAL NOT NULL DEFAULT 0,
    temperature REAL,
    status TEXT DEFAULT 'normal',
    FOREIGN KEY (device_id) REFERENCES devices(device_id),
    UNIQUE(device_id, timestamp)
  );

  CREATE INDEX IF NOT EXISTS idx_vibration_device ON vibration_data(device_id);
  CREATE INDEX IF NOT EXISTS idx_vibration_timestamp ON vibration_data(timestamp);
  CREATE INDEX IF NOT EXISTS idx_vibration_device_time ON vibration_data(device_id, timestamp);

  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT,
    node_id TEXT,
    level TEXT DEFAULT 'info',
    message TEXT NOT NULL,
    tag TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_logs_device ON logs(device_id);
  CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level);
  CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp);
  CREATE INDEX IF NOT EXISTS idx_logs_message ON logs(message);

  CREATE TABLE IF NOT EXISTS alert_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    metric TEXT NOT NULL,
    warning_threshold REAL,
    danger_threshold REAL,
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES devices(device_id)
  );

  CREATE TABLE IF NOT EXISTS alert_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    metric TEXT NOT NULL,
    value REAL NOT NULL,
    threshold REAL,
    level TEXT NOT NULL,
    message TEXT NOT NULL,
    channels TEXT,
    pushed INTEGER DEFAULT 0,
    push_error TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_id) REFERENCES devices(device_id)
  );

  CREATE INDEX IF NOT EXISTS idx_alerts_device ON alert_records(device_id);
  CREATE INDEX IF NOT EXISTS idx_alerts_level ON alert_records(level);
  CREATE INDEX IF NOT EXISTS idx_alerts_timestamp ON alert_records(timestamp);

  CREATE TABLE IF NOT EXISTS notify_channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    device_id TEXT,
    cron_start TEXT NOT NULL,
    cron_stop TEXT,
    action TEXT DEFAULT 'collect',
    enabled INTEGER DEFAULT 1,
    last_run TEXT,
    next_run TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const getDevices = () => db.prepare('SELECT * FROM devices ORDER BY created_at DESC').all();

const getDeviceById = (deviceId) => db.prepare('SELECT * FROM devices WHERE device_id = ?').get(deviceId);

const registerDevice = (device) => {
  const stmt = db.prepare(`
    INSERT INTO devices (device_id, name, location, description)
    VALUES (@device_id, @name, @location, @description)
    ON CONFLICT(device_id) DO UPDATE SET
      name = excluded.name,
      location = excluded.location,
      description = excluded.description,
      updated_at = CURRENT_TIMESTAMP
    RETURNING *
  `);
  return stmt.get(device);
};

const insertVibrationData = (data) => {
  const existing = db.prepare(`
    SELECT id FROM vibration_data
    WHERE device_id = ? AND timestamp = ?
  `).get(data.device_id, data.timestamp);

  if (existing) {
    return { duplicated: true, data: null };
  }

  const stmt = db.prepare(`
    INSERT INTO vibration_data
    (device_id, timestamp, frequency, amplitude_x, amplitude_y, amplitude_z,
     velocity_x, velocity_y, velocity_z, temperature, status)
    VALUES
    (@device_id, @timestamp, @frequency, @amplitude_x, @amplitude_y, @amplitude_z,
     @velocity_x, @velocity_y, @velocity_z, @temperature, @status)
    RETURNING *
  `);
  const result = stmt.get(data);
  return { duplicated: false, data: result };
};

const insertVibrationDataBatch = (dataList) => {
  const checkStmt = db.prepare(`
    SELECT id FROM vibration_data
    WHERE device_id = ? AND timestamp = ?
  `);
  const insertStmt = db.prepare(`
    INSERT INTO vibration_data
    (device_id, timestamp, frequency, amplitude_x, amplitude_y, amplitude_z,
     velocity_x, velocity_y, velocity_z, temperature, status)
    VALUES
    (@device_id, @timestamp, @frequency, @amplitude_x, @amplitude_y, @amplitude_z,
     @velocity_x, @velocity_y, @velocity_z, @temperature, @status)
  `);
  const insertMany = db.transaction((items) => {
    let inserted = 0;
    let skipped = 0;
    for (const item of items) {
      const existing = checkStmt.get(item.device_id, item.timestamp);
      if (existing) {
        skipped++;
      } else {
        insertStmt.run(item);
        inserted++;
      }
    }
    return { inserted, skipped };
  });
  return insertMany(dataList);
};

const getRealtimeData = (deviceId, limit) => {
  const l = limit || 50;
  if (deviceId) {
    return db.prepare(`
      SELECT vd.*, d.name as device_name
      FROM vibration_data vd
      JOIN devices d ON vd.device_id = d.device_id
      WHERE vd.device_id = ?
      ORDER BY vd.timestamp DESC
      LIMIT ?
    `).all(deviceId, l);
  }
  return db.prepare(`
    SELECT vd.*, d.name as device_name
    FROM vibration_data vd
    JOIN devices d ON vd.device_id = d.device_id
    ORDER BY vd.timestamp DESC
    LIMIT ?
  `).all(l);
};

const getLatestDataPerDevice = () => {
  return db.prepare(`
    SELECT vd.*, d.name as device_name, d.location
    FROM vibration_data vd
    JOIN devices d ON vd.device_id = d.device_id
    WHERE vd.id IN (
      SELECT MAX(id) FROM vibration_data GROUP BY device_id
    )
    ORDER BY vd.timestamp DESC
  `).all();
};

const MAX_HISTORY_POINTS = 500;

const getHistoryData = (deviceId, startTime, endTime, maxPoints) => {
  const limit = maxPoints || MAX_HISTORY_POINTS;
  const params = [];
  let sql = `
    SELECT vd.*, d.name as device_name
    FROM vibration_data vd
    JOIN devices d ON vd.device_id = d.device_id
    WHERE 1=1
  `;
  if (deviceId) {
    sql += ' AND vd.device_id = ?';
    params.push(deviceId);
  }
  if (startTime) {
    sql += ' AND vd.timestamp >= ?';
    params.push(startTime);
  }
  if (endTime) {
    sql += ' AND vd.timestamp <= ?';
    params.push(endTime);
  }

  const countSql = `SELECT COUNT(*) as cnt FROM (${sql})`;
  const totalCount = db.prepare(countSql).get(...params).cnt;

  if (totalCount <= limit) {
    sql += ' ORDER BY vd.timestamp ASC';
    const data = db.prepare(sql).all(...params);
    return { data, total: totalCount, sampled: false };
  }

  const bucketSize = Math.ceil(totalCount / limit);
  let bucketSql = `
    SELECT
      bucket,
      MIN(timestamp) as timestamp,
      MAX(frequency) as frequency,
      MAX(amplitude_x) as amplitude_x,
      MAX(amplitude_y) as amplitude_y,
      MAX(amplitude_z) as amplitude_z,
      MAX(velocity_x) as velocity_x,
      MAX(velocity_y) as velocity_y,
      MAX(velocity_z) as velocity_z,
      MAX(temperature) as temperature,
      device_name
    FROM (
      SELECT
        vd.*,
        d.name as device_name,
        CAST((ROW_NUMBER() OVER (ORDER BY vd.timestamp ASC) - 1) / ? AS INTEGER) as bucket
      FROM vibration_data vd
      JOIN devices d ON vd.device_id = d.device_id
      WHERE 1=1
  `;
  const bucketParams = [bucketSize];
  if (deviceId) {
    bucketSql += ' AND vd.device_id = ?';
    bucketParams.push(deviceId);
  }
  if (startTime) {
    bucketSql += ' AND vd.timestamp >= ?';
    bucketParams.push(startTime);
  }
  if (endTime) {
    bucketSql += ' AND vd.timestamp <= ?';
    bucketParams.push(endTime);
  }
  bucketSql += ' ) GROUP BY bucket ORDER BY bucket ASC';

  const data = db.prepare(bucketSql).all(...bucketParams);
  return { data, total: totalCount, sampled: true, bucketSize };
};

const deleteDevice = (deviceId) => {
  db.prepare('DELETE FROM vibration_data WHERE device_id = ?').run(deviceId);
  return db.prepare('DELETE FROM devices WHERE device_id = ?').run(deviceId);
};

// ============ 日志功能 ============

const insertLog = (log) => {
  const stmt = db.prepare(`
    INSERT INTO logs (device_id, node_id, level, message, tag, timestamp)
    VALUES (@device_id, @node_id, @level, @message, @tag, @timestamp)
    RETURNING *
  `);
  return stmt.get({
    ...log,
    timestamp: log.timestamp || new Date().toISOString()
  });
};

const insertLogBatch = (logList) => {
  const stmt = db.prepare(`
    INSERT INTO logs (device_id, node_id, level, message, tag, timestamp)
    VALUES (@device_id, @node_id, @level, @message, @tag, @timestamp)
  `);
  const insertMany = db.transaction((items) => {
    for (const item of items) {
      stmt.run({
        ...item,
        timestamp: item.timestamp || new Date().toISOString()
      });
    }
    return items.length;
  });
  return insertMany(logList);
};

const searchLogs = (params) => {
  const { device_id, node_id, level, keyword, start_time, end_time, limit, offset } = params;
  const conditions = [];
  const values = [];

  if (device_id) {
    conditions.push('device_id = ?');
    values.push(device_id);
  }
  if (node_id) {
    conditions.push('node_id = ?');
    values.push(node_id);
  }
  if (level) {
    conditions.push('level = ?');
    values.push(level);
  }
  if (keyword) {
    conditions.push('(message LIKE ? OR tag LIKE ?)');
    values.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (start_time) {
    conditions.push('timestamp >= ?');
    values.push(start_time);
  }
  if (end_time) {
    conditions.push('timestamp <= ?');
    values.push(end_time);
  }

  let whereSql = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const countSql = `SELECT COUNT(*) as cnt FROM logs ${whereSql}`;
  const total = db.prepare(countSql).get(...values).cnt;

  const l = limit || 100;
  const o = offset || 0;
  const data = db.prepare(`
    SELECT * FROM logs ${whereSql}
    ORDER BY timestamp DESC
    LIMIT ? OFFSET ?
  `).all(...values, l, o);

  return { data, total, limit: l, offset: o };
};

const getLogLevels = () => {
  return db.prepare('SELECT DISTINCT level FROM logs ORDER BY level').all().map(r => r.level);
};

// ============ 告警功能 ============

const getAlertRules = (deviceId) => {
  if (deviceId) {
    return db.prepare('SELECT * FROM alert_rules WHERE device_id = ? ORDER BY created_at DESC').all(deviceId);
  }
  return db.prepare('SELECT * FROM alert_rules ORDER BY created_at DESC').all();
};

const saveAlertRule = (rule) => {
  const existing = db.prepare('SELECT id FROM alert_rules WHERE device_id = ? AND metric = ?').get(rule.device_id, rule.metric);
  if (existing) {
    return db.prepare(`
      UPDATE alert_rules SET
        warning_threshold = ?,
        danger_threshold = ?,
        enabled = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
      RETURNING *
    `).get(rule.warning_threshold, rule.danger_threshold, rule.enabled !== undefined ? rule.enabled : 1, existing.id);
  }
  return db.prepare(`
    INSERT INTO alert_rules (device_id, metric, warning_threshold, danger_threshold, enabled)
    VALUES (@device_id, @metric, @warning_threshold, @danger_threshold, @enabled)
    RETURNING *
  `).get({
    device_id: rule.device_id,
    metric: rule.metric,
    warning_threshold: rule.warning_threshold,
    danger_threshold: rule.danger_threshold,
    enabled: rule.enabled !== undefined ? rule.enabled : 1
  });
};

const deleteAlertRule = (id) => {
  return db.prepare('DELETE FROM alert_rules WHERE id = ?').run(id);
};

const getAlertRecords = (params) => {
  const { device_id, level, start_time, end_time, limit, offset } = params || {};
  const conditions = [];
  const values = [];

  if (device_id) {
    conditions.push('device_id = ?');
    values.push(device_id);
  }
  if (level) {
    conditions.push('level = ?');
    values.push(level);
  }
  if (start_time) {
    conditions.push('timestamp >= ?');
    values.push(start_time);
  }
  if (end_time) {
    conditions.push('timestamp <= ?');
    values.push(end_time);
  }

  let whereSql = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

  const countSql = `SELECT COUNT(*) as cnt FROM alert_records ${whereSql}`;
  const total = db.prepare(countSql).get(...values).cnt;

  const l = limit || 50;
  const o = offset || 0;
  const data = db.prepare(`
    SELECT ar.*, d.name as device_name
    FROM alert_records ar
    LEFT JOIN devices d ON ar.device_id = d.device_id
    ${whereSql}
    ORDER BY ar.timestamp DESC
    LIMIT ? OFFSET ?
  `).all(...values, l, o);

  return { data, total, limit: l, offset: o };
};

const insertAlertRecord = (record) => {
  const stmt = db.prepare(`
    INSERT INTO alert_records (device_id, metric, value, threshold, level, message, channels, pushed, push_error)
    VALUES (@device_id, @metric, @value, @threshold, @level, @message, @channels, @pushed, @push_error)
    RETURNING *
  `);
  return stmt.get(record);
};

const updateAlertPushResult = (id, pushed, error) => {
  return db.prepare(`
    UPDATE alert_records SET pushed = ?, push_error = ? WHERE id = ?
  `).run(pushed ? 1 : 0, error || null, id);
};

// ============ 通知渠道 ============

const getNotifyChannels = () => {
  return db.prepare('SELECT * FROM notify_channels ORDER BY created_at DESC').all();
};

const saveNotifyChannel = (channel) => {
  if (channel.id) {
    return db.prepare(`
      UPDATE notify_channels SET
        name = ?, type = ?, config = ?, enabled = ?
      WHERE id = ?
      RETURNING *
    `).get(channel.name, channel.type, typeof channel.config === 'string' ? channel.config : JSON.stringify(channel.config),
        channel.enabled !== undefined ? channel.enabled : 1, channel.id);
  }
  return db.prepare(`
    INSERT INTO notify_channels (name, type, config, enabled)
    VALUES (@name, @type, @config, @enabled)
    RETURNING *
  `).get({
    name: channel.name,
    type: channel.type,
    config: typeof channel.config === 'string' ? channel.config : JSON.stringify(channel.config),
    enabled: channel.enabled !== undefined ? channel.enabled : 1
  });
};

const deleteNotifyChannel = (id) => {
  return db.prepare('DELETE FROM notify_channels WHERE id = ?').run(id);
};

// ============ 定时任务 ============

const getSchedules = () => {
  return db.prepare('SELECT * FROM schedules ORDER BY created_at DESC').all();
};

const getScheduleById = (id) => {
  return db.prepare('SELECT * FROM schedules WHERE id = ?').get(id);
};

const saveSchedule = (schedule) => {
  if (schedule.id) {
    return db.prepare(`
      UPDATE schedules SET
        name = ?, device_id = ?, cron_start = ?, cron_stop = ?,
        action = ?, enabled = ?, description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
      RETURNING *
    `).get(schedule.name, schedule.device_id, schedule.cron_start, schedule.cron_stop,
        schedule.action || 'collect', schedule.enabled !== undefined ? schedule.enabled : 1,
        schedule.description || '', schedule.id);
  }
  return db.prepare(`
    INSERT INTO schedules (name, device_id, cron_start, cron_stop, action, enabled, description)
    VALUES (@name, @device_id, @cron_start, @cron_stop, @action, @enabled, @description)
    RETURNING *
  `).get({
    name: schedule.name,
    device_id: schedule.device_id,
    cron_start: schedule.cron_start,
    cron_stop: schedule.cron_stop,
    action: schedule.action || 'collect',
    enabled: schedule.enabled !== undefined ? schedule.enabled : 1,
    description: schedule.description || ''
  });
};

const deleteSchedule = (id) => {
  return db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
};

const updateScheduleRun = (id, lastRun, nextRun) => {
  return db.prepare(`
    UPDATE schedules SET last_run = ?, next_run = ? WHERE id = ?
  `).run(lastRun, nextRun, id);
};

module.exports = {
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
  insertAlertRecord,
  updateAlertPushResult,
  getNotifyChannels,
  saveNotifyChannel,
  deleteNotifyChannel,
  getSchedules,
  getScheduleById,
  saveSchedule,
  deleteSchedule,
  updateScheduleRun
};
