import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

function getNextStatus(currentStatus) {
  const idx = STATUS_FLOW.indexOf(currentStatus);
  if (idx === -1 || idx >= STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export default function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [togglingHubId, setTogglingHubId] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadAgentData() {
      setLoading(true);
      setError('');
      try {
        const [parcelsRes, hubsRes] = await Promise.all([
          apiClient.get('/parcels', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          apiClient.get('/hubs'),
        ]);
        if (!active) return;
        setParcels(parcelsRes.data.parcels || []);
        setHubs(hubsRes.data.hubs || []);
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (active) {
          setError(err.response?.data?.message || 'Unable to load agent operations data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAgentData();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  useEffect(() => {
    if (!token) return undefined;

    const streamUrl = `${API_BASE_URL}/api/v1/parcels/stream?token=${encodeURIComponent(token)}`;
    const eventSource = new EventSource(streamUrl);

    eventSource.onopen = () => setLiveConnected(true);

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (!payload?.parcel) return;

        if (payload.type === 'created') {
          setParcels((prev) => {
            if (prev.some((p) => p._id === payload.parcel._id)) return prev;
            return [payload.parcel, ...prev];
          });
        } else if (payload.type === 'updated') {
          setParcels((prev) =>
            prev.map((p) =>
              p._id === payload.parcel._id
                ? { ...p, ...payload.parcel, customerId: p.customerId }
                : p
            )
          );
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    eventSource.onerror = () => setLiveConnected(false);

    return () => {
      eventSource.close();
      setLiveConnected(false);
    };
  }, [token]);

  const handleAdvanceStatus = async (parcel) => {
    const nextStatus = getNextStatus(parcel.status);
    if (!nextStatus) return;

    setError('');
    setUpdatingId(parcel._id);
    try {
      const res = await apiClient.patch(
        `/parcels/${parcel._id}/status`,
        { status: nextStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = res.data.parcel;
      setParcels((prev) =>
        prev.map((p) =>
          p._id === updated._id ? { ...p, ...updated, customerId: p.customerId } : p
        )
      );
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Failed to update parcel status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleToggleHub = async (hubId) => {
    setError('');
    setTogglingHubId(hubId);
    try {
      const res = await apiClient.patch(
        `/hubs/${hubId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updatedHub = res.data.hub;
      setHubs((prev) => prev.map((h) => (h._id === updatedHub._id ? updatedHub : h)));
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.response?.data?.message || 'Failed to toggle hub status.');
    } finally {
      setTogglingHubId('');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div className="title-with-live">
          <h1>Agent Panel</h1>
          {liveConnected && <span className="live-badge">● Live stream</span>}
        </div>
        <p className="muted">
          Delivery Agent Operations Console — advance parcel delivery statuses and toggle hub availability in real time.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <h2 className="section-title">Parcel Status Updates</h2>
        {loading ? (
          <p className="muted">Loading parcels...</p>
        ) : parcels.length === 0 ? (
          <p className="muted">No parcels found.</p>
        ) : (
          <div className="table-wrap">
            <table className="agent-table">
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Customer</th>
                  <th>Route</th>
                  <th>Weight / Type</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {parcels.map((parcel) => {
                  const nextStatus = getNextStatus(parcel.status);
                  return (
                    <tr key={parcel._id}>
                      <td>
                        <code>{parcel.trackingId}</code>
                      </td>
                      <td>{parcel.customerId?.name || 'Customer'}</td>
                      <td>
                        {parcel.originHubId?.city || 'Hub'} → {parcel.destinationCity}
                      </td>
                      <td className="capitalize">
                        {parcel.weightKg} kg · {parcel.serviceType}
                      </td>
                      <td>
                        <span className={`agent-status agent-status-${parcel.status}`}>
                          {parcel.status}
                        </span>
                      </td>
                      <td>
                        {nextStatus ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={updatingId === parcel._id}
                            onClick={() => handleAdvanceStatus(parcel)}
                          >
                            {updatingId === parcel._id
                              ? 'Updating...'
                              : `Move to ${nextStatus}`}
                          </button>
                        ) : (
                          <span className="muted">Final state</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="section-title">Hub Operational Controls (Invalidates Cache)</h2>
        {loading ? (
          <p className="muted">Loading hubs...</p>
        ) : (
          <div className="hub-list">
            {hubs.map((hub) => (
              <div key={hub._id} className="hub-row">
                <div>
                  <strong>{hub.name}</strong>
                  <span className="muted">
                    {' '}
                    — {hub.city} ({hub.pincode})
                  </span>
                </div>
                <div className="hub-actions">
                  <span
                    className={`agent-status ${
                      hub.isOperational ? 'agent-status-delivered' : 'agent-status-cancelled'
                    }`}
                  >
                    {hub.isOperational ? 'Operational' : 'Offline'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={togglingHubId === hub._id}
                    onClick={() => handleToggleHub(hub._id)}
                  >
                    {togglingHubId === hub._id ? 'Saving...' : 'Toggle'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
