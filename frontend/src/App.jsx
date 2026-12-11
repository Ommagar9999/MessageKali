
import { useState, useEffect, useRef } from "react";
import {
  Send,
  MessageCircle,
  Users,
  Images,
  Upload,
  Star
} from "lucide-react";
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
  const [tab, setTab] = useState("chat");

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [reactionData, setReactionData] = useState({});
  const [myReactions, setMyReactions] = useState(getSavedReactions);

  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [myRatings, setMyRatings] = useState({});
  const [ratingLoading, setRatingLoading] = useState(null);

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

  async function loadPhotos() {
    setPhotosLoading(true);
    setPhotoError("");

    try {
      const response = await fetch(`${API_URL}/api/photos`, {
        cache: "no-store"
      });

      if (!response.ok) throw new Error("Could not load photos.");

      const data = await response.json();
      setPhotos(data);
    } catch (error) {
      console.error("Photo loading error:", error);
      setPhotoError("Photos load nahi ho paayi. Please try again.");
    } finally {
      setPhotosLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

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

  useEffect(() => {
    if (tab === "photos") {
      loadPhotos();
    }
  }, [tab]);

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

  async function uploadPhoto(e) {
    e.preventDefault();

    if (!selectedFile) {
      setPhotoError("Pehle ek photo select karo.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("uploaderId", clientId);

    setUploading(true);
    setPhotoError("");

    try {
      const response = await fetch(`${API_URL}/api/photos`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Upload failed.");
      }

      setSelectedFile(null);
      e.target.reset();
      await loadPhotos();
    } catch (error) {
      console.error("Upload error:", error);
      setPhotoError(error.message || "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function ratePhoto(photoId, rating) {
    if (myRatings[photoId] === rating) return;

    setRatingLoading(photoId);
    setPhotoError("");

    try {
      const params = new URLSearchParams({
        raterId: clientId,
        rating: String(rating)
      });

      const response = await fetch(
        `${API_URL}/api/photos/${photoId}/rating?${params}`,
        { method: "PUT" }
      );

      if (!response.ok) {
        throw new Error("Rating submit nahi hui.");
      }

      const result = await response.json();

      setMyRatings((previous) => ({
        ...previous,
        [photoId]: rating
      }));

      setPhotos((previous) =>
        previous.map((photo) =>
          photo.id === photoId
            ? {
                ...photo,
                averageRating: result.averageRating,
                ratingCount: result.ratingCount
              }
            : photo
        )
      );
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      setRatingLoading(null);
    }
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

      <nav className="tabs">
        <button
          className={tab === "chat" ? "tab active" : "tab"}
          onClick={() => setTab("chat")}
        >
          <MessageCircle size={18} />
          Live Chat
        </button>

        <button
          className={tab === "photos" ? "tab active" : "tab"}
          onClick={() => setTab("photos")}
        >
          <Images size={18} />
          Photo Community
        </button>
      </nav>

      {tab === "chat" && (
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
      )}

      {tab === "photos" && (
        <main className="photo-page">
          <div className="photo-heading">
            <h1>Photo Community 📸</h1>
            <p>Share interesting things with the Raisoni community.</p>
          </div>

          <form className="upload-card" onSubmit={uploadPhoto}>
            <h3>Share a photo</h3>
            <p>JPG, PNG or WEBP · Maximum 5 MB</p>

            <label className="file-picker">
              <Upload size={19} />
              {selectedFile ? selectedFile.name : "Choose a photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  setSelectedFile(e.target.files?.[0] || null)
                }
              />
            </label>

            {selectedFile && (
              <button
                type="button"
                className="clear-file"
                onClick={() => setSelectedFile(null)}
              >
                Remove selected photo
              </button>
            )}

            <button
              className="upload-button"
              type="submit"
              disabled={!selectedFile || uploading}
            >
              <Upload size={17} />
              {uploading ? "Uploading..." : "Upload Photo"}
            </button>

            <small>
              Maximum 5 uploads per browser. Your uploader ID is not shown
              publicly. Avoid personal or identifying photos.
            </small>
          </form>

          {photoError && (
            <p className="photo-error">{photoError}</p>
          )}

          <div className="gallery-heading">
            <h2>Community Photos</h2>
            <button
              type="button"
              className="refresh-button"
              onClick={loadPhotos}
              disabled={photosLoading}
            >
              {photosLoading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {photosLoading && (
            <p className="empty">Loading photos...</p>
          )}

          {!photosLoading && photos.length === 0 && !photoError && (
            <p className="empty">No photos yet. Be the first to share!</p>
          )}

          <div className="photo-grid">
            {photos.map((photo) => (
              <article className="photo-card" key={photo.id}>
                <img
                  src={photo.imageUrl}
                  alt="Community upload"
                  loading="lazy"
                />

                <div className="photo-info">
                  <div className="rating-summary">
                    <span>
                      <Star size={16} fill="currentColor" />
                      {Number(photo.averageRating || 0).toFixed(1)}
                    </span>
                    <small>
                      {photo.ratingCount || 0} ratings
                    </small>
                  </div>

                  <p className="rate-label">Rate this photo</p>

                  <div className="star-rating">
                    {Array.from({ length: 10 }, (_, index) => {
                      const value = index + 1;
                      const selected = (myRatings[photo.id] || 0) >= value;

                      return (
                        <button
                          type="button"
                          key={value}
                          title={`${value} out of 10`}
                          aria-label={`Rate ${value} out of 10`}
                          className={selected ? "star selected" : "star"}
                          disabled={ratingLoading === photo.id}
                          onClick={() => ratePhoto(photo.id, value)}
                        >
                          <Star size={17} fill={selected ? "currentColor" : "none"} />
                        </button>
                      );
                    })}
                  </div>

                  {myRatings[photo.id] && (
                    <small className="your-rating">
                      Your rating: {myRatings[photo.id]}/10
                    </small>
                  )}
                </div>
              </article>
            ))}
          </div>
        </main>
      )}
    </div>
  );
}

