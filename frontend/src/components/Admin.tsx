import React from 'react';
import { useApp } from '../contexts/AppContext';
import Button from './common/Button';

const Admin: React.FC = () => {
  const { state, setState } = useApp();

  const handleSeedUsers = () => {
    // Reset to initial state with seeded users
    const seededState = {
      ...state,
      recommendations: [
        { id: 1, name: 'Alex Boardgame', bio: 'Loves board games 🎲', messages: [], online: true, typing: false, responsePattern: [1000, 2000, 3000], location: { city: 'Helsinki', lat: 60.1699, lng: 24.9384 } },
        { id: 2, name: 'Jules Music', bio: 'Into gigs & vinyl 🎵', messages: [], online: false, typing: false, responsePattern: [2000, 3000, 4000], location: { city: 'Espoo', lat: 60.2055, lng: 24.6559 } },
        { id: 3, name: 'Markus Dev', bio: 'Tech/professional interests 💻', messages: [], online: true, typing: false, responsePattern: [1500, 2500, 3500], location: { city: 'Tampere', lat: 61.4978, lng: 23.7610 } },
        { id: 4, name: 'Aisha Hiking', bio: 'Outdoor activities 🥾', messages: [], online: true, typing: false, responsePattern: [1200, 2200, 3200], location: { city: 'Vantaa', lat: 60.2934, lng: 25.0378 } },
      ],
      pending: {
        incoming: [
          { id: 25, name: 'Lena Traveler', bio: 'Globetrotter and culture enthusiast 🌍', messages: [], online: true, typing: false, responsePattern: [1200, 2200, 3200], location: { city: 'Hämeenlinna', lat: 61.0000, lng: 24.4667 } },
          { id: 26, name: 'Marcus Chef', bio: 'Pastry chef with a sweet tooth 🍰', messages: [], online: false, typing: false, responsePattern: [1800, 2800, 3800], location: { city: 'Mikkeli', lat: 61.6886, lng: 27.2723 } },
        ],
        outgoing: [],
      },
      connections: [],
    };
    
    setState(seededState);
    alert('Fake users seeded successfully!');
  };

  const handleClearUsers = () => {
    const clearedState = {
      ...state,
      recommendations: [],
      pending: {
        incoming: [],
        outgoing: [],
      },
      connections: [],
    };
    
    setState(clearedState);
    alert('Fake users cleared!');
  };

  const hasSeededUsers = state.recommendations.length > 0 || 
    state.pending.incoming.length > 0 || 
    state.connections.length > 0;

  return (
    <div>
      <h2 className="page-title">Admin Dashboard</h2>
      <div className="admin-controls">
        <Button 
          variant="primary" 
          onClick={handleSeedUsers}
          id="seed-users-btn"
          style={{ display: hasSeededUsers ? 'none' : 'inline-block' }}
        >
          Seed Fake Users
        </Button>
        <Button 
          variant="error" 
          onClick={handleClearUsers}
          id="clear-users-btn"
          style={{ display: hasSeededUsers ? 'inline-block' : 'none' }}
        >
          Clear Fake Users
        </Button>
        <span 
          className="seed-status" 
          style={{ color: hasSeededUsers ? 'var(--secondary-mint)' : '#666' }}
        >
          {hasSeededUsers ? 'Fake users seeded' : 'Fake users not seeded'}
        </span>
      </div>
      
      <div className="admin-stats">
        <div className="stat-card">
          <div className="stat-value">1,243</div>
          <div className="stat-label">Total Users</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">347</div>
          <div className="stat-label">New This Week</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">2,841</div>
          <div className="stat-label">Connections Made</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">92%</div>
          <div className="stat-label">Satisfaction Rate</div>
        </div>
      </div>
      
      <div className="admin-card">
        <div className="card-header">
          <h3>User Management</h3>
        </div>
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Connections</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div className="user-cell">
                    <div className="table-avatar">JD</div>
                    <div className="user-info">
                      <div className="user-name">John Doe</div>
                      <div className="user-email">john@example.com</div>
                    </div>
                  </div>
                </td>
                <td>Jan 12, 2023</td>
                <td><span className="status-badge active">Active</span></td>
                <td>24</td>
                <td>
                  <Button variant="default" className="btn-table">View</Button>
                  <Button variant="error" className="btn-table">Ban</Button>
                </td>
              </tr>
              <tr>
                <td>
                  <div className="user-cell">
                    <div className="table-avatar">JS</div>
                    <div className="user-info">
                      <div className="user-name">Jane Smith</div>
                      <div className="user-email">jane@example.com</div>
                    </div>
                  </div>
                </td>
                <td>Feb 3, 2023</td>
                <td><span className="status-badge inactive">Inactive</span></td>
                <td>18</td>
                <td>
                  <Button variant="default" className="btn-table">View</Button>
                  <Button variant="error" className="btn-table">Ban</Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Admin;