
import { useState, useEffect, useRef } from "react";
import { Send, MessageCircle, Users } from "lucide-react";
import { Client } from "@stomp/stompjs";
import "./App.css";

const API_URL = "http://localhost:8080";

function createUsername() {
  const names = [
    "PixelBoy", "ChaiLover", "MemeKing",
    "CampusHero", "LazyCoder", "Foodie",
    "NightOwl", "CodingNinja"
  ];

  return names[Math.floor(Math.random() * names.length)] +
    Math.floor(10 + Math.random() * 90);
}

export default function App() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  const [username] = useState(() => {
    let saved = localStorage.getItem("messagekali_username");

    if (!saved) {
      saved = createUsername();
      localStorage.setItem("messagekali_username", saved);
    }

    return saved;
  });

  const clientRef = useRef(null);

  function addMessages(newMessages) {
    setMessages((previous) => {
      const allMessages = new Map();

      [...previous, ...newMessages].forEach((msg) => {
        if (msg.id != null) {
          allMessages.set(msg.id, msg);
        }
      });

      return [...allMessages.values()]
        .sort((a, b) => a.id - b.id);
    });
  }

  useEffect(() => {
    let active = true;

    const client = new Client({
      brokerURL: `${API_URL.replace("http", "ws")}/ws`,
      reconnectDelay: 5000,

      onConnect: () => {
        if (!active) return;

        setConnected(true);

        client.subscribe("/topic/messages", (frame) => {
          const received = JSON.parse(frame.body);
          addMessages([received]);
        });

        fetch(`${API_URL}/api/messages`, {
          cache: "no-store"
        })
          .then((response) => {
            if (!response.ok) {
              throw new Error("History loading failed");
            }
            return response.json();
          })
          .then((data) => {
            if (active) addMessages(data);
          })
          .catch((error) => {
            console.error("History error:", error);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      },

      onDisconnect: () => setConnected(false),
      onWebSocketClose: () => setConnected(false),

      onStompError: (frame) => {
        console.error("Chat error:", frame.headers.message);
      }
    });

    clientRef.current = client;
    client.activate();

    return () => {
      active = false;
      client.deactivate();
    };
  }, []);

  function sendMessage(e) {
    e.preventDefault();

    const content = message.trim();

    if (!content || !connected || content.length > 500) return;

    clientRef.current.publish({
      destination: "/app/chat",
      body: JSON.stringify({
        username,
        content
      })
    });

    setMessage("");
  }

  return (
    <div className="app">
      <header className="header">
        <div className="logo">
          <MessageCircle size={27} />
          <h2>MessageKali</h2>
        </div>

        <span className="online">
          <Users size={16} />
          {connected ? "Live Chat" : "Connecting..."}
        </span>
      </header>

      <main className="chat">
        <div className="welcome">
          <h1>Welcome to MessageKali 👋</h1>
          <p>Raisoni students. One place. Unlimited conversations.</p>
          <small>You are {username}</small>
        </div>

        <div className="messages">
          {loading && (
            <p className="empty">Loading chat history...</p>
          )}

          {!loading && messages.length === 0 && (
            <p className="empty">
              No messages yet. Start the conversation!
            </p>
          )}

          {messages.map((msg) => (
            <div className="message" key={msg.id}>
              <div className="avatar">
                {msg.username?.[0] || "?"}
              </div>

              <div>
                <b>{msg.username}</b>
                <p>{msg.content}</p>
              </div>
            </div>
          ))}
        </div>

        <form className="composer" onSubmit={sendMessage}>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type something..."
            maxLength={500}
            disabled={!connected}
          />

          <button type="submit" disabled={!connected || !message.trim()}>
            <Send size={20} />
          </button>
        </form>
      </main>
    </div>
  );
}
