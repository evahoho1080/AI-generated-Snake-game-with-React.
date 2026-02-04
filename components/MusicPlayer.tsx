import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Music, ListMusic } from 'lucide-react';
import { Song } from '../types';

const SONGS: Song[] = [
  {
    id: 1,
    title: "Neon Pulse",
    artist: "Demo Artist",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    coverColor: "bg-cyan-500"
  },
  {
    id: 2,
    title: "Night Grid",
    artist: "Demo Artist",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    coverColor: "bg-purple-500"
  },
  {
    id: 3,
    title: "Cyber Chase",
    artist: "Demo Artist",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    coverColor: "bg-pink-500"
  },
  {
    id: 4,
    title: "Mainframe",
    artist: "Demo Artist",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
    coverColor: "bg-indigo-500"
  },
  {
    id: 5,
    title: "Data Stream",
    artist: "Demo Artist",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
    coverColor: "bg-green-500"
  }
];

const MusicPlayer: React.FC = () => {
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const animationRef = useRef<number>(0);

  const currentSong = SONGS[currentSongIndex];

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        // Initialize Audio Context on first play to respect browser autoplay policies
        if (!audioContextRef.current) {
            try {
                const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
                const ctx = new AudioContext();
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 64; // Low FFT size for chunky retro bars
                
                // Note: creating a MediaElementSource from a cross-origin audio element 
                // might result in silence if CORS headers are not present.
                // SoundHelix usually works for playback.
                const source = ctx.createMediaElementSource(audioRef.current);
                source.connect(analyser);
                analyser.connect(ctx.destination);
                
                audioContextRef.current = ctx;
                analyserRef.current = analyser;
                sourceRef.current = source;
            } catch (e) {
                console.warn("Web Audio API not supported or blocked", e);
            }
        }

        if (audioContextRef.current?.state === 'suspended') {
            audioContextRef.current.resume();
        }

        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(error => {
            console.error("Playback failed:", error);
            // If autoplay policy blocks, we might need to reset state
            if (error.name === 'NotAllowedError') {
               setIsPlaying(false);
            }
          });
        }
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentSongIndex]);

  // Visualization Loop
  useEffect(() => {
    const renderVisualization = () => {
        const canvas = canvasRef.current;
        const analyser = analyserRef.current;
        
        if (!canvas || !analyser || !isPlaying) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Styling
        const barWidth = (canvas.width / bufferLength) * 1.5; // Spread them out a bit
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            barHeight = (dataArray[i] / 255) * canvas.height;

            // Draw Neon Bar
            // Use a gradient based on height
            const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
            gradient.addColorStop(0, '#06b6d4'); // Cyan
            gradient.addColorStop(0.5, '#8b5cf6'); // Violet
            gradient.addColorStop(1, '#ec4899'); // Pink
            
            ctx.fillStyle = gradient;
            
            // Rounded top bars
            if (barHeight > 0) {
                ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);
                
                // Add a "cap" for extra neon feel
                ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, 2);
            }

            x += barWidth;
        }

        animationRef.current = requestAnimationFrame(renderVisualization);
    };

    if (isPlaying) {
        renderVisualization();
    } else {
        cancelAnimationFrame(animationRef.current);
    }

    return () => cancelAnimationFrame(animationRef.current);
  }, [isPlaying]);

  const togglePlay = () => setIsPlaying(!isPlaying);

  const playSong = (index: number) => {
    setCurrentSongIndex(index);
    setProgress(0);
    setIsPlaying(true);
    setShowPlaylist(false);
  };

  const nextSong = () => {
    setCurrentSongIndex((prev) => (prev + 1) % SONGS.length);
    setProgress(0);
    setIsPlaying(true);
  };

  const prevSong = () => {
    setCurrentSongIndex((prev) => (prev - 1 + SONGS.length) % SONGS.length);
    setProgress(0);
    setIsPlaying(true);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const duration = audioRef.current.duration || 1;
      const currentTime = audioRef.current.currentTime;
      setProgress((currentTime / duration) * 100);
    }
  };

  const handleEnded = () => {
    nextSong();
  };

  const handleProgressBarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    if (audioRef.current) {
      const duration = audioRef.current.duration || 1;
      audioRef.current.currentTime = (value / 100) * duration;
      setProgress(value);
    }
  };

  const handleAudioError = (e: React.SyntheticEvent<HTMLAudioElement, Event>) => {
    console.error("Audio error occurred", e.currentTarget.error);
  };

  return (
    <>
      {/* Playlist Modal/Drawer */}
      <div className={`fixed bottom-24 right-4 md:right-10 z-50 transition-all duration-300 transform ${showPlaylist ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}>
        <div className="bg-slate-900/95 dark:bg-black/95 bg-white/95 backdrop-blur-md border border-cyan-500/30 rounded-lg p-4 w-72 max-h-80 overflow-y-auto shadow-2xl">
          <h3 className="text-cyan-400 font-bold mb-3 flex items-center gap-2">
            <ListMusic size={16} /> Playlist
          </h3>
          <div className="space-y-2">
            {SONGS.map((song, idx) => (
              <div 
                key={song.id}
                onClick={() => playSong(idx)}
                className={`flex items-center gap-3 p-2 rounded cursor-pointer transition-colors ${currentSongIndex === idx ? 'bg-cyan-500/20' : 'hover:bg-slate-700/50 dark:hover:bg-slate-800'}`}
              >
                <div className={`w-8 h-8 ${song.coverColor} rounded flex items-center justify-center`}>
                  <Music className="text-white w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <p className={`text-sm font-bold truncate ${currentSongIndex === idx ? 'text-cyan-400' : 'text-slate-700 dark:text-slate-200'}`}>{song.title}</p>
                  <p className="text-xs text-slate-500 truncate">{song.artist}</p>
                </div>
                {currentSongIndex === idx && isPlaying && (
                  <div className="ml-auto flex gap-[2px] items-end h-3">
                    <span className="w-1 bg-cyan-400 animate-[bounce_1s_infinite]"></span>
                    <span className="w-1 bg-cyan-400 animate-[bounce_1.2s_infinite]"></span>
                    <span className="w-1 bg-cyan-400 animate-[bounce_0.8s_infinite]"></span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-slate-100/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-cyan-500/30 p-2 md:p-4 w-full fixed bottom-0 left-0 z-50 flex flex-col md:flex-row items-center justify-between gap-2 md:gap-4 shadow-[0_-5px_20px_rgba(0,0,0,0.1)] dark:shadow-[0_-5px_20px_rgba(0,0,0,0.5)] overflow-hidden">
        
        {/* Visualizer Background */}
        <canvas 
            ref={canvasRef}
            width={600}
            height={60}
            className="absolute bottom-0 left-0 w-full h-full opacity-20 pointer-events-none z-0 mix-blend-overlay"
        />

        <audio
          ref={audioRef}
          src={currentSong.url}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onError={handleAudioError}
          crossOrigin="anonymous" 
        />

        {/* Song Info */}
        <div className="relative z-10 flex items-center gap-3 w-full md:w-1/3 px-2">
          <div className={`w-10 h-10 md:w-12 md:h-12 ${currentSong.coverColor} rounded-md shadow-md flex items-center justify-center ${isPlaying ? 'animate-pulse' : ''}`}>
             <Music className="text-white w-5 h-5 md:w-6 md:h-6" />
          </div>
          <div className="overflow-hidden flex-1">
            <h3 className="text-cyan-600 dark:text-cyan-400 font-bold truncate text-sm md:text-base neon-text-glow">{currentSong.title}</h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs truncate">{currentSong.artist}</p>
          </div>
          <button 
            onClick={() => setShowPlaylist(!showPlaylist)}
            className={`p-2 rounded-full md:hidden ${showPlaylist ? 'text-cyan-500' : 'text-slate-400'}`}
          >
            <ListMusic size={20} />
          </button>
        </div>

        {/* Controls */}
        <div className="relative z-10 flex flex-col items-center w-full md:w-1/3 gap-1 md:gap-2">
          <div className="flex items-center gap-6">
            <button onClick={prevSong} className="text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-white transition-colors">
              <SkipBack size={20} className="md:w-6 md:h-6" />
            </button>
            <button 
              onClick={togglePlay} 
              className="w-10 h-10 md:w-12 md:h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-full flex items-center justify-center text-white shadow-[0_0_15px_rgba(6,182,212,0.6)] hover:scale-105 transition-transform"
            >
              {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-1" />}
            </button>
            <button onClick={nextSong} className="text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-white transition-colors">
              <SkipForward size={20} className="md:w-6 md:h-6" />
            </button>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full flex items-center gap-2 group px-4 md:px-0">
            <span className="text-[10px] text-slate-500 font-mono w-8 text-right">
              {audioRef.current ? formatTime(audioRef.current.currentTime) : "0:00"}
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={progress}
              onChange={handleProgressBarChange}
              className="w-full h-1 bg-slate-300 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400 hover:h-2 transition-all"
            />
            <span className="text-[10px] text-slate-500 font-mono w-8">
              {audioRef.current && !isNaN(audioRef.current.duration) ? formatTime(audioRef.current.duration) : "0:00"}
            </span>
          </div>
        </div>

        {/* Volume & Playlist Toggle (Desktop) */}
        <div className="relative z-10 hidden md:flex items-center justify-end w-1/3 gap-3">
          <button onClick={() => setIsMuted(!isMuted)} className="text-slate-500 dark:text-slate-400 hover:text-cyan-400">
            {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-20 h-1 bg-slate-300 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-pink-500"
          />
          <button 
            onClick={() => setShowPlaylist(!showPlaylist)}
            className={`ml-2 text-slate-500 dark:text-slate-400 hover:text-cyan-400 transition-colors ${showPlaylist ? 'text-cyan-400' : ''}`}
            title="Toggle Playlist"
          >
            <ListMusic size={24} />
          </button>
        </div>
      </div>
    </>
  );
};

// Helper for time formatting
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default MusicPlayer;