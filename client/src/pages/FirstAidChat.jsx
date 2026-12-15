import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, AlertTriangle, Send, Heart, HeartPulse, User, Flame, Wind, Brain } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const SUGGESTED_SYMPTOMS = [
  { label: 'Minor Burn', icon: Flame, text: 'How do I treat a minor burn?' },
  { label: 'Heavy Bleeding', icon: Heart, text: 'What are the first aid steps for a heavily bleeding cut?' },
  { label: 'Choking Support', icon: Wind, text: 'How do I perform the Heimlich maneuver on someone choking?' },
  { label: 'Identify Stroke', icon: Brain, text: 'What is the FAST method to spot stroke symptoms?' },
  { label: 'Perform CPR', icon: HeartPulse, text: 'Provide step-by-step CPR guidance.' }
];

const FirstAidChat = () => {
  const { api } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello! I am your first-aid assistant. 🏥\n\nTell me about an injury or symptom you need assistance with, or click one of the quick procedures below to view step-by-step care guidelines.`,
      disclaimer: true
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || input;
    if (!text.trim()) return;

    if (!textToSend) setInput('');

    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setLoading(true);

    try {
      const response = await api.post('/assistant', { message: text });
      
      // Add assistant response
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response.data.reply,
        disclaimer: true
      }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '⚠️ Failed to reach the assistant service. Please check your network or try again.',
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      
      {/* Disclaimer warning box */}
      <div className="mb-6 bg-rose-50 border border-rose-200 p-4 rounded-3xl flex items-start gap-3 shadow-glow-red">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 animate-bounce" />
        <div className="text-xs text-rose-950 font-medium leading-relaxed">
          <strong>EMERGENCY DISCLAIMER:</strong> This AI assistant provides general first-aid guidance for education. It does <strong>not</strong> substitute professional medical advice. If you are experiencing a life-threatening crisis or chest pains, call <strong>112</strong> or your local emergency services immediately.
        </div>
      </div>

      <div className="bg-white border border-slate-200/60 rounded-3xl shadow-premium h-[600px] flex flex-col overflow-hidden">
        
        {/* Chat Header */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50">
          <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center text-white shadow-md shadow-emerald-100">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-900 leading-tight">First-Aid AI Navigator</h1>
            <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">Symptom Reference Support</p>
          </div>
        </div>

        {/* Chat Messages Log */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/20">
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={idx} 
                className={`flex gap-3 max-w-[85%] ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                {/* Avatar Icon */}
                <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center shadow-sm text-xs font-bold ${
                  isUser ? 'bg-primary-500 text-white' : 'bg-slate-200 text-slate-600'
                }`}>
                  {isUser ? <User className="w-4.5 h-4.5" /> : '🏥'}
                </div>

                {/* Message bubble card */}
                <div className={`p-4 rounded-3xl border text-xs leading-relaxed ${
                  isUser 
                    ? 'bg-primary-600 border-primary-700 text-white shadow-md shadow-emerald-50 rounded-tr-none' 
                    : 'bg-white border-slate-200/60 text-slate-800 rounded-tl-none shadow-sm'
                }`}>
                  <div className="whitespace-pre-line font-medium">
                    {msg.content}
                  </div>
                  
                  {msg.disclaimer && !isUser && (
                    <div className="mt-3 pt-3 border-t border-slate-100 text-[10px] text-slate-400 font-semibold leading-relaxed">
                      ⚠️ Medical Disclaimer: Verify procedures, call 911 for severe injuries.
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 max-w-[80%] mr-auto items-center">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">🏥</div>
              <div className="bg-white border border-slate-100 p-4 rounded-3xl rounded-tl-none shadow-sm flex items-center gap-2">
                <LoadingSpinner size="small" />
                <span className="text-xs text-slate-400 font-semibold">Consulting first-aid manual...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Symptoms Selectors */}
        <div className="p-4 border-t border-slate-100 shrink-0 bg-slate-50/20">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2 pl-0.5">Quick Symptoms Check:</span>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_SYMPTOMS.map((symptom) => {
              const Icon = symptom.icon;
              return (
                <button
                  key={symptom.label}
                  type="button"
                  onClick={() => handleSendMessage(symptom.text)}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-primary-300 hover:bg-primary-50/20 disabled:opacity-50 text-[11px] font-bold text-slate-700 rounded-xl transition-all shadow-sm group"
                >
                  <Icon className="w-3.5 h-3.5 text-slate-500 group-hover:text-primary-600 transition-colors" />
                  <span>{symptom.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TextInput controls */}
        <form 
          onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }} 
          className="p-4 border-t border-slate-100 flex gap-2 shrink-0 bg-white"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Type your symptom or question (e.g. CPR steps)..."
            className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 focus:bg-white transition-all text-slate-800 disabled:opacity-75"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="p-3 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white rounded-2xl shadow-md disabled:opacity-50 transition-all flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

      </div>
    </div>
  );
};

export default FirstAidChat;
