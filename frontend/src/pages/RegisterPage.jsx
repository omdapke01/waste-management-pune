import { UserPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await register({ fullName, email, password });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0a0a0a] text-gray-300 selection:bg-purple-500/30">
      <div className="w-full max-w-md p-8 border bg-white/[0.02] border-white/5 rounded-2xl">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="flex items-center justify-center w-12 h-12 mb-4 bg-purple-500/10 rounded-xl text-purple-500">
            <UserPlus size={24} />
          </div>
          <h2 className="text-2xl font-bold text-white">Create Access</h2>
          <p className="mt-2 text-sm text-gray-400">Register your account to enter the civic platform.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-4 py-3 text-white border rounded-lg bg-black/50 border-white/10 focus:border-purple-500 focus:outline-none"
            placeholder="Full name"
            required
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 text-white border rounded-lg bg-black/50 border-white/10 focus:border-purple-500 focus:outline-none"
            placeholder="Email"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 text-white border rounded-lg bg-black/50 border-white/10 focus:border-purple-500 focus:outline-none"
            placeholder="Password"
            required
          />
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <button className="w-full py-3 font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700">
            Register
          </button>
        </form>
        <p className="mt-6 text-sm text-center text-gray-500">
          Already registered?{" "}
          <Link to="/login" className="text-purple-400 hover:text-purple-300">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
