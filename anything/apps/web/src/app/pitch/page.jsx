import React, { useState, useEffect } from 'react';

export default function PitchDeck() {
  const [currentSlide, setCurrentSlide] = useState(1);
  const totalSlides = 4;

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev < totalSlides ? prev + 1 : 1));
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev > 1 ? prev - 1 : totalSlides));
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        prevSlide();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#05070F] text-slate-100 font-sans flex flex-col justify-between overflow-hidden relative select-none">
      {/* Background Decorative Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-red-600/10 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="w-full px-8 py-6 flex justify-between items-center z-10">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-red-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <span className="text-white text-xl font-bold font-mono">SW</span>
          </div>
          <div>
            <span className="font-semibold text-lg tracking-wider text-white">STREETWARS</span>
            <span className="text-xs block text-slate-400 font-semibold tracking-widest mt-[-2px]">V2 · JAIPUR</span>
          </div>
        </div>
        <div className="text-sm font-semibold text-slate-400 uppercase tracking-widest">
          Slide <span className="text-white font-bold">{currentSlide}</span> of {totalSlides}
        </div>
      </header>

      {/* Main Slide Content */}
      <main className="flex-1 flex items-center justify-center px-4 md:px-12 py-4 z-10 overflow-y-auto">
        {/* Slide 1: Problem */}
        {currentSlide === 1 && (
          <div className="w-full max-w-5xl flex flex-col md:flex-row gap-8 items-center justify-between animate-fadeIn">
            <div className="flex-1 space-y-6">
              <div className="inline-flex items-center space-x-2 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider text-red-400 uppercase">
                <span>⚠️ The Problem</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight">
                Cardio is Boring.<br />
                <span className="bg-gradient-to-r from-red-400 to-rose-600 bg-clip-text text-transparent">Motivation Fades.</span>
              </h1>
              <p className="text-slate-300 text-lg leading-relaxed max-w-xl font-light">
                Traditional fitness trackers treat running as a lonely, numerical chore. Without engaging goals or community connection, over 60% of people abandon their running routines within the first month.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="bg-slate-900/50 backdrop-blur-md border border-white/5 p-4 rounded-xl">
                  <div className="text-red-500 text-2xl font-bold mb-1">60%+</div>
                  <div className="text-xs text-slate-400 font-medium">Monthly Drop-off Rate</div>
                </div>
                <div className="bg-slate-900/50 backdrop-blur-md border border-white/5 p-4 rounded-xl">
                  <div className="text-red-500 text-2xl font-bold mb-1">Solo Run</div>
                  <div className="text-xs text-slate-400 font-medium">Feels repetitive and isolating</div>
                </div>
              </div>
            </div>

            <div className="flex-1 w-full max-w-md bg-slate-900/40 backdrop-blur-lg border border-white/10 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
              <h3 className="font-bold text-xl text-white mb-6 flex items-center gap-3">
                <span className="text-red-500">💔</span>
                <span>Runner Pain Points</span>
              </h3>
              <ul className="space-y-6">
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500">
                    ⏱️
                  </div>
                  <div>
                    <h4 class="font-bold text-sm text-slate-200">Lack of Instant Gratification</h4>
                    <p class="text-xs text-slate-400 mt-1">Staring at raw stats like kilometers or heart rate fails to trigger short-term rewards.</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500">
                    👥
                  </div>
                  <div>
                    <h4 class="font-bold text-sm text-slate-200">Isolated Experiences</h4>
                    <p class="text-xs text-slate-400 mt-1">Struggling to find running groups or sustain meaningful interaction with workout buddies.</p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500">
                    🧭
                  </div>
                  <div>
                    <h4 class="font-bold text-sm text-slate-200">Monotonous Routes</h4>
                    <p class="text-xs text-slate-400 mt-1">Lack of creative incentives to explore new parks, alleys, or landmarks in the city.</p>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Slide 2: Solution */}
        {currentSlide === 2 && (
          <div className="w-full max-w-5xl flex flex-col md:flex-row gap-8 items-center justify-between animate-fadeIn">
            <div className="flex-1 space-y-6">
              <div className="inline-flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                <span>✅ The Solution</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight">
                Claim Turf.<br />
                <span className="bg-gradient-to-r from-emerald-400 to-green-600 bg-clip-text text-transparent">Run for the Crew.</span>
              </h1>
              <p className="text-slate-300 text-lg leading-relaxed max-w-xl font-light">
                StreetWars V2 turns your city into a massive, multiplayer territory capture board. By tracking runs, players claim blocks, build fortresses, defend their turf, and compete as crews to dominate the leaderboard.
              </p>
              <div className="flex gap-4 pt-2">
                <div className="flex items-center space-x-2">
                  <span className="text-emerald-500">📍</span>
                  <span className="text-xs text-slate-400 font-semibold">Jaipur Landmarks Integration</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-emerald-500">🏆</span>
                  <span className="text-xs text-slate-400 font-semibold">Real-Time Leaderboards</span>
                </div>
              </div>
            </div>

            <div className="flex-1 w-full max-w-lg bg-slate-900/40 backdrop-blur-lg border border-white/10 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
              <h3 className="font-bold text-xl text-white mb-6 flex items-center gap-3 border-b border-slate-800 pb-3">
                <span className="text-emerald-500">🏃</span>
                <span>The Interactive User Journey</span>
              </h3>

              <div className="space-y-4 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-[2px] before:bg-emerald-500/20">
                <div className="flex gap-4 items-start relative">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-sm z-10 shadow-lg shadow-emerald-500/30">1</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-200">Start the Conquest</h4>
                    <p className="text-xs text-slate-400 mt-1">Open the Mobile App, join one of the primary Crews (Forest, Cobalt, Blaze), and tap "Start Run".</p>
                  </div>
                </div>
                <div className="flex gap-4 items-start relative">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-sm z-10 shadow-lg shadow-emerald-500/30">2</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-200">Conquer Territory</h4>
                    <p className="text-xs text-slate-400 mt-1">Run through real-world streets. Your GPS path maps directly to grid blocks. Complete the run to claim them!</p>
                  </div>
                </div>
                <div className="flex gap-4 items-start relative">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-sm z-10 shadow-lg shadow-emerald-500/30">3</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-200">Upgrade & Defend</h4>
                    <p className="text-xs text-slate-400 mt-1">Repeat routes to upgrade blocks to Strongholds or Fortresses. Defend against rival crews stealing your streets.</p>
                  </div>
                </div>
                <div className="flex gap-4 items-start relative">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-sm z-10 shadow-lg shadow-emerald-500/30">4</div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-200">Dominate & Claim Landmarks</h4>
                    <p className="text-xs text-slate-400 mt-1">Claim historical landmarks like Hawa Mahal. Gain XP, climb levels, and command the global leaderboard.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Slide 3: Tech Stack */}
        {currentSlide === 3 && (
          <div className="w-full max-w-5xl flex flex-col lg:flex-row gap-8 items-center justify-between animate-fadeIn">
            <div className="flex-1 space-y-6">
              <div className="inline-flex items-center space-x-2 bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider text-blue-400 uppercase">
                <span>💻 Tech Stack</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight">
                Built for Scale.<br />
                <span className="bg-gradient-to-r from-blue-400 to-indigo-600 bg-clip-text text-transparent">State of the Art.</span>
              </h1>
              <p className="text-slate-300 text-lg leading-relaxed max-w-xl font-light">
                A modern, high-performance monorepo stack utilizing React Native for real-time offline GPS tracking and React Router v7 on Hono serverless for blazing-fast analytics and map visualizer.
              </p>
            </div>

            <div className="flex-1 w-full max-w-xl grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400 text-2xl">📱</div>
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">Mobile Client</h3>
                  <p className="text-xs text-slate-400 mt-1">React Native & Expo with Tailwind CSS for premium responsive UI, location tasks, & custom map overlays.</p>
                </div>
              </div>
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400 text-2xl">⚙️</div>
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">Hono Web API</h3>
                  <p className="text-xs text-slate-400 mt-1">React Router v7 backend + Hono for high-concurrency request routing and low-latency API response.</p>
                </div>
              </div>
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400 text-2xl">💾</div>
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">Supabase & Neon</h3>
                  <p className="text-xs text-slate-400 mt-1">Neon Database Serverless SQL and Supabase Authentication to handle user data security and fast lookups.</p>
                </div>
              </div>
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-blue-500/10 rounded-xl text-blue-400 text-2xl">🗺️</div>
                <div>
                  <h3 className="font-bold text-slate-200 text-sm">Vis.gl & Google Maps</h3>
                  <p className="text-xs text-slate-400 mt-1">Advanced map renderer visualizing hexagons, heatmaps, and crew boundaries on both web and mobile screens.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Slide 4: Target Audience */}
        {currentSlide === 4 && (
          <div className="w-full max-w-5xl flex flex-col md:flex-row gap-8 items-center justify-between animate-fadeIn">
            <div className="flex-1 space-y-6">
              <div className="inline-flex items-center space-x-2 bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider text-yellow-400 uppercase">
                <span>🎯 Target Audience</span>
              </div>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight">
                Who Will Rule<br />
                <span class="bg-gradient-to-r from-yellow-400 to-amber-600 bg-clip-text text-transparent">The Streets?</span>
              </h1>
              <p className="text-slate-300 text-lg leading-relaxed max-w-xl font-light">
                StreetWars V2 addresses a multi-billion dollar wellness market, targeting three distinct segments by leveraging gamification, team rivalry, and territory conquest mechanics.
              </p>
            </div>

            <div className="flex-1 w-full max-w-md space-y-4">
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-xl">🏃</div>
                  <div>
                    <h4 className="font-bold text-slate-200 text-sm">Casual & Bored Runners</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Need continuous gamified feedback to stay active.</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2 py-1 rounded bg-blue-500/10 text-blue-400">45%</span>
              </div>
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center text-xl">👥</div>
                  <div>
                    <h4 className="font-bold text-slate-200 text-sm">Running Crews & Clubs</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Looking to challenge other local groups / build communities.</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2 py-1 rounded bg-red-500/10 text-red-400">35%</span>
              </div>
              <div className="bg-slate-900/40 backdrop-blur-lg border border-white/5 p-5 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-yellow-500/10 text-yellow-500 flex items-center justify-center text-xl">🎮</div>
                  <div>
                    <h4 className="font-bold text-slate-200 text-sm">Location-Based Gamers</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Fans of Pokémon GO, Ingress, or mapping games.</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2 py-1 rounded bg-yellow-500/10 text-yellow-400">20%</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Navigation Footer */}
      <footer className="w-full px-8 py-6 flex justify-between items-center z-10 border-t border-slate-900 bg-[#070B14]">
        <div className="flex space-x-2">
          <button
            onClick={prevSlide}
            className="w-12 h-12 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-slate-600 transition-colors flex items-center justify-center text-white"
          >
            ←
          </button>
          <button
            onClick={nextSlide}
            className="w-12 h-12 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-colors flex items-center justify-center text-white shadow-lg shadow-blue-500/20"
          >
            →
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          <span>Key Controls: <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">←</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">→</kbd> or Spacebar</span>
        </div>
      </footer>
    </div>
  );
}
