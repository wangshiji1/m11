import React, { useState, useEffect } from 'react';
import {
  getAlertRules,
  saveAlertRule,
  deleteAlertRule,
  getAlertRecords,
  getNotifyChannels,
  saveNotifyChannel,
  deleteNotifyChannel,
  getDevices
} from '../api';

const METRIC_OPTIONS = [
  { value: 'frequency', label: '频率 (Hz)' },
  { value: 'amplitude_x', label: 'X轴振幅' },
  { value: 'amplitude_y', label: 'Y轴振幅' },
  { value: 'amplitude_z', label: 'Z轴振幅' },
  { value: 'velocity_x', label: 'X轴速度' },
  { value: 'velocity_y', label: 'Y轴速度' },
  { value: 'velocity_z', label: 'Z轴速度' },
  { value: 'temperature', label: '温度 (°C)' }
];

const CHANNEL_TYPES = [
  { value: 'webhook', label: 'Webhook' },
  { value: 'dingtalk', label: '钉钉机器人' },
  { value: 'serverchan', label: 'Server酱' },
  { value: 'email', label: '邮件' },
  { value: 'log', label: '本地日志' }
];

function AlertPanel() {
  const [activeTab, setActiveTab] = useState('rules');
  const [devices, setDevices] = useState([]);
  const [rules, setRules] = useState([]);
  const [records, setRecords] = useState([]);
  const [channels, setChannels] = useState([]);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [showChannelModal, setShowChannelModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [editingChannel, setEditingChannel] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    device_id: '',
    metric: '',
    warning_threshold: '',
    danger_threshold: '',
    enabled: 1
  });
  const [channelForm, setChannelForm] = useState({
    name: '',
    type: 'webhook',
    config: '',
    enabled: 1
  });
  const [recordFilters, setRecordFilters] = useState({
    device_id: '',
    level: '',
    limit: 50,
    offset: 0
  });

  useEffect(() => {
    loadDevices();
    loadData();
  }, [activeTab]);

  const loadDevices = async () => {
    try {
      const res = await getDevices();
      if (res.success) setDevices(res.data);
    } catch (err) {
      console.error('加载设备列表失败:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'rules') {
        const res = await getAlertRules();
        if (res.success) setRules(res.data);
      } else if (activeTab === 'records') {
        const params = new URLSearchParams();
        Object.entries(recordFilters).forEach(([k, v]) => {
          if (v) params.append(k, v);
        });
        const res = await getAlertRecords(params.toString());
        if (res.success) {
          setRecords(res.data || []);
          setRecordsTotal(res.total || 0);
        }
      } else if (activeTab === 'channels') {
        const res = await getNotifyChannels();
        if (res.success) setChannels(res.data);
      }
    } catch (err) {
      console.error('加载数据失败:', err);
    }
    setLoading(false);
  };

  const handleSaveRule = async () => {
    if (!ruleForm.device_id || !ruleForm.metric) {
      alert('请选择设备和指标');
      return;
    }
    try {
      const data = {
        ...ruleForm,
        warning_threshold: ruleForm.warning_threshold !== '' ? parseFloat(ruleForm.warning_threshold) : null,
        danger_threshold: ruleForm.danger_threshold !== '' ? parseFloat(ruleForm.danger_threshold) : null
      };
      const res = await saveAlertRule(data, editingRule?.id);
      if (res.success) {
        alert('规则保存成功');
        setShowRuleModal(false);
        setEditingRule(null);
        setRuleForm({ device_id: '', metric: '', warning_threshold: '', danger_threshold: '', enabled: 1 });
        loadData();
      }
    } catch (err) {
      alert('保存失败: ' + err.message);
    }
  };

  const handleDeleteRule = async (id) => {
    if (!confirm('确定删除此告警规则？')) return;
    try {
      await deleteAlertRule(id);
      alert('删除成功');
      loadData();
    } catch (err) {
      alert('删除失败: ' + err.message);
    }
  };

  const handleEditRule = (rule) => {
    setEditingRule(rule);
    setRuleForm({
      device_id: rule.device_id,
      metric: rule.metric,
      warning_threshold: rule.warning_threshold ?? '',
      danger_threshold: rule.danger_threshold ?? '',
      enabled: rule.enabled
    });
    setShowRuleModal(true);
  };

  const handleSaveChannel = async () => {
    if (!channelForm.name || !channelForm.type || !channelForm.config) {
      alert('请填写完整的渠道信息');
      return;
    }
    try {
      let configObj = channelForm.config;
      if (channelForm.type === 'webhook' || channelForm.type === 'dingtalk') {
        configObj = JSON.stringify({ url: channelForm.config, webhook_url: channelForm.config });
      } else if (channelForm.type === 'serverchan') {
        configObj = JSON.stringify({ send_key: channelForm.config });
      } else if (channelForm.type === 'email') {
        configObj = JSON.stringify({ to: channelForm.config });
      } else {
        configObj = JSON.stringify({ path: channelForm.config });
      }

      const res = await saveNotifyChannel({
        ...channelForm,
        config: configObj
      }, editingChannel?.id);
      if (res.success) {
        alert('渠道保存成功');
        setShowChannelModal(false);
        setEditingChannel(null);
        setChannelForm({ name: '', type: 'webhook', config: '', enabled: 1 });
        loadData();
      }
    } catch (err) {
      alert('保存失败: ' + err.message);
    }
  };

  const handleDeleteChannel = async (id) => {
    if (!confirm('确定删除此通知渠道？')) return;
    try {
      await deleteNotifyChannel(id);
      alert('删除成功');
      loadData();
    } catch (err) {
      alert('删除失败: ' + err.message);
    }
  };

  const handleEditChannel = (channel) => {
    setEditingChannel(channel);
    let configDisplay = '';
    try {
      const config = JSON.parse(channel.config);
      configDisplay = config.url || config.webhook_url || config.send_key || config.to || config.path || '';
    } catch {
      configDisplay = channel.config;
    }
    setChannelForm({
      name: channel.name,
      type: channel.type,
      config: configDisplay,
      enabled: channel.enabled
    });
    setShowChannelModal(true);
  };

  const formatTime = (ts) => {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('zh-CN');
  };

  const getMetricLabel = (value) => {
    return METRIC_OPTIONS.find(m => m.value === value)?.label || value;
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2 style={{ margin: '0 0 20px 0' }}>🔔 告警管理</h2>

      <div style={styles.tabs}>
        <button
          onClick={() => setActiveTab('rules')}
          style={{ ...styles.tab, ...(activeTab === 'rules' ? styles.tabActive : {}) }}
        >
          告警规则
        </button>
        <button
          onClick={() => setActiveTab('records')}
          style={{ ...styles.tab, ...(activeTab === 'records' ? styles.tabActive : {}) }}
        >
          告警记录
        </button>
        <button
          onClick={() => setActiveTab('channels')}
          style={{ ...styles.tab, ...(activeTab === 'channels' ? styles.tabActive : {}) }}
        >
          通知渠道
        </button>
      </div>

      {activeTab === 'rules' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <div style={{ color: '#666' }}>共 {rules.length} 条规则</div>
            <button
              onClick={() => {
                setEditingRule(null);
                setRuleForm({ device_id: '', metric: '', warning_threshold: '', danger_threshold: '', enabled: 1 });
                setShowRuleModal(true);
              }}
              style={styles.primaryBtn}
            >
              + 新建规则
            </button>
          </div>

          <div style={styles.card}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th>设备</th>
                  <th>指标</th>
                  <th>警告阈值</th>
                  <th>危险阈值</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '40px' }}>加载中...</td></tr>
                ) : rules.length === 0 ? (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>暂无告警规则</td></tr>
                ) : (
                  rules.map(rule => (
                    <tr key={rule.id} style={styles.tableRow}>
                      <td style={styles.td}>{rule.device_id}</td>
                      <td style={styles.td}>{getMetricLabel(rule.metric)}</td>
                      <td style={styles.td}>
                        <span style={{ color: '#faad14' }}>{rule.warning_threshold ?? '-'}</span>
                      </td>
                      <td style={styles.td}>
                        <span style={{ color: '#f5222d' }}>{rule.danger_threshold ?? '-'}</span>
                      </td>
                      <td style={styles.td}>
                        <span style={{
                          color: rule.enabled ? '#52c41a' : '#999',
                          fontWeight: 'bold'
                        }}>
                          {rule.enabled ? '启用' : '禁用'}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <button onClick={() => handleEditRule(rule)} style={styles.linkBtn}>编辑</button>
                        <button onClick={() => handleDeleteRule(rule.id)} style={{ ...styles.linkBtn, color: '#f5222d' }}>删除</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'records' && (
        <div>
          <div style={{ ...styles.card, marginBottom: '15px' }}>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end' }}>
              <div>
                <label style={styles.label}>设备</label>
                <select
                  value={recordFilters.device_id}
                  onChange={e => setRecordFilters(f => ({ ...f, device_id: e.target.value }))}
                  style={styles.select}
                >
                  <option value="">全部设备</option>
                  {devices.map(d => (
                    <option key={d.device_id} value={d.device_id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>级别</label>
                <select
                  value={recordFilters.level}
                  onChange={e => setRecordFilters(f => ({ ...f, level: e.target.value }))}
                  style={styles.select}
                >
                  <option value="">全部</option>
                  <option value="warning">警告</option>
                  <option value="danger">危险</option>
                </select>
              </div>
              <button onClick={loadData} style={styles.primaryBtn}>查询</button>
            </div>
          </div>

          <div style={{ color: '#666', marginBottom: '10px' }}>共 {recordsTotal} 条记录</div>

          <div style={styles.card}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th>时间</th>
                  <th>设备</th>
                  <th>指标</th>
                  <th>当前值</th>
                  <th>阈值</th>
                  <th>级别</th>
                  <th>消息</th>
                  <th>推送状态</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>加载中...</td></tr>
                ) : records.length === 0 ? (
                  <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>暂无告警记录</td></tr>
                ) : (
                  records.map(record => (
                    <tr key={record.id} style={styles.tableRow}>
                      <td style={styles.td}>{formatTime(record.timestamp)}</td>
                      <td style={styles.td}>{record.device_name || record.device_id}</td>
                      <td style={styles.td}>{getMetricLabel(record.metric)}</td>
                      <td style={styles.td}>{record.value?.toFixed(4)}</td>
                      <td style={styles.td}>{record.threshold}</td>
                      <td style={styles.td}>
                        <span style={{
                          backgroundColor: record.level === 'danger' ? '#f5222d' : '#faad14',
                          color: '#fff',
                          padding: '2px 8px',
                          borderRadius: '3px',
                          fontSize: '12px',
                          fontWeight: 'bold'
                        }}>
                          {record.level === 'danger' ? '危险' : '警告'}
                        </span>
                      </td>
                      <td style={{ ...styles.td, maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {record.message}
                      </td>
                      <td style={styles.td}>
                        {record.pushed ? (
                          <span style={{ color: '#52c41a' }}>✓ 已推送</span>
                        ) : record.push_error ? (
                          <span style={{ color: '#f5222d' }} title={record.push_error}>✗ 失败</span>
                        ) : (
                          <span style={{ color: '#999' }}>未推送</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'channels' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <div style={{ color: '#666' }}>共 {channels.length} 个渠道</div>
            <button
              onClick={() => {
                setEditingChannel(null);
                setChannelForm({ name: '', type: 'webhook', config: '', enabled: 1 });
                setShowChannelModal(true);
              }}
              style={styles.primaryBtn}
            >
              + 新建渠道
            </button>
          </div>

          <div style={styles.card}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeader}>
                  <th>名称</th>
                  <th>类型</th>
                  <th>配置</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px' }}>加载中...</td></tr>
                ) : channels.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#999' }}>暂无通知渠道</td></tr>
                ) : (
                  channels.map(channel => {
                    let configDisplay = '';
                    try {
                      const config = JSON.parse(channel.config);
                      configDisplay = config.url || config.webhook_url || config.send_key || config.to || config.path || '';
                    } catch {
                      configDisplay = channel.config;
                    }
                    return (
                      <tr key={channel.id} style={styles.tableRow}>
                        <td style={styles.td}>{channel.name}</td>
                        <td style={styles.td}>
                          <span style={styles.typeTag}>
                            {CHANNEL_TYPES.find(t => t.value === channel.type)?.label || channel.type}
                          </span>
                        </td>
                        <td style={{ ...styles.td, maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {configDisplay}
                        </td>
                        <td style={styles.td}>
                          <span style={{ color: channel.enabled ? '#52c41a' : '#999', fontWeight: 'bold' }}>
                            {channel.enabled ? '启用' : '禁用'}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <button onClick={() => handleEditChannel(channel)} style={styles.linkBtn}>编辑</button>
                          <button onClick={() => handleDeleteChannel(channel.id)} style={{ ...styles.linkBtn, color: '#f5222d' }}>删除</button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showRuleModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 style={{ margin: '0 0 20px 0' }}>{editingRule ? '编辑' : '新建'}告警规则</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={styles.label}>设备 *</label>
                <select
                  value={ruleForm.device_id}
                  onChange={e => setRuleForm(f => ({ ...f, device_id: e.target.value }))}
                  style={styles.select}
                  disabled={!!editingRule}
                >
                  <option value="">请选择设备</option>
                  {devices.map(d => (
                    <option key={d.device_id} value={d.device_id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>指标 *</label>
                <select
                  value={ruleForm.metric}
                  onChange={e => setRuleForm(f => ({ ...f, metric: e.target.value }))}
                  style={styles.select}
                  disabled={!!editingRule}
                >
                  <option value="">请选择指标</option>
                  {METRIC_OPTIONS.map(m => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '15px' }}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>警告阈值</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={ruleForm.warning_threshold}
                    onChange={e => setRuleForm(f => ({ ...f, warning_threshold: e.target.value }))}
                    placeholder="超过此值触发警告"
                    style={styles.input}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>危险阈值</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={ruleForm.danger_threshold}
                    onChange={e => setRuleForm(f => ({ ...f, danger_threshold: e.target.value }))}
                    placeholder="超过此值触发危险"
                    style={styles.input}
                  />
                </div>
              </div>
              <div>
                <label style={styles.label}>
                  <input
                    type="checkbox"
                    checked={ruleForm.enabled === 1}
                    onChange={e => setRuleForm(f => ({ ...f, enabled: e.target.checked ? 1 : 0 }))}
                  />
                  {' '}启用规则
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowRuleModal(false)} style={styles.secondaryBtn}>取消</button>
              <button onClick={handleSaveRule} style={styles.primaryBtn}>保存</button>
            </div>
          </div>
        </div>
      )}

      {showChannelModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 style={{ margin: '0 0 20px 0' }}>{editingChannel ? '编辑' : '新建'}通知渠道</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={styles.label}>名称 *</label>
                <input
                  type="text"
                  value={channelForm.name}
                  onChange={e => setChannelForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="如 钉钉告警群"
                  style={styles.input}
                />
              </div>
              <div>
                <label style={styles.label}>类型 *</label>
                <select
                  value={channelForm.type}
                  onChange={e => setChannelForm(f => ({ ...f, type: e.target.value }))}
                  style={styles.select}
                >
                  {CHANNEL_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={styles.label}>
                  {channelForm.type === 'webhook' || channelForm.type === 'dingtalk' ? 'Webhook URL' :
                   channelForm.type === 'serverchan' ? 'SendKey' :
                   channelForm.type === 'email' ? '邮箱地址' : '日志路径'} *
                </label>
                <input
                  type="text"
                  value={channelForm.config}
                  onChange={e => setChannelForm(f => ({ ...f, config: e.target.value }))}
                  placeholder={
                    channelForm.type === 'webhook' || channelForm.type === 'dingtalk' ? 'https://...' :
                    channelForm.type === 'serverchan' ? 'SCTxxxxx' :
                    channelForm.type === 'email' ? 'admin@example.com' : '/var/log/alerts.log'
                  }
                  style={styles.input}
                />
              </div>
              <div>
                <label style={styles.label}>
                  <input
                    type="checkbox"
                    checked={channelForm.enabled === 1}
                    onChange={e => setChannelForm(f => ({ ...f, enabled: e.target.checked ? 1 : 0 }))}
                  />
                  {' '}启用渠道
                </label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowChannelModal(false)} style={styles.secondaryBtn}>取消</button>
              <button onClick={handleSaveChannel} style={styles.primaryBtn}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  tabs: {
    display: 'flex',
    gap: '5px',
    marginBottom: '20px',
    borderBottom: '2px solid #f0f0f0',
    paddingBottom: '10px'
  },
  tab: {
    padding: '10px 20px',
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    fontSize: '14px',
    color: '#666',
    borderRadius: '4px 4px 0 0'
  },
  tabActive: {
    backgroundColor: '#1890ff',
    color: '#fff'
  },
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
    textAlign: 'left'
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
  typeTag: {
    backgroundColor: '#e6f7ff',
    color: '#1890ff',
    padding: '2px 8px',
    borderRadius: '3px',
    fontSize: '12px'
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
    width: '500px',
    maxHeight: '80vh',
    overflow: 'auto'
  }
};

export default AlertPanel;
