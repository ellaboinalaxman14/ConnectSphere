import React, { createContext, useContext, useState, useEffect } from "react";
import API from "../services/api";
import {
  connectSocket,
  getSocket,
  isSocketConnected,
} from "../services/socket";
import toast from "react-hot-toast";

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Check for existing user on mount
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedUser = localStorage.getItem("user");
        console.log("🔍 Checking stored user:", storedUser);

        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);

          if (parsedUser?.token) {
            // Connect socket with token
            connectSocket(parsedUser.token);

            // ✅ After socket connects, emit user-online
            const socket = getSocket();
            if (socket && isSocketConnected()) {
              socket.emit("user-online");
              console.log(
                "📤 Emitted user-online on init for:",
                parsedUser.user?._id,
              );
            }

            try {
              const response = await API.get("/auth/me", {
                headers: {
                  Authorization: `Bearer ${parsedUser.token}`,
                },
              });

              if (response.data.success) {
                const updatedUser = {
                  ...parsedUser,
                  user: response.data.user,
                };
                localStorage.setItem("user", JSON.stringify(updatedUser));
                setUser(updatedUser);
                console.log("✅ User authenticated:", updatedUser.user.name);
              } else {
                localStorage.removeItem("user");
                setUser(null);
              }
            } catch (error) {
              console.error("❌ Token verification failed:", error);
              localStorage.removeItem("user");
              setUser(null);
            }
          } else {
            localStorage.removeItem("user");
            setUser(null);
          }
        } else {
          console.log("❌ No stored user found");
        }
      } catch (error) {
        console.error("❌ Auth initialization error:", error);
        localStorage.removeItem("user");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // ============= LOGIN =============
  const login = async (email, password) => {
    try {
      setError(null);
      console.log("🔐 Attempting login for:", email);

      const { data } = await API.post("/auth/login", { email, password });
      console.log("📦 Login response:", data);

      if (data.success) {
        // ✅ Connect socket with token
        connectSocket(data.token);

        // ✅ EMIT USER-ONLINE IMMEDIATELY AFTER CONNECTION
        const socket = getSocket();
        if (socket) {
          // Wait a moment for socket to connect
          setTimeout(() => {
            console.log("📤 Emitting user-online for:", data.user._id);
            socket.emit("user-online");
          }, 500);
        }

        // Store user data
        localStorage.setItem("user", JSON.stringify(data));
        setUser(data);
        toast.success("Login successful!");
        console.log("✅ Login successful for:", data.user.name);
        return { success: true, data };
      } else {
        toast.error(data.message || "Login failed");
        return { success: false, error: data.message };
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || "Login failed";
      setError(errorMessage);
      toast.error(errorMessage);
      console.error("❌ Login error:", error);
      return { success: false, error: errorMessage };
    }
  };

  // ============= REGISTER =============
  const register = async (name, email, password) => {
    try {
      setError(null);
      console.log("📝 Attempting registration for:", email);

      const { data } = await API.post("/auth/register", {
        name,
        email,
        password,
      });
      console.log("📦 Register response:", data);

      if (data.success) {
        // ✅ Connect socket with token
        connectSocket(data.token);

        // ✅ EMIT USER-ONLINE IMMEDIATELY AFTER CONNECTION
        const socket = getSocket();
        if (socket) {
          setTimeout(() => {
            console.log("📤 Emitting user-online for:", data.user._id);
            socket.emit("user-online");
          }, 500);
        }

        // Store user data
        localStorage.setItem("user", JSON.stringify(data));
        setUser(data);
        toast.success("Registration successful!");
        console.log("✅ Registration successful for:", data.user.name);
        return { success: true, data };
      } else {
        toast.error(data.message || "Registration failed");
        return { success: false, error: data.message };
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Registration failed";
      setError(errorMessage);
      toast.error(errorMessage);
      console.error("❌ Registration error:", error);
      return { success: false, error: errorMessage };
    }
  };

  // ============= LOGOUT =============
  const logout = () => {
    const socket = getSocket();
    if (socket) {
      // ✅ EMIT OFFLINE ON LOGOUT
      socket.emit("user-offline");
      socket.disconnect();
    }
    localStorage.removeItem("user");
    setUser(null);
    setError(null);
    toast.success("Logged out successfully!");
    console.log("👋 Logged out");
  };

  // ============= UPDATE USER =============
  const updateUser = (data) => {
    const updatedUser = { ...user, ...data };
    localStorage.setItem("user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const value = {
    user,
    loading,
    error,
    login,
    register,
    logout,
    updateUser,
    isAuthenticated: !!user?.token,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
