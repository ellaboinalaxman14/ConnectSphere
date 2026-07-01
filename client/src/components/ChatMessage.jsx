import React from "react";

const ChatMessage = ({ message, isOwnMessage }) => {
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  };

  const isSystemMessage = message.type === "system";

  if (isSystemMessage) {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
          {message.text}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex ${isOwnMessage ? "justify-end" : "justify-start"} mb-3`}
    >
      <div className={`max-w-[70%] ${isOwnMessage ? "order-2" : "order-1"}`}>
        <div
          className={`flex items-end space-x-2 ${isOwnMessage ? "flex-row-reverse" : ""}`}
        >
          <div
            className={`rounded-lg px-4 py-2 ${
              isOwnMessage
                ? "bg-blue-500 text-white"
                : "bg-gray-100 text-gray-800"
            }`}
          >
            <p className="text-sm font-medium mb-0.5">
              {isOwnMessage ? "You" : message.sender}
            </p>
            <p className="text-sm break-words">{message.text}</p>
            <p
              className={`text-xs mt-1 ${isOwnMessage ? "text-blue-200" : "text-gray-500"}`}
            >
              {formatTime(message.createdAt)}
            </p>
          </div>
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
              isOwnMessage
                ? "bg-blue-600 text-white"
                : "bg-purple-500 text-white"
            }`}
          >
            {(isOwnMessage ? "You" : message.sender || "U")
              .charAt(0)
              .toUpperCase()}
          </div>
        </div>
        {!isOwnMessage && (
          <p className="text-xs text-gray-400 mt-1 ml-10">
            {formatDate(message.createdAt)}
          </p>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;
