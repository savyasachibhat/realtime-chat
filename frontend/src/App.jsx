import { useChatSocket } from './hooks/useChatSocket';
import { RoomSelector } from './components/RoomSelector';
import { ChatRoom } from './components/ChatRoom';
import './App.css';

function App() {
  const { connected, room, messages, onlineUsers, typingUsers, error, joinRoom, sendMessage, setTyping } =
    useChatSocket();

  return (
    <div className="app">
      {!connected && <div className="connection-banner">Connecting…</div>}
      {!room ? (
        <RoomSelector onJoin={joinRoom} error={error} />
      ) : (
        <ChatRoom
          room={room}
          messages={messages}
          onlineUsers={onlineUsers}
          typingUsers={typingUsers}
          onSend={sendMessage}
          onTyping={setTyping}
        />
      )}
    </div>
  );
}

export default App;
