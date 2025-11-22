import React from 'react';
import { Calendar, Target, Clock, ArrowLeft, Sparkles, Award, BookOpen, LogOut, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const ProgressHeader: React.FC = () => {
  const { learningPlan, interviewDate, setCurrentStep, user, logout } = useApp();

  if (!learningPlan) return null;

  const getDaysUntilInterview = () => {
    if (!interviewDate) return null;
    const today = new Date();
    const interview = new Date(interviewDate);
    const diffTime = interview.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const daysLeft = getDaysUntilInterview();

  const totalModules = learningPlan.chapters.reduce((acc, ch) => acc + ch.totalModules, 0);
  const completedModules = learningPlan.chapters.reduce((acc, ch) => acc + ch.completedModules, 0);
  const progressPercent = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;

  // Debug: Log the learning plan to check threshold score
  console.log('ProgressHeader - learningPlan:', learningPlan);
  console.log('ProgressHeader - thresholdScore:', learningPlan?.thresholdScore);
  
  const thresholdScore = learningPlan?.thresholdScore ?? 0;
  
  // Additional check: ensure thresholdScore is a valid number
  const validThresholdScore = (typeof thresholdScore === 'number' && !isNaN(thresholdScore)) 
    ? thresholdScore 
    : 0;
  
  const getThresholdScoreColor = (score: number) => {
    if (score >= 80) return { gradient: 'from-green-500 to-green-600', bgGradient: 'from-green-50 to-green-100', iconColor: 'text-green-100' };
    if (score >= 60) return { gradient: 'from-blue-500 to-blue-600', bgGradient: 'from-blue-50 to-blue-100', iconColor: 'text-blue-100' };
    if (score >= 40) return { gradient: 'from-yellow-500 to-yellow-600', bgGradient: 'from-yellow-50 to-yellow-100', iconColor: 'text-yellow-100' };
    return { gradient: 'from-red-500 to-red-600', bgGradient: 'from-red-50 to-red-100', iconColor: 'text-red-100' };
  };

  const thresholdColors = getThresholdScoreColor(validThresholdScore);

  const progressCards = [
    {
      icon: Target,
      title: 'Threshold Score',
      value: `${validThresholdScore.toFixed(1)}%`,
      subtitle: 'Weighted match score',
      gradient: thresholdColors.gradient,
      bgGradient: thresholdColors.bgGradient,
      iconColor: thresholdColors.iconColor
    },
    {
      icon: Target,
      title: 'Overall Progress',
      value: `${progressPercent}%`,
      subtitle: `${completedModules} of ${totalModules} modules completed`,
      gradient: 'from-blue-500 to-blue-600',
      bgGradient: 'from-blue-50 to-blue-100',
      iconColor: 'text-blue-100'
    },
    {
      icon: Calendar,
      title: 'Days Left',
      value: daysLeft || 'N/A',
      subtitle: daysLeft ? 'Until interview' : 'No date set',
      gradient: 'from-orange-500 to-orange-600',
      bgGradient: 'from-orange-50 to-orange-100',
      iconColor: 'text-orange-100'
    },
    {
      icon: Clock,
      title: 'Time Needed',
      value: learningPlan.timeEstimate,
      subtitle: 'To complete all modules',
      gradient: 'from-purple-500 to-purple-600',
      bgGradient: 'from-purple-50 to-purple-100',
      iconColor: 'text-purple-100'
    },
    {
      icon: Award,
      title: 'Strengths',
      value: learningPlan?.strengths?.length?.toString() || '0',
      subtitle: learningPlan?.strengths?.[0] || 'Building skills',
      gradient: 'from-emerald-500 to-emerald-600',
      bgGradient: 'from-emerald-50 to-emerald-100',
      iconColor: 'text-emerald-100'
    }
  ];

  return (
    <div className="bg-white/80 backdrop-blur-xl shadow-lg border-b border-white/20 sticky top-0 z-30">
      <div className="container mx-auto px-2 py-3">
        {/* Top Row with Back Button and User Info */}
        <div className="flex items-center justify-between mb-4 animate-fade-in-up">
          <button
            onClick={() => setCurrentStep('upload')}
            className="group flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-all duration-300 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-lg hover:bg-white hover:shadow-lg transform hover:scale-105 text-sm"
          >
            <ArrowLeft className="h-5 w-5 group-hover:-translate-x-1 transition-transform duration-300" />
            <span className="font-medium">Back to Upload</span>
          </button>
          
          <div className="flex items-center space-x-2">
            <Sparkles className="h-6 w-6 text-blue-600 animate-pulse" />
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Your Learning Dashboard
            </h1>
          </div>

          {/* User Info and Logout */}
          <div className="flex items-center space-x-3">
            {user && (
              <div className="flex items-center space-x-2 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                <User className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-700 font-medium">{user.name}</span>
              </div>
            )}
            <button
              onClick={logout}
              className="group flex items-center space-x-2 text-red-600 hover:text-red-700 transition-all duration-300 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-lg hover:bg-red-50 hover:shadow-lg transform hover:scale-105 text-sm"
            >
              <LogOut className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-300" />
              <span className="font-medium">Logout</span>
            </button>
          </div>
        </div>

        {/* Progress Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
          {progressCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <div
                key={index}
                className="group relative overflow-hidden bg-white/80 backdrop-blur-xl rounded-xl p-4 shadow-md border border-white/20 hover:shadow-lg transition-all duration-500 transform hover:scale-105 hover:-translate-y-1 animate-fade-in-up"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                {/* Background Gradient */}
                <div className={`absolute inset-0 bg-gradient-to-br ${card.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}></div>
                
                {/* Content */}
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-2 rounded-lg bg-gradient-to-r ${card.gradient} shadow group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className={`h-6 w-6 ${card.iconColor}`} />
                    </div>
                    <span className={`text-xl font-bold bg-gradient-to-r ${card.gradient} bg-clip-text text-transparent`}>
                      {card.value}
                    </span>
                  </div>
                  <h3 className="font-bold text-gray-900 mb-1 group-hover:text-gray-800 transition-colors duration-300 text-base">
                    {card.title}
                  </h3>
                  <p className="text-gray-600 text-xs group-hover:text-gray-700 transition-colors duration-300">
                    {card.subtitle}
                  </p>
                </div>

                {/* Hover Effect Border */}
                <div className={`absolute inset-0 rounded-xl bg-gradient-to-r ${card.gradient} opacity-0 group-hover:opacity-20 transition-opacity duration-500`}></div>
              </div>
            );
          })}
        </div>

        {/* Threshold Score Breakdown */}
        {learningPlan?.thresholdScore !== undefined && (
          <div className="bg-white/80 backdrop-blur-xl rounded-lg p-4 shadow border border-white/20 mb-3 animate-fade-in-up delay-300">
            <div className="flex items-center space-x-2 mb-4">
              <Target className="h-5 w-5 text-indigo-600" />
              <h4 className="font-bold text-indigo-800 text-base">Threshold Score Breakdown</h4>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-2 border border-blue-200">
                <div className="text-xs text-gray-600 mb-1 font-medium">Skill Score (50%)</div>
                <div className="text-lg font-bold text-blue-600">{learningPlan?.skillScore?.toFixed(1) ?? 'N/A'}</div>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg p-2 border border-purple-200">
                <div className="text-xs text-gray-600 mb-1 font-medium">Experience (20%)</div>
                <div className="text-lg font-bold text-purple-600">{learningPlan?.experienceScore?.toFixed(1) ?? 'N/A'}</div>
              </div>
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-lg p-2 border border-emerald-200">
                <div className="text-xs text-gray-600 mb-1 font-medium">Responsibilities (15%)</div>
                <div className="text-lg font-bold text-emerald-600">{learningPlan?.responsibilityScore?.toFixed(1) ?? 'N/A'}</div>
              </div>
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-lg p-2 border border-amber-200">
                <div className="text-xs text-gray-600 mb-1 font-medium">Domain (10%)</div>
                <div className="text-lg font-bold text-amber-600">{learningPlan?.domainScore?.toFixed(1) ?? 'N/A'}</div>
              </div>
              <div className="bg-gradient-to-br from-rose-50 to-pink-50 rounded-lg p-2 border border-rose-200">
                <div className="text-xs text-gray-600 mb-1 font-medium">Soft Skills (5%)</div>
                <div className="text-lg font-bold text-rose-600">{learningPlan?.softSkillScore?.toFixed(1) ?? 'N/A'}</div>
              </div>
            </div>
          </div>
        )}

        {/* Strength and Focus Areas */}
        <div className="grid md:grid-cols-2 gap-2 animate-fade-in-up delay-400">
          <div className="bg-white/80 backdrop-blur-xl rounded-lg p-3 shadow border border-white/20 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center space-x-2 mb-2">
              <div className="p-1 bg-gradient-to-r from-emerald-500 to-green-500 rounded">
                <Award className="h-4 w-4 text-white" />
              </div>
              <h4 className="font-bold text-emerald-800 text-base">✓ Your Strengths</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {(learningPlan?.strengths || []).slice(0, 4).map((strength, index) => (
                <span 
                  key={index} 
                  className="bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-800 px-2 py-1 rounded-full text-xs font-medium border border-emerald-200 hover:shadow-md transition-all duration-300 transform hover:scale-105"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  {strength}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-lg p-3 shadow border border-white/20 hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center space-x-2 mb-2">
              <div className="p-1 bg-gradient-to-r from-orange-500 to-red-500 rounded">
                <BookOpen className="h-4 w-4 text-white" />
              </div>
              <h4 className="font-bold text-orange-800 text-base">⚡ Focus Areas</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {(learningPlan?.weakAreas || []).slice(0, 4).map((weakness, index) => (
                <span 
                  key={index} 
                  className="bg-gradient-to-r from-orange-100 to-red-100 text-orange-800 px-2 py-1 rounded-full text-xs font-medium border border-orange-200 hover:shadow-md transition-all duration-300 transform hover:scale-105"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  {weakness}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="p-4 border-t border-gray-200/50 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 rounded-b-2xl">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-gray-700 font-semibold">Overall Progress</span>
            <span className="font-bold text-blue-600 text-base">{progressPercent}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden shadow-inner">
            <div 
              className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 h-3 rounded-full transition-all duration-1000 flex items-center justify-end pr-2 relative overflow-hidden"
              style={{ width: `${progressPercent}%` }}
            >
              {/* Animated shine effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-pulse"></div>
              {progressPercent > 15 && (
                <span className="text-white text-xs font-bold relative z-10">
                  {progressPercent}%
                </span>
              )}
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-600 text-center font-medium">
            <span className="text-blue-600 font-bold">
              {completedModules}
            </span>
            {' of '}
            <span className="text-indigo-600 font-bold">
              {totalModules}
            </span>
            {' modules completed'}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgressHeader;