const { getSchedules, saveSchedule, updateScheduleRun } = require('./db');

const activeTimers = new Map();

const CRON_PRESETS = {
  everyMinute: '* * * * *',
  every5Minutes: '*/5 * * * *',
  every15Minutes: '*/15 * * * *',
  every30Minutes: '*/30 * * * *',
  everyHour: '0 * * * *',
  every6Hours: '0 */6 * * *',
  everyDay: '0 0 * * *',
  workHours: '0 9-18 * * 1-5',
  nightShift: '0 0-6,18-23 * * *'
};

const parseCronField = (field) => {
  if (field === '*') return { type: 'any' };
  if (field.startsWith('*/')) return { type: 'every', value: parseInt(field.slice(2)) };
  if (field.includes('-')) {
    const [start, end] = field.split('-').map(Number);
    return { type: 'range', start, end };
  }
  if (field.includes(',')) {
    return { type: 'list', values: field.split(',').map(Number) };
  }
  return { type: 'exact', value: parseInt(field) };
};

const parseCron = (cron) => {
  const parts = cron.trim().split(/\s+/);
  if (parts.length < 5) return null;
  return {
    minute: parseCronField(parts[0]),
    hour: parseCronField(parts[1]),
    dayOfMonth: parseCronField(parts[2]),
    month: parseCronField(parts[3]),
    dayOfWeek: parseCronField(parts[4])
  };
};

const matchField = (field, value) => {
  if (!field) return true;
  switch (field.type) {
    case 'any': return true;
    case 'exact': return value === field.value;
    case 'every': return value % field.value === 0;
    case 'range': return value >= field.start && value <= field.end;
    case 'list': return field.values.includes(value);
    default: return false;
  }
};

const shouldRun = (cron, date) => {
  const parsed = parseCron(cron);
  if (!parsed) return false;

  return matchField(parsed.minute, date.getMinutes()) &&
    matchField(parsed.hour, date.getHours()) &&
    matchField(parsed.dayOfMonth, date.getDate()) &&
    matchField(parsed.month, date.getMonth() + 1) &&
    matchField(parsed.dayOfWeek, date.getDay());
};

const calculateNextRun = (cron, fromDate) => {
  const parsed = parseCron(cron);
  if (!parsed) return null;

  let next = new Date(fromDate.getTime() + 60000);
  next.setSeconds(0, 0);

  for (let i = 0; i < 525600; i++) {
    if (shouldRun(cron, next)) return next;
    next = new Date(next.getTime() + 60000);
  }
  return null;
};

const executeSchedule = async (schedule) => {
  const now = new Date();
  console.log(`[Scheduler] Executing schedule: ${schedule.name}, action: ${schedule.action}`);

  const nextRun = calculateNextRun(schedule.cron_start, now);
  updateScheduleRun(schedule.id, now.toISOString(), nextRun ? nextRun.toISOString() : null);

  return {
    scheduleId: schedule.id,
    action: schedule.action,
    device_id: schedule.device_id,
    executedAt: now.toISOString(),
    nextRun: nextRun ? nextRun.toISOString() : null
  };
};

const loadAndStartAll = () => {
  const schedules = getSchedules().filter(s => s.enabled);
  console.log(`[Scheduler] Loading ${schedules.length} active schedules...`);

  for (const schedule of schedules) {
    startSchedule(schedule);
  }
  return schedules.length;
};

const startSchedule = (schedule) => {
  if (activeTimers.has(schedule.id)) {
    stopSchedule(schedule.id);
  }

  const nextRun = calculateNextRun(schedule.cron_start, new Date());
  if (!nextRun) {
    console.warn(`[Scheduler] Cannot calculate next run for schedule: ${schedule.name}`);
    return null;
  }

  const delay = nextRun.getTime() - Date.now();
  if (delay < 0) return null;

  const timer = setTimeout(async () => {
    try {
      const result = await executeSchedule(schedule);
      console.log(`[Scheduler] Executed: ${schedule.name}`);

      if (schedule.cron_stop) {
        const stopNext = calculateNextRun(schedule.cron_stop, new Date());
        if (stopNext) {
          const stopTimer = setTimeout(() => {
            console.log(`[Scheduler] Stopping: ${schedule.name}`);
          }, stopNext.getTime() - Date.now());
          activeTimers.set(`stop_${schedule.id}`, stopTimer);
        }
      }

      startSchedule(schedule);
    } catch (err) {
      console.error(`[Scheduler] Error executing ${schedule.name}:`, err.message);
    }
  }, delay);

  activeTimers.set(schedule.id, timer);
  updateScheduleRun(schedule.id, schedule.last_run, nextRun.toISOString());

  return { nextRun: nextRun.toISOString() };
};

const stopSchedule = (scheduleId) => {
  const timer = activeTimers.get(scheduleId);
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(scheduleId);
  }
  const stopTimer = activeTimers.get(`stop_${scheduleId}`);
  if (stopTimer) {
    clearTimeout(stopTimer);
    activeTimers.delete(`stop_${scheduleId}`);
  }
};

const reloadSchedule = (scheduleId) => {
  const schedule = getSchedules().find(s => s.id === scheduleId);
  if (schedule && schedule.enabled) {
    startSchedule(schedule);
  } else {
    stopSchedule(scheduleId);
  }
};

module.exports = {
  CRON_PRESETS,
  parseCron,
  shouldRun,
  calculateNextRun,
  startSchedule,
  stopSchedule,
  reloadSchedule,
  loadAndStartAll,
  executeSchedule
};
