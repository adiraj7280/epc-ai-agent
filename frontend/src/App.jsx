import React, { useState, useRef, useEffect } from 'react';
import { FileText, Send, Loader2, Bot, User, CheckCircle, ShieldAlert, FileSearch, Upload } from 'lucide-react';

export default function App() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'ai',
      text: 'System online. I am ready to analyze construction specifications, RFIs, and submittals. Please upload documents to the Active Corpus using the Document Vault.',
      citations: [],
      confidence: null
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const formData = new FormData();
      formData.append('file', file);

      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        const response = await fetch(`${apiUrl}/api/upload`, {
          method: 'POST',
          body: formData,
        });
        
        if (response.ok) {
          const data = await response.json();
          setUploadedFiles(prev => {
            // Prevent duplicates in UI
            if (!prev.find(f => f.filename === data.filename)) {
              return [...prev, data];
            }
            return prev;
          });
        }
      } catch (error) {
        console.error('Upload failed for', file.name, error);
      }
    }
    
    setIsUploading(false);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAudit = async () => {
    setIsAuditing(true);
    setIsLoading(true);
    
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/audit`, {
        method: 'POST'
      });
      const data = await response.json();
      
      const auditMessage = {
        id: Date.now() + 1,
        role: 'ai',
        text: "🚨 **AUTOMATED COMPLIANCE AUDIT COMPLETE** 🚨\n\n" + data.answer,
        citations: [],
        confidence: 0.99
      };
      setMessages(prev => [...prev, auditMessage]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAuditing(false);
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = {
      id: Date.now(),
      role: 'user',
      text: input,
      citations: [],
      confidence: null
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userMessage.text })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.detail || 'Server error');
      }
      
      const aiMessage = {
        id: Date.now() + 1,
        role: 'ai',
        text: data.answer,
        citations: data.citations || [],
        confidence: data.confidence
      };
      
      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error fetching data:', error);
      const errorMessage = {
        id: Date.now() + 1,
        role: 'ai',
        text: `Error connecting to the Intelligence Agent backend: ${error.message}. Please ensure the FastAPI server is running on port 8000 and the GROK_API_KEY is set.`,
        citations: [],
        confidence: null
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 font-sans">
      {/* Sidebar: Document Vault */}
      <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Bot className="w-8 h-8 text-indigo-500" />
            <h1 className="text-xl font-bold text-slate-100">EPC Intel Agent</h1>
          </div>
          <p className="text-xs text-slate-400 mt-2 uppercase tracking-wider font-semibold">Tier 3 Data Center Project</p>
        </div>
        
        <div className="p-4 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Active Corpus</h2>
            </div>
          </div>
          
          <div className="space-y-3 mb-6">
            {uploadedFiles.length === 0 ? (
              <div className="text-center py-6 bg-slate-800/30 rounded-lg border border-dashed border-slate-700">
                <p className="text-xs text-slate-500">No documents uploaded yet</p>
              </div>
            ) : (
              uploadedFiles.map((file, idx) => (
                <div key={idx} className="bg-slate-800/50 p-3 rounded-lg border border-slate-700 flex items-start gap-3">
                  <FileText className="w-5 h-5 text-indigo-400 mt-0.5" />
                  <div className="overflow-hidden">
                    <p className="text-sm font-medium text-slate-200 truncate" title={file.filename}>{file.filename}</p>
                    <p className="text-xs text-slate-500 mt-1">Ingested • {file.pages} pages</p>
                  </div>
                </div>
              ))
            )}
            
            {isUploading && (
              <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700 flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                <p className="text-sm text-slate-300">Processing Document...</p>
              </div>
            )}
          </div>
          
          <div className="mt-auto">
             <input 
                type="file" 
                multiple 
                accept=".pdf" 
                className="hidden" 
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-600/30 py-3 rounded-lg transition-colors font-medium text-sm disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                Upload PDF Documents
              </button>
              <button 
                onClick={handleAudit}
                disabled={isUploading || isAuditing || uploadedFiles.length === 0}
                className="w-full mt-3 flex items-center justify-center gap-2 bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border border-rose-600/30 py-3 rounded-lg transition-colors font-medium text-sm disabled:opacity-50"
              >
                {isAuditing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                Run Compliance Audit
              </button>
          </div>
        </div>
        
        <div className="p-4 border-t border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle className="w-4 h-4 text-emerald-500" />
            <span>RAG Engine Online</span>
          </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col bg-slate-950">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex gap-4 max-w-4xl ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className="flex-shrink-0">
                  {msg.role === 'user' ? (
                    <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                      <User className="w-5 h-5 text-white" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shadow-lg">
                      <Bot className="w-5 h-5 text-indigo-400" />
                    </div>
                  )}
                </div>
                
                <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div 
                    className={`px-5 py-4 rounded-2xl shadow-sm ${
                      msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-tr-none' 
                        : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700'
                    }`}
                  >
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  </div>
                  
                  {/* Citations & Confidence (Only for AI) */}
                  {msg.role === 'ai' && (msg.citations?.length > 0 || msg.confidence) && (
                    <div className="flex flex-col gap-2 w-full mt-1">
                      {msg.confidence > 0 && (
                        <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-400/10 self-start px-2.5 py-1 rounded-full border border-emerald-400/20">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>{(msg.confidence * 100).toFixed(0)}% Confidence Score</span>
                        </div>
                      )}
                      
                      {msg.citations?.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-1">
                          {msg.citations.map((cite, idx) => (
                            <div key={idx} className="flex items-start gap-2 bg-slate-900 border border-slate-700 px-3 py-2 rounded-lg max-w-xs cursor-pointer hover:bg-slate-800 transition-colors shadow-sm">
                              <FileText className="w-4 h-4 text-indigo-400 mt-0.5 flex-shrink-0" />
                              <div className="flex flex-col overflow-hidden">
                                <span className="text-xs font-semibold text-slate-300 truncate w-48">{cite.document}</span>
                                <span className="text-[10px] text-slate-500 truncate w-48">{cite.section}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex gap-4 max-w-3xl">
                <div className="flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shadow-lg">
                    <Bot className="w-5 h-5 text-indigo-400" />
                  </div>
                </div>
                <div className="bg-slate-800 text-slate-200 rounded-2xl rounded-tl-none border border-slate-700 px-5 py-4 flex items-center gap-3 shadow-sm">
                  <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                  <span className="text-sm font-medium text-slate-400 animate-pulse">
                    {isAuditing ? "Auditing active corpus for compliance risks..." : "Synthesizing information..."}
                  </span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-6 bg-slate-950 border-t border-slate-800">
          <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={uploadedFiles.length === 0 ? "Upload a document to begin..." : "Ask about project specifications, RFIs, or submittals..."}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 placeholder-slate-500 rounded-xl pl-5 pr-14 py-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all shadow-lg disabled:opacity-50"
              disabled={isLoading || uploadedFiles.length === 0}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim() || uploadedFiles.length === 0}
              className="absolute right-2 top-2 p-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          <div className="max-w-4xl mx-auto mt-3 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>AI-generated responses should be verified with official construction documents.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
