import React, { useState, useEffect, useRef } from 'react';
import { Clock, CheckCircle, XCircle, Award, AlertCircle, Maximize, Video, Eye, Shield, Send, Lock, Download, ExternalLink, Copy, MessageSquare, Mic, MicOff, VideoOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Exam, ExamQuestion, ExamAnswer, ExamGrading, Certificate } from '../../types';
import MockInterviewComponent from './MockInterviewComponent';

interface ExamComponentProps {
  onExit?: () => void;
}

const ExamComponent: React.FC<ExamComponentProps> = ({ onExit }) => {
  const { learningPlan } = useApp();
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [showInterview, setShowInterview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [results, setResults] = useState<ExamGrading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showProctoringWarning, setShowProctoringWarning] = useState(false);
  const [examStarted, setExamStarted] = useState(false);
  const [faceLivenessActive, setFaceLivenessActive] = useState(false);
  const [webcamStatus, setWebcamStatus] = useState<'active' | 'inactive' | 'simulated'>('simulated');
  const [fullscreenWarningCountdown, setFullscreenWarningCountdown] = useState<number>(10);
  const examContainerRef = useRef<HTMLDivElement>(null);
  const visibilityChangeRef = useRef<number>(0);
  const fullscreenCheckInterval = useRef<NodeJS.Timeout | null>(null);
  const fullscreenWarningTimer = useRef<NodeJS.Timeout | null>(null);
  
  // Camera and microphone monitoring
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [crowdDetected, setCrowdDetected] = useState(false);
  const [noiseDetected, setNoiseDetected] = useState(false);
  const [cameraWarning, setCameraWarning] = useState<string | null>(null);
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const faceDetectionInterval = useRef<NodeJS.Timeout | null>(null);
  const audioMonitoringInterval = useRef<NodeJS.Timeout | null>(null);
  const previousFrameRef = useRef<ImageData | null>(null);

  // Check if all modules are completed
  const allModulesCompleted = learningPlan?.chapters.every(chapter =>
    chapter.modules.every(module => module.completed)
  ) && learningPlan?.chapters.some(chapter => chapter.modules.length > 0);

  // Monitor fullscreen status continuously
  useEffect(() => {
    if (!examStarted || results) return;

    const checkFullscreen = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      
      setIsFullscreen(isCurrentlyFullscreen);
    };

    fullscreenCheckInterval.current = setInterval(checkFullscreen, 500);

    return () => {
      if (fullscreenCheckInterval.current) {
        clearInterval(fullscreenCheckInterval.current);
      }
    };
  }, [examStarted, results]);

  // Proctoring: Detect tab switching and window focus
  useEffect(() => {
    if (!examStarted || results) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        visibilityChangeRef.current += 1;
        setTabSwitchCount(prev => prev + 1);
        setShowProctoringWarning(true);
        
        // Auto-submit if too many tab switches
        if (visibilityChangeRef.current >= 3) {
          alert('Multiple tab switches detected. Exam will be auto-submitted.');
          handleSubmitExam();
        }
      }
    };

    const handleBlur = () => {
      setTabSwitchCount(prev => prev + 1);
      setShowProctoringWarning(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [examStarted, results]);

  // Proctoring: Disable copy, paste, cut, and right-click
  useEffect(() => {
    if (!examStarted || results) return;

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      alert('Copying is disabled during the exam!');
      return false;
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      alert('Pasting is disabled during the exam!');
      return false;
    };

    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault();
      alert('Cutting is disabled during the exam!');
      return false;
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable ESC key
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        alert('ESC key is disabled during the exam! Fullscreen mode must be maintained.');
        return false;
      }

      // Disable F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U (dev tools)
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J')) ||
        (e.ctrlKey && e.key === 'U')
      ) {
        e.preventDefault();
        alert('Developer tools are disabled during the exam!');
        return false;
      }

      // Disable Ctrl+C, Ctrl+V, Ctrl+X
      if (e.ctrlKey && (e.key === 'c' || e.key === 'v' || e.key === 'x')) {
        e.preventDefault();
        alert('Copy/Paste/Cut is disabled during the exam!');
        return false;
      }

      // Disable Alt+Tab, Alt+F4, Windows key, etc.
      if (
        (e.altKey && (e.key === 'Tab' || e.key === 'F4')) ||
        e.key === 'Meta' ||
        e.key === 'OSLeft' ||
        e.key === 'OSRight' ||
        (e.ctrlKey && e.altKey) ||
        (e.ctrlKey && e.key === 'Tab') ||
        (e.ctrlKey && e.shiftKey && e.key === 'Tab')
      ) {
        e.preventDefault();
        e.stopPropagation();
        alert('This key combination is disabled during the exam!');
        return false;
      }

      // Disable function keys (F1-F12)
      if (e.key.startsWith('F') && e.key.length <= 3) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Disable Print Screen
      if (e.key === 'PrintScreen' || (e.ctrlKey && e.shiftKey && e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        alert('Screenshots are disabled during the exam!');
        return false;
      }

      // Disable browser navigation keys
      if (
        (e.ctrlKey && (e.key === 'r' || e.key === 'R')) || // Ctrl+R (refresh)
        (e.ctrlKey && (e.key === 'w' || e.key === 'W')) || // Ctrl+W (close tab)
        (e.ctrlKey && (e.key === 'n' || e.key === 'N')) || // Ctrl+N (new window)
        (e.ctrlKey && (e.key === 't' || e.key === 'T'))    // Ctrl+T (new tab)
      ) {
        e.preventDefault();
        e.stopPropagation();
        alert('Browser navigation is disabled during the exam!');
        return false;
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('cut', handleCut);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [examStarted, results]);

  // Simulate face liveness detection
  useEffect(() => {
    if (!examStarted || results) return;

    // Simulate face liveness check
    setFaceLivenessActive(true);
    setWebcamStatus('simulated');

    const interval = setInterval(() => {
      // Simulate periodic face detection
      setFaceLivenessActive(prev => !prev);
    }, 3000);

    return () => clearInterval(interval);
  }, [examStarted, results]);

  // Fullscreen management
  const enterFullscreen = async () => {
    try {
      const element = examContainerRef.current || document.documentElement;
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else if ((element as any).webkitRequestFullscreen) {
        await (element as any).webkitRequestFullscreen();
      } else if ((element as any).mozRequestFullScreen) {
        await (element as any).mozRequestFullScreen();
      } else if ((element as any).msRequestFullscreen) {
        await (element as any).msRequestFullscreen();
      }
      setIsFullscreen(true);
    } catch (err) {
      console.error('Error entering fullscreen:', err);
      throw new Error('Could not enter fullscreen mode. Please enable it manually.');
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen();
      } else if ((document as any).mozCancelFullScreen) {
        await (document as any).mozCancelFullScreen();
      } else if ((document as any).msExitFullscreen) {
        await (document as any).msExitFullscreen();
      }
      setIsFullscreen(false);
    } catch (err) {
      console.error('Error exiting fullscreen:', err);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      
      setIsFullscreen(isCurrentlyFullscreen);
      
      // If exam is started and fullscreen is exited, show warning with countdown
      if (examStarted && !isCurrentlyFullscreen && !results) {
        setShowProctoringWarning(true);
        setFullscreenWarningCountdown(10);
        
        // Clear any existing timer
        if (fullscreenWarningTimer.current) {
          clearInterval(fullscreenWarningTimer.current);
        }
        
        // Start countdown timer
        fullscreenWarningTimer.current = setInterval(() => {
          setFullscreenWarningCountdown(prev => {
            if (prev <= 1) {
              // Auto-submit if still not in fullscreen
              const stillNotFullscreen = !!(
                document.fullscreenElement ||
                (document as any).webkitFullscreenElement ||
                (document as any).mozFullScreenElement ||
                (document as any).msFullscreenElement
              );
              
              if (!stillNotFullscreen && examStarted && !results) {
                if (fullscreenWarningTimer.current) {
                  clearInterval(fullscreenWarningTimer.current);
                }
                alert('Fullscreen mode was not restored. Exam will be auto-submitted.');
                handleSubmitExam();
                return 0;
              }
              return 10; // Reset if fullscreen was restored
            }
            return prev - 1;
          });
        }, 1000);
      } else if (isCurrentlyFullscreen && fullscreenWarningTimer.current) {
        // Fullscreen restored, clear timer
        clearInterval(fullscreenWarningTimer.current);
        fullscreenWarningTimer.current = null;
        setFullscreenWarningCountdown(10);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      
      // Clean up fullscreen warning timer
      if (fullscreenWarningTimer.current) {
        clearInterval(fullscreenWarningTimer.current);
        fullscreenWarningTimer.current = null;
      }
    };
  }, [examStarted, results]);

  // Timer countdown
  useEffect(() => {
    if (exam && timeRemaining > 0 && !results && examStarted) {
      const timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleSubmitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [exam, timeRemaining, results, examStarted]);

  // Debug: Log showInterview state changes (must be before any early returns)
  useEffect(() => {
    if (showInterview) {
      console.log('showInterview is true, should show MockInterviewComponent');
    }
  }, [showInterview]);

  // Cleanup on unmount (using refs directly to avoid calling functions defined later)
  useEffect(() => {
    return () => {
      // Cleanup on component unmount
      if (faceDetectionInterval.current) {
        clearInterval(faceDetectionInterval.current);
      }
      if (audioMonitoringInterval.current) {
        clearInterval(audioMonitoringInterval.current);
      }
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      if (micStream) {
        micStream.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [cameraStream, micStream]);

  const handleGenerateExam = async () => {
    if (!learningPlan) return;

    setIsGenerating(true);
    setError(null);

    try {
      const generatedExam = await api.generateExam(
        learningPlan,
        learningPlan.resumeText,
        learningPlan.jobDescription
      );
      setExam(generatedExam);
      setTimeRemaining(generatedExam.time_limit_minutes * 60);
    } catch (err: any) {
      setError(err.message || 'Failed to generate exam');
    } finally {
      setIsGenerating(false);
    }
  };

  // Start camera and microphone monitoring
  const startCameraMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480 }, 
        audio: false 
      });
      setCameraStream(stream);
      setWebcamStatus('active');
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(err => {
          console.error('Error playing video:', err);
        });
      }
      
      // Start face detection
      startFaceDetection();
    } catch (error) {
      console.error('Error accessing camera:', error);
      setCameraWarning('Could not access camera. Please grant camera permissions.');
      setWebcamStatus('inactive');
    }
  };

  // Start microphone monitoring
  const startMicrophoneMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: false, 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      setMicStream(stream);
      
      // Start audio analysis
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      microphone.connect(analyser);
      
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      
      startAudioMonitoring();
    } catch (error) {
      console.error('Error accessing microphone:', error);
      setMicWarning('Could not access microphone. Please grant microphone permissions.');
    }
  };

  // Face detection for crowd detection
  const startFaceDetection = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    
    let frameCount = 0;
    let faceCount = 0;
    let violationCount = 0;
    
    faceDetectionInterval.current = setInterval(() => {
      if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) return;
      
      frameCount++;
      
      // Draw current frame to canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const currentFrame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Simple face detection using image analysis
      // This is a simplified approach - in production, use a proper face detection library
      const faceRegions = detectFaceRegions(currentFrame);
      const currentFaceCount = faceRegions.length;
      
      // Compare with previous frame to detect movement/changes
      if (previousFrameRef.current) {
        const movement = detectMovement(previousFrameRef.current, currentFrame);
        
        // If significant movement detected and face count > 1, likely crowd
        if (currentFaceCount > 1 || (movement > 0.3 && currentFaceCount >= 1)) {
          violationCount++;
          if (violationCount >= 3) {
            setCrowdDetected(true);
            setCameraWarning('Multiple people detected in camera! Exam cannot continue.');
            handleSubmitExam();
          }
        } else {
          violationCount = Math.max(0, violationCount - 1);
        }
      }
      
      // If consistently detecting more than 1 face, it's a crowd
      if (currentFaceCount > 1) {
        faceCount++;
        if (faceCount >= 5) {
          setCrowdDetected(true);
          setCameraWarning('Multiple people detected in camera! Exam cannot continue.');
          handleSubmitExam();
        }
      } else {
        faceCount = Math.max(0, faceCount - 1);
        setCrowdDetected(false);
      }
      
      previousFrameRef.current = currentFrame;
    }, 1000); // Check every second
  };

  // Simple face region detection (simplified - uses skin tone detection)
  const detectFaceRegions = (imageData: ImageData): Array<{x: number, y: number, width: number, height: number}> => {
    const regions: Array<{x: number, y: number, width: number, height: number}> = [];
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    // Simple skin tone detection
    const skinPixels: Array<{x: number, y: number}> = [];
    
    for (let y = 0; y < height; y += 10) {
      for (let x = 0; x < width; x += 10) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        
        // Simple skin tone detection (RGB ranges for skin)
        if (r > 95 && g > 40 && b > 20 && 
            Math.max(r, g, b) - Math.min(r, g, b) > 15 &&
            Math.abs(r - g) > 15 && r > g && r > b) {
          skinPixels.push({ x, y });
        }
      }
    }
    
    // Group nearby skin pixels into regions (simplified clustering)
    if (skinPixels.length > 100) {
      // Estimate face count based on pixel clusters
      const clusterCount = Math.ceil(skinPixels.length / 500);
      if (clusterCount > 1) {
        // Multiple potential faces detected
        for (let i = 0; i < Math.min(clusterCount, 3); i++) {
          regions.push({
            x: (i * width) / clusterCount,
            y: height / 3,
            width: width / clusterCount,
            height: height / 2
          });
        }
      } else {
        regions.push({
          x: width / 4,
          y: height / 4,
          width: width / 2,
          height: height / 2
        });
      }
    }
    
    return regions;
  };

  // Detect movement between frames
  const detectMovement = (prevFrame: ImageData, currentFrame: ImageData): number => {
    if (prevFrame.width !== currentFrame.width || prevFrame.height !== currentFrame.height) {
      return 0;
    }
    
    let diff = 0;
    const prevData = prevFrame.data;
    const currData = currentFrame.data;
    
    for (let i = 0; i < prevData.length; i += 4) {
      const rDiff = Math.abs(prevData[i] - currData[i]);
      const gDiff = Math.abs(prevData[i + 1] - currData[i + 1]);
      const bDiff = Math.abs(prevData[i + 2] - currData[i + 2]);
      diff += (rDiff + gDiff + bDiff) / 3;
    }
    
    return diff / (prevData.length / 4) / 255; // Normalize to 0-1
  };

  // Audio monitoring for noise detection
  const startAudioMonitoring = () => {
    if (!analyserRef.current) return;
    
    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    let noiseViolationCount = 0;
    let silenceCount = 0;
    
    audioMonitoringInterval.current = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      
      // Calculate average volume
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i];
      }
      const average = sum / bufferLength;
      
      // Detect multiple frequency peaks (indicating multiple voices)
      let peakCount = 0;
      const threshold = 50;
      for (let i = 0; i < bufferLength; i++) {
        if (dataArray[i] > threshold) {
          peakCount++;
        }
      }
      
      // If average volume is high and multiple peaks, likely multiple voices
      if (average > 60 && peakCount > 5) {
        noiseViolationCount++;
        silenceCount = 0;
        
        if (noiseViolationCount >= 3) {
          setNoiseDetected(true);
          setMicWarning('Multiple voices or excessive noise detected! Exam cannot continue.');
          handleSubmitExam();
        }
      } else if (average < 20) {
        silenceCount++;
        noiseViolationCount = Math.max(0, noiseViolationCount - 1);
      } else {
        noiseViolationCount = Math.max(0, noiseViolationCount - 1);
      }
    }, 1000); // Check every second
  };

  // Stop camera and microphone
  const stopCameraMonitoring = () => {
    if (faceDetectionInterval.current) {
      clearInterval(faceDetectionInterval.current);
      faceDetectionInterval.current = null;
    }
    
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setWebcamStatus('inactive');
    setCrowdDetected(false);
    setCameraWarning(null);
    previousFrameRef.current = null;
  };

  const stopMicrophoneMonitoring = () => {
    if (audioMonitoringInterval.current) {
      clearInterval(audioMonitoringInterval.current);
      audioMonitoringInterval.current = null;
    }
    
    if (micStream) {
      micStream.getTracks().forEach(track => track.stop());
      setMicStream(null);
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    analyserRef.current = null;
    setNoiseDetected(false);
    setMicWarning(null);
  };

  const handleStartExam = async () => {
    if (!exam) return;
    
    try {
      // MUST be in fullscreen to start
      await enterFullscreen();
      
      // Wait a moment and verify fullscreen is active
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      if (!isCurrentlyFullscreen) {
        throw new Error('Fullscreen mode is required to start the exam. Please enable fullscreen and try again.');
      }

      // Start camera and microphone monitoring
      await startCameraMonitoring();
      await startMicrophoneMonitoring();

      setExamStarted(true);
      setShowProctoringWarning(false);
      setFaceLivenessActive(true);
    } catch (err: any) {
      setError(err.message || 'Failed to start exam. Fullscreen is required.');
      alert(err.message || 'Please enable fullscreen mode to start the exam.');
    }
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    if (!examStarted) return;
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const handleSubmitExam = async () => {
    if (!exam || isSubmitting) return;

    // Stop camera and microphone monitoring
    stopCameraMonitoring();
    stopMicrophoneMonitoring();

    // Exit fullscreen
    await exitFullscreen();

    const answerArray: ExamAnswer[] = Object.entries(answers).map(([question_id, answer]) => ({
      question_id,
      answer
    }));

    // Fill in unanswered questions
    exam.questions.forEach(q => {
      if (!answers[q.id]) {
        answerArray.push({
          question_id: q.id,
          answer: ''
        });
      }
    });

    setIsSubmitting(true);
    setError(null);

    try {
      const grading = await api.submitExam(exam.exam_id, answerArray);
      setResults(grading);
      setExamStarted(false);
    } catch (err: any) {
      setError(err.message || 'Failed to submit exam');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'from-green-500 to-emerald-600';
      case 'B': return 'from-blue-500 to-indigo-600';
      case 'C': return 'from-yellow-500 to-amber-600';
      case 'D': return 'from-orange-500 to-red-500';
      default: return 'from-red-500 to-pink-600';
    }
  };

  const isPassing = (percentage: number) => percentage >= 70;

  if (!allModulesCompleted) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8 text-center">
        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="h-8 w-8 text-amber-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Exam Not Available</h2>
        <p className="text-gray-600 mb-4">
          Please complete all modules in your learning path before taking the final exam.
        </p>
      </div>
    );
  }

  if (isGenerating) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8 text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
        <p className="text-xl text-gray-600 font-medium">Generating your final exam from learning content...</p>
        <p className="text-sm text-gray-500 mt-2">Using AI to create questions based on your completed modules</p>
      </div>
    );
  }

  // Show interview if requested (check this first before results)
  if (showInterview) {
    // Ensure learningPlan is available before showing interview
    if (!learningPlan || !learningPlan.jobDescription) {
      return (
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8 text-center">
          <div className="mb-6">
            <AlertCircle className="h-16 w-16 text-amber-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Learning Plan Not Found</h2>
            <p className="text-gray-600 mb-4">
              Please upload your resume and job description first to start the mock interview.
            </p>
            <button
              onClick={() => {
                console.log('Going back from interview');
                setShowInterview(false);
              }}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Go Back
            </button>
          </div>
        </div>
      );
    }
    console.log('Rendering MockInterviewComponent');
    return (
      <MockInterviewComponent onExit={() => {
        console.log('MockInterviewComponent onExit called');
        setShowInterview(false);
      }} />
    );
  }

  if (results) {
    const passed = isPassing(results.percentage);
    
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8">
        <div className="text-center mb-8">
          {/* Pass/Fail Badge */}
          <div className={`inline-flex items-center justify-center w-24 h-24 rounded-full mb-4 ${
            passed 
              ? 'bg-gradient-to-r from-green-500 to-emerald-600 shadow-lg' 
              : 'bg-gradient-to-r from-red-500 to-pink-600 shadow-lg'
          }`}>
            {passed ? (
              <CheckCircle className="h-12 w-12 text-white" />
            ) : (
              <XCircle className="h-12 w-12 text-white" />
            )}
          </div>
          
          <div className={`inline-block px-6 py-2 rounded-full mb-4 font-bold text-lg ${
            passed 
              ? 'bg-green-100 text-green-800 border-2 border-green-500' 
              : 'bg-red-100 text-red-800 border-2 border-red-500'
          }`}>
            {passed ? '✓ PASSED' : '✗ FAILED'}
          </div>

          <h2 className="text-3xl font-bold text-gray-800 mb-2">Exam Results</h2>
          <div className={`text-6xl font-bold bg-gradient-to-r ${getGradeColor(results.grade)} bg-clip-text text-transparent mb-2`}>
            {results.grade}
          </div>
          <p className="text-2xl font-semibold text-gray-700">
            {results.total_score} / {results.max_score} points ({results.percentage}%)
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Passing Score: 70% | Your Score: {results.percentage}%
          </p>
        </div>

        {/* NFT Certificate Section */}
        {passed && results.certificate && (
          <div className="mb-8 bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 rounded-2xl p-8 border-4 border-purple-300 shadow-2xl">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                <Award className="h-10 w-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">🎉 NFT Certificate Issued!</h3>
              <p className="text-gray-600">Your certificate has been minted and stored on IPFS</p>
            </div>

            <div className="bg-white rounded-xl p-6 mb-6 border-2 border-purple-200">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-bold text-gray-700 mb-3 flex items-center space-x-2">
                    <Shield className="h-5 w-5 text-purple-600" />
                    <span>Certificate Details</span>
                  </h4>
                  <div className="space-y-2 text-sm">
                    <p><strong>Certificate ID:</strong> <code className="bg-gray-100 px-2 py-1 rounded">{results.certificate.certificate_id}</code></p>
                    <p><strong>IPFS Hash:</strong> <code className="bg-gray-100 px-2 py-1 rounded text-xs">{results.certificate.ipfs_hash}</code></p>
                    <p><strong>Issued:</strong> {new Date(results.certificate.issued_at).toLocaleDateString()}</p>
                    <p><strong>Grade:</strong> <span className="font-bold text-purple-600">{results.certificate.grade}</span></p>
                  </div>
                </div>
                <div>
                  <h4 className="font-bold text-gray-700 mb-3 flex items-center space-x-2">
                    <ExternalLink className="h-5 w-5 text-purple-600" />
                    <span>Certificate Links</span>
                  </h4>
                  <div className="space-y-3">
                    <a
                      href={results.certificate.image_ipfs_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>View Certificate Image</span>
                    </a>
                    <a
                      href={results.certificate.metadata_ipfs_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>View Metadata (JSON)</span>
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(results.certificate.ipfs_hash);
                        alert('IPFS Hash copied to clipboard!');
                      }}
                      className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                    >
                      <Copy className="h-4 w-4" />
                      <span>Copy IPFS Hash</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded">
              <p className="text-sm text-yellow-800">
                <strong>💡 Your certificate is stored on IPFS (InterPlanetary File System)</strong> - a decentralized storage network. 
                The certificate image and metadata are permanently stored and can be accessed using the IPFS links above.
              </p>
            </div>
          </div>
        )}

        {/* Mock Interview Button for Passed Candidates */}
        {passed && (
          <div className="mb-8 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                  <MessageSquare className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white mb-1">🎯 Ready for Mock Interview?</h3>
                  <p className="text-indigo-50">
                    Practice with our AI interviewer based on your job description
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log('Start Mock Interview button clicked, current showInterview:', showInterview);
                  setShowInterview(true);
                  console.log('Set showInterview to true');
                }}
                className="px-8 py-3 bg-white text-indigo-600 font-bold rounded-xl hover:bg-indigo-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                Start Mock Interview
              </button>
            </div>
          </div>
        )}

        <div className="space-y-6">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200">
            <h3 className="font-bold text-lg text-gray-800 mb-3">Overall Feedback</h3>
            <p className="text-gray-700">{results.overall_feedback}</p>
          </div>

          {results.strengths.length > 0 && (
            <div className="bg-green-50 rounded-xl p-6 border border-green-200">
              <h3 className="font-bold text-lg text-green-800 mb-3 flex items-center space-x-2">
                <CheckCircle className="h-5 w-5" />
                <span>Strengths</span>
              </h3>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                {results.strengths.map((strength, idx) => (
                  <li key={idx}>{strength}</li>
                ))}
              </ul>
            </div>
          )}

          {results.areas_for_improvement.length > 0 && (
            <div className="bg-amber-50 rounded-xl p-6 border border-amber-200">
              <h3 className="font-bold text-lg text-amber-800 mb-3 flex items-center space-x-2">
                <AlertCircle className="h-5 w-5" />
                <span>Areas for Improvement</span>
              </h3>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                {results.areas_for_improvement.map((area, idx) => (
                  <li key={idx}>{area}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-gray-200 pt-6">
            <h3 className="font-bold text-lg text-gray-800 mb-4">Question-by-Question Results</h3>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {results.results.map((result, idx) => {
                const question = exam?.questions.find(q => q.id === result.question_id);
                return (
                  <div
                    key={result.question_id}
                    className={`p-4 rounded-lg border-2 ${
                      result.is_correct
                        ? 'bg-green-50 border-green-200'
                        : 'bg-red-50 border-red-200'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2 flex-1">
                        {result.is_correct ? (
                          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                        )}
                        <span className="font-semibold text-gray-800">
                          Q{idx + 1}: {question?.question}
                        </span>
                      </div>
                      <span className="font-bold text-gray-700 ml-4">
                        {result.score} / {result.max_points} pts
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">{result.feedback}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8 text-center">
        <button
          onClick={handleGenerateExam}
          className="px-8 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
        >
          Generate Exam from Learning Content
        </button>
      </div>
    );
  }

  // Pre-exam instructions screen
  if (!examStarted) {
    return (
      <div ref={examContainerRef} className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8">
        <div className="max-w-3xl mx-auto">
          {/* Exit button - only show before exam starts */}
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
            <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-2">AI-Proctored Final Exam</h2>
            <p className="text-gray-600">Questions generated from your completed learning modules</p>
          </div>

          <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6 mb-6">
            <h3 className="font-bold text-lg text-red-800 mb-3 flex items-center space-x-2">
              <Lock className="h-5 w-5" />
              <span>Proctoring Rules</span>
            </h3>
            <ul className="list-disc list-inside space-y-2 text-red-700">
              <li><strong>Fullscreen mode is REQUIRED</strong> - Exam will not start without it</li>
              <li><strong>Camera access is REQUIRED</strong> - Must be enabled and only you should be visible</li>
              <li><strong>Microphone access is REQUIRED</strong> - Must be enabled and no background noise/voices allowed</li>
              <li><strong>NO CROWD ALLOWED</strong> - If multiple people are detected in camera, exam will be auto-submitted</li>
              <li><strong>NO NOISE ALLOWED</strong> - If multiple voices or excessive noise detected, exam will be auto-submitted</li>
              <li>Tab switching is monitored and will result in warnings</li>
              <li>Copy, Paste, and Cut are disabled</li>
              <li>Right-click is disabled</li>
              <li>Developer tools are disabled</li>
              <li>More than 3 tab switches will auto-submit your exam</li>
              <li>Exiting fullscreen during exam will auto-submit</li>
            </ul>
          </div>

          <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
            <h3 className="font-bold text-lg text-blue-800 mb-3">Exam Details</h3>
            <div className="space-y-2 text-gray-700">
              <p><strong>Total Questions:</strong> {exam.total_questions}</p>
              <p><strong>Total Points:</strong> {exam.total_points}</p>
              <p><strong>Time Limit:</strong> {exam.time_limit_minutes} minutes</p>
              <p><strong>Questions Source:</strong> Generated from your completed learning modules using AI</p>
              <p><strong>Passing Score:</strong> 70%</p>
            </div>
          </div>

          <button
            onClick={handleStartExam}
            className="w-full px-8 py-4 bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 text-white font-bold rounded-xl hover:from-emerald-600 hover:via-green-600 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            Start Exam (Fullscreen Required)
          </button>
        </div>
      </div>
    );
  }

  // Exam in progress - MUST be in fullscreen
  if (!isFullscreen && examStarted) {
    return (
      <div 
        className="fixed inset-0 bg-red-600 z-[99999] flex items-center justify-center"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: '100vw',
          height: '100vh',
          margin: 0,
          padding: 0,
          zIndex: 99999
        }}
      >
        <div className="text-center px-8 max-w-2xl">
          <div className="animate-pulse mb-8">
            <Lock className="h-24 w-24 text-white mx-auto" />
          </div>
          <h1 className="text-5xl font-bold text-white mb-6">⚠️ FULLSCREEN MODE REQUIRED</h1>
          <div className="bg-white/20 backdrop-blur-sm border-4 border-white rounded-2xl p-8 mb-8">
            <p className="text-white text-2xl font-semibold mb-4">You have exited fullscreen mode!</p>
            <p className="text-white text-lg mb-6">
              Fullscreen mode is mandatory for the exam. Please re-enter fullscreen immediately to continue.
            </p>
            <div className="bg-yellow-400 border-4 border-yellow-300 p-6 rounded-xl mb-6">
              <div className="flex items-center justify-center space-x-3 mb-3">
                <Clock className="h-8 w-8 text-yellow-900" />
                <p className="text-yellow-900 text-3xl font-bold">
                  {fullscreenWarningCountdown} seconds remaining
                </p>
              </div>
              <p className="text-yellow-900 text-lg font-bold">
                ⚠️ WARNING: If you do not re-enter fullscreen within {fullscreenWarningCountdown} seconds, your exam will be automatically submitted.
              </p>
            </div>
          </div>
          <button
            onClick={async () => {
              try {
                await enterFullscreen();
                // Wait a moment and check
                setTimeout(() => {
                  const isCurrentlyFullscreen = !!(
                    document.fullscreenElement ||
                    (document as any).webkitFullscreenElement ||
                    (document as any).mozFullScreenElement ||
                    (document as any).msFullscreenElement
                  );
                  if (!isCurrentlyFullscreen) {
                    alert('Could not enter fullscreen. Please allow fullscreen permission and try again.');
                  }
                }, 500);
              } catch (err) {
                alert('Could not enter fullscreen. Please enable it manually using F11 or browser controls.');
              }
            }}
            className="px-12 py-6 bg-white text-red-600 font-bold text-2xl rounded-xl hover:bg-gray-100 transition-all duration-300 shadow-2xl hover:shadow-3xl transform hover:scale-110 mb-6"
          >
            RE-ENTER FULLSCREEN NOW
          </button>
          <p className="text-white text-lg font-semibold">
            Press F11 or use your browser's fullscreen button if the button above doesn't work
          </p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={examContainerRef}
      className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8"
      style={{ minHeight: '100vh' }}
    >
      {/* Camera and Microphone Monitoring */}
      <div className="mb-6 grid md:grid-cols-2 gap-4">
        {/* Camera Feed */}
        <div className="bg-gray-900 rounded-xl overflow-hidden aspect-video relative">
          {cameraStream ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              {crowdDetected && (
                <div className="absolute inset-0 bg-red-600/80 flex items-center justify-center">
                  <div className="text-center text-white p-4">
                    <AlertCircle className="h-12 w-12 mx-auto mb-2" />
                    <p className="font-bold text-lg">Multiple People Detected!</p>
                    <p className="text-sm">Exam will be submitted</p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-800">
              <VideoOff className="h-12 w-12 text-gray-600" />
            </div>
          )}
        </div>

        {/* Microphone Status */}
        <div className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-xl p-4 border-2 border-gray-200">
          <div className="flex items-center space-x-3 mb-3">
            {micStream ? (
              <Mic className="h-6 w-6 text-green-600" />
            ) : (
              <MicOff className="h-6 w-6 text-gray-400" />
            )}
            <span className="font-semibold text-gray-700">
              Microphone: {micStream ? 'Active' : 'Inactive'}
            </span>
          </div>
          {noiseDetected && (
            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-3 rounded">
              <div className="flex items-center space-x-2">
                <AlertCircle className="h-5 w-5" />
                <p className="font-bold text-sm">Multiple voices or excessive noise detected!</p>
              </div>
            </div>
          )}
          {micWarning && (
            <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-3 rounded mt-2">
              <p className="text-sm">{micWarning}</p>
            </div>
          )}
        </div>
      </div>

      {/* Proctoring Status Bar */}
      <div className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border-2 border-blue-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            {/* Webcam/Face Liveness Indicator */}
            <div className="flex items-center space-x-2">
              <div className={`relative ${faceLivenessActive ? 'animate-pulse' : ''}`}>
                <Video className={`h-5 w-5 ${cameraStream && !crowdDetected ? 'text-green-600' : crowdDetected ? 'text-red-600' : 'text-gray-400'}`} />
                {faceLivenessActive && !crowdDetected && (
                  <div className="absolute inset-0 bg-green-500 rounded-full animate-ping opacity-25"></div>
                )}
              </div>
              <span className="text-sm font-medium text-gray-700">
                {crowdDetected ? 'Crowd Detected!' : cameraStream ? 'Camera Active' : 'Camera Inactive'}
              </span>
            </div>

            {/* Microphone Indicator */}
            <div className="flex items-center space-x-2">
              {micStream ? (
                <Mic className={`h-5 w-5 ${noiseDetected ? 'text-red-600' : 'text-green-600'}`} />
              ) : (
                <MicOff className="h-5 w-5 text-gray-400" />
              )}
              <span className="text-sm font-medium text-gray-700">
                {noiseDetected ? 'Noise Detected!' : micStream ? 'Mic Active' : 'Mic Inactive'}
              </span>
            </div>

            {/* Tab Switch Detection */}
            <div className="flex items-center space-x-2">
              <Eye className={`h-5 w-5 ${tabSwitchCount === 0 ? 'text-green-600' : 'text-red-600'}`} />
              <span className="text-sm font-medium text-gray-700">
                Tab Switches: {tabSwitchCount}
              </span>
            </div>

            {/* Fullscreen Status */}
            <div className="flex items-center space-x-2">
              <Maximize className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-green-700">Fullscreen Active</span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Shield className="h-5 w-5 text-green-600" />
            <span className="text-sm font-bold text-green-700">Proctoring Active</span>
          </div>
        </div>
      </div>

      {/* Camera Warning */}
      {cameraWarning && (
        <div className="mb-6 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded animate-pulse">
          <div className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5" />
            <p className="font-bold">{cameraWarning}</p>
          </div>
        </div>
      )}

      {/* Microphone Warning */}
      {micWarning && !noiseDetected && (
        <div className="mb-6 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded">
          <div className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5" />
            <p className="font-bold">{micWarning}</p>
          </div>
        </div>
      )}

      {showProctoringWarning && (
        <div className="mb-6 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded animate-pulse">
          <div className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5" />
            <p className="font-bold">
              Warning: Tab switch detected! ({tabSwitchCount} time{tabSwitchCount > 1 ? 's' : ''})
              {tabSwitchCount >= 2 && ' - One more switch will auto-submit your exam!'}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-r">
          <p className="font-medium">{error}</p>
        </div>
      )}

      {/* Exam Header */}
      <div className="mb-6 pb-6 border-b border-gray-200 sticky top-0 bg-white/95 backdrop-blur-sm z-10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-1">{exam.title}</h2>
            <p className="text-gray-600">
              {exam.total_questions} questions • {exam.total_points} total points
            </p>
          </div>
          <div className={`flex items-center space-x-2 px-4 py-2 rounded-lg ${
            timeRemaining < 300 ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
          }`}>
            <Clock className="h-5 w-5" />
            <span className="font-bold text-lg">{formatTime(timeRemaining)}</span>
          </div>
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-6 mb-8 max-h-[calc(100vh-400px)] overflow-y-auto pr-2">
        {exam.questions.map((question, idx) => (
          <div
            key={question.id}
            className="bg-gradient-to-br from-gray-50 to-blue-50/30 rounded-xl p-6 border border-gray-200"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-2">
                  <span className="font-bold text-blue-600 text-lg">Q{idx + 1}</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    question.difficulty === 'easy' ? 'bg-green-100 text-green-800' :
                    question.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {question.difficulty}
                  </span>
                  <span className="text-sm text-gray-500">{question.points} points</span>
                </div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">{question.question}</h3>
              </div>
            </div>

            {question.type === 'multiple_choice' && question.options ? (
              <div className="space-y-2">
                {question.options.map((option, optIdx) => (
                  <label
                    key={optIdx}
                    className={`flex items-center space-x-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                      answers[question.id] === option
                        ? 'bg-blue-100 border-blue-500'
                        : 'bg-white border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      value={option}
                      checked={answers[question.id] === option}
                      onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                      className="w-4 h-4 text-blue-600"
                    />
                    <span className="text-gray-700">{option}</span>
                  </label>
                ))}
              </div>
            ) : question.type === 'coding' ? (
              <div>
                <textarea
                  value={answers[question.id] || ''}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  placeholder="Write your code solution here..."
                  className="w-full p-4 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none font-mono text-sm"
                  rows={10}
                  onPaste={(e) => {
                    e.preventDefault();
                    alert('Pasting is disabled during the exam!');
                  }}
                  onCopy={(e) => {
                    e.preventDefault();
                    alert('Copying is disabled during the exam!');
                  }}
                />
                <p className="text-xs text-gray-500 mt-2">Coding task - Write your solution in the text area above</p>
              </div>
            ) : (
              <textarea
                value={answers[question.id] || ''}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="Type your answer here..."
                className="w-full p-4 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                rows={question.type === 'essay' ? 6 : 3}
                onPaste={(e) => {
                  e.preventDefault();
                  alert('Pasting is disabled during the exam!');
                }}
                onCopy={(e) => {
                  e.preventDefault();
                  alert('Copying is disabled during the exam!');
                }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Submit Button */}
      <div className="flex items-center justify-between pt-6 border-t border-gray-200 sticky bottom-0 bg-white/95 backdrop-blur-sm">
        <div className="text-sm text-gray-600">
          {Object.keys(answers).length} of {exam.total_questions} questions answered
        </div>
        <button
          onClick={handleSubmitExam}
          disabled={isSubmitting}
          className="group flex items-center space-x-2 px-8 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send className="h-5 w-5" />
          <span>{isSubmitting ? 'Submitting...' : 'Submit Exam'}</span>
        </button>
      </div>
    </div>
  );
};

export default ExamComponent;
