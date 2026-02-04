import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Coordinate, Direction, GameStatus, HighScore } from '../types';
import NeonButton from './NeonButton';
import { Trophy, RefreshCw, Pause, Play, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Save, Gamepad2, Zap, Shield, Flame, Terminal, Share2 } from 'lucide-react';

const GRID_SIZE = 25;
const SPEED_INCREMENT = 2;

type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

const DIFFICULTY_CONFIG = {
  EASY: { 
    startSpeed: 200, 
    label: 'LITE', 
    icon: Shield,
    color: 'text-green-400', 
    activeBorder: 'border-green-400',
    shadow: 'shadow-[0_0_15px_rgba(74,222,128,0.5)]'
  },
  MEDIUM: { 
    startSpeed: 140, 
    label: 'NORM', 
    icon: Zap,
    color: 'text-cyan-400', 
    activeBorder: 'border-cyan-400',
    shadow: 'shadow-[0_0_15px_rgba(34,211,238,0.5)]'
  },
  HARD: { 
    startSpeed: 80, 
    label: 'HYPER', 
    icon: Flame,
    color: 'text-pink-500', 
    activeBorder: 'border-pink-500',
    shadow: 'shadow-[0_0_15px_rgba(236,72,153,0.5)]'
  }
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface SnakeGameProps {
  isDarkMode: boolean;
}

const SnakeGame: React.FC<SnakeGameProps> = ({ isDarkMode }) => {
  const [snake, setSnake] = useState<Coordinate[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Coordinate>({ x: 15, y: 15 });
  const [direction, setDirection] = useState<Direction>(Direction.RIGHT);
  const [nextDirection, setNextDirection] = useState<Direction>(Direction.RIGHT);
  const [status, setStatus] = useState<GameStatus>('IDLE');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  const [playerName, setPlayerName] = useState('');
  const [hasSavedScore, setHasSavedScore] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  
  // Share State
  const [copiedLink, setCopiedLink] = useState(false);
  
  // Difficulty State
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');

  // Intro Animation State
  const [showIntro, setShowIntro] = useState(true);
  const [bootLines, setBootLines] = useState<string[]>([]);
  
  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  
  // Ref to hold latest game state for the render loop to prevent stale closures
  const gameStateRef = useRef({ snake, food, status, isDarkMode });

  // Sync state to ref
  useEffect(() => {
    gameStateRef.current = { snake, food, status, isDarkMode };
  }, [snake, food, status, isDarkMode]);

  // Intro Sequence Effect
  useEffect(() => {
    if (!showIntro) return;

    const lines = [
      "SYSTEM.INIT(0x24)",
      "LOADING KERNEL MODULES...",
      "MOUNTING NEON GRID...",
      "SYNCING AUDIO CORE...",
      "ACCESS GRANTED."
    ];

    let delay = 0;
    lines.forEach((line, i) => {
      delay += Math.random() * 400 + 300;
      setTimeout(() => {
        setBootLines(prev => [...prev, line]);
      }, delay);
    });

    // End intro
    setTimeout(() => {
      setShowIntro(false);
    }, delay + 800);

  }, [showIntro]);

  // Load High Scores & Handle Shared Links
  useEffect(() => {
    // 1. Load Local Scores
    const saved = localStorage.getItem('neonSnakeLeaderboard');
    let loadedScores: HighScore[] = [];
    
    if (saved) {
      loadedScores = JSON.parse(saved);
    } else {
      // Legacy support
      const legacy = localStorage.getItem('neonSnakeHighScore');
      if (legacy) {
        const val = parseInt(legacy, 10);
        loadedScores = [{ name: 'PLAYER', score: val, date: new Date().toLocaleDateString() }];
      }
    }

    // 2. Check URL for Shared Score
    const params = new URLSearchParams(window.location.search);
    const sharedScoreStr = params.get('score');
    const sharedName = params.get('name');
    
    if (sharedScoreStr) {
       const sScore = parseInt(sharedScoreStr, 10);
       const sName = (sharedName || 'CHALLENGER').toUpperCase().substring(0, 10);
       
       if (!isNaN(sScore)) {
          // Check for exact duplicate to prevent spamming the board
          const isDuplicate = loadedScores.some(s => s.score === sScore && s.name === sName);
          
          if (!isDuplicate) {
             loadedScores.push({
                 name: sName,
                 score: sScore,
                 date: 'CHALLENGE' // Special marker for date
             });
             
             // Sort and keep top 5
             loadedScores.sort((a, b) => b.score - a.score);
             loadedScores = loadedScores.slice(0, 5);
             
             // Save to local storage (Persist the shared high score)
             localStorage.setItem('neonSnakeLeaderboard', JSON.stringify(loadedScores));
             
             // Clean URL for better UX
             window.history.replaceState({}, '', window.location.pathname);
          }
       }
    }

    setHighScores(loadedScores);
    if (loadedScores.length > 0) {
      setHighScore(loadedScores[0].score);
    }
  }, []);

  // --- SOUND EFFECTS ---
  const playSfx = useCallback((type: 'eat' | 'die' | 'start' | 'move') => {
    // Basic synth sounds using Web Audio API
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      const now = ctx.currentTime;
      
      if (type === 'eat') {
        // High pitched coin sound
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1000, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'die') {
        // Low pitched crash
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'start') {
        // Rising powerup
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(600, now + 0.3);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'move') {
        // Very subtle click (optional, maybe too annoying if loud)
        // Keep it very quiet or skip
      }
    } catch (e) {
      console.error("Audio play failed", e);
    }
  }, []);

  // Wrapped in useCallback for dependency stability
  const saveHighScore = useCallback(() => {
    if (!playerName.trim()) return;
    
    const newScore: HighScore = {
      name: playerName.trim().substring(0, 10),
      score: score,
      date: new Date().toLocaleDateString()
    };

    setHighScores(prev => {
        const newLeaderboard = [...prev, newScore]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5); // Keep top 5
        
        // Update local storage and high score state
        localStorage.setItem('neonSnakeLeaderboard', JSON.stringify(newLeaderboard));
        if (newLeaderboard.length > 0) {
            setHighScore(newLeaderboard[0].score);
        }
        return newLeaderboard;
    });
    setHasSavedScore(true);
  }, [playerName, score]);

  // Auto-save High Score on Game Over
  useEffect(() => {
      if (status === 'GAME_OVER' && !hasSavedScore && score > 0) {
          const lowestScore = highScores.length < 5 ? 0 : highScores[highScores.length - 1].score;
          if (score > lowestScore) {
              saveHighScore();
          }
      }
  }, [status, hasSavedScore, score, highScores, saveHighScore]);

  const handleShare = useCallback(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('score', score.toString());
      url.searchParams.set('name', playerName || 'PLAYER');
      
      navigator.clipboard.writeText(url.toString()).then(() => {
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2000);
      }).catch(err => {
          console.error("Failed to copy", err);
      });
  }, [score, playerName]);

  const spawnParticles = useCallback((cx: number, cy: number, color: string, count: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cellSize = canvas.width / GRID_SIZE;
    const pixelX = cx * cellSize + cellSize / 2;
    const pixelY = cy * cellSize + cellSize / 2;

    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 3 + 1;
        particlesRef.current.push({
            x: pixelX,
            y: pixelY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            color: color,
            size: Math.random() * 3 + 2
        });
    }
  }, []);

  const spawnFood = useCallback((currentSnake: Coordinate[]): Coordinate => {
    let newFood;
    let isOnSnake;
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // eslint-disable-next-line no-loop-func
      isOnSnake = currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y);
    } while (isOnSnake);
    return newFood;
  }, []);

  const resetGame = useCallback(() => {
    if (!playerName.trim()) return;

    setSnake([{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]);
    setFood(spawnFood([{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]));
    setDirection(Direction.RIGHT);
    setNextDirection(Direction.RIGHT);
    setScore(0);
    setStatus('PLAYING');
    particlesRef.current = []; // Clear particles
    setHasSavedScore(false);
    playSfx('start');
  }, [playerName, spawnFood, playSfx]);

  const togglePause = useCallback(() => {
    setStatus(prev => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const gameOver = useCallback(() => {
    setStatus('GAME_OVER');
    playSfx('die');
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);
  }, [playSfx]);

  const moveSnake = useCallback(() => {
    if (status !== 'PLAYING') return;

    setDirection(nextDirection);

    const head = snake[0];
    const newHead = { ...head };

    switch (nextDirection) {
      case Direction.UP: newHead.y -= 1; break;
      case Direction.DOWN: newHead.y += 1; break;
      case Direction.LEFT: newHead.x -= 1; break;
      case Direction.RIGHT: newHead.x += 1; break;
    }

    // Wall Collision
    if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
      spawnParticles(head.x, head.y, '#ef4444', 30);
      gameOver();
      return;
    }

    // Self Collision
    if (snake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
      spawnParticles(head.x, head.y, '#ef4444', 30);
      gameOver();
      return;
    }

    const newSnake = [newHead, ...snake];

    // Eat Food
    if (newHead.x === food.x && newHead.y === food.y) {
      setScore(s => s + 10);
      playSfx('eat');
      spawnParticles(newHead.x, newHead.y, '#ec4899', 15);
      setFood(spawnFood(newSnake));
      // Snake grows, so we don't pop the tail
    } else {
      newSnake.pop(); // Remove tail
    }

    setSnake(newSnake);
  }, [snake, nextDirection, food, status, spawnFood, gameOver, spawnParticles, playSfx]);

  // Handle direction changes
  const handleDirectionChange = useCallback((newDir: Direction) => {
     if (status !== 'PLAYING') return;
     
     setDirection(currentDir => {
       let valid = false;
       if (newDir === Direction.UP && currentDir !== Direction.DOWN) valid = true;
       if (newDir === Direction.DOWN && currentDir !== Direction.UP) valid = true;
       if (newDir === Direction.LEFT && currentDir !== Direction.RIGHT) valid = true;
       if (newDir === Direction.RIGHT && currentDir !== Direction.LEFT) valid = true;
       
       if (valid) {
         setNextDirection(newDir);
         return currentDir; 
       }
       return currentDir;
     });
     
     if (newDir === Direction.UP && direction !== Direction.DOWN) setNextDirection(Direction.UP);
     if (newDir === Direction.DOWN && direction !== Direction.UP) setNextDirection(Direction.DOWN);
     if (newDir === Direction.LEFT && direction !== Direction.RIGHT) setNextDirection(Direction.LEFT);
     if (newDir === Direction.RIGHT && direction !== Direction.LEFT) setNextDirection(Direction.RIGHT);

  }, [direction, status]);

  // --- CONTROLLER / GAMEPAD POLLING ---
  useEffect(() => {
    const handleGamepadConnected = () => {
      setGamepadConnected(true);
      console.log("Gamepad connected");
    };
    const handleGamepadDisconnected = () => {
      setGamepadConnected(false);
      console.log("Gamepad disconnected");
    };

    window.addEventListener("gamepadconnected", handleGamepadConnected);
    window.addEventListener("gamepaddisconnected", handleGamepadDisconnected);

    return () => {
      window.removeEventListener("gamepadconnected", handleGamepadConnected);
      window.removeEventListener("gamepaddisconnected", handleGamepadDisconnected);
    };
  }, []);

  const pollGamepads = useCallback(() => {
    const gamepads = navigator.getGamepads();
    if (!gamepads) return;

    for (const gp of gamepads) {
      if (gp) {
        // Axes (Stick) - usually 0 is Left Stick X, 1 is Left Stick Y
        const axisX = gp.axes[0];
        const axisY = gp.axes[1];
        
        // Buttons (D-Pad) - standard mapping: 12=UP, 13=DOWN, 14=LEFT, 15=RIGHT
        const up = gp.buttons[12]?.pressed;
        const down = gp.buttons[13]?.pressed;
        const left = gp.buttons[14]?.pressed;
        const right = gp.buttons[15]?.pressed;

        if (up || axisY < -0.5) handleDirectionChange(Direction.UP);
        else if (down || axisY > 0.5) handleDirectionChange(Direction.DOWN);
        else if (left || axisX < -0.5) handleDirectionChange(Direction.LEFT);
        else if (right || axisX > 0.5) handleDirectionChange(Direction.RIGHT);
      }
    }
  }, [handleDirectionChange]);

  // Game Logic Loop
  useEffect(() => {
    if (status === 'PLAYING') {
      const startSpeed = DIFFICULTY_CONFIG[difficulty].startSpeed;
      // Calculate speed: Start speed minus small decrement based on score
      // Note: Higher difficulty (HARD) has lower startSpeed value (faster)
      const currentSpeed = Math.max(40, startSpeed - (Math.floor(score / 50) * SPEED_INCREMENT));
      
      gameLoopRef.current = setInterval(moveSnake, currentSpeed);
    } else {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    }

    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [status, moveSnake, score, difficulty]);

  // Rendering & Input Polling Loop
  useEffect(() => {
    let animationFrameId: number;

    const render = () => {
      // 1. Poll Gamepads
      if (status === 'PLAYING') {
         pollGamepads();
      }

      // 2. Render Canvas
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { snake, food, status: currentStatus, isDarkMode: currentMode } = gameStateRef.current;
      
      // Clear Canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cellSize = canvas.width / GRID_SIZE;

      // Draw Grid
      ctx.strokeStyle = currentMode ? '#1e293b' : '#e2e8f0'; 
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellSize, 0);
        ctx.lineTo(i * cellSize, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellSize);
        ctx.lineTo(canvas.width, i * cellSize);
        ctx.stroke();
      }

      // Draw Food
      const time = currentStatus === 'PAUSED' ? 0 : Date.now() / 1000;
      const pulse = currentStatus === 'PAUSED' ? 1 : 1 + Math.sin(time * 5) * 0.1;
      
      ctx.save();
      const foodCx = (food.x * cellSize) + cellSize / 2;
      const foodCy = (food.y * cellSize) + cellSize / 2;
      ctx.translate(foodCx, foodCy);
      ctx.scale(pulse, pulse);
      ctx.translate(-foodCx, -foodCy);
      
      ctx.fillStyle = '#ec4899'; 
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ec4899';
      ctx.beginPath();
      ctx.arc(foodCx, foodCy, cellSize / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw Snake with Neon Trail Effect
      snake.forEach((segment, index) => {
        const isHead = index === 0;
        
        // Define colors
        const headColor = currentMode ? '#22d3ee' : '#3b82f6'; // Bright Cyan : Blue
        const bodyColor = currentMode ? '#0891b2' : '#2563eb'; // Darker Cyan : Darker Blue
        const glowColor = currentMode ? '#06b6d4' : '#60a5fa'; // Glow Cyan : Glow Blue

        // Calculate fading properties
        // We want opacity to stay relatively high for visibility, but blur to drop off
        const trailFactor = index / (snake.length + 1); // 0 at head, ~1 at tail
        
        ctx.fillStyle = isHead ? headColor : bodyColor;
        
        // Opacity fades from 1.0 to 0.4
        const opacity = Math.max(0.4, 1 - trailFactor * 0.7);
        ctx.globalAlpha = opacity;

        // Shadow/Glow logic
        // Head has strong glow, tail has weak glow
        if (isHead) {
          ctx.shadowBlur = 25;
          ctx.shadowColor = headColor;
        } else {
          // Blur decreases as we go down the tail
          ctx.shadowBlur = Math.max(2, 15 * (1 - trailFactor));
          ctx.shadowColor = glowColor;
        }

        const x = segment.x * cellSize;
        const y = segment.y * cellSize;
        
        // Tapering size effect for "speed" look
        // Head is full size. Tail is slightly smaller.
        const scale = isHead ? 1 : Math.max(0.8, 1 - (trailFactor * 0.3));
        const size = (cellSize - 2) * scale;
        const offset = (cellSize - size) / 2;

        ctx.beginPath();
        ctx.roundRect(x + offset, y + offset, size, size, 4);
        ctx.fill();
        
        // Reset context for next iteration
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 0;
      });

      // Draw Particles
      particlesRef.current.forEach((p) => {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // Update Particles
      if (currentStatus !== 'PAUSED') {
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            if (p.life <= 0) {
                particlesRef.current.splice(i, 1);
            }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationFrameId);
  }, [pollGamepads]); 

  // Key Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
         togglePause();
         return;
      }

      if (status !== 'PLAYING') {
        if (e.key === ' ' || e.key === 'Enter') {
          if (status === 'IDLE' && playerName.trim()) {
             if (showIntro) {
                setShowIntro(false); // Skip intro
             } else {
                resetGame();
             }
          } else if (status === 'GAME_OVER' && hasSavedScore) {
             resetGame();
          } else if (status === 'PAUSED') {
             togglePause();
          }
        }
        return;
      }

      switch (e.key) {
        case 'ArrowUp': handleDirectionChange(Direction.UP); break;
        case 'ArrowDown': handleDirectionChange(Direction.DOWN); break;
        case 'ArrowLeft': handleDirectionChange(Direction.LEFT); break;
        case 'ArrowRight': handleDirectionChange(Direction.RIGHT); break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, handleDirectionChange, resetGame, togglePause, hasSavedScore, playerName, showIntro]);

  return (
    <div className="relative w-full max-w-2xl mx-auto flex flex-col items-center gap-6 outline-none" tabIndex={0}>
       
       {/* Main Game Container */}
       <div className="relative rounded-xl overflow-hidden shadow-[0_0_30px_rgba(6,182,212,0.15)] border border-slate-700/50 bg-slate-900">
          
          <canvas 
              ref={canvasRef} 
              width={500} 
              height={500}
              className="w-full h-auto block bg-slate-900 max-w-[90vw] max-h-[60vh] md:max-h-[500px] md:max-w-[500px]"
          />

          {/* Intro Animation Layer */}
          {showIntro && (
            <div className="absolute inset-0 z-30 bg-black flex flex-col items-start justify-end p-8 font-mono text-green-500 cursor-pointer" onClick={() => setShowIntro(false)}>
                {bootLines.map((line, i) => (
                  <div key={i} className="mb-2 tracking-widest text-sm md:text-base animate-pulse shadow-green-500 drop-shadow-[0_0_5px_rgba(74,222,128,0.8)]">
                    <span className="mr-2 opacity-50">{'>'}</span>{line}
                  </div>
                ))}
                <div className="w-3 h-5 bg-green-500 animate-bounce mt-2"></div>
            </div>
          )}

          {/* Start Screen */}
          {status === 'IDLE' && !showIntro && (
             <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm p-4 text-center animate-[fadeIn_0.5s_ease-out]">
                <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-6 drop-shadow-[0_0_10px_rgba(6,182,212,0.5)] font-['Orbitron']">
                  NEON SNAKE
                </h1>
                
                {/* Name Input */}
                <div className="mb-6 w-full max-w-xs relative group">
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-cyan-500 to-purple-600 rounded-lg blur opacity-30 group-focus-within:opacity-100 transition duration-500"></div>
                    <input 
                        type="text" 
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                        placeholder="ENTER YOUR NAME"
                        maxLength={10}
                        className="relative w-full bg-slate-900 border border-slate-700 text-cyan-400 text-center font-mono text-xl py-3 rounded-lg focus:outline-none placeholder:text-slate-600 uppercase tracking-widest z-10"
                        autoFocus
                    />
                </div>

                {/* Difficulty Selector */}
                <div className="mb-8 flex gap-3">
                   {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map((level) => {
                      const config = DIFFICULTY_CONFIG[level];
                      const isActive = difficulty === level;
                      const Icon = config.icon;
                      
                      return (
                        <button
                           key={level}
                           onClick={() => setDifficulty(level)}
                           className={`flex flex-col items-center justify-center w-20 h-20 rounded-lg border bg-slate-900/80 transition-all duration-300 ${isActive ? `${config.activeBorder} ${config.color} ${config.shadow} scale-105` : 'border-slate-700 text-slate-500 hover:border-slate-600'}`}
                        >
                            <Icon size={24} className="mb-2" />
                            <span className="text-[10px] font-bold tracking-wider">{config.label}</span>
                        </button>
                      );
                   })}
                </div>

                <NeonButton onClick={resetGame} disabled={!playerName.trim()} className="flex items-center gap-2 text-lg px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed">
                  <Play size={20} fill="currentColor" /> START GAME
                </NeonButton>
             </div>
          )}

          {/* Game Over Screen */}
          {status === 'GAME_OVER' && (
             <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
                <div className="bg-slate-900/90 border border-pink-500/50 rounded-xl p-6 w-full max-w-sm text-center shadow-[0_0_30px_rgba(236,72,153,0.2)]">
                    <h2 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-wider font-['Orbitron'] neon-text-glow">GAME OVER</h2>
                    <p className="text-cyan-400 font-mono text-xl mb-6">Score: {score}</p>
                    
                    {/* Primary Action - Retry & Share */}
                    <div className="flex justify-center gap-3 mb-6">
                      <NeonButton onClick={resetGame} variant="primary" className="flex items-center gap-2 group">
                        <RefreshCw size={18} className="group-hover:rotate-180 transition-transform duration-500" /> 
                        RETRY
                      </NeonButton>

                      <NeonButton onClick={handleShare} variant="secondary" className="flex items-center gap-2">
                         <Share2 size={18} />
                         {copiedLink ? 'COPIED!' : 'SHARE'}
                      </NeonButton>
                    </div>

                    {/* Leaderboard Section */}
                    <div className="border-t border-slate-800 pt-4">
                      {score > highScore && (
                         <p className="text-yellow-400 text-sm mb-4 font-bold animate-pulse">NEW HIGH SCORE!</p>
                      )}

                      <h3 className="text-slate-500 text-xs uppercase tracking-widest mb-3 font-bold">Leaderboard</h3>
                      <div className="space-y-2 text-sm font-mono mb-2">
                          {highScores.map((hs, i) => (
                             <div key={i} className={`flex justify-between items-center border-b border-slate-800/50 pb-1 last:border-0 ${hs.name === playerName ? 'text-cyan-300 font-bold' : 'text-slate-300'}`}>
                                <span>{i+1}. {hs.name || 'ANON'}</span>
                                <span className="text-pink-400">{hs.score}</span>
                             </div>
                          ))}
                          {highScores.length === 0 && <p className="text-slate-600 text-xs">No high scores yet</p>}
                      </div>
                    </div>
                </div>
             </div>
          )}

          {/* Pause Overlay */}
          {status === 'PAUSED' && (
             <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                <h2 className="text-4xl font-bold text-white mb-6 tracking-widest neon-text-glow">PAUSED</h2>
                <NeonButton onClick={togglePause} variant="secondary" className="flex items-center gap-2">
                  <Play size={20} fill="currentColor" /> RESUME
                </NeonButton>
             </div>
          )}

          {/* HUD: Score & High Score */}
          <div className="absolute top-4 left-4 text-cyan-400 font-mono font-bold text-xl drop-shadow-md flex items-center gap-2 pointer-events-none">
               <span>{score}</span>
          </div>
          <div className="absolute top-4 right-4 text-purple-400 font-mono font-bold text-xl drop-shadow-md flex items-center gap-2 pointer-events-none">
               <Trophy size={16} /> <span>{highScore}</span>
          </div>

       </div>
       
       {/* D-Pad Controls */}
       <div className="grid grid-cols-3 gap-2 p-4 bg-slate-800/30 rounded-full border border-slate-700/30 backdrop-blur-sm touch-manipulation">
           <div className="col-start-2">
              <button 
                  className="w-14 h-14 bg-slate-700/50 rounded-lg flex items-center justify-center text-cyan-400 border border-slate-600 hover:bg-cyan-500/20 active:bg-cyan-500/40 active:scale-95 transition-all shadow-lg"
                  onPointerDown={(e) => { e.preventDefault(); handleDirectionChange(Direction.UP); }}
                  aria-label="Up"
              >
                  <ChevronUp size={32} />
              </button>
           </div>
           <div className="col-start-1 row-start-2">
              <button 
                  className="w-14 h-14 bg-slate-700/50 rounded-lg flex items-center justify-center text-cyan-400 border border-slate-600 hover:bg-cyan-500/20 active:bg-cyan-500/40 active:scale-95 transition-all shadow-lg"
                  onPointerDown={(e) => { e.preventDefault(); handleDirectionChange(Direction.LEFT); }}
                  aria-label="Left"
              >
                  <ChevronLeft size={32} />
              </button>
           </div>
           <div className="col-start-2 row-start-2">
               <button 
                  className="w-14 h-14 bg-slate-700/50 rounded-full flex items-center justify-center text-pink-500 border border-slate-600 hover:bg-pink-500/20 active:bg-pink-500/40 active:scale-95 transition-all shadow-lg"
                  onPointerDown={(e) => { e.preventDefault(); togglePause(); }}
                  aria-label="Pause"
               >
                  {status === 'PAUSED' ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
               </button>
           </div>
           <div className="col-start-3 row-start-2">
              <button 
                  className="w-14 h-14 bg-slate-700/50 rounded-lg flex items-center justify-center text-cyan-400 border border-slate-600 hover:bg-cyan-500/20 active:bg-cyan-500/40 active:scale-95 transition-all shadow-lg"
                  onPointerDown={(e) => { e.preventDefault(); handleDirectionChange(Direction.RIGHT); }}
                  aria-label="Right"
              >
                  <ChevronRight size={32} />
              </button>
           </div>
           <div className="col-start-2 row-start-3">
              <button 
                  className="w-14 h-14 bg-slate-700/50 rounded-lg flex items-center justify-center text-cyan-400 border border-slate-600 hover:bg-cyan-500/20 active:bg-cyan-500/40 active:scale-95 transition-all shadow-lg"
                  onPointerDown={(e) => { e.preventDefault(); handleDirectionChange(Direction.DOWN); }}
                  aria-label="Down"
              >
                  <ChevronDown size={32} />
              </button>
           </div>
       </div>

       {/* Gamepad Status */}
       {gamepadConnected && (
          <div className="flex items-center gap-2 text-xs text-green-400 font-mono animate-pulse absolute bottom-0 right-0 translate-y-full pt-2">
              <Gamepad2 size={14} /> CONTROLLER CONNECTED
          </div>
       )}
    </div>
  );
};

export default SnakeGame;