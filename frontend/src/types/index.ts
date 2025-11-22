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
  thresholdScore?: number;
  skillScore?: number;
  experienceScore?: number;
  responsibilityScore?: number;
  domainScore?: number;
  softSkillScore?: number;
  strengths?: string[];
  weakAreas?: string[];
  timeEstimate?: string;
  interviewQuestions?: InterviewQuestion[];
  resumeText?: string;
  jobDescription?: string;
}

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

// Exam types
export interface ExamQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'coding' | 'essay' | 'short_answer';
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  options?: string[];
  correct_answer?: string;
  points: number;
  explanation?: string;
}

export interface Exam {
  exam_id: string;
  title: string;
  total_questions: number;
  total_points: number;
  time_limit_minutes: number;
  questions: ExamQuestion[];
}

export interface ExamAnswer {
  question_id: string;
  answer: string;
}

export interface ExamResult {
  question_id: string;
  score: number;
  max_points: number;
  is_correct: boolean;
  feedback: string;
}

export interface Certificate {
  certificate_id: string;
  ipfs_hash: string;
  metadata_ipfs_url: string;
  image_ipfs_url: string;
  image_cid: string;
  issued_at: string;
  score: number;
  grade: string;
  recipient_name: string;
  recipient_email: string;
}

export interface ExamGrading {
  exam_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  grade: string;
  results: ExamResult[];
  overall_feedback: string;
  strengths: string[];
  areas_for_improvement: string[];
  certificate?: Certificate | null;
}

// Interview types
export interface InterviewMessage {
  id: string;
  role: 'interviewer' | 'candidate';
  content: string;
  timestamp: string;
}

export interface InterviewQuestion {
  id: string;
  question: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface InterviewSession {
  interview_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  questions: InterviewQuestion[];
  messages: InterviewMessage[];
  current_question_index: number;
  started_at?: string;
  completed_at?: string;
}

export interface InterviewScoring {
  communication_score: number;
  technical_score: number;
  problem_solving_score: number;
  cultural_fit_score: number;
  overall_score: number;
  feedback: string;
  strengths: string[];
  areas_for_improvement: string[];
  transcript: InterviewMessage[];
}