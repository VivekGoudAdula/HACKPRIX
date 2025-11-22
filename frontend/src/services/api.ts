const API_BASE_URL = 'http://localhost:8000';

// Auth interfaces
export interface SignupData {
  email: string;
  password: string;
  name: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: {
    email: string;
    name: string;
  };
}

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
}

export interface CompanyQuestion {
  id: string;
  question: string;
  suggestedApproach: string;
  keyPoints: string[];
  exampleCode?: string;
}

type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

// Helper function to get auth token from localStorage
const getAuthToken = (): string | null => {
  return localStorage.getItem('auth_token');
};

// Helper function to set auth token in localStorage
const setAuthToken = (token: string): void => {
  localStorage.setItem('auth_token', token);
};

// Helper function to remove auth token from localStorage
const removeAuthToken = (): void => {
  localStorage.removeItem('auth_token');
};

// Helper function to get auth headers
const getAuthHeaders = (): HeadersInit => {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Accept': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  // Authentication methods
  async signup(data: SignupData): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Signup failed');
      }

      const authData = await response.json();
      setAuthToken(authData.access_token);
      localStorage.setItem('user', JSON.stringify(authData.user));
      return authData;
    } catch (error) {
      console.error('Error in signup:', error);
      throw error;
    }
  },

  async login(data: LoginData): Promise<AuthResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Login failed');
      }

      const authData = await response.json();
      setAuthToken(authData.access_token);
      localStorage.setItem('user', JSON.stringify(authData.user));
      return authData;
    } catch (error) {
      console.error('Error in login:', error);
      throw error;
    }
  },

  async logout(): Promise<void> {
    removeAuthToken();
    localStorage.removeItem('user');
  },

  async getCurrentUser(): Promise<{ email: string; name: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error('Not authenticated');
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting current user:', error);
      throw error;
    }
  },

  isAuthenticated(): boolean {
    return getAuthToken() !== null;
  },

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
      const token = getAuthToken();
      const headers: HeadersInit = {
        'Accept': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        body: formData,
        // Don't set Content-Type header - let the browser set it with the correct boundary
        headers,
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
  },

  // Exam methods
  async generateExam(learningPlan: any, resumeText?: string, jobDescription?: string): Promise<any> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/exam/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        learning_plan: learningPlan,
        resume_text: resumeText,
        job_description: jobDescription
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid - clear it and redirect to login
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      const error = await response.json().catch(() => ({ detail: 'Failed to generate exam' }));
      throw new Error(error.detail || 'Failed to generate exam');
    }

    return response.json();
  },

  async submitExam(examId: string, answers: any[]): Promise<any> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/exam/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        exam_id: examId,
        answers: answers
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      const error = await response.json().catch(() => ({ detail: 'Failed to submit exam' }));
      throw new Error(error.detail || 'Failed to submit exam');
    }

    return response.json();
  },

  async checkExamEligibility(): Promise<{ eligible: boolean; message: string }> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/exam/check-eligibility`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      throw new Error('Failed to check exam eligibility');
    }

    return response.json();
  },

  // Interview methods
  async startInterview(jobDescription: string, resumeText?: string): Promise<any> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/interview/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        job_description: jobDescription,
        resume_text: resumeText
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      const error = await response.json().catch(() => ({ detail: 'Failed to start interview' }));
      throw new Error(error.detail || 'Failed to start interview');
    }

    return response.json();
  },

  async sendInterviewMessage(interviewId: string, message: string): Promise<any> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/interview/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        interview_id: interviewId,
        message: message
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      const error = await response.json().catch(() => ({ detail: 'Failed to send message' }));
      throw new Error(error.detail || 'Failed to send message');
    }

    return response.json();
  },

  async endInterview(interviewId: string): Promise<any> {
    const token = getAuthToken();
    
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }

    const response = await fetch(`${API_BASE_URL}/api/interview/end`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        interview_id: interviewId
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        removeAuthToken();
        throw new Error('Session expired. Please log in again.');
      }
      const error = await response.json().catch(() => ({ detail: 'Failed to end interview' }));
      throw new Error(error.detail || 'Failed to end interview');
    }

    return response.json();
  }
};

export default api;
