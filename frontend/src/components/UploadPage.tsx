import React, { useState } from 'react';
import { Upload, FileText, Briefcase, Calendar, ArrowRight, CheckCircle, Sparkles, Target, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { ExperienceLevel } from '../types';

const UploadPage: React.FC = () => {
  const { 
    setCurrentStep, 
    setLearningPlan, 
    experienceLevel, 
    setExperienceLevel, 
    setInterviewDate, 
    setSelectedModule,
    error,
    setError,
    isLoading: isAnalyzing,
    setIsLoading: setIsAnalyzing
  } = useApp();
  
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jdFile, setJdFile] = useState<File | null>(null);
  const [interviewDaysInput, setInterviewDaysInput] = useState<number>(7); // Default to 7 days
  const [dragActive, setDragActive] = useState<{ resume: boolean; jd: boolean }>({ resume: false, jd: false });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'resume' | 'jd') => {
    const file = e.target.files?.[0];
    if (file) {
      if (type === 'resume') {
        setResumeFile(file);
      } else {
        setJdFile(file);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent, type: 'resume' | 'jd') => {
    e.preventDefault();
    setDragActive(prev => ({ ...prev, [type]: true }));
  };

  const handleDragLeave = (e: React.DragEvent, type: 'resume' | 'jd') => {
    e.preventDefault();
    setDragActive(prev => ({ ...prev, [type]: false }));
  };

  const handleDrop = (e: React.DragEvent, type: 'resume' | 'jd') => {
    e.preventDefault();
    setDragActive(prev => ({ ...prev, [type]: false }));
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (type === 'resume') {
        setResumeFile(file);
      } else {
        setJdFile(file);
      }
    }
  };

  const handleAnalyze = async () => {
    if (!resumeFile || !jdFile) {
      setError('Please upload both resume and job description');
      return;
    }

    // Voice feedback
    if ('speechSynthesis' in window) {
      const utterance = new window.SpeechSynthesisUtterance('Analyzing your resume and job description. Please wait.');
      window.speechSynthesis.speak(utterance);
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      console.log('Reading job description file...');
      const jdText = await jdFile.text();
      
      if (!jdText.trim()) {
        throw new Error('The job description file appears to be empty');
      }
      
      console.log('Uploading files to server...');
      // Calculate interview date from today + interviewDaysInput
      let interviewDateStr = '';
      if (interviewDaysInput > 0) {
        const today = new Date();
        today.setDate(today.getDate() + interviewDaysInput);
        interviewDateStr = today.toISOString().split('T')[0];
      }
      const learningPlan = await api.uploadFiles(
        resumeFile,
        jdText,
        experienceLevel,
        interviewDateStr
      );

      console.log('Received learning plan:', learningPlan);
      console.log('Threshold Score:', learningPlan?.thresholdScore);
      console.log('All score fields:', {
        thresholdScore: learningPlan?.thresholdScore,
        skillScore: learningPlan?.skillScore,
        experienceScore: learningPlan?.experienceScore,
        responsibilityScore: learningPlan?.responsibilityScore,
        domainScore: learningPlan?.domainScore,
        softSkillScore: learningPlan?.softSkillScore
      });
      
      // Validate the learning plan structure
      if (!learningPlan || !Array.isArray(learningPlan.chapters)) {
        throw new Error('Invalid response format from server');
      }

      setLearningPlan(learningPlan);

      // Automatically select the first module from the first chapter if available
      if (learningPlan.chapters.length > 0 && learningPlan.chapters[0].modules.length > 0) {
        setSelectedModule(learningPlan.chapters[0].modules[0]);
      }

      if (interviewDateStr) {
        setInterviewDate(new Date(interviewDateStr));
      }

      console.log('Navigating to dashboard...');
      setCurrentStep('dashboard');
    } catch (error) {
      console.error('Error analyzing files:', error);
      
      let errorMessage = 'Failed to analyze files. Please try again.';
      if (error instanceof Error) {
        errorMessage = error.message || errorMessage;
      }
      
      setError(errorMessage);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const experienceLevels: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];

  const getTodayDate = () => {
    const today = new Date();
    today.setDate(today.getDate() + 1);
    return today.toISOString().split('T')[0];
  };

  const analysisSteps = [
    { text: 'Extracting skills from resume', icon: FileText },
    { text: 'Analyzing job requirements', icon: Target },
    { text: 'Identifying skill gaps', icon: Sparkles },
    { text: 'Creating personalized learning path', icon: Users },
    { text: 'Generating interview questions', icon: CheckCircle }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-indigo-600/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/20 to-pink-600/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-cyan-400/10 to-blue-600/10 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>

      <div className="container mx-auto px-4 py-8 relative z-10">
        {/* Main Upload Card */}
        <div className="max-w-5xl mx-auto animate-fade-in-up delay-200">
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden hover:shadow-3xl transition-all duration-500">
            <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-8 py-8 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/90 to-purple-600/90"></div>
              <div className="relative z-10">
                <div className="flex items-center space-x-3 mb-4">
                  <Sparkles className="h-8 w-8 text-yellow-300 animate-pulse" />
                  <h2 className="text-3xl font-bold text-white">Get Started</h2>
                </div>
                <p className="text-blue-100 text-lg leading-relaxed">
                  Upload your documents and let our AI analyze them to create your personalized preparation roadmap
                </p>
              </div>
            </div>

            <div className="p-10">
              <div className="grid md:grid-cols-2 gap-10 mb-10">
                {/* Resume Upload */}
                <div className="space-y-6 group">
                  <label className="block text-xl font-bold text-gray-800 flex items-center space-x-2">
                    <FileText className="h-6 w-6 text-blue-600" />
                    <span>Upload Resume</span>
                  </label>
                  <div className="relative">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => handleFileUpload(e, 'resume')}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div 
                      className={`border-3 border-dashed rounded-2xl p-10 text-center transition-all duration-300 transform hover:scale-[1.02] ${
                        resumeFile 
                          ? 'border-emerald-400 bg-gradient-to-br from-emerald-50 to-green-50 shadow-lg' 
                          : dragActive.resume
                          ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50 scale-[1.02]'
                          : 'border-gray-300 hover:border-blue-400 bg-gradient-to-br from-gray-50 to-blue-50 hover:shadow-lg'
                      }`}
                      onDragOver={(e) => handleDragOver(e, 'resume')}
                      onDragLeave={(e) => handleDragLeave(e, 'resume')}
                      onDrop={(e) => handleDrop(e, 'resume')}
                    >
                      {resumeFile ? (
                        <div className="animate-fade-in">
                          <div className="flex items-center justify-center space-x-4 mb-4">
                            <div className="relative">
                              <CheckCircle className="h-12 w-12 text-emerald-500" />
                              <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-25"></div>
                            </div>
                          </div>
                          <p className="font-bold text-emerald-700 text-lg">{resumeFile.name}</p>
                          <p className="text-emerald-600 mt-2">✓ Ready for AI analysis</p>
                        </div>
                      ) : (
                        <div className="animate-fade-in">
                          <div className="relative mb-6">
                            <Upload className="h-16 w-16 text-gray-400 mx-auto group-hover:text-blue-500 transition-colors duration-300" />
                            <div className="absolute inset-0 bg-blue-500 rounded-full opacity-0 group-hover:opacity-20 animate-pulse"></div>
                          </div>
                          <p className="text-gray-700 font-semibold text-lg mb-2">Drop your resume here or click to browse</p>
                          <p className="text-gray-500">PDF, DOC, DOCX up to 10MB</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Job Description Upload */}
                <div className="space-y-6 group">
                  <label className="block text-xl font-bold text-gray-800 flex items-center space-x-2">
                    <Target className="h-6 w-6 text-indigo-600" />
                    <span>Upload Job Description</span>
                  </label>
                  <div className="relative">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={(e) => handleFileUpload(e, 'jd')}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div 
                      className={`border-3 border-dashed rounded-2xl p-10 text-center transition-all duration-300 transform hover:scale-[1.02] ${
                        jdFile 
                          ? 'border-emerald-400 bg-gradient-to-br from-emerald-50 to-green-50 shadow-lg' 
                          : dragActive.jd
                          ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 to-purple-50 scale-[1.02]'
                          : 'border-gray-300 hover:border-indigo-400 bg-gradient-to-br from-gray-50 to-indigo-50 hover:shadow-lg'
                      }`}
                      onDragOver={(e) => handleDragOver(e, 'jd')}
                      onDragLeave={(e) => handleDragLeave(e, 'jd')}
                      onDrop={(e) => handleDrop(e, 'jd')}
                    >
                      {jdFile ? (
                        <div className="animate-fade-in">
                          <div className="flex items-center justify-center space-x-4 mb-4">
                            <div className="relative">
                              <CheckCircle className="h-12 w-12 text-emerald-500" />
                              <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-25"></div>
                            </div>
                          </div>
                          <p className="font-bold text-emerald-700 text-lg">{jdFile.name}</p>
                          <p className="text-emerald-600 mt-2">✓ Ready for AI analysis</p>
                        </div>
                      ) : (
                        <div className="animate-fade-in">
                          <div className="relative mb-6">
                            <FileText className="h-16 w-16 text-gray-400 mx-auto group-hover:text-indigo-500 transition-colors duration-300" />
                            <div className="absolute inset-0 bg-indigo-500 rounded-full opacity-0 group-hover:opacity-20 animate-pulse"></div>
                          </div>
                          <p className="text-gray-700 font-semibold text-lg mb-2">Drop job description here or click to browse</p>
                          <p className="text-gray-500">PDF, DOC, DOCX, TXT up to 5MB</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Experience Level and Interview Date */}
              <div className="grid md:grid-cols-2 gap-10 mb-10">
                <div className="space-y-6">
                  <label className="block text-xl font-bold text-gray-800 flex items-center space-x-2">
                    <Users className="h-6 w-6 text-purple-600" />
                    <span>Experience Level</span>
                  </label>
                  <div className="relative">
                    <select
                      value={experienceLevel}
                      onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                      className="w-full px-6 py-4 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-purple-500/20 focus:border-purple-500 text-gray-700 bg-white/80 backdrop-blur-sm text-lg font-medium transition-all duration-300 hover:border-purple-300 appearance-none cursor-pointer"
                    >
                      {experienceLevels.map(level => (
                        <option key={level} value={level}>{level}</option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 transform -translate-y-1/2 pointer-events-none">
                      <div className="w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-gray-400"></div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <label className="block text-xl font-bold text-gray-800 flex items-center space-x-2">
                    <Calendar className="h-6 w-6 text-orange-600" />
                    <span>Interview In (Days)</span>
                  </label>
                  <div className="relative flex flex-col items-center">
                    <input
                      type="range"
                      min={1}
                      max={60}
                      value={interviewDaysInput}
                      onChange={e => setInterviewDaysInput(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                    />
                    <div className="mt-2 text-lg font-medium text-orange-700">
                      {interviewDaysInput === 1 ? 'Tomorrow' : `In ${interviewDaysInput} days`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Analyze Button */}
              <div className="text-center mb-8">
                <button
                  onClick={handleAnalyze}
                  disabled={!resumeFile || !jdFile || isAnalyzing}
                  className={`group relative inline-flex items-center space-x-4 px-12 py-5 rounded-2xl font-bold text-xl transition-all duration-300 transform ${
                    !resumeFile || !jdFile || isAnalyzing
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 hover:scale-105 shadow-xl hover:shadow-2xl active:scale-95'
                  }`}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-2xl blur-lg opacity-0 group-hover:opacity-50 transition-opacity duration-300"></div>
                  <div className="relative flex items-center space-x-4">
                    {isAnalyzing ? (
                      <>
                        <div className="animate-spin rounded-full h-8 w-8 border-b-3 border-white"></div>
                        <span>Analyzing Documents...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-8 w-8 group-hover:animate-pulse" />
                        <span>Generate AI Learning Plan</span>
                        <ArrowRight className="h-8 w-8 group-hover:translate-x-1 transition-transform duration-300" />
                      </>
                    )}
                  </div>
                </button>
              </div>

              {/* Analysis Progress */}
              {isAnalyzing && (
                <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-2xl p-8 border border-blue-200 animate-fade-in">
                  <h3 className="font-bold text-blue-900 text-xl mb-6 flex items-center space-x-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                    <span>AI Analysis in Progress...</span>
                  </h3>
                  <div className="space-y-4">
                    {analysisSteps.map((step, index) => {
                      const Icon = step.icon;
                      return (
                        <div 
                          key={index} 
                          className="flex items-center space-x-4 animate-fade-in-up"
                          style={{ animationDelay: `${index * 200}ms` }}
                        >
                          <div className="relative">
                            <Icon className="h-6 w-6 text-blue-600" />
                            <div className="absolute inset-0 bg-blue-600 rounded-full animate-ping opacity-25"></div>
                          </div>
                          <span className="text-blue-800 font-medium">{step.text}</span>
                          <div className="flex-1 h-2 bg-blue-200 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse"></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-r animate-fade-in">
              <div className="flex items-start">
                <svg className="w-5 h-5 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="font-medium">Error processing your request</p>
                  <p className="text-sm mt-1">{error}</p>
                  <button 
                    onClick={() => setError(null)}
                    className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium flex items-center"
                  >
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UploadPage;