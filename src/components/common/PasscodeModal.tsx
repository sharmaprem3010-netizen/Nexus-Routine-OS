import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { Lock, KeyRound } from 'lucide-react';

export const PasscodeModal: React.FC = () => {
  const { isPasscodeLocked, setIsPasscodeLocked } = useAppStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  if (!isPasscodeLocked) return null;

  const handleKeyPress = (digit: string) => {
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      if (nextPin.length === 4) {
        verifyPin(nextPin);
      }
    }
  };

  const verifyPin = (inputPin: string) => {
    const savedPin = localStorage.getItem('routineos_passcode') || '1234';
    if (inputPin === savedPin) {
      setIsPasscodeLocked(false);
      setPin('');
      setError(false);
    } else {
      setError(true);
      setTimeout(() => {
        setPin('');
        setError(false);
      }, 700);
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16] p-4 select-none">
      <div className="w-full max-w-xs text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-indigo-950/60 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 shadow-lg shadow-indigo-500/10">
          <Lock className="w-6 h-6 text-emerald-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-100">Personal Routine OS</h2>
        <p className="mt-1 text-xs text-slate-400">Enter your 4-digit passcode</p>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3 my-6">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                pin.length > idx
                  ? error
                    ? 'bg-rose-500 scale-110'
                    : 'bg-emerald-400 scale-110 shadow-sm shadow-emerald-400/50'
                  : 'bg-slate-800 border border-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <span className="text-xs text-rose-400 font-medium mb-3">
            Incorrect passcode. Try again.
          </span>
        )}

        {/* Numeric keypad */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[240px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handleKeyPress(digit)}
              className="w-16 h-16 mx-auto rounded-xl bg-slate-900 border border-slate-800 text-lg font-mono font-medium text-slate-200 hover:bg-slate-800 hover:text-white active:scale-95 transition"
            >
              {digit}
            </button>
          ))}
          <button
            onClick={() => {
              // demo hint if needed
              setPin('1234');
              verifyPin('1234');
            }}
            className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center text-xs text-slate-500 hover:text-slate-300"
            title="Demo unlock (1234)"
          >
            <KeyRound className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleKeyPress('0')}
            className="w-16 h-16 mx-auto rounded-xl bg-slate-900 border border-slate-800 text-lg font-mono font-medium text-slate-200 hover:bg-slate-800 hover:text-white active:scale-95 transition"
          >
            0
          </button>
          <button
            onClick={handleDelete}
            className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition"
          >
            Del
          </button>
        </div>
      </div>
    </div>
  );
};
