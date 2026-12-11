
import { useState, useEffect, useRef } from "react";
import { Send, MessageCircle, Users } from "lucide-react";
import { Client } from "@stomp/stompjs";
import "./App.css";

const API_URL = "https://messagekali-backend.onrender.com";
const WS_URL = "wss://messagekali-backend.onrender.com/ws";

const EMOJIS = ["👍", "❤️", "😂", "🔥", "😮", "😢"];

function createUsername() {
  const names = [
    "PixelBoy", "ChaiLover", "MemeKing", "CampusHero",
    "LazyCoder", "Foodie", "NightOwl", "CodingNinja"
  ];

  return names[Math.floor(Math.random() * names.length)] +
    Math.floor(10 + Math.random() * 90);
}

function getClientId() {
  let id = localStorage.getItem("messagekali_client_id");

  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("messagekali_client_id", id);
  }

  return id;
}

function getSavedReactions() {
  try {
    return JSON.parse(
      localStorage.getItem("messagekali_my_reactions") || "{}"
    );
  } catch {
    return {};
  }
}

export default function App() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [reactionData, setReactionData] = useState({});
  const [myReactions, setMyReactions] = useState(getSavedReactions);

  const [username] = useState(() => {
    let saved = localStorage.getItem("messagekali_username");

    if (!saved) {
      saved = createUsername();
      localStorage.setItem("messagekali_username", saved);
    }

    return saved;
  });

  const [clientId] = useState(getClientId);
  const clientRef = useRef(null);

  function addMessages(newMessages) {
    setMessages((previous) => {
      const all = new Map();

      [...previous, ...newMessages].forEach((msg) => {
        if (msg.id != null) all.set(msg.id, msg);
      });

      return [...all.values()].sort((a, b) => a.id - b.id);
    });
  }

  async function loadReactionHistory() {
    try {
      const response = await fetch(`${API_URL}/api/reactions`, {
        cache: "no-store"
      });

      if (!response.ok) throw new Error("Reaction history failed");

      const data = await response.json();

      setReactionData((previous) => {
        const updated = { ...previous };

        Object.entries(data).forEach(([messageId, counts]) => {
          updated[messageId] = {
            counts,
            myReaction: myReactions[messageId] || null
          };
        });

        return updated;
      });
    } catch (error) {
      console.error("Reaction history error:", error);
    }
  }

  useEffect(() => {
    let active = true;

    // Chat history loads independently of WebSocket.
    fetch(`${API_URL}/api/messages`, {
      cache: "no-store"
    })
      .then((response) => {
        if (!response.ok) throw new Error("History loading failed");
        return response.json();
      })
      .then((data) => {
        if (active) addMessages(data);
      })
      .catch((error) => {
        console.error("History error:", error);
        if (active) setHistoryError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    loadReactionHistory();

    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 5000,

      onConnect: () => {
        if (!active) return;

        setConnected(true);

        client.subscribe("/topic/messages", (frame) => {
          try {
            addMessages([JSON.parse(frame.body)]);
          } catch (error) {
            console.error("Message error:", error);
          }
        });

        client.subscribe("/topic/reactions", (frame) => {
          try {
            const update = JSON.parse(frame.body);

            setReactionData((previous) => ({
              ...previous,
              [update.messageId]: {
                counts: update.counts,
                myReaction:
                  previous[update.messageId]?.myReaction ||
                  myReactions[update.messageId] ||
                  null
              }
            }));
          } catch (error) {
            console.error("Reaction error:", error);
          }
        });
      },

      onDisconnect: () => {
        if (active) setConnected(false);
      },

      onWebSocketClose: () => {
        if (active) setConnected(false);
      },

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

    if (
      !content ||
      !connected ||
      content.length > 500 ||
      !clientRef.current?.connected
    ) return;

    clientRef.current.publish({
      destination: "/app/chat",
      body: JSON.stringify({ username, content })
    });

    setMessage("");
  }

  function reactToMessage(messageId, emoji) {
    if (!connected || !clientRef.current?.connected) return;

    const key = String(messageId);
    const previous = myReactions[key] || null;
    const next = previous === emoji ? null : emoji;

    const updated = { ...myReactions };

    if (next) updated[key] = next;
    else delete updated[key];

    setMyReactions(updated);
    localStorage.setItem(
      "messagekali_my_reactions",
      JSON.stringify(updated)
    );

    setReactionData((old) => ({
      ...old,
      [key]: {
        counts: old[key]?.counts || {},
        myReaction: next
      }
    }));

    clientRef.current.publish({
      destination: "/app/reaction",
      body: JSON.stringify({
        messageId,
        clientId,
        emoji
      })
    });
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

          {!loading && historyError && messages.length === 0 && (
            <p className="empty">
              Could not load messages. Please refresh the page.
            </p>
          )}

          {!loading && !historyError && messages.length === 0 && (
            <p className="empty">
              No messages yet. Start the conversation!
            </p>
          )}

          {messages.map((msg) => {
            const key = String(msg.id);
            const data = reactionData[key] || {};
            const counts = data.counts || {};

            return (
              <div className="message" key={msg.id}>
                <div className="avatar">
                  {msg.username?.[0] || "?"}
                </div>

                <div className="message-content">
                  <b>{msg.username}</b>
                  <p>{msg.content}</p>

                  <div className="reaction-bar">
                    {EMOJIS.map((emoji) => {
                      const count = counts[emoji] || 0;
                      const active =
                        (data.myReaction || myReactions[key]) === emoji;

                      return (
                        <button
                          key={emoji}
                          className={`reaction-button ${active ? "active" : ""}`}
                          onClick={() => reactToMessage(msg.id, emoji)}
                          disabled={!connected}
                          type="button"
                        >
                          <span>{emoji}</span>
                          {count > 0 && (
                            <span className="reaction-count">{count}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form className="composer" onSubmit={sendMessage}>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type something..."
            maxLength={500}
            disabled={!connected}
          />

          <button
            type="submit"
            disabled={!connected || !message.trim()}
          >
            <Send size={20} />
          </button>
        </form>
      </main>
    </div>
  );
}
