import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { LearningPlan, Module, ExperienceLevel } from '../types';
import { api } from '../services/api';

interface AppContextType {
  currentStep: 'upload' | 'dashboard';
  learningPlan: LearningPlan | null;
  selectedModule: Module | null;
  experienceLevel: ExperienceLevel;
  interviewDate: Date | null;
  isLoading: boolean;
  error: string | null;
  setCurrentStep: (step: 'upload' | 'dashboard') => void;
  setLearningPlan: (plan: LearningPlan) => void;
  setSelectedModule: (module: Module | null) => void;
  setExperienceLevel: (level: ExperienceLevel) => void;
  setInterviewDate: (date: Date | null) => void;
  setError: (error: string | null) => void;
  setIsLoading: (loading: boolean) => void;
  markModuleComplete: (chapterId: string, moduleId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  // State declarations
  const [currentStep, setCurrentStepState] = useState<'upload' | 'dashboard'>('upload');
  const [learningPlan, setLearningPlanState] = useState<LearningPlan | null>(null);
  const [selectedModule, setSelectedModuleState] = useState<Module | null>(null);
  const [experienceLevel, setExperienceLevelState] = useState<ExperienceLevel>('beginner');
  const [interviewDate, setInterviewDateState] = useState<Date | null>(null);
  const [isLoading, setIsLoadingState] = useState<boolean>(false);
  const [error, setErrorState] = useState<string | null>(null);
  
  // Wrapper functions to ensure proper state updates
  const setError = (error: string | null) => {
    console.log('Setting error in context:', error);
    setErrorState(error);
  };
  
  const setIsLoading = (loading: boolean) => {
    console.log('Setting loading state:', loading);
    setIsLoadingState(loading);
  };
  
  const setLearningPlan = (plan: LearningPlan) => {
    console.log('Setting learning plan in context:', plan);
    setLearningPlanState(plan);  
  };
  
  const setSelectedModule = (module: Module | null) => {
    console.log('Setting selected module in context:', module);
    setSelectedModuleState(module);
  };
  
  const setExperienceLevel = (level: ExperienceLevel) => {
    console.log('Setting experience level:', level);
    setExperienceLevelState(level);
  };
  
  const setInterviewDate = (date: Date | null) => {
    console.log('Setting interview date:', date);
    setInterviewDateState(date);
  };
  
  const setCurrentStep = (step: 'upload' | 'dashboard') => {
    console.log('Setting current step:', step);
    setCurrentStepState(step);
  };

  // Load learning plan when experience level changes
  useEffect(() => {
    const fetchLearningPlan = async () => {
      // Only fetch if we don't already have a learning plan and we're on the dashboard
      if (experienceLevel && currentStep === 'dashboard' && !learningPlan) {
        try {
          console.log('Fetching new learning plan for experience level:', experienceLevel);
          setIsLoading(true);
          setError(null);
          const plan = await api.getLearningPlan(experienceLevel);
          
          // Only update if we still don't have a learning plan (in case it changed while fetching)
          if (!learningPlan) {
            setLearningPlan(plan);
            // Select the first module by default
            if (plan.chapters.length > 0 && plan.chapters[0].modules.length > 0) {
              setSelectedModule(plan.chapters[0].modules[0]);
            }
          }
        } catch (err) {
          console.error('Error fetching learning plan:', err);
          setError('Failed to load learning plan. Please try again later.');
        } finally {
          setIsLoading(false);
        }
      }
    };

    fetchLearningPlan();
    
    // Only re-run when experienceLevel or currentStep changes
    // We don't include learningPlan in the dependencies to prevent infinite loops
  }, [experienceLevel, currentStep]);

  const markModuleComplete = async (chapterId: string, moduleId: string) => {
    if (!learningPlan) return;

    try {
      // Call the API to mark the module as completed
      await api.markModuleCompleted(moduleId);
      
      // Update the local state
      const updatedChapters = learningPlan.chapters.map(chapter => {
        if (chapter.id === chapterId) {
          const updatedModules = chapter.modules.map(module => {
            if (module.id === moduleId) {
              return { ...module, completed: true };
            }
            return module;
          });
          
          const completedModules = updatedModules.filter(m => m.completed).length;
          
          return {
            ...chapter,
            modules: updatedModules,
            completedModules
          };
        }
        return chapter;
      });

      // Create a new learning plan with the updated chapters
      const updatedLearningPlan = {
        ...learningPlan,
        chapters: updatedChapters,
      };
      
      // Update the learning plan in the state
      setLearningPlanState(updatedLearningPlan);
      
      // Also update the selected module if it's the one being marked as complete
      if (selectedModule && selectedModule.id === moduleId) {
        const updatedModule = updatedLearningPlan.chapters
          .flatMap(chapter => chapter.modules)
          .find(module => module.id === moduleId);
          
        if (updatedModule) {
          setSelectedModuleState(updatedModule);
        }
      }
    } catch (error) {
      console.error('Error marking module as complete:', error);
      setErrorState('Failed to mark module as complete. Please try again.');
    }
  };

  // Add loading and error states to the context value
  const contextValue = {
    currentStep,
    learningPlan,
    selectedModule,
    experienceLevel,
    interviewDate,
    isLoading,
    error,
    setError,
    setIsLoading,
    setCurrentStep,
    setLearningPlan,
    setSelectedModule,
    setExperienceLevel,
    setInterviewDate,
    markModuleComplete,
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};