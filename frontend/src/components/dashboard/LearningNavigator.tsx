import React, { useState } from 'react';
import { BookOpen, CheckCircle, Circle, Clock, Star, ChevronDown, ChevronRight, Play, Award } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Module } from '../../types';

const LearningNavigator: React.FC = () => {
  const { learningPlan, selectedModule, setSelectedModule } = useApp();
  const [expandedChapters, setExpandedChapters] = useState<string[]>([]);

  console.log('LearningNavigator - learningPlan:', learningPlan);
  console.log('LearningNavigator - selectedModule:', selectedModule);

  if (!learningPlan) {
    console.log('LearningNavigator - No learning plan available');
    return null;
  }

  const handleModuleClick = (module: Module) => {
    setSelectedModule(module);
  };

  const toggleChapter = (chapterId: string) => {
    setExpandedChapters(prev => {
      const isExpanding = !prev.includes(chapterId);
      const newExpandedChapters = isExpanding 
        ? [...prev, chapterId]
        : prev.filter(id => id !== chapterId);
      
      // If we're expanding this chapter and it has modules, select the first one
      if (isExpanding && learningPlan) {
        const chapter = learningPlan.chapters.find(c => c.id === chapterId);
        if (chapter && chapter.modules.length > 0) {
          setSelectedModule(chapter.modules[0]);
        }
      }
      
      return newExpandedChapters;
    });
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return 'text-emerald-700 bg-gradient-to-r from-emerald-100 to-green-100 border-emerald-200';
      case 'Intermediate': return 'text-amber-700 bg-gradient-to-r from-amber-100 to-yellow-100 border-amber-200';
      case 'Advanced': return 'text-red-700 bg-gradient-to-r from-red-100 to-pink-100 border-red-200';
      default: return 'text-gray-700 bg-gradient-to-r from-gray-100 to-slate-100 border-gray-200';
    }
  };

  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 h-fit sticky top-32 animate-fade-in-left">
      <div className="p-6 border-b border-gray-200/50">
        <div className="flex items-center space-x-3 mb-3">
          <div className="p-2 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-lg">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Learning Path
          </h2>
        </div>
        <p className="text-gray-600 text-sm">Navigate through your personalized curriculum</p>
      </div>

      <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 hover:scrollbar-thumb-gray-400">
        {learningPlan.chapters.map((chapter, chapterIndex) => {
          const isExpanded = expandedChapters.includes(chapter.id);
          const progressPercentage = (chapter.completedModules / chapter.totalModules) * 100;
          
          return (
            <div 
              key={chapter.id} 
              className="border border-gray-200/50 rounded-xl overflow-hidden bg-white/50 backdrop-blur-sm hover:shadow-lg transition-all duration-300 animate-fade-in-up"
              style={{ animationDelay: `${chapterIndex * 100}ms` }}
            >
              {/* Chapter Header - Clickable */}
              <div
                onClick={() => toggleChapter(chapter.id)}
                className="cursor-pointer p-4 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 transition-all duration-300 border-b border-gray-100/50 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5 text-blue-600" />
                      ) : (
                        <ChevronRight className="h-5 w-5 text-gray-600 group-hover:text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 text-base group-hover:text-blue-900 transition-colors duration-300">
                        {chapter.title}
                      </h3>
                      <div className="flex items-center space-x-3 mt-2">
                        <span className="text-sm text-gray-500 font-medium">
                          {chapter.completedModules}/{chapter.totalModules} modules
                        </span>
                        <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-20 overflow-hidden">
                          <div 
                            className="bg-gradient-to-r from-blue-500 to-indigo-500 h-2 rounded-full transition-all duration-500"
                            style={{ width: `${progressPercentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs font-bold text-blue-600">
                          {Math.round(progressPercentage)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modules - Expandable */}
              {isExpanded && (
                <div className="bg-gradient-to-br from-gray-50/50 to-blue-50/30">
                  {chapter.modules.map((module, index) => (
                    <div
                      key={module.id}
                      onClick={() => handleModuleClick(module)}
                      className={`cursor-pointer p-4 border-b border-gray-200/30 last:border-b-0 transition-all duration-300 group hover:bg-white/80 ${
                        selectedModule?.id === module.id
                          ? 'bg-gradient-to-r from-blue-100 to-indigo-100 border-l-4 border-l-blue-500 shadow-md'
                          : 'hover:border-l-4 hover:border-l-blue-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-1 group-hover:scale-110 transition-transform duration-300">
                          {module.completed ? (
                            <div className="relative">
                              <CheckCircle className="h-5 w-5 text-emerald-500" />
                              <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-25"></div>
                            </div>
                          ) : (
                            <div className="relative">
                              <Circle className="h-5 w-5 text-gray-400 group-hover:text-blue-500" />
                              {selectedModule?.id === module.id && (
                                <Play className="absolute inset-0 h-5 w-5 text-blue-500 animate-pulse" />
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className={`font-semibold text-sm transition-colors duration-300 ${
                              selectedModule?.id === module.id 
                                ? 'text-blue-900' 
                                : 'text-gray-900 group-hover:text-blue-800'
                            }`}>
                              {index + 1}. {module.title}
                            </h4>
                            {module.difficulty === 'Advanced' && (
                              <Star className="h-4 w-4 text-amber-500 flex-shrink-0 animate-pulse" />
                            )}
                          </div>
                          
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2 text-xs">
                              <div className="flex items-center space-x-1 text-gray-500">
                                <Clock className="h-3 w-3" />
                                <span className="font-medium">{module.duration}</span>
                              </div>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getDifficultyColor(module.difficulty)} shadow-sm`}>
                              {module.difficulty}
                            </span>
                          </div>
                          
                          {module.completed && (
                            <div className="flex items-center space-x-2 mt-2">
                              <Award className="h-3 w-3 text-emerald-500" />
                              <span className="text-xs text-emerald-600 font-bold">
                                ✓ Completed
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LearningNavigator;