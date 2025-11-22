const API_BASE_URL = 'http://localhost:8000';

export interface ModuleContent {
  summary: string;
  keyConcepts: (string | { title: string; explanation: string })[];
  codeExamples: Array<{
    language: string;
    code: string;
    explanation: string;
  }>;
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
  completedModules: number;
  totalModules: number;
  modules: Module[];
}

export interface InterviewQuestion {
  id: string;
  question: string;
  difficulty: string;
  category: string;
  hints?: string[];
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
}

export interface CompanyQuestion {
  id: string;
  question: string;
  suggestedApproach: string;
  keyPoints: string[];
  exampleCode?: string;
}

type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export const api = {
  // Upload resume and job description to generate learning path
  async uploadFiles(
    resume: File, 
    jobDescription: string, 
    experienceLevel: ExperienceLevel,
    interviewDate?: string
  ): Promise<LearningPlan> {
    try {
      console.log('Preparing to upload files...');
      const formData = new FormData();
      formData.append('file', resume);
      formData.append('job_description', jobDescription);
      formData.append('experience_level', experienceLevel);
      
      if (interviewDate) {
        formData.append('interview_date', interviewDate);
      }

      console.log('Sending request to server...');
      const response = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        body: formData,
        // Don't set Content-Type header - let the browser set it with the correct boundary
        headers: {
          'Accept': 'application/json',
        },
      });

      console.log('Received response:', response.status);
      
      if (!response.ok) {
        let errorMessage = 'Failed to upload files';
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorMessage;
          console.error('Server error details:', errorData);
        } catch (e) {
          console.error('Failed to parse error response:', e);
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log('Successfully parsed response:', data);
      return data;
    } catch (error) {
      console.error('Error in uploadFiles:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('An unknown error occurred');
    }
  },

  // Fetch learning plan based on experience level
  async getLearningPlan(experienceLevel: ExperienceLevel): Promise<LearningPlan> {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/learning-plan/${experienceLevel}`
      );
      
      if (!response.ok) {
        throw new Error(`Error fetching learning plan: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error in getLearningPlan:', error);
      throw error;
    }
  },

  // Fetch company interview questions (AI-generated)
  async getCompanyQuestions({ company, role, resume_text, job_description }: { company: string; role: string; resume_text: string; job_description: string; }): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/api/company-questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company, role, resume_text, job_description })
    });
      if (!response.ok) {
      throw new Error('Failed to fetch company questions');
    }
    const data = await response.json();
    return data.questions || [];
  },

  // Fetch interview resources (AI-generated)
  async getInterviewResources({ role, skills, job_description }: { role: string; skills: string[]; job_description: string; }): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/api/interview-resources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, skills, job_description })
    });
    if (!response.ok) {
      throw new Error('Failed to fetch interview resources');
    }
    const data = await response.json();
    return data.resources || [];
  },

  // Mark a module as completed
  async markModuleCompleted(moduleId: string): Promise<{ success: boolean }> {
    const response = await fetch(`${API_BASE_URL}/api/modules/${moduleId}/complete`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error('Failed to mark module as completed');
    }

    return response.json();
  },

  // Update learning progress
  async updateProgress(chapterId: string, moduleId: string, completed: boolean): Promise<void> {
    // In a real app, this would make an API call to update the backend
    console.log(`Updating progress: Chapter ${chapterId}, Module ${moduleId}, Completed: ${completed}`);
    return Promise.resolve();
  }
};

export default api;
