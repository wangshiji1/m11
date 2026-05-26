import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:3006/api'
})

export const healthCheck = () => api.get('/health')

export const getDevices = () => api.get('/devices')

export const getDeviceById = (deviceId) => api.get(`/devices/${deviceId}`)

export const registerDevice = (data) => api.post('/devices/register', data)

export const deleteDevice = (deviceId) => api.delete(`/devices/${deviceId}`)

export const reportVibration = (data) => api.post('/vibration/report', data)

export const getRealtimeData = (params) => api.get('/vibration/realtime', { params })

export const getLatestData = () => api.get('/vibration/latest')

export const getHistoryData = (params) => api.get('/vibration/history', { params })

export const reportLog = (data) => api.post('/logs/report', data)

export const reportLogBatch = (data) => api.post('/logs/report-batch', data)

export const searchLogs = (queryString) => api.get(`/logs/search?${queryString}`)

export const getLogLevels = () => api.get('/logs/levels')

export const getAlertRules = (deviceId) => api.get('/alerts/rules', { params: deviceId ? { device_id: deviceId } : {} })

export const saveAlertRule = (data, id) => id
  ? api.put(`/alerts/rules/${id}`, data)
  : api.post('/alerts/rules', data)

export const deleteAlertRule = (id) => api.delete(`/alerts/rules/${id}`)

export const getAlertRecords = (queryString) => api.get(`/alerts/records?${queryString}`)

export const getNotifyChannels = () => api.get('/alerts/channels')

export const saveNotifyChannel = (data, id) => id
  ? api.put(`/alerts/channels/${id}`, data)
  : api.post('/alerts/channels', data)

export const deleteNotifyChannel = (id) => api.delete(`/alerts/channels/${id}`)

export const getSchedules = () => api.get('/schedules')

export const getCronPresets = () => api.get('/schedules/cron-presets')

export const createSchedule = (data) => api.post('/schedules', data)

export const updateSchedule = (id, data) => api.put(`/schedules/${id}`, data)

export const deleteSchedule = (id) => api.delete(`/schedules/${id}`)

export const executeSchedule = (id) => api.post(`/schedules/${id}/execute`)
