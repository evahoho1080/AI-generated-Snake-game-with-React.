import React, { useState, useEffect } from 'react';
import SnakeGame from './components/SnakeGame';
import MusicPlayer from './components/MusicPlayer';
import { Sun, Moon } from 'lucide-react';

const App: React.FC = () => {
  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Initialize theme from local storage or system preference could be done here,
  // currently defaults to dark as per original design.

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  return (
    <div className={`${isDarkMode ? 'dark' : ''} min-h-screen transition-colors duration-500`}>
      <div className="min-h-screen bg-slate-100 dark:bg-[#050505] dark:bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] dark:from-slate-800 dark:via-slate-950 dark:to-black text-slate-900 dark:text-white selection:bg-cyan-500/30 transition-colors duration-500">
        
        {/* Background Grid Effect - Only visible in dark mode or subtle in light mode */}
        <div className="fixed inset-0 pointer-events-none z-0 opacity-10 dark:opacity-20 transition-opacity duration-500" 
             style={{ 
               backgroundImage: `linear-gradient(${isDarkMode ? '#1e293b' : '#cbd5e1'} 1px, transparent 1px), linear-gradient(90deg, ${isDarkMode ? '#1e293b' : '#cbd5e1'} 1px, transparent 1px)`, 
               backgroundSize: '40px 40px' 
             }}>
        </div>
        
        <div className="relative z-10 flex flex-col min-h-screen pb-40 md:pb-32"> {/* Extra padding for mobile controls + player */}
          
          {/* Header */}
          <header className="w-full p-4 md:p-6 flex justify-between items-center bg-white/50 dark:bg-black/50 backdrop-blur-sm sticky top-0 z-40 transition-colors duration-500">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-cyan-500 rounded-full shadow-[0_0_10px_#06b6d4]"></div>
              <span className="font-['Orbitron'] font-bold text-lg tracking-wider text-slate-800 dark:text-slate-200">
                ULTIMATE <span className="text-cyan-600 dark:text-cyan-400">NEON SNAKE</span>
              </span>
            </div>
            
            <div className="flex items-center gap-4">
              <button 
                onClick={toggleTheme}
                className="p-2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-all"
                aria-label="Toggle Theme"
              >
                {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <div className="text-xs text-slate-500 dark:text-slate-500 font-mono hidden md:block">
                V.2.0.0
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-grow flex items-center justify-center px-4 py-2">
            <SnakeGame isDarkMode={isDarkMode} />
          </main>

        </div>

        <MusicPlayer />
      </div>
    </div>
  );
};

export default App;