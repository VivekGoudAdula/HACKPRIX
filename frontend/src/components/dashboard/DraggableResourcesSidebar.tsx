import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, ExternalLink, Building, X, GripVertical, Download, Users, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import api from '../../services/api';

interface Question {
  id: string;
  question: string;
  difficulty: string;
  category: string;
  sampleAnswer?: string;
}

interface Resource {
  id: string;
  title: string;
  url: string;
  type: string;
  description: string;
}

interface LearningPlan {
  interviewQuestions?: Question[];
  strengths?: string[];
  weakAreas?: string[];
  timeEstimate?: string;
  overallProgress?: number;
  resumeMatchScore?: number;
}

const DraggableResourcesSidebar: React.FC = () => {
  const { learningPlan } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [sidebarWidth, setSidebarWidth] = useState(384);
  const [activeTab, setActiveTab] = useState<'questions' | 'resources' | 'company'>('questions');
  const [sidebarHeight, setSidebarHeight] = useState(window.innerHeight);
  const [isResizingWidth, setIsResizingWidth] = useState(false);
  const [isResizingHeight, setIsResizingHeight] = useState(false);
  const [dragStartY, setDragStartY] = useState(0);
  const [startHeight, setStartHeight] = useState(window.innerHeight);
  
  const sidebarRef = useRef<HTMLDivElement>(null);
  const dragHandleRef = useRef<HTMLDivElement>(null);
  
  const SIDEBAR_MIN_WIDTH = 0;
  const SIDEBAR_MAX_WIDTH = 600;
  const SIDEBAR_DEFAULT_WIDTH = 384;
  const SIDEBAR_MIN_HEIGHT = 300;
  const SIDEBAR_MAX_HEIGHT = window.innerHeight;
  const SIDEBAR_DEFAULT_HEIGHT = window.innerHeight;
  const DRAG_THRESHOLD = 50;

  // New state for resources and company questions
  const [resources, setResources] = useState<any[]>([]);
  const [companyQuestions, setCompanyQuestions] = useState<any[]>([]);
  const [loadingResources, setLoadingResources] = useState(false);
  const [loadingCompany, setLoadingCompany] = useState(false);
  const [errorResources, setErrorResources] = useState<string | null>(null);
  const [errorCompany, setErrorCompany] = useState<string | null>(null);

  // Handle drag functionality
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingWidth) {
        const sidebarRect = sidebarRef.current?.getBoundingClientRect();
        if (sidebarRect) {
          const newWidth = Math.min(
            SIDEBAR_MAX_WIDTH,
            Math.max(SIDEBAR_MIN_WIDTH, sidebarRect.right - e.clientX)
          );
          setSidebarWidth(newWidth);
        }
        return;
      }
      if (isResizingHeight) {
        const deltaY = e.clientY - dragStartY;
        const newHeight = Math.min(
          SIDEBAR_MAX_HEIGHT,
          Math.max(SIDEBAR_MIN_HEIGHT, startHeight + deltaY)
        );
        setSidebarHeight(newHeight);
        return;
      }
      if (!isDragging) return;
      const deltaX = e.clientX - dragStartX;
      
      if (isOpen) {
        // When open, dragging left closes it
        const newWidth = Math.max(0, SIDEBAR_DEFAULT_WIDTH + deltaX);
        setSidebarWidth(newWidth);
      } else {
        // When closed, dragging right opens it
        const newWidth = Math.max(0, Math.min(SIDEBAR_DEFAULT_WIDTH, -deltaX));
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizingWidth(false);
      setIsResizingHeight(false);
      document.body.style.cursor = '';
    };

    if (isDragging || isResizingWidth || isResizingHeight) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = isResizingWidth
        ? 'ew-resize'
        : isResizingHeight
        ? 'ns-resize'
        : 'grabbing';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
    };
  }, [isDragging, dragStartX, isOpen, isResizingWidth, isResizingHeight, dragStartY, startHeight]);

  const handleDragStart = (e: React.MouseEvent) => {
    setDragStartX(e.clientX);
    setIsDragging(true);
  };

  const handleResizeWidthStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsResizingWidth(true);
  };

  const handleResizeHeightStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDragStartY(e.clientY);
    setStartHeight(sidebarHeight);
    setIsResizingHeight(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setSidebarWidth(SIDEBAR_DEFAULT_WIDTH);
    setSidebarHeight(SIDEBAR_DEFAULT_HEIGHT);
  };

  if (!learningPlan) return null;

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'easy':
        return 'bg-green-100 text-green-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'hard':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const tabs = [
    { id: 'questions', label: 'Questions', icon: MessageSquare },
    { id: 'resources', label: 'Resources', icon: ExternalLink },
    { id: 'company', label: 'Company', icon: Building }
  ];

  const interviewQuestions = learningPlan.interviewQuestions || [];
  const hasInterviewQuestions = interviewQuestions.length > 0;

  // Fetch resources when sidebar opens and resources tab is selected
  useEffect(() => {
    if (isOpen && activeTab === 'resources' && resources.length === 0 && !loadingResources) {
      setLoadingResources(true);
      setErrorResources(null);
      api.getInterviewResources({
        role: 'Software Engineer', // TODO: Replace with real value
        skills: ['Python', 'React'], // TODO: Replace with real value
        job_description: learningPlan?.jobDescription || 'Sample job description' // TODO: Replace with real value
      })
        .then(setResources)
        .catch(err => setErrorResources(err.message || 'Failed to load resources'))
        .finally(() => setLoadingResources(false));
    }
  }, [isOpen, activeTab, resources.length, loadingResources, learningPlan]);

  // Fetch company questions when sidebar opens and company tab is selected
  useEffect(() => {
    if (isOpen && activeTab === 'company' && companyQuestions.length === 0 && !loadingCompany) {
      setLoadingCompany(true);
      setErrorCompany(null);
      api.getCompanyQuestions({
        company: 'Acme Corp', // TODO: Replace with real value
        role: 'Software Engineer', // TODO: Replace with real value
        resume_text: learningPlan?.resumeText || 'Sample resume', // TODO: Replace with real value
        job_description: learningPlan?.jobDescription || 'Sample job description' // TODO: Replace with real value
      })
        .then(setCompanyQuestions)
        .catch(err => setErrorCompany(err.message || 'Failed to load company questions'))
        .finally(() => setLoadingCompany(false));
    }
  }, [isOpen, activeTab, companyQuestions.length, loadingCompany, learningPlan]);

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity duration-300"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}
      
      {/* Drag Handle */}
      <div 
        ref={dragHandleRef}
        className={`fixed right-0 top-1/2 transform -translate-y-1/2 w-6 h-20 bg-blue-600 hover:bg-blue-700 cursor-grab active:cursor-grabbing z-50 rounded-l-lg flex items-center justify-center transition-colors duration-200 ${
          isOpen ? 'opacity-0' : 'opacity-100'
        }`}
        onMouseDown={handleDragStart}
        onClick={() => {
          setIsOpen(true);
          setSidebarWidth(SIDEBAR_DEFAULT_WIDTH);
          setSidebarHeight(SIDEBAR_DEFAULT_HEIGHT);
        }}
        aria-label="Open resources panel"
      >
        <span className="text-white text-xs font-semibold rotate-90 select-none">Resources</span>
      </div>
      
      {/* Sidebar */}
      <div 
        ref={sidebarRef}
        className={`fixed right-0 top-0 bg-white shadow-xl z-50 flex flex-col transition-all duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          width: isOpen ? `${sidebarWidth}px` : '0px',
          height: isOpen ? `${sidebarHeight}px` : '0px',
          maxHeight: '100vh',
          minWidth: '0px',
          right: 0,
          left: sidebarWidth === 0 ? 0 : undefined
        }}
        role="complementary"
        aria-label="Interview resources panel"
      >
        {/* Width Resize Handle */}
        <div
          className="absolute left-0 top-0 h-full w-2 cursor-ew-resize z-50"
          style={{ background: 'transparent' }}
          onMouseDown={handleResizeWidthStart}
        />
        {/* Height Resize Handle */}
        <div
          className="absolute top-0 left-0 w-full h-2 cursor-ns-resize z-50"
          style={{ background: 'transparent' }}
          onMouseDown={handleResizeHeightStart}
        />
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex-shrink-0">
          <h2 className="text-xl font-bold">Interview Resources</h2>
          <button
            onClick={handleClose}
            className="p-1 rounded-full hover:bg-white/20 transition-colors duration-200"
            aria-label="Close resources panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`flex-1 py-3 px-4 text-sm font-medium text-center border-b-2 ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              onClick={() => setActiveTab(tab.id as any)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
            >
              <tab.icon className="w-4 h-4 inline-block mr-2" />
              {tab.label}
            </button>
          ))}
        </div>
        
        {/* Content - Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 hover:scrollbar-thumb-gray-400">
          {activeTab === 'questions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Practice Questions</h3>
                <span className="text-sm text-gray-500">
                  {interviewQuestions.length} questions
                </span>
              </div>
              
              {hasInterviewQuestions ? (
                interviewQuestions.map((question, index) => (
                  <div key={question.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-200">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="bg-blue-100 text-blue-600 text-xs font-bold px-2 py-1 rounded">
                          Q{index + 1}
                        </span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          getDifficultyColor(question.difficulty)
                        }`}>
                          {question.difficulty}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">{question.category}</span>
                    </div>
                    
                    <p className="text-gray-900 font-medium mb-3">{question.question}</p>
                    
                    {question.sampleAnswer && (
                      <details className="text-sm">
                        <summary className="cursor-pointer text-blue-600 hover:text-blue-700 font-medium">
                          View Sample Answer
                        </summary>
                        <div className="mt-2 p-3 bg-gray-50 rounded-md text-gray-700">
                          {question.sampleAnswer}
                        </div>
                      </details>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>No interview questions available.</p>
                </div>
              )}
            </div>
          )}
          
          {activeTab === 'resources' && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 mb-4">Additional Resources</h3>
              {loadingResources && <div>Loading resources...</div>}
              {errorResources && <div className="text-red-500">{errorResources}</div>}
              {resources.length === 0 && !loadingResources && !errorResources && (
                <div className="text-gray-500">No resources found for your skills/job description.</div>
              )}
              {resources.map(resource => (
                <a
                  key={resource.url}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-200 group"
                >
                  <div className="flex items-start">
                    <div className="bg-blue-100 p-2 rounded-md mr-3 group-hover:bg-blue-200 transition-colors duration-200">
                      <ExternalLink className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 group-hover:text-blue-600 transition-colors duration-200">
                        {resource.title}
                      </h4>
                      <div className="mt-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {resource.type}
                        </span>
                      </div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
          
          {activeTab === 'company' && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 mb-4">Company Insights</h3>
              {/* Company-specific Questions */}
              <div className="mb-6">
                <h4 className="font-medium text-gray-900 mb-3 flex items-center">
                  <Users className="w-4 h-4 mr-2 text-blue-600" />
                  Common Interview Questions
                </h4>
                <div className="space-y-3">
                  {loadingCompany && <div>Loading company questions...</div>}
                  {errorCompany && <div className="text-red-500">{errorCompany}</div>}
                  {companyQuestions.map((question, index) => (
                    <div key={question.id || index} className="bg-gray-50 p-3 rounded-md">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="bg-blue-100 text-blue-600 text-xs font-bold px-2 py-1 rounded">Q{index + 1}</span>
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-200 text-gray-700">{question.difficulty}</span>
                        <span className="text-xs text-gray-500">{question.category}</span>
                      </div>
                      <p className="text-gray-900 font-medium mb-2">{question.question}</p>
                      {question.sampleAnswer && (
                        <details className="text-sm">
                          <summary className="cursor-pointer text-blue-600 hover:text-blue-700 font-medium">View Sample Answer</summary>
                          <div className="mt-2 p-3 bg-gray-100 rounded-md text-gray-700">{question.sampleAnswer}</div>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default DraggableResourcesSidebar;
