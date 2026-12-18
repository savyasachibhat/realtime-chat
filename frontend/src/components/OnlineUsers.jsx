export function OnlineUsers({ users }) {
  return (
    <aside className="online-users">
      <h3>Online ({users.length})</h3>
      <ul>
        {users.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </aside>
  );
}
