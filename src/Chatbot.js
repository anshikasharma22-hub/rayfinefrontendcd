import { useState, useRef, useEffect } from "react";

export default function Chatbot({ onClose }) {
  const [messages, setMessages] = useState([
    { role: "bot", text: "Hi 👋 I'm RayFine AI Assistant. Ask me about delivery or refunds." }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Cancel any in-flight request if the widget unmounts
  useEffect(() => () => abortRef.current?.abort(), []);

  const sendMessage = async (msg) => {
    const text = (msg ?? input).trim();
    if (!text || loading) return;

    setMessages(prev => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("https://rayfinesite-3.onrender.com/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setMessages(prev => [...prev, { role: "bot", text: data.reply || "No response" }]);
    } catch (err) {
      if (err.name !== "AbortError") {
        setMessages(prev => [...prev, { role: "bot", text: "Server error ❌ Try again later" }]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-container">
      <div className="chat-header">
        💬 RayFine AI Assistant
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close chat"
            style={{ float: "right", background: "transparent", border: "none", color: "white", fontSize: "18px", cursor: "pointer" }}
          >✖</button>
        )}
      </div>

      <div style={{ display: "flex", gap: "6px", padding: "8px 12px", flexWrap: "wrap", borderBottom: "1px solid var(--border-light)" }}>
        {["Delivery time?", "Refund policy?", "Track my order"].map(q => (
          <button
            key={q}
            onClick={() => sendMessage(q)}
            disabled={loading}
            style={{
              fontSize: "12px", padding: "5px 10px", borderRadius: "20px",
              border: "1px solid var(--border)", background: "var(--cream)",
              color: "var(--text-muted)", cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.6 : 1,
            }}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="chat-body">
        {messages.map((msg, i) => (
          <div key={i} className={`msg ${msg.role}`}>{msg.text}</div>
        ))}
        {loading && (
          <div className="msg bot" style={{ display: "flex", gap: 4 }}>
            <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="chat-input">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about delivery or refund..."
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          disabled={loading}
        />
        <button onClick={() => sendMessage()} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>

      <style>{`
        .typing-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: var(--text-light);
          animation: rfo-typing 1s infinite ease-in-out;
        }
        .typing-dot:nth-child(2) { animation-delay: .15s; }
        .typing-dot:nth-child(3) { animation-delay: .3s; }
        @keyframes rfo-typing {
          0%, 60%, 100% { transform: translateY(0); opacity: .4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
