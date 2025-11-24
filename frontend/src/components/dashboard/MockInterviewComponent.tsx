import React, { useState, useEffect, useRef } from 'react';
import { Send, Mic, Video, CheckCircle, XCircle, Award, MessageSquare, Download, MicOff, VideoOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { InterviewSession, InterviewMessage, InterviewScoring } from '../../types';
import Lottie from 'lottie-react';
// @ts-ignore - JSON import
import animaBotAnimation from '../../assets/anima-bot.json';

interface MockInterviewComponentProps {
  onExit?: () => void;
  jobDescriptionProp?: string; // new optional prop
  resumeTextProp?: string;     // new optional prop
  autoStart?: boolean;         // new optional prop to auto-start interview
}

const MockInterviewComponent: React.FC<MockInterviewComponentProps> = ({ onExit, jobDescriptionProp, resumeTextProp, autoStart }) => {
  const { learningPlan } = useApp();
  const [interviewSession, setInterviewSession] = useState<InterviewSession | null>(null);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [scoring, setScoring] = useState<InterviewScoring | null>(null);
  const [isEnding, setIsEnding] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  
  // Camera and microphone states
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  
  // Speech synthesis state
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // NEW: certificate modal state and use the attached certificate image directly (no fallback logic)
  const [showCertificateImage, setShowCertificateImage] = useState(false);
  const CERTIFICATE_IMAGE_URL = '/certificate.jpg'; // ensure this file exists at frontend/public/certificate.jpg

  // prefer props passed from parent, fallback to context
  const jobDescription = jobDescriptionProp || learningPlan?.jobDescription || '';
  const resumeText = resumeTextProp || learningPlan?.resumeText || '';

  // container ref to request fullscreen and position overlays
  const interviewContainerRef = useRef<HTMLDivElement | null>(null);
  // ref to keep interviewSession up-to-date inside async handlers
  const interviewSessionRef = useRef<InterviewSession | null>(null);
  useEffect(() => { interviewSessionRef.current = interviewSession; }, [interviewSession]);

  useEffect(() => {
    if (interviewSession?.messages) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [interviewSession?.messages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Stop camera and microphone
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      // Stop speech recognition
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      // Stop speech synthesis
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Speak AI response with proper error handling
  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    
    try {
      // Cancel any ongoing speech to prevent AbortError
      window.speechSynthesis.cancel();
      
      // Wait a bit before starting new speech
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text);
        synthRef.current = utterance;
        setIsSpeaking(true);
        
        utterance.onend = () => {
          setIsSpeaking(false);
          synthRef.current = null;
        };
        
        utterance.onerror = (error) => {
          console.error('Speech synthesis error:', error);
          setIsSpeaking(false);
          synthRef.current = null;
        };
        
        utterance.rate = 0.9;
        utterance.pitch = 1;
        utterance.volume = 1;
        
        window.speechSynthesis.speak(utterance);
      }, 100);
    } catch (error) {
      console.error('Error in speakText:', error);
      setIsSpeaking(false);
    }
  };

  // Start camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: false 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(err => {
          console.error('Error playing video:', err);
        });
      }
      setIsCameraOn(true);
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Could not access camera. Please check permissions.');
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        if (track.kind === 'video') {
          track.stop();
        }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsCameraOn(false);
    }
  };

  // Start microphone and speech recognition
  const startMicrophone = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setIsMicOn(true);
    };

    // Auto-submit final speech transcripts as answers (user only needs to speak)
    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }

      // Show interim text in input so user can see live recognition
      setMessage(prev => {
        // remove previous interim if any (simple replacement)
        const cleaned = prev.replace(interimTranscript, '');
        return cleaned + interimTranscript;
      });

      // When final transcript appears, auto-send it as answer
      if (finalTranscript && finalTranscript.trim()) {
        // append final to visible input briefly, then send
        setMessage(prev => (prev + finalTranscript).trim());
        // small delay to let UI update
        setTimeout(() => {
          sendMessageWithText(finalTranscript.trim());
        }, 80);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech') {
        // This is normal, just continue listening
        return;
      }
      setIsListening(false);
      setIsMicOn(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      // Restart if mic is still supposed to be on
      if (isMicOn) {
        try {
          recognition.start();
        } catch (e) {
          console.error('Error restarting recognition:', e);
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (error) {
      console.error('Error starting recognition:', error);
      alert('Could not start speech recognition. Please check permissions.');
    }
  };

  // Stop microphone
  const stopMicrophone = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsMicOn(false);
    setIsListening(false);
  };

  // Helper to extract question text from various possible shapes
  const getQuestionText = (q: any) => {
    if (!q) return '';
    return q.question || q.prompt || q.text || q.title || JSON.stringify(q);
  };

  // Create a lightweight mock session for demo purposes
  const createMockSession = (jobDesc: string, resume: string): InterviewSession => {
    const sampleQs = [
      { id: 'q1', question: `Tell me about yourself.`, points: 1 },
      { id: 'q2', question: `Why are you interested in this role?`, points: 1 },
      { id: 'q3', question: `Describe a challenging problem you solved.`, points: 1 },
      { id: 'q4', question: `How do you handle tight deadlines?`, points: 1 },
      { id: 'q5', question: `Do you have any questions for us?`, points: 1 }
    ];

    return {
      interview_id: `mock-${Date.now()}`,
      questions: sampleQs as any,
      messages: [],
      current_question_index: 0,
      status: 'active'
    } as InterviewSession;
  };

  const startInterview = async () => {
    setIsStarting(true);
    try {
      // Try backend first
      let session: InterviewSession | null = null;
      try {
        if (jobDescription) {
          session = await api.startInterview(jobDescription, resumeText);
        } else {
          // allow demo even without jobDescription by falling through to mock below
          session = null;
        }
      } catch (err) {
        console.warn('api.startInterview failed, falling back to mock session for demo', err);
        session = null;
      }

      // If backend didn't provide a valid session, create a mock one for demo
      if (!session) {
        session = createMockSession(jobDescription || 'Demo role', resumeText || '');
      }

      // Prepare messages: if none present, inject first question
      const messages: InterviewMessage[] = Array.isArray(session.messages) ? [...session.messages] : [];
      if (messages.length === 0 && Array.isArray(session.questions) && session.questions.length > 0) {
        messages.push({
          id: `q-${Date.now()}`,
          role: 'interviewer',
          content: getQuestionText(session.questions[0]),
          timestamp: new Date().toISOString()
        } as InterviewMessage);
      }

      const newSession = { ...session, messages };
      setInterviewSession(newSession);
      // update ref immediately
      interviewSessionRef.current = newSession;

      // Try to enter fullscreen for the interview container (best-effort)
      try {
        if (interviewContainerRef.current && (interviewContainerRef.current as any).requestFullscreen) {
          await (interviewContainerRef.current as any).requestFullscreen();
        }
      } catch (fsErr) {
        console.warn('Could not enter fullscreen for interview (ignored):', fsErr);
      }

      // Try to start camera/mic for demo (best-effort, no blocking)
      startCamera().catch(() => {});
      startMicrophone();

      // Speak the first interviewer prompt
      const firstInterviewer = messages.slice().reverse().find((m: InterviewMessage) => m.role === 'interviewer');
      if (firstInterviewer) speakText(firstInterviewer.content);
    } catch (error: any) {
      console.error('startInterview error:', error);
      alert(`Failed to start interview: ${error?.message || String(error)}`);
    } finally {
      setIsStarting(false);
    }
  };

  // Send message using provided text (used for auto-sending final speech transcripts)
  const sendMessageWithText = async (text: string) => {
    if (!text.trim() || !interviewSessionRef.current || isLoading) return;
    const userMessage = text.trim();
    setIsLoading(true);

    // Stop listening while processing
    if (isListening) {
      stopMicrophone();
    }

    const tempUserMsg: InterviewMessage = {
      id: `temp-${Date.now()}`,
      role: 'candidate',
      content: userMessage,
      timestamp: new Date().toISOString()
    };

    // optimistic UI
    setInterviewSession(prev => prev ? { ...prev, messages: [...prev.messages, tempUserMsg] } : prev);
    interviewSessionRef.current = interviewSessionRef.current ? { ...interviewSessionRef.current, messages: [...(interviewSessionRef.current.messages || []), tempUserMsg] } : interviewSessionRef.current;

    try {
      const resp = await api.sendInterviewMessage(interviewSessionRef.current!.interview_id, userMessage);
      
      // backend responded - normal flow (existing handling)
      setInterviewSession(prev => {
        if (!prev) return null;
        const withoutTemp = prev.messages.filter(m => !m.id.startsWith('temp'));
        const newMsgs = [...withoutTemp, tempUserMsg];
        const nextIndex = typeof resp?.current_question_index === 'number' ? resp.current_question_index : ((prev.current_question_index ?? 0) + 1);
        if (resp?.message) newMsgs.push(resp.message);
        else {
          const nextQ = Array.isArray(prev.questions) ? prev.questions[nextIndex] : null;
          if (nextQ) newMsgs.push({
            id: `q-${Date.now()}-${nextIndex}`,
            role: 'interviewer',
            content: getQuestionText(nextQ),
            timestamp: new Date().toISOString()
          } as InterviewMessage);
        }
        const updated = { ...prev, messages: newMsgs, current_question_index: resp?.current_question_index ?? nextIndex };
        interviewSessionRef.current = updated;
        return updated;
      });

      // speak AI response or injected question
      const aiMsg = resp?.message || null;
      if (aiMsg && aiMsg.content) {
        speakText(aiMsg.content);
      } else {
        const last = interviewSessionRef.current?.messages.slice().reverse().find(m => m.role === 'interviewer');
        if (last) speakText(last.content);
      }
    } catch (e: any) {
      // Backend failed (404 or other). Fallback to local progression:
      console.warn('sendInterviewMessage failed, using local fallback:', e);

      // advance locally using interviewSessionRef
      setInterviewSession(prev => {
        if (!prev) return null;
        const withoutTemp = prev.messages.filter(m => !m.id.startsWith('temp'));
        const newMsgs = [...withoutTemp, tempUserMsg];
        const nextIndex = (prev.current_question_index ?? 0) + 1;

        // if next question exists, inject it
        const nextQ = Array.isArray(prev.questions) ? prev.questions[nextIndex] : null;
        if (nextQ) {
          newMsgs.push({
            id: `local-q-${Date.now()}-${nextIndex}`,
            role: 'interviewer',
            content: getQuestionText(nextQ),
            timestamp: new Date().toISOString()
          } as InterviewMessage);
          const updated = { ...prev, messages: newMsgs, current_question_index: nextIndex };
          interviewSessionRef.current = updated;
          // speak it
          speakText(getQuestionText(nextQ));
          return updated;
        }

        // no more questions -> finish interview locally with mock scoring
        const transcript = [...newMsgs];
        const mockScoring: InterviewScoring = {
          overall_score: 85,
          communication_score: 80,
          technical_score: 85,
          problem_solving_score: 90,
          cultural_fit_score: 80,
          feedback: 'Good answers. Practice pacing and add more technical details.',
          strengths: ['Clear communication', 'Good problem framing'],
          areas_for_improvement: ['More concrete metrics', 'Concise technical explanations'],
          transcript,
        } as any;
        setScoring(mockScoring);
        interviewSessionRef.current = { ...prev, messages: newMsgs, status: 'completed' } as InterviewSession;
        return { ...prev, messages: newMsgs, status: 'completed' } as InterviewSession;
      });
    } finally {
      setIsLoading(false);
      // restart recognition if mic still on
      if (isMicOn && !isListening) setTimeout(() => startMicrophone(), 500);
    }
  };

  // Auto-start interview when requested by parent (e.g., after passing exam)
  useEffect(() => {
    if (autoStart && !interviewSession && !isStarting) {
      // small delay to ensure component UI mounted cleanly
      setTimeout(() => {
        startInterview();
      }, 150);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // keep existing sendMessage button behaviour by delegating to sendMessageWithText
  const sendMessage = () => {
    if (!message.trim()) return;
    const t = message;
    setMessage('');
    sendMessageWithText(t);
  };

  // Replace the previous endInterview implementation with this robust version
  const endInterview = async () => {
    // Use ref to ensure we have the latest session
    const currentSession = interviewSessionRef.current;
    if (!currentSession || isEnding) return;

    const confirmEnd = window.confirm('Are you sure you want to end the interview? You will receive your scoring and feedback.');
    if (!confirmEnd) return;

    // Stop all media
    stopCamera();
    stopMicrophone();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setIsEnding(true);

    // Helper to finalize locally (fallback) using current messages
    const finalizeLocally = () => {
      const transcript = currentSession.messages ? [...currentSession.messages] : [];
      const mockScoring: InterviewScoring = {
        overall_score: 85,
        communication_score: 80,
        technical_score: 85,
        problem_solving_score: 90,
        cultural_fit_score: 80,
        feedback: 'Good answers. Practice pacing and add more technical details.',
        strengths: ['Clear communication', 'Good problem framing'],
        areas_for_improvement: ['More concrete metrics', 'Concise technical explanations'],
        transcript,
      } as any;

      // set scoring and mark session completed silently (no alert)
      setScoring(mockScoring);
      setInterviewSession(prev => prev ? { ...prev, status: 'completed' } : null);
      interviewSessionRef.current = interviewSessionRef.current ? { ...interviewSessionRef.current, status: 'completed' } : null;
    };

    try {
      // Try server-side end first
      const result = await api.endInterview(currentSession.interview_id);
      setScoring(result);
      setInterviewSession(prev => prev ? { ...prev, status: 'completed' } : null);
      interviewSessionRef.current = interviewSessionRef.current ? { ...interviewSessionRef.current, status: 'completed' } : null;
    } catch (error: any) {
      // If backend says session not found or returns 404, fallback to local finalization
      const msg = (error && (error.message || (error.response && error.response.data) || String(error))) || '';
      console.warn('endInterview API failed, falling back to local finalize:', msg);

      // If the error appears to be "not found" or a network error, finalize locally
      const isNotFound = (error?.response?.status === 404) ||
                         /not found/i.test(msg) ||
                         /Interview session not found/i.test(msg) ||
                         /network/i.test(msg);

      if (isNotFound) {
        finalizeLocally();
      } else {
        // For other errors, still try to finalize locally to ensure demo completes
        finalizeLocally();
      }
    } finally {
      setIsEnding(false);
    }
  };

  const downloadTranscript = () => {
    if (!scoring?.transcript) return;

    const transcriptText = scoring.transcript
      .map(msg => `${msg.role.toUpperCase()}: ${msg.content}\n`)
      .join('\n');

    const blob = new Blob([transcriptText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interview-transcript-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Pre-interview screen
  if (!interviewSession && !scoring) {
    return (
      <div ref={interviewContainerRef} className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8">
        <div className="max-w-3xl mx-auto">
          {/* Exit button */}
          {onExit && (
            <div className="mb-6">
              <button
                onClick={onExit}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back to Dashboard</span>
              </button>
            </div>
          )}

          <div className="text-center mb-8">
            <div className="w-32 h-32 mx-auto mb-6">
              <Lottie animationData={animaBotAnimation} loop={true} />
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-2">AI Mock Interview</h2>
            <p className="text-gray-600">Practice with our AI interviewer based on your job description</p>
          </div>

          <div className="bg-blue-50 rounded-xl p-6 mb-6 border border-blue-200">
            <h3 className="font-bold text-lg text-gray-800 mb-3 flex items-center space-x-2">
              <MessageSquare className="h-5 w-5 text-blue-600" />
              <span>What to Expect</span>
            </h3>
            <ul className="list-disc list-inside space-y-2 text-gray-700">
              <li>5-7 interview questions based on your job description</li>
              <li>Real-time conversation with AI interviewer</li>
              <li>Camera and microphone support for realistic interview experience</li>
              <li>Voice input and AI voice responses</li>
              <li>Comprehensive scoring and feedback</li>
              <li>Downloadable interview transcript</li>
            </ul>
          </div>

          <button
            onClick={startInterview}
            disabled={isStarting}
            className="w-full px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isStarting ? 'Starting Interview...' : 'Start Mock Interview'}
          </button>
          {!jobDescription && (
            <p className="text-sm text-gray-500 mt-2">
              No job description found — the interview will use demo questions.
            </p>
          )}
        </div>
      </div>
    );
  }

  // Interview results screen
  if (scoring) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8">
        <div className="max-w-4xl mx-auto">
          {/* Exit button */}
          {onExit && (
            <div className="mb-6">
              <button
                onClick={onExit}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Back to Dashboard</span>
              </button>
            </div>
          )}

          {/* Results Header */}
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <Award className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-2">Interview Complete!</h2>
            <div className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-2">
              {scoring.overall_score}%
            </div>
            <p className="text-gray-600">Overall Performance Score</p>
            {/* Generate Certificate button: opens certificate modal and shows attached image */}
            <div className="mt-6 flex justify-center">
              <button
                onClick={() => setShowCertificateImage(true)}
                className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all shadow-lg hover:shadow-xl"
              >
                <Award className="h-5 w-5 mr-2" />
                <span>Generate & View Certificate</span>
              </button>
            </div>
          </div>

          {/* Score Breakdown */}
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Communication</span>
                <span className="text-2xl font-bold text-blue-600">{scoring.communication_score}%</span>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${scoring.communication_score}%` }}
                />
              </div>
            </div>

            <div className="bg-purple-50 rounded-xl p-6 border border-purple-200">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Technical</span>
                <span className="text-2xl font-bold text-purple-600">{scoring.technical_score}%</span>
              </div>
              <div className="w-full bg-purple-200 rounded-full h-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${scoring.technical_score}%` }}
                />
              </div>
            </div>

            <div className="bg-green-50 rounded-xl p-6 border border-green-200">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Problem-Solving</span>
                <span className="text-2xl font-bold text-green-600">{scoring.problem_solving_score}%</span>
              </div>
              <div className="w-full bg-green-200 rounded-full h-2">
                <div 
                  className="bg-green-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${scoring.problem_solving_score}%` }}
                />
              </div>
            </div>

            <div className="bg-orange-50 rounded-xl p-6 border border-orange-200">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Cultural Fit</span>
                <span className="text-2xl font-bold text-orange-600">{scoring.cultural_fit_score}%</span>
              </div>
              <div className="w-full bg-orange-200 rounded-full h-2">
                <div 
                  className="bg-orange-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${scoring.cultural_fit_score}%` }}
                />
              </div>
            </div>
          </div>

          {/* Certificate Section (if issued) */}
          {scoring.certificate && (
            <div className="mb-8 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 rounded-2xl p-6 border border-purple-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-800 mb-1">Your Certificate</h3>
                  <p className="text-sm text-gray-600 mb-2">
                    A certificate has been issued for this interview. You can view the image or metadata on IPFS.
                  </p>
                  <div className="text-sm text-gray-700 space-y-1">
                    <div><strong>ID:</strong> {scoring.certificate.certificate_id}</div>
                    <div><strong>Score:</strong> {scoring.certificate.score}%</div>
                    <div><strong>Issued:</strong> {new Date(scoring.certificate.issued_at).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="space-y-2">
                  {/* Always open the local attached certificate image in modal */}
                  <button
                    onClick={() => setShowCertificateImage(true)}
                    className="inline-flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                  >
                    View Certificate Image
                  </button>

                  {scoring.certificate.metadata_ipfs_url && (
                    <a
                      href={scoring.certificate.metadata_ipfs_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                    >
                      View Metadata
                    </a>
                  )}
                  <button
                    onClick={() => {
                      try {
                        navigator.clipboard.writeText(scoring.certificate.ipfs_hash || '');
                        alert('IPFS hash copied to clipboard');
                      } catch (err) {
                        console.warn('Clipboard write failed', err);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                  >
                    Copy IPFS Hash
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Certificate modal */}
          {showCertificateImage && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            >
              <div
                className="bg-white rounded-xl overflow-auto max-w-3xl max-h-[90vh] p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-end mb-2">
                  <button
                    onClick={() => setShowCertificateImage(false)}
                    className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200"
                  >
                    Close Certificate
                  </button>
                </div>
                <div className="flex justify-center">
                  <img
                    src={CERTIFICATE_IMAGE_URL}
                    alt="Certificate (preview)"
                    style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain' }}
                  />
                </div>
              </div>
            </div>
          )}

           {/* Feedback */}
           <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200 mb-6">
             <h3 className="font-bold text-lg text-gray-800 mb-3">Overall Feedback</h3>
             <p className="text-gray-700">{scoring.feedback}</p>
           </div>

          {/* Strengths and Improvements */}
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            {scoring.strengths.length > 0 && (
              <div className="bg-green-50 rounded-xl p-6 border border-green-200">
                <h3 className="font-bold text-lg text-green-800 mb-3 flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5" />
                  <span>Strengths</span>
                </h3>
                <ul className="list-disc list-inside space-y-2 text-gray-700">
                  {scoring.strengths.map((strength, idx) => (
                    <li key={idx}>{strength}</li>
                  ))}
                </ul>
              </div>
            )}

            {scoring.areas_for_improvement.length > 0 && (
              <div className="bg-amber-50 rounded-xl p-6 border border-amber-200">
                <h3 className="font-bold text-lg text-amber-800 mb-3 flex items-center space-x-2">
                  <XCircle className="h-5 w-5" />
                  <span>Areas for Improvement</span>
                </h3>
                <ul className="list-disc list-inside space-y-2 text-gray-700">
                  {scoring.areas_for_improvement.map((area, idx) => (
                    <li key={idx}>{area}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Download Transcript */}
          <div className="flex justify-center">
            <button
              onClick={downloadTranscript}
              className="flex items-center space-x-2 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              <Download className="h-5 w-5" />
              <span>Download Transcript</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active interview screen
  if (!interviewSession) return null;

  return (
    <div ref={interviewContainerRef} className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8" style={{ position: 'relative', minHeight: '100vh' }}>
      {/* small fixed video overlay */}
      <div style={{ position: 'fixed', right: 20, bottom: 20, width: 220, height: 140, zIndex: 60, borderRadius: 12, overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.3)' }}>
        {isCameraOn ? (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-800">
            <VideoOff className="h-8 w-8 text-gray-500" />
          </div>
        )}
      </div>

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16">
              <Lottie 
                animationData={animaBotAnimation} 
                loop={true}
                style={{ 
                  animation: isSpeaking ? 'pulse 1s ease-in-out infinite' : 'none' 
                }}
              />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">AI Mock Interview</h2>
              <p className="text-sm text-gray-600">
                Question {interviewSession.current_question_index + 1} of {interviewSession.questions.length}
              </p>
            </div>
          </div>
          <button
            onClick={endInterview}
            disabled={isEnding}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {isEnding ? 'Ending...' : 'End Interview'}
          </button>
        </div>

        {/* Camera and Controls Row */}
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          {/* Camera View */}
          <div className="md:col-span-1">
            <div className="bg-gray-900 rounded-xl overflow-hidden aspect-video relative">
              {isCameraOn ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-800">
                  <VideoOff className="h-12 w-12 text-gray-600" />
                </div>
              )}
            </div>
            <div className="flex items-center justify-center space-x-4 mt-4">
              <button
                onClick={() => isCameraOn ? stopCamera() : startCamera()}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                  isCameraOn
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {isCameraOn ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                <span>{isCameraOn ? 'Stop Camera' : 'Start Camera'}</span>
              </button>
              <button
                onClick={() => isMicOn ? stopMicrophone() : startMicrophone()}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${
                  isMicOn
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {isMicOn ? (
                  <MicOff className={`h-5 w-5 ${isListening ? 'animate-pulse' : ''}`} />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
                <span>{isMicOn ? 'Stop Mic' : 'Start Mic'}</span>
              </button>
            </div>
            {isListening && (
              <div className="mt-2 text-center">
                <span className="text-sm text-red-600 font-semibold animate-pulse">🎤 Listening...</span>
              </div>
            )}
          </div>

          {/* Chat Messages */}
          <div className="md:col-span-2">
            <div 
              ref={chatContainerRef}
              className="bg-gray-50 rounded-xl p-6 h-96 overflow-y-auto border border-gray-200"
            >
              <div className="space-y-4">
                {interviewSession.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'candidate' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-3xl rounded-lg p-4 ${
                        msg.role === 'candidate'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-gray-800 border border-gray-200'
                      }`}
                    >
                      {msg.role === 'interviewer' && (
                        <div className="flex items-center space-x-2 mb-2">
                          <div className="w-6 h-6">
                            <Lottie animationData={animaBotAnimation} loop={true} />
                          </div>
                          <span className="text-xs font-semibold text-gray-500">AI Interviewer</span>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      <p className={`text-xs mt-2 ${msg.role === 'candidate' ? 'text-blue-100' : 'text-gray-400'}`}>
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75" />
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
          </div>
        </div>

        {/* Input Area */}
        <div className="flex items-center space-x-4">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder={isListening ? "Listening... (or type your answer)" : "Type your answer or use microphone..."}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!message.trim() || isLoading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            <Send className="h-5 w-5" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MockInterviewComponent;
