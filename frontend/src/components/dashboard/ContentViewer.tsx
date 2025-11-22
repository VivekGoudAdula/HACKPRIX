import React, { useState } from 'react';
import { Play, CheckCircle, BookOpen, Code, Lightbulb, Clock, Sparkles, Award, Target, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import Confetti from 'react-confetti';
import { createPortal } from 'react-dom';
import AIAvatarAssistant from '../AIAvatarAssistant';

const ContentViewer: React.FC = () => {
  const { selectedModule, learningPlan, markModuleComplete } = useApp();
  const [showConfetti, setShowConfetti] = useState(false);
  
  console.log('ContentViewer - selectedModule:', selectedModule);
  console.log('ContentViewer - learningPlan:', learningPlan);

  if (!selectedModule) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-10 text-center animate-fade-in-right">
        <div className="relative mb-8">
          <div className="bg-gradient-to-r from-blue-100 to-indigo-100 rounded-full p-6 w-fit mx-auto relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 animate-pulse"></div>
            <BookOpen className="h-16 w-16 text-blue-600 relative z-10" />
          </div>
          <div className="absolute -top-2 -right-2 animate-bounce">
            <Sparkles className="h-8 w-8 text-yellow-500" />
          </div>
        </div>
        
        <h3 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-6">
          Welcome to Your Learning Journey
        </h3>
        <p className="text-gray-600 text-lg max-w-2xl mx-auto mb-8 leading-relaxed">
          Select a module from the learning navigator to begin your personalized preparation. 
          Each module is crafted specifically for your interview success with AI-powered insights.
        </p>
        
        <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-2xl p-8 border border-blue-200/50 max-w-2xl mx-auto">
          <div className="flex items-center space-x-3 mb-6">
            <Target className="h-6 w-6 text-blue-600" />
            <h4 className="font-bold text-blue-900 text-xl">What You'll Get:</h4>
          </div>
          <ul className="space-y-4 text-left">
            {[
              { icon: CheckCircle, text: 'Detailed explanations tailored to your experience level' },
              { icon: Code, text: 'Practical code examples and hands-on exercises' },
              { icon: Lightbulb, text: 'Personalized tips based on your resume analysis' },
              { icon: Award, text: 'Interview-focused insights and proven strategies' }
            ].map((item, index) => (
              <li 
                key={index} 
                className="flex items-center space-x-4 group animate-fade-in-up"
                style={{ animationDelay: `${index * 200}ms` }}
              >
                <div className="p-2 bg-gradient-to-r from-emerald-100 to-green-100 rounded-lg group-hover:scale-110 transition-transform duration-300">
                  <item.icon className="h-5 w-5 text-emerald-600" />
                </div>
                <span className="text-gray-700 font-medium group-hover:text-gray-900 transition-colors duration-300">
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex items-center justify-center space-x-2 text-blue-600 animate-pulse">
          <ArrowRight className="h-5 w-5" />
          <span className="font-medium">Choose a module to start learning</span>
        </div>
      </div>
    );
  }

  const handleMarkComplete = () => {
    const chapter = learningPlan?.chapters.find(ch => 
      ch.modules.some(mod => mod.id === selectedModule.id)
    );
    if (chapter) {
      markModuleComplete(chapter.id, selectedModule.id);
      // Voice feedback
      if ('speechSynthesis' in window) {
        const utterance = new window.SpeechSynthesisUtterance('Module completed successfully');
        window.speechSynthesis.speak(utterance);
      }
      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'smooth' });
      // Confetti popup and dialog
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return 'text-emerald-700 bg-gradient-to-r from-emerald-100 to-green-100 border-emerald-200';
      case 'Intermediate': return 'text-amber-700 bg-gradient-to-r from-amber-100 to-yellow-100 border-amber-200';
      case 'Advanced': return 'text-red-700 bg-gradient-to-r from-red-100 to-pink-100 border-red-200';
      default: return 'text-gray-700 bg-gradient-to-r from-gray-100 to-slate-100 border-gray-200';
    }
  };

  // Compose the learning content for the avatar to read
  const learningText = [
    selectedModule.content.summary,
    ...selectedModule.content.keyConcepts.map(kc => typeof kc === 'string' ? kc : `${kc.title}: ${kc.explanation}`),
    ...selectedModule.content.personalizedTips
  ].join('. ');

  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 overflow-hidden animate-fade-in-right relative">
      {showConfetti && typeof window !== 'undefined' && createPortal(
        <>
          <div className="fixed inset-0 z-[9999] pointer-events-none">
            <Confetti 
              width={window.innerWidth} 
              height={window.innerHeight} 
              numberOfPieces={800} 
              recycle={false} 
              gravity={0.6}
              wind={0.01}
              initialVelocityY={20}
            />
          </div>
          <div className="fixed inset-0 z-[10000] flex items-center justify-center pointer-events-none">
            <div className="bg-white shadow-2xl rounded-2xl px-8 py-6 border-4 border-emerald-400 text-2xl font-bold text-emerald-700 animate-fade-in-up" style={{ minWidth: 280 }}>
              MODULE COMPLETED
            </div>
          </div>
        </>,
        document.body
      )}
      {/* Module Header */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 p-4 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/90 to-purple-600/90"></div>
        <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-10 translate-x-10"></div>
        <div className="absolute bottom-0 left-0 w-16 h-16 bg-white/10 rounded-full translate-y-8 -translate-x-8"></div>
        <div className="relative z-10">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h2 className="text-xl font-bold mb-2 leading-tight">{selectedModule.title}</h2>
              <div className="flex items-center space-x-4 text-blue-100">
                <div className="flex items-center space-x-2">
                  <Clock className="h-5 w-5" />
                  <span className="font-medium text-sm">{selectedModule.duration}</span>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border-2 ${getDifficultyColor(selectedModule.difficulty)} text-blue-900 bg-white/90 backdrop-blur-sm shadow-lg`}>
                  {selectedModule.difficulty}
                </span>
              </div>
            </div>
            {selectedModule.completed && (
              <div className="relative">
                <CheckCircle className="h-8 w-8 text-emerald-300" />
                <div className="absolute inset-0 bg-emerald-300 rounded-full animate-ping opacity-25"></div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Module Content */}
      <div className="p-4 space-y-6">
        {/* Summary */}
        <section className="animate-fade-in-up">
          <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
            <div className="p-1 bg-gradient-to-r from-blue-100 to-indigo-100 rounded-lg mr-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
            </div>
            Overview
          </h3>
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 border border-blue-200/50">
            <p className="text-gray-700 leading-relaxed text-base">{selectedModule.content.summary}</p>
          </div>
        </section>

        {/* Key Concepts */}
        <section className="animate-fade-in-up delay-200">
          <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
            <div className="p-1 bg-gradient-to-r from-yellow-100 to-orange-100 rounded-lg mr-2">
              <Lightbulb className="h-5 w-5 text-yellow-600" />
            </div>
            Key Concepts
          </h3>
          <div className="grid gap-2">
            {selectedModule.content.keyConcepts.map((concept, index) => (
              <div 
                key={index} 
                className="group flex flex-col p-3 bg-gradient-to-r from-gray-50 to-blue-50 rounded-lg border border-gray-200/50 hover:shadow-md hover:border-blue-300/50 transition-all duration-300 transform hover:scale-[1.01]"
              >
                <div className="flex items-center mb-1">
                  <div className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-full p-1 flex-shrink-0 mr-2">
                    <span className="text-xs font-bold w-5 h-5 flex items-center justify-center">
                      {index + 1}
                    </span>
                  </div>
                  {typeof concept === 'string' ? (
                    <span className="text-gray-700 font-medium leading-relaxed group-hover:text-gray-900 transition-colors duration-300 text-sm">
                      {concept}
                    </span>
                  ) : (
                    <span className="text-gray-900 font-semibold leading-relaxed group-hover:text-blue-900 transition-colors duration-300 text-sm">
                      {concept.title}:
                    </span>
                  )}
                </div>
                {typeof concept === 'object' && concept.explanation && (
                  <span className="text-gray-600 text-xs ml-8">
                    {concept.explanation}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Code Examples */}
        {selectedModule.content.codeExamples.length > 0 && (
          <section className="animate-fade-in-up delay-400">
            <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
              <div className="p-1 bg-gradient-to-r from-green-100 to-emerald-100 rounded-lg mr-2">
                <Code className="h-5 w-5 text-green-600" />
              </div>
              Code Examples
            </h3>
            <div className="space-y-4">
              {selectedModule.content.codeExamples.map((example, index) => (
                <div key={index} className="border border-gray-200/50 rounded-lg overflow-hidden shadow hover:shadow-md transition-all duration-300 group">
                  <div className="bg-gradient-to-r from-gray-800 to-gray-900 text-white p-3 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-20 h-20 bg-white/5 rounded-full -translate-y-8 translate-x-8"></div>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent uppercase tracking-wider">
                          {example.language}
                        </span>
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-red-500 rounded-full group-hover:animate-pulse"></div>
                          <div className="w-2 h-2 bg-yellow-500 rounded-full group-hover:animate-pulse delay-100"></div>
                          <div className="w-2 h-2 bg-green-500 rounded-full group-hover:animate-pulse delay-200"></div>
                        </div>
                      </div>
                      <pre className="text-xs overflow-x-auto bg-gray-900/50 rounded p-2 border border-gray-700/50">
                        <code className="text-gray-100">{example.code}</code>
                      </pre>
                    </div>
                  </div>
                  <div className="p-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-t border-blue-200/50">
                    <div className="flex items-start space-x-2">
                      <div className="p-1 bg-gradient-to-r from-blue-500 to-indigo-500 rounded flex-shrink-0">
                        <Lightbulb className="h-3 w-3 text-white" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-blue-900 mb-1">Explanation:</p>
                        <p className="text-blue-800 leading-relaxed text-xs">{example.explanation}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Personalized Tips */}
        <section className="animate-fade-in-up delay-600">
          <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
            <div className="p-1 bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg mr-2">
              <Sparkles className="h-5 w-5 text-purple-600" />
            </div>
            AI-Powered Personalized Tips
          </h3>
          <div className="bg-gradient-to-br from-purple-50 via-pink-50 to-indigo-50 rounded-lg p-3 border border-purple-200/50 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-12 h-12 bg-purple-200/30 rounded-full -translate-y-6 translate-x-6"></div>
            <div className="absolute bottom-0 left-0 w-16 h-16 bg-pink-200/30 rounded-full translate-y-8 -translate-x-8"></div>
            <div className="relative z-10 space-y-2">
              {selectedModule.content.personalizedTips.map((tip, index) => (
                <div 
                  key={index} 
                  className="flex items-start space-x-2 group animate-fade-in-up"
                  style={{ animationDelay: `${index * 150}ms` }}
                >
                  <div className="bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-full p-1 flex-shrink-0 mt-1 group-hover:scale-110 transition-transform duration-300">
                    <span className="text-xs">💡</span>
                  </div>
                  <span className="text-gray-700 font-medium leading-relaxed group-hover:text-gray-900 transition-colors duration-300 text-xs">
                    {tip}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Complete Module Button */}
        <div className="pt-6 border-t border-gray-200/50 animate-fade-in-up delay-800">
          {!selectedModule.completed ? (
            <button
              onClick={handleMarkComplete}
              className="group w-full bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 text-white py-2 px-4 rounded-xl font-bold text-base hover:from-emerald-600 hover:via-green-600 hover:to-emerald-700 transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-105 active:scale-95 relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-green-600 rounded-xl blur-lg opacity-0 group-hover:opacity-50 transition-opacity duration-300"></div>
              <div className="relative flex items-center space-x-2">
                <CheckCircle className="h-5 w-5 group-hover:animate-pulse" />
                <span>Mark as Complete</span>
                <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-300" />
              </div>
            </button>
          ) : (
            <div className="flex items-center justify-center space-x-2 text-emerald-600 bg-gradient-to-r from-emerald-50 to-green-50 py-2 px-4 rounded-xl border-2 border-emerald-200 relative overflow-hidden">
              <div className="absolute inset-0 bg-emerald-100 animate-pulse opacity-50"></div>
              <div className="relative flex items-center space-x-2">
                <div className="relative">
                  <CheckCircle className="h-5 w-5" />
                  <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-25"></div>
                </div>
                <span className="font-bold text-base">Module Completed!</span>
                <Award className="h-5 w-5 text-yellow-500 animate-bounce" />
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Floating AI Avatar only for ContentViewer, reading learning content, but rendered to screen bottom-right via portal */}
      {typeof window !== 'undefined' && createPortal(
        <AIAvatarAssistant textToRead={learningText} />, document.body
      )}
    </div>
  );
};

export default ContentViewer;