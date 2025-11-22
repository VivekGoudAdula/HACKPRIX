import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import ProgressHeader from './dashboard/ProgressHeader';
import LearningNavigator from './dashboard/LearningNavigator';
import ContentViewer from './dashboard/ContentViewer';
import DraggableResourcesSidebar from './dashboard/DraggableResourcesSidebar';
import ExamComponent from './dashboard/ExamComponent';
import { GraduationCap } from 'lucide-react';

const Dashboard: React.FC = () => {
  const { learningPlan, isLoading, error, setCurrentStep } = useApp();
  const [showExam, setShowExam] = useState(false);
  
  // Check if all modules are completed
  const allModulesCompleted = learningPlan?.chapters.every(chapter =>
    chapter.modules.every(module => module.completed)
  ) && learningPlan?.chapters.some(chapter => chapter.modules.length > 0);
  
  // Debug logs
  console.log('Dashboard rendering with learningPlan:', learningPlan);
  console.log('isLoading:', isLoading);
  console.log('error:', error);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-indigo-600/20 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/20 to-pink-600/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>
        
        <div className="text-center relative z-10">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-6"></div>
          <p className="text-xl text-gray-600 font-medium">Loading your personalized learning plan...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center relative overflow-hidden">
        <div className="text-center relative z-10 p-6 bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg max-w-2xl">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Oops! Something went wrong</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!learningPlan) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center relative overflow-hidden">
        <div className="text-center relative z-10 p-6 bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg max-w-2xl">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">No Learning Plan Found</h2>
          <p className="text-gray-600 mb-6">Please upload your resume and job description to generate a personalized learning plan.</p>
          <button
            onClick={() => setCurrentStep('upload')}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors duration-200"
          >
            Go to Upload
          </button>
        </div>
      </div>
    );
  }

  // If exam is active, show only exam component (no dashboard UI)
  if (showExam) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 relative overflow-hidden">
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/10 to-indigo-600/10 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/10 to-pink-600/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>

        {/* Exam Only - No Dashboard Components */}
        <div className="container mx-auto px-4 py-8 relative z-10">
          <ExamComponent onExit={() => setShowExam(false)} key="exam-component" />
        </div>
      </div>
    );
  }

  // Normal Dashboard View
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/10 to-indigo-600/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/10 to-pink-600/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-cyan-400/5 to-blue-600/5 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>

      {/* Progress Header */}
      <ProgressHeader />

      {/* Main Dashboard */}
      <div className="container mx-auto px-4 py-8 relative z-10">
        {/* Exam Completion Banner */}
        {allModulesCompleted && (
          <div className="mb-6 bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 rounded-2xl p-6 shadow-xl animate-fade-in-up">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                  <GraduationCap className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white mb-1">🎉 All Modules Completed!</h3>
                  <p className="text-emerald-50">
                    You're ready to take the AI-proctored final exam and get certified.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowExam(true)}
                className="px-8 py-3 bg-white text-emerald-600 font-bold rounded-xl hover:bg-emerald-50 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                Take Final Exam
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
          {/* Learning Navigator - Left Column */}
          <div className="lg:col-span-3 animate-fade-in-left">
            <LearningNavigator />
          </div>

          {/* Content Viewer - Middle Column */}
          <div className="lg:col-span-9 animate-fade-in-right">
            <ContentViewer />
          </div>
        </div>
      </div>

      {/* Draggable Resources Sidebar */}
      <DraggableResourcesSidebar />
    </div>
  );
};

export default Dashboard;