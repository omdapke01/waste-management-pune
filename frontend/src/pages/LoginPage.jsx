import { Shield } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@civic.local");
  const [password, setPassword] = useState("Admin@123");
  const [error, setError] = useState("");
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0a0a0a] text-gray-300 selection:bg-purple-500/30">
      <div className="w-full max-w-md p-8 border bg-white/[0.02] border-white/5 rounded-2xl">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="flex items-center justify-center w-12 h-12 mb-4 bg-purple-500/10 rounded-xl text-purple-500">
            <Shield size={24} />
          </div>
          <h2 className="text-2xl font-bold text-white">System Access</h2>
          <p className="mt-2 text-sm text-gray-400">Enter your credentials to access civic intelligence.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-400">Official Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 text-white transition-colors border rounded-lg bg-black/50 border-white/10 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
              required
            />
          </div>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-400">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 text-white transition-colors border rounded-lg bg-black/50 border-white/10 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
              required
            />
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <button
            type="submit"
            className="w-full py-3 mt-4 font-medium text-white transition-all bg-purple-600 rounded-lg hover:bg-purple-700 hover:shadow-[0_0_20px_rgba(147,51,234,0.3)]"
          >
            Authenticate
          </button>
        </form>

        <p className="mt-6 text-sm text-center text-gray-500">
          No access?{" "}
          <Link to="/register" className="text-purple-400 hover:text-purple-300">
            Request an account
          </Link>
        </p>
      </div>
    </div>
  );
}
