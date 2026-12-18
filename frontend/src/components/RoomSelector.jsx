import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4100';

export function RoomSelector({ onJoin, error }) {
  const [rooms, setRooms] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/api/rooms`)
      .then((res) => res.json())
      .then((data) => {
        setRooms(data);
        if (data.length > 0) {
          setSelectedRoomId(data[0].id);
        }
      });
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const room = rooms.find((r) => r.id === selectedRoomId);
    if (!room || !displayName.trim()) {
      return;
    }
    onJoin(room.id, room.name, displayName.trim());
  }

  return (
    <div className="join-screen">
      <h1>Realtime Chat</h1>
      <p className="subtitle">Pick a room and a display name to join.</p>

      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleSubmit}>
        <label>
          Room
          <select value={selectedRoomId} onChange={(e) => setSelectedRoomId(e.target.value)}>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>{room.name}</option>
            ))}
          </select>
        </label>

        <label>
          Display name
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Priya"
            maxLength={50}
          />
        </label>

        <button type="submit" disabled={!selectedRoomId || !displayName.trim()}>Join room</button>
      </form>
    </div>
  );
}
