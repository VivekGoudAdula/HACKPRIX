export interface User {
  id: string;
  name: string;
  email: string;
}

export interface ResumeData {
  skills: string[];
  experience: string;
  education: string[];
  projects: string[];
}

export interface JobDescription {
  title: string;
  company: string;
  requiredSkills: string[];
  responsibilities: string[];
  qualifications: string[];
}

export interface CodeExample {
  language: string;
  code: string;
  explanation: string;
}

export interface ModuleContent {
  summary: string;
  keyConcepts: (string | { title: string; explanation: string })[];
  codeExamples: CodeExample[];
  personalizedTips: string[];
}

export interface Module {
  id: string;
  title: string;
  completed: boolean;
  duration: string;
  difficulty: string;
  content: ModuleContent;
}

export interface Chapter {
  id: string;
  title: string;
  modules: Module[];
  completedModules: number;
  totalModules: number;
}

export interface InterviewQuestion {
  id: string;
  question: string;
  difficulty: string;
  category: string;
  sampleAnswer?: string;
}

export interface LearningPlan {
  chapters: Chapter[];
  overallProgress?: number;
  resumeMatchScore?: number;
  strengths?: string[];
  weakAreas?: string[];
  timeEstimate?: string;
  interviewQuestions?: InterviewQuestion[];
  resumeText?: string;
  jobDescription?: string;
}

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';