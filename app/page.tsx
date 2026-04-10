"use client";

import Link from 'next/link';
import { MessageSquare, Zap, Shield, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function LandingPage() {
  const { user, isLoading } = useAuth();

  return (
    <div className="min-h-screen bg-neutral-950 text-white relative overflow-hidden flex flex-col">
      {/* Background decorations */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-500/20 blur-[120px] pointer-events-none" />

      {/* Foggy Navigation Bar */}
      <nav className="fixed top-0 w-full z-50 border-b border-white/5 bg-black/30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span>ChatApp</span>
          </div>
          <div className="flex items-center gap-4">
            {!isLoading && user ? (
              <Link href="/chat" className="text-sm font-medium hover:text-white/80 transition-colors bg-white/10 px-4 py-2 rounded-full border border-white/10">
                Go to Chat
              </Link>
            ) : (
              <Link href="/login" className="text-sm font-medium hover:text-white/80 transition-colors bg-indigo-500 hover:bg-indigo-600 px-4 py-2 rounded-full shadow-[0_0_15px_rgba(99,102,241,0.5)]">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-6 pt-32 pb-20 relative z-10 w-full max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sm font-medium text-indigo-300 mb-8 backdrop-blur-sm">
          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></span>
          Now with Real-time Private Messaging
        </div>
        
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-tight">
          Connect in a <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">cleaner</span> way.
        </h1>
        
        <p className="text-lg md:text-xl text-neutral-400 mb-12 max-w-2xl font-light">
          Experience seamless real-time conversations with a modern, distraction-free interface. Fast, secure, and beautifully designed.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 items-center w-full sm:w-auto">
          {!isLoading && user ? (
            <Link href="/chat" className="w-full sm:w-auto px-8 py-4 bg-white text-black font-semibold rounded-full hover:bg-neutral-200 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1">
              Open Chat
            </Link>
          ) : (
            <Link href="/login" className="w-full sm:w-auto px-8 py-4 bg-indigo-500 text-white font-semibold rounded-full hover:bg-indigo-600 transition-all shadow-[0_0_20px_rgba(99,102,241,0.4)] hover:shadow-[0_0_30px_rgba(99,102,241,0.6)] transform hover:-translate-y-1">
              Get Started Free
            </Link>
          )}
          <Link href="#features" className="w-full sm:w-auto px-8 py-4 bg-white/5 border border-white/10 text-white font-semibold rounded-full hover:bg-white/10 backdrop-blur-sm transition-all transform hover:-translate-y-1">
            Explore Features
          </Link>
        </div>

        {/* Feature grid */}
        <div id="features" className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-32 w-full text-left">
          <FeatureCard 
            icon={<Zap className="w-6 h-6 text-indigo-400" />}
            title="Real-time Speed"
            description="Messages are delivered instantly using an optimized WebSocket connection."
          />
          <FeatureCard 
            icon={<MessageSquare className="w-6 h-6 text-purple-400" />}
            title="Private Chats"
            description="Keep conversations separate with 1-on-1 private messaging spaces."
          />
          <FeatureCard 
            icon={<Shield className="w-6 h-6 text-pink-400" />}
            title="Secure Login"
            description="Authenticate securely using Google, GitHub, or just your Email."
          />
        </div>
      </main>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="p-6 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm hover:bg-white/10 transition-colors">
      <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-xl font-semibold mb-2">{title}</h3>
      <p className="text-neutral-400 leading-relaxed font-light">{description}</p>
    </div>
  );
}
