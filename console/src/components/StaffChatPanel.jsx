import React, { useEffect, useState } from 'react';
import { Send, Hash } from 'lucide-react';
import api from '../api/client';

export default function StaffChatPanel() {
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [search, setSearch] = useState('');
  const [newChannelName, setNewChannelName] = useState('');
  const [error, setError] = useState('');

  async function loadChannels() {
    setError('');
    try {
      const { data } = await api.get('/staff/chat/channels/');
      const list = data.results || [];
      setChannels(list);
      if (!activeChannel && list.length > 0) {
        setActiveChannel(list[0]);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Internal Chat is disabled or unavailable.');
    }
  }

  async function loadMessages(channelId, q = '') {
    if (!channelId) return;
    try {
      const { data } = await api.get(`/staff/chat/channels/${channelId}/messages/${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setMessages(data.results || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load messages.');
    }
  }

  useEffect(() => {
    loadChannels();
  }, []);

  useEffect(() => {
    if (activeChannel) loadMessages(activeChannel.id, search);
  }, [activeChannel, search]);

  async function handleSend(e) {
    e.preventDefault();
    if (!activeChannel || !body.trim()) return;
    setError('');
    try {
      await api.post(`/staff/chat/channels/${activeChannel.id}/messages/`, {
        body: body.trim(),
        client_uuid: crypto.randomUUID(),
      });
      setBody('');
      loadMessages(activeChannel.id, search);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send message.');
    }
  }

  async function handleCreateChannel(e) {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      const { data } = await api.post('/staff/chat/channels/', {
        channel_type: 'GROUP',
        name: newChannelName.trim(),
      });
      setNewChannelName('');
      await loadChannels();
      setActiveChannel(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create channel.');
    }
  }

  async function handleConvertToTask(msgId) {
    try {
      await api.post(`/staff/chat/messages/${msgId}/`, { action: 'to_task' });
      alert('Converted message to StaffTask.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Conversion failed.');
    }
  }

  return (
    <div>
      {error && <div role="alert" className="card" style={{ color: 'var(--status-danger)' }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 16, minHeight: 480 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 0 }}>
          <form onSubmit={handleCreateChannel} style={{ display: 'flex', gap: 6 }}>
            <input className="input" placeholder="New channel..." value={newChannelName} onChange={(e) => setNewChannelName(e.target.value)} />
            <button type="submit" className="btn btn-primary">+</button>
          </form>
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={`console-nav-btn ${activeChannel?.id === ch.id ? 'active' : ''}`}
              onClick={() => setActiveChannel(ch)}
              style={{ justifyContent: 'space-between' }}
            >
              <span><Hash size={14} style={{ verticalAlign: 'middle' }} /> {ch.name}</span>
              {ch.unread_count > 0 && <span className="badge badge-info">{ch.unread_count}</span>}
            </button>
          ))}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong>{activeChannel ? `#${activeChannel.name}` : 'Select a channel'}</strong>
              <input className="input" style={{ maxWidth: 220 }} placeholder="Search messages..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
              {messages.map((m) => (
                <div key={m.id} style={{ padding: 10, background: 'var(--bg-raised)', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                    <strong>{m.sender_username}</strong>
                    <button type="button" className="btn" style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => handleConvertToTask(m.id)}>
                      To Task
                    </button>
                  </div>
                  <div style={{ marginTop: 4 }}>{m.body}</div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input
              className="input"
              placeholder="Write a message (PII patterns auto-redacted)..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <button type="submit" className="btn btn-primary"><Send size={14} /> Send</button>
          </form>
        </div>
      </div>
    </div>
  );
}

