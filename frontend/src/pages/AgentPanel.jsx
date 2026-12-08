import React from 'react';

export default function AgentPanel() {
  return (
    <section className="page-container">
      <div className="page-header">
        <h1>Agent Panel</h1>
        <p className="muted">Delivery Agent Operations Console (lazy-loaded route)</p>
      </div>

      <div className="card">
        <h2>Parcel Status Updates</h2>
        <p className="muted">
          Placeholder for delivery agent parcel status transitions (booked → in-transit →
          out-for-delivery → delivered) and hub operational toggles via{' '}
          <code>PATCH /api/v1/parcels/:id/status</code> and{' '}
          <code>PATCH /api/v1/hubs/:id</code>.
        </p>
      </div>
    </section>
  );
}
