import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import ParcelCard from '../components/ParcelCard';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const FILTER_OPTIONS = [
  'All',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [actionError, setActionError] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchParcels() {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get('/parcels/my', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (active) {
          setParcels(res.data.parcels || []);
        }
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (active) {
          setError('Unable to load your parcels. Please try again.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchParcels();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  useEffect(() => {
    if (!token) return undefined;

    const streamUrl = `${API_BASE_URL}/api/v1/parcels/stream?token=${encodeURIComponent(token)}`;
    const eventSource = new EventSource(streamUrl);

    eventSource.onopen = () => {
      setLiveConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (!payload?.parcel) return;

        if (payload.type === 'updated') {
          setParcels((prev) =>
            prev.map((p) => (p._id === payload.parcel._id ? payload.parcel : p))
          );
        } else if (payload.type === 'created') {
          setParcels((prev) => {
            if (prev.some((p) => p._id === payload.parcel._id)) return prev;
            return [payload.parcel, ...prev];
          });
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    eventSource.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      eventSource.close();
      setLiveConnected(false);
    };
  }, [token]);

  const handleCancel = async (trackingId) => {
    setActionError('');
    const targetParcel = parcels.find((p) => p.trackingId === trackingId);
    if (!targetParcel) return;

    try {
      const res = await apiClient.patch(
        `/parcels/${targetParcel._id}/cancel`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const updatedParcel = res.data.parcel;
      setParcels((prev) =>
        prev.map((p) => (p._id === updatedParcel._id ? updatedParcel : p))
      );
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setActionError(err.response?.data?.message || 'Could not cancel parcel.');
    }
  };

  // Client-side filter derived during render without an extra API request
  const visibleParcels =
    statusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  return (
    <section className="page-container">
      <div className="page-header page-header-row">
        <div>
          <div className="title-with-live">
            <h1>My Parcels</h1>
            {liveConnected && <span className="live-badge">● Live updates</span>}
          </div>
          <p className="muted">Track your shipments in real time or cancel booked parcels before dispatch.</p>
        </div>

        <div className="filter-control">
          <label htmlFor="statusFilter">Filter by status:</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {FILTER_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      {actionError && <div className="alert alert-error">{actionError}</div>}

      {loading && <div className="state-box">Loading your parcels...</div>}

      {!loading && error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && visibleParcels.length === 0 && (
        <div className="state-box">
          {parcels.length === 0
            ? 'No parcels booked yet.'
            : `No parcels match the "${statusFilter}" status filter.`}
        </div>
      )}

      {!loading && !error && visibleParcels.length > 0 && (
        <div className="parcel-grid">
          {visibleParcels.map((parcel) => (
            <ParcelCard
              key={parcel._id || parcel.trackingId}
              trackingId={parcel.trackingId}
              destinationCity={parcel.destinationCity}
              weightKg={parcel.weightKg}
              serviceType={parcel.serviceType}
              status={parcel.status}
              charge={parcel.charge}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
