import React, { useState, useEffect } from 'react';
import {
  getSchedules,
  getCronPresets,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  executeSchedule,
  getDevices
} from '../api';

const CRON_PRESETS = [
  { label: '每分钟', value: '* * * * *' },
  { label: '每5分钟', value: '*/5 * * * *' },
  { label: '每15分钟', value: '*/15 * * * *' },
  { label: '每30分钟', value: '*/30 * * * *' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每6小时', value: '0 */6 * * *' },
  { label: '每天0点', value: '0 0 * * *' },
  { label: '工作日9-18点', value: '0 9-18 * * 1-5' },
  { label: '夜班时段', value: '0 0-6,18-23 * * *' }
];

const ACTION_OPTIONS = [
  { value: 'collect', label: '启动采集' },
  { value: 'stop', label: '停止采集' },
  { value: 'restart', label: '重启采集' },
  { value: 'calibrate', label: '设备校准' }
];

function SchedulePanel() {
  const [schedules, setSchedules] = useState([]);
  const [devices, setDevices] = useState([]);
  const [cronPresets, setCronPresets] = useState({});
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    device_id: '',
    cron_start: '',
    cron_stop: '',
    action: 'collect',
    enabled: 1,
    description: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [schedulesRes, devicesRes] = await Promise.all([
        getSchedules(),
        getDevices()
      ]);
      if (schedulesRes.success) setSchedules(schedulesRes.data || []);
      if (devicesRes.success) setDevices(devicesRes.data || []);
    } catch (err) {
      console.error('加载数据失败:', err);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.cron_start) {
      alert('请填写名称和启动Cron表达式');
      return;
    }
    try {
      const res = editingSchedule
        ? await updateSchedule(editingSchedule.id, formData)
        : await createSchedule(formData);
      if (res.success) {
        alert(editingSchedule ? '更新成功' : '创建成功');
        setShowModal(false);
        setEditingSchedule(null);
        resetForm();
        loadData();
      }
    } catch (err) {
      alert('保存失败: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('确定删除此定时任务？')) return;
    try {
      await deleteSchedule(id);
      alert('删除成功');
      loadData();
    } catch (err) {
      alert('删除失败: ' + err.message);
    }
  };

  const handleExecute = async (id) => {
    if (!confirm('确定立即执行此任务？')) return;
    try {
      const res = await executeSchedule(id);
      if (res.success) {
        alert('执行成功');
        loadData();
      }
    } catch (err) {
      alert('执行失败: ' + err.message);
    }
  };

  const handleEdit = (schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      name: schedule.name,
      device_id: schedule.device_id || '',
      cron_start: schedule.cron_start,
      cron_stop: schedule.cron_stop || '',
      action: schedule.action || 'collect',
      enabled: schedule.enabled,
      description: schedule.description || ''
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      device_id: '',
      cron_start: '',
      cron_stop: '',
      action: 'collect',
      enabled: 1,
      description: ''
    });
  };

  const formatTime = (ts) => {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN');
  };

  const getActionLabel = (action) => {
    return ACTION_OPTIONS.find(a => a.value === action)?.label || action;
  };

  const getCronDescription = (cron) => {
    const preset = CRON_PRESETS.find(p => p.value === cron);
    return preset ? preset.label : cron;
  };

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ margin: 0 }}>⏰ 采集任务编排</h2>
        <button
          onClick={() => {
            setEditingSchedule(null);
            resetForm();
            setShowModal(true);
          }}
          style={styles.primaryBtn}
        >
          + 新建任务
        </button>
      </div>

      <div style={styles.card}>
        <table style={styles.table}>
          <thead>
            <tr style={styles.tableHeader}>
              <th>任务名称</th>
              <th>设备</th>
              <th>操作</th>
              <th>启动 Cron</th>
              <th>停止 Cron</th>
              <th>上次执行</th>
              <th>下次执行</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="9" style={{ textAlign: 'center', padding: '40px' }}>加载中...</td></tr>
            ) : schedules.length === 0 ? (
              <tr><td colSpan="9" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>暂无定时任务</td></tr>
            ) : (
              schedules.map(schedule => (
                <tr key={schedule.id} style={styles.tableRow}>
                  <td style={styles.td}>
                    <div style={{ fontWeight: '500' }}>{schedule.name}</div>
                    {schedule.description && (
                      <div style={{ fontSize: '12px', color: '#999', marginTop: '2px' }}>
                        {schedule.description}
                      </div>
                    )}
                  </td>
                  <td style={styles.td}>
                    {schedule.device_id
                      ? devices.find(d => d.device_id === schedule.device_id)?.name || schedule.device_id
                      : '全部设备'}
                  </td>
                  <td style={styles.td}>
                    <span style={styles.actionTag}>{getActionLabel(schedule.action)}</span>
                  </td>
                  <td style={styles.td}>
                    <code style={styles.cronCode}>{schedule.cron_start}</code>
                    <div style={{ fontSize: '11px', color: '#999' }}>{getCronDescription(schedule.cron_start)}</div>
                  </td>
                  <td style={styles.td}>
                    {schedule.cron_stop ? (
                      <>
                        <code style={styles.cronCode}>{schedule.cron_stop}</code>
                        <div style={{ fontSize: '11px', color: '#999' }}>{getCronDescription(schedule.cron_stop)}</div>
                      </>
                    ) : '-'}
                  </td>
                  <td style={styles.td}>{formatTime(schedule.last_run)}</td>
                  <td style={styles.td}>
                    {schedule.next_run ? (
                      <span style={{ color: '#1890ff' }}>{formatTime(schedule.next_run)}</span>
                    ) : '-'}
                  </td>
                  <td style={styles.td}>
                    <span style={{
                      color: schedule.enabled ? '#52c41a' : '#999',
                      fontWeight: 'bold'
                    }}>
                      {schedule.enabled ? '● 运行中' : '○ 已停用'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <button onClick={() => handleExecute(schedule.id)} style={styles.linkBtn}>执行</button>
                    <button onClick={() => handleEdit(schedule)} style={styles.linkBtn}>编辑</button>
                    <button onClick={() => handleDelete(schedule.id)} style={{ ...styles.linkBtn, color: '#f5222d' }}>删除</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 style={{ margin: '0 0 20px 0' }}>{editingSchedule ? '编辑' : '新建'}定时任务</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={styles.label}>任务名称 *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                  placeholder="如 每小时采集任务"
                  style={styles.input}
                />
              </div>
              <div>
                <label style={styles.label}>关联设备</label>
                <select
                  value={formData.device_id}
                  onChange={e => setFormData(f => ({ ...f, device_id: e.target.value }))}
                  style={styles.select}
                >
                  <option value="">全部设备</option>
                  {devices.map(d => (
                    <option key={d.device_id} value={d.device_id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>操作类型</label>
                <select
                  value={formData.action}
                  onChange={e => setFormData(f => ({ ...f, action: e.target.value }))}
                  style={styles.select}
                >
                  {ACTION_OPTIONS.map(a => (
                    <option key={a.value} value={a.value}>{a.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>启动 Cron 表达式 *</label>
                <input
                  type="text"
                  value={formData.cron_start}
                  onChange={e => setFormData(f => ({ ...f, cron_start: e.target.value }))}
                  placeholder="如 */5 * * * *"
                  style={styles.input}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#666', marginRight: '5px' }}>快捷选择:</span>
                  {CRON_PRESETS.slice(0, 5).map(p => (
                    <button
                      key={p.value}
                      onClick={() => setFormData(f => ({ ...f, cron_start: p.value }))}
                      style={styles.presetBtn}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '11px', color: '#999', marginTop: '5px' }}>
                  格式: 分 时 日 月 周 (如 */5 * * * * 表示每5分钟)
                </div>
              </div>
              <div>
                <label style={styles.label}>停止 Cron 表达式 (可选)</label>
                <input
                  type="text"
                  value={formData.cron_stop}
                  onChange={e => setFormData(f => ({ ...f, cron_stop: e.target.value }))}
                  placeholder="如 0 18 * * *"
                  style={styles.input}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
                  {CRON_PRESETS.slice(5).map(p => (
                    <button
                      key={p.value}
                      onClick={() => setFormData(f => ({ ...f, cron_stop: p.value }))}
                      style={styles.presetBtn}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={styles.label}>描述</label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData(f => ({ ...f, description: e.target.value }))}
                  placeholder="任务描述说明..."
                  rows={2}
                  style={{ ...styles.input, resize: 'vertical' }}
                />
              </div>
              <div>
                <label style={styles.label}>
                  <input
                    type="checkbox"
                    checked={formData.enabled === 1}
                    onChange={e => setFormData(f => ({ ...f, enabled: e.target.checked ? 1 : 0 }))}
                  />
                  {' '}启用任务
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowModal(false)} style={styles.secondaryBtn}>取消</button>
              <button onClick={handleSave} style={styles.primaryBtn}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    overflow: 'hidden',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '14px'
  },
  tableHeader: {
    backgroundColor: '#fafafa',
    borderBottom: '2px solid #f0f0f0'
  },
  tableRow: {
    borderBottom: '1px solid #f0f0f0'
  },
  td: {
    padding: '12px',
    textAlign: 'left',
    verticalAlign: 'top'
  },
  primaryBtn: {
    padding: '8px 16px',
    backgroundColor: '#1890ff',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  secondaryBtn: {
    padding: '8px 16px',
    backgroundColor: '#f0f0f0',
    color: '#333',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  linkBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#1890ff',
    cursor: 'pointer',
    padding: '4px 8px',
    fontSize: '13px'
  },
  actionTag: {
    backgroundColor: '#e6f7ff',
    color: '#1890ff',
    padding: '2px 8px',
    borderRadius: '3px',
    fontSize: '12px'
  },
  cronCode: {
    backgroundColor: '#f5f5f5',
    padding: '2px 6px',
    borderRadius: '3px',
    fontSize: '12px',
    fontFamily: 'monospace'
  },
  label: {
    display: 'block',
    marginBottom: '5px',
    fontSize: '13px',
    color: '#666',
    fontWeight: '500'
  },
  input: {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    fontSize: '14px',
    boxSizing: 'border-box'
  },
  select: {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #d9d9d9',
    borderRadius: '4px',
    fontSize: '14px',
    backgroundColor: '#fff',
    boxSizing: 'border-box'
  },
  presetBtn: {
    padding: '3px 8px',
    backgroundColor: '#f0f0f0',
    border: '1px solid #d9d9d9',
    borderRadius: '3px',
    fontSize: '11px',
    cursor: 'pointer',
    color: '#666'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  modal: {
    backgroundColor: '#fff',
    borderRadius: '8px',
    padding: '24px',
    width: '550px',
    maxHeight: '85vh',
    overflow: 'auto'
  }
};

export default SchedulePanel;
