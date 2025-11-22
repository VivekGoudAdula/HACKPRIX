from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Union
import os
import json
import time
import logging
import traceback
import uuid
import re
from enum import Enum
import google.generativeai as genai
from dotenv import load_dotenv
import PyPDF2
import docx2txt
from tempfile import NamedTemporaryFile

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('app.log')
    ]
)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(title="Learning Path API", debug=True)

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# File upload configuration
UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
ALLOWED_EXTENSIONS = {'pdf', 'docx'}

# Initialize Gemini
GOOGLE_API_KEY = os.getenv("GEMINI_API_KEY")
if not GOOGLE_API_KEY:
    logger.error("GEMINI_API_KEY environment variable not set")
    raise ValueError("GEMINI_API_KEY environment variable not set")

try:
    genai.configure(api_key=GOOGLE_API_KEY)
    model = genai.GenerativeModel('gemini-2.0-flash')
    logger.info("Successfully initialized Gemini model")
except Exception as e:
    logger.error(f"Error initializing Gemini: {str(e)}")
    raise

# Pydantic models
class ExperienceLevel(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"

class LearningPlanRequest(BaseModel):
    experience_level: ExperienceLevel
    resume_text: Optional[str] = None
    job_description: Optional[str] = None

def allowed_file(filename: str) -> bool:
    """Check if the file has an allowed extension."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

async def extract_text_from_file(file: UploadFile) -> str:
    """Extract text from uploaded file (PDF or DOCX)."""
    try:
        # Save the uploaded file temporarily
        file_extension = file.filename.split('.')[-1].lower()
        with NamedTemporaryFile(delete=False, suffix=f".{file_extension}") as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file_path = temp_file.name
        
        try:
            if file_extension == 'pdf':
                return extract_text_from_pdf(temp_file_path)
            else:  # docx
                return docx2txt.process(temp_file_path)
        finally:
            # Clean up the temporary file
            if os.path.exists(temp_file_path):
                os.unlink(temp_file_path)
                
    except Exception as e:
        logger.error(f"Error extracting text from file: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Error processing file: {str(e)}")

def extract_text_from_pdf(file_path: str) -> str:
    """Extract text from PDF file."""
    try:
        with open(file_path, 'rb') as file:
            reader = PyPDF2.PdfReader(file)
            text = ""
            for page in reader.pages:
                text += page.extract_text() + "\n"
        return text
    except Exception as e:
        logger.error(f"Error extracting text from PDF: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Error extracting text from PDF: {str(e)}")

def clean_json_response(response_text: str) -> dict:
    import re
    import json

    response_text = response_text.strip()

    # Remove markdown code block markers if present
    if response_text.startswith("```json"):
        response_text = response_text[len("```json"):].strip()
    if response_text.startswith("```"):
        response_text = response_text[len("```"):].strip()
    if response_text.endswith("```"):
        response_text = response_text[:-3].strip()

    # Remove trailing commas before } or ]
    response_text = re.sub(r',(\s*[}\]])', r'\\1', response_text)

    # Log the cleaned response for debugging
    logger.debug(f"Cleaned AI response for JSON parsing: {response_text}")

    try:
        return json.loads(response_text)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse JSON: {e}")
        return {}

def generate_learning_path(resume_text: str, job_description: str, days_until_interview: Optional[int] = None) -> dict:
    """Generate a learning path using Gemini based on resume, job description, and days until interview."""
    try:
        logger.info("Starting learning path generation...")
        
        # Log input data (truncated for readability)
        logger.debug(f"Resume text (first 500 chars): {resume_text[:500]}...")
        logger.debug(f"Job Description (first 500 chars): {job_description[:500]}...")
        if days_until_interview is not None:
            logger.debug(f"Days until interview: {days_until_interview}")
        
        time_constraint = ""
        if days_until_interview is not None:
            time_constraint = f"\nIMPORTANT: The user has {days_until_interview} days to prepare. The total estimated time for the learning plan (sum of all modules) should fit within this period. Adjust the number of chapters, modules, and time estimates accordingly. Prioritize the most important topics for the job."
        
        prompt = f"""
        You are an expert career coach and technical interviewer. Analyze the following resume and job description to create a highly personalized interview preparation plan.
        
        RESUME (First 10,000 characters):
        {resume_text[:10000]}
        
        TARGET JOB DESCRIPTION:
        {job_description}
        
        Create a comprehensive, structured learning path with the following sections:
        
        1. TECHNICAL SKILLS ASSESSMENT:
           - Identify 3-4 key technical strengths from the resume that match the job requirements
           - Identify 4-5 technical gaps that need improvement
        
        2. CORE CONCEPT MODULES:
           For each major technical area required by the job:
           - Module title (specific to the technology/concept)
           - Key learning objectives (7-9 bullet points)
           - Estimated study time (1-4 hours per module)
           - Recommended resources (specific articles, documentation, tutorials)
           - Practice exercises (3-4 per module)
        
        Return the response as a JSON object with this EXACT structure:
        {{
          "chapters": [
            {{
              "id": "unique-id",
              "title": "Chapter Title",
              "modules": [
                {{
                  "id": "unique-module-id",
                  "title": "Module Title",
                  "completed": false,
                  "duration": "X hours",
                  "difficulty": "Beginner/Intermediate/Advanced",
                  "content": {{
                    "summary": "Brief overview of what this module covers",
                    "keyConcepts": [
                      {{"title": "Concept 1", "explanation": "Detailed explanation of concept 1 in 9-10 sentences."}},
                      {{"title": "Concept 2", "explanation": "Detailed explanation of concept 2 in 9-10 sentences."}}
                    ],
                    "codeExamples": [
                      {{
                        "language": "Any Language based on resume and skills",
                        "code": "Code snippet related to the topic",
                        "explanation": "Explanation of the above snippet"
                      }}
                    ],
                    "personalizedTips": ["Tip 1", "Tip 2"]
                  }}
                }}
              ],
              "completedModules": 0,
              "totalModules": 3
            }}
          ],
          "overallProgress": 0,
          "resumeMatchScore": 75,
          "strengths": ["strength1", "strength2"],
          "weakAreas": ["area1", "area2"],
          "timeEstimate": "20 hours",
          "interviewQuestions": [
            {{
              "id": "q1",
              "question": "Question text",
              "difficulty": "easy/medium/hard",
              "category": "technical/behavioral/system design",
              "hints": ["hint1", "hint2"],
              "sampleAnswer": "Structured answer"
            }}
          ]
        }}
        
        IMPORTANT:
        - Limit the response to 2 chapters, each with 1-2 modules.
        - The response must be STRICTLY valid JSON (no comments, no trailing commas, all property names in double quotes, no markdown, no truncation).
        - Include at least 3-5 chapters with 3-4 modules each
        - Each module must have a unique ID and title
        - Include code examples in the appropriate programming language
        - Difficulty must be one of: Beginner, Intermediate, or Advanced
        - Duration should be in format like "30 min" or "2 hours"
        - For each keyConcept, provide both a 'title' and a detailed 'explanation' (do NOT leave explanation blank; do NOT use placeholder text)
        - Make sure all required fields are present in the response
        - The response should be complete and ready to use in the frontend
        {time_constraint}
        """
        
        logger.info("Sending request to Gemini API...")
        start_time = time.time()
        
        try:
            response = model.generate_content(prompt, generation_config={
                "max_output_tokens": 4000,  # Increased for more comprehensive responses
                "temperature": 0.7,
            })
            
            process_time = time.time() - start_time
            logger.info(f"Received response from Gemini API in {process_time:.2f} seconds")
            
            if not response.text:
                error_msg = "No content generated by the model"
                logger.error(error_msg)
                raise ValueError(error_msg)
            
            # Log the raw response (first 500 chars to avoid log flooding)
            logger.debug(f"Raw AI response (first 500 chars): {response.text[:500]}...")
            
            # Process the response
            result = clean_json_response(response.text)
            
            # Validate the response structure
            if not result or 'chapters' not in result:
                raise ValueError("Invalid response format: missing required fields")
                
            # Ensure all required fields are present
            required_fields = ['chapters', 'overallProgress', 'resumeMatchScore', 
                             'strengths', 'weakAreas', 'timeEstimate', 'interviewQuestions']
            
            for field in required_fields:
                if field not in result:
                    logger.warning(f"Missing field in response: {field}")
                    if field == 'chapters':
                        result[field] = []
                    elif field in ['overallProgress', 'resumeMatchScore']:
                        result[field] = 0
                    elif field in ['strengths', 'weakAreas', 'interviewQuestions']:
                        result[field] = []
                    elif field == 'timeEstimate':
                        result[field] = "8 hours"
            
            # Ensure each chapter has required fields
            for chapter in result['chapters']:
                if 'id' not in chapter:
                    chapter['id'] = f"chapter-{uuid.uuid4().hex[:8]}"
                if 'title' not in chapter:
                    chapter['title'] = "Untitled Chapter"
                if 'modules' not in chapter:
                    chapter['modules'] = []
                if 'completedModules' not in chapter:
                    chapter['completedModules'] = 0
                if 'totalModules' not in chapter:
                    chapter['totalModules'] = len(chapter.get('modules', []))
                
                # Ensure each module has required fields
                for module in chapter['modules']:
                    if 'id' not in module:
                        module['id'] = f"module-{uuid.uuid4().hex[:8]}"
                    if 'title' not in module:
                        module['title'] = "Untitled Module"
                    if 'completed' not in module:
                        module['completed'] = False
                    if 'duration' not in module:
                        module['duration'] = "30 min"
                    if 'difficulty' not in module:
                        module['difficulty'] = "Beginner"
                    if 'content' not in module:
                        module['content'] = {
                            'summary': 'No summary available',
                            'keyConcepts': [],
                            'codeExamples': [],
                            'personalizedTips': []
                        }
            
            logger.info(f"Successfully parsed and validated AI response with {len(result['chapters'])} chapters")
            logger.debug(f"Response structure: {json.dumps({k: type(v).__name__ for k, v in result.items()}, indent=2)}")
            
            # Ensure chapters have required fields
            for chapter in result.get('chapters', []):
                if not isinstance(chapter, dict):
                    continue

                chapter['completedModules'] = chapter.get('completedModules', 0)

                # Ensure modules exist and are properly formatted
                modules = chapter.get('modules', [])
                if not isinstance(modules, list):
                    modules = []

                chapter['totalModules'] = len(modules)

                for module in modules:
                    if not isinstance(module, dict):
                        continue
                    module['completed'] = module.get('completed', False)

                    # --- Normalize keyConcepts to always be objects with title and explanation ---
                    content = module.get('content', {})
                    key_concepts = content.get('keyConcepts', [])
                    normalized = []
                    for kc in key_concepts:
                        if isinstance(kc, str):
                            normalized.append({
                                'title': kc,
                                'explanation': ''
                            })
                        elif isinstance(kc, dict) and 'title' in kc and 'explanation' in kc:
                            normalized.append(kc)
                    content['keyConcepts'] = normalized
                    module['content'] = content
            
            logger.debug(f"Raw Gemini response: {response.text}")
            
            # Fallback for missing fields
            required_fields = ['chapters', 'overallProgress', 'resumeMatchScore', 'strengths', 'weakAreas', 'timeEstimate', 'interviewQuestions']
            for field in required_fields:
                if field not in result:
                    logger.warning(f"Missing field in response: {field}")
                    if field == 'chapters':
                        result[field] = []
                    elif field in ['overallProgress', 'resumeMatchScore']:
                        result[field] = 0
                    elif field in ['strengths', 'weakAreas', 'interviewQuestions']:
                        result[field] = []
                    elif field == 'timeEstimate':
                        result[field] = "8 hours"
            
            return result
            
        except Exception as e:
            process_time = time.time() - start_time
            logger.error(f"Error during Gemini API call (took {process_time:.2f}s): {str(e)}")
            logger.error(f"Error type: {type(e).__name__}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            raise
        
    except Exception as e:
        logger.error(f"Error in generate_learning_path: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(
            status_code=500, 
            detail=f"Error generating learning path: {str(e)}"
        )

# API Endpoints
@app.post("/api/upload")
async def upload_file(
    file: UploadFile = File(...),
    job_description: str = Form(...),
    experience_level: ExperienceLevel = Form(ExperienceLevel.BEGINNER),
    interview_date: Optional[str] = Form(None)
):
    """
    Upload a resume file and generate a learning path based on the job description.
    """
    try:
        logger.info(f"Received upload request for file: {file.filename}")
        
        # Validate file
        if not file or not file.filename:
            raise HTTPException(status_code=400, detail="No file uploaded")
            
        if not allowed_file(file.filename):
            raise HTTPException(status_code=400, detail="File type not allowed. Please upload a PDF or DOCX file")
        
        # Extract text from the uploaded file
        logger.info("Extracting text from uploaded file...")
        resume_text = await extract_text_from_file(file)
        
        if not resume_text or len(resume_text.strip()) < 10:  # Basic validation
            raise HTTPException(status_code=400, detail="Could not extract meaningful text from the uploaded file")
        
        # Calculate days until interview
        days_until_interview = None
        if interview_date:
            from datetime import datetime
            try:
                today = datetime.now().date()
                interview_dt = datetime.strptime(interview_date, "%Y-%m-%d").date()
                days_until_interview = (interview_dt - today).days
                if days_until_interview < 1:
                    days_until_interview = 1
            except Exception as e:
                logger.warning(f"Could not parse interview_date: {interview_date}, error: {e}")
                days_until_interview = None
        
        logger.info("Generating learning path...")
        # Generate learning path
        learning_path = generate_learning_path(resume_text, job_description, days_until_interview=days_until_interview)
        
        if not isinstance(learning_path, dict):
            logger.error(f"Unexpected learning path format: {type(learning_path)}")
            learning_path = {}
        
        # Ensure all required fields are present with default values
        default_learning_path = {
            'chapters': [],
            'overallProgress': 0,
            'resumeMatchScore': 0,
            'strengths': [],
            'weakAreas': [],
            'timeEstimate': "8 hours",
            'interviewQuestions': []
        }
        
        # Update with actual values from learning_path
        result = {**default_learning_path, **learning_path}
        
        # Ensure chapters have required fields
        for chapter in result.get('chapters', []):
            if not isinstance(chapter, dict):
                continue
                
            chapter['completedModules'] = chapter.get('completedModules', 0)
            
            # Ensure modules exist and are properly formatted
            modules = chapter.get('modules', [])
            if not isinstance(modules, list):
                modules = []
                
            chapter['totalModules'] = len(modules)
            
            for module in modules:
                if not isinstance(module, dict):
                    continue
                module['completed'] = module.get('completed', False)

                # --- Normalize keyConcepts to always be objects with title and explanation ---
                content = module.get('content', {})
                key_concepts = content.get('keyConcepts', [])
                normalized = []
                for kc in key_concepts:
                    if isinstance(kc, str):
                        normalized.append({
                            'title': kc,
                            'explanation': ''
                        })
                    elif isinstance(kc, dict) and 'title' in kc and 'explanation' in kc:
                        normalized.append(kc)
                content['keyConcepts'] = normalized
                module['content'] = content
        
        logger.info("Successfully generated learning path")
        return result
        
    except HTTPException as he:
        logger.error(f"HTTP Exception: {str(he)}")
        raise
    except Exception as e:
        error_msg = f"Error in upload_file: {str(e)}"
        logger.error(f"{error_msg}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=error_msg)

@app.post("/api/learning-plan/{experience_level}")
async def get_learning_plan(
    experience_level: ExperienceLevel,
    request: LearningPlanRequest
):
    """
    Generate a learning plan based on experience level, resume text, and job description.
    """
    try:
        if not request.resume_text or not request.job_description:
            raise HTTPException(
                status_code=400,
                detail="Both resume_text and job_description are required"
            )
        
        # Generate learning path
        learning_path = generate_learning_path(request.resume_text, request.job_description)
        
        # Ensure all required fields are present
        required_fields = [
            'chapters', 'overallProgress', 'resumeMatchScore', 
            'strengths', 'weakAreas', 'timeEstimate', 'interviewQuestions'
        ]
        
        for field in required_fields:
            if field not in learning_path:
                if field == 'chapters':
                    learning_path[field] = []
                elif field in ['overallProgress', 'resumeMatchScore']:
                    learning_path[field] = 0
                elif field in ['strengths', 'weakAreas', 'interviewQuestions']:
                    learning_path[field] = []
                elif field == 'timeEstimate':
                    learning_path[field] = "8 hours"
        
        # Ensure chapters have required fields
        for chapter in learning_path.get('chapters', []):
            chapter['completedModules'] = chapter.get('completedModules', 0)
            chapter['totalModules'] = len(chapter.get('modules', []))
            
            for module in chapter.get('modules', []):
                module['completed'] = module.get('completed', False)
        
        return learning_path
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_learning_plan: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}

# Add middleware to handle CORS and errors
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    try:
        response = await call_next(request)
        return response
    except Exception as e:
        logger.error(f"Unhandled exception: {str(e)}\n{traceback.format_exc()}")
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": f"Internal server error: {str(e)}"},
        )

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models for request/response
class ModuleContent(BaseModel):
    summary: str
    keyConcepts: List[Union[str, Dict[str, str]]]
    codeExamples: List[Dict]
    personalizedTips: List[str]

class Module(BaseModel):
    id: str
    title: str
    completed: bool
    duration: str
    difficulty: str
    content: ModuleContent

class Chapter(BaseModel):
    id: str
    title: str
    completedModules: int
    totalModules: int
    modules: List[Module]

class LearningPlan(BaseModel):
    chapters: List[Chapter]

# Generate AI content using Gemini
def generate_ai_content(prompt: str, max_tokens: int = 500) -> str:
    logger.info("Generating AI content...")
    try:
        # Prepare the system and user messages
        messages = [
            {"role": "user", "parts": [prompt]}
        ]
        logger.debug(f"Sending request to Gemini with prompt: {prompt[:200]}...")  # Log first 200 chars
        
        # Generate content
        response = model.generate_content(
            contents=messages,
            generation_config={
                "max_output_tokens": max_tokens,
                "temperature": 0.7,
            }
        )
        
        logger.debug(f"Received response from Gemini")
        
        if not response.text:
            error_msg = "No content generated by the model"
            logger.error(error_msg)
            raise ValueError(error_msg)
            
        return response.text.strip()
    except Exception as e:
        error_msg = f"Error generating AI content: {str(e)}\n{traceback.format_exc()}"
        logger.error(error_msg)
        raise HTTPException(status_code=500, detail=error_msg)

# Generate a learning plan based on experience level
@app.get("/api/learning-plan/{experience_level}", response_model=LearningPlan)
async def get_learning_plan(experience_level: ExperienceLevel):
    logger.info(f"Generating learning plan for experience level: {experience_level}")
    try:
        # Test endpoint with static data that matches frontend expectations
        test_plan = {
            "chapters": [
                {
                    "id": "chapter-1",
                    "title": "Python Fundamentals",
                    "completedModules": 0,
                    "totalModules": 3,
                    "modules": [
                        {
                            "id": "module-1",
                            "title": "Introduction to Python",
                            "completed": False,
                            "duration": "30 minutes",
                            "difficulty": "easy",
                            "content": {
                                "summary": "This module introduces the basics of Python programming.",
                                "keyConcepts": [
                                    {"title": "Variables", "explanation": "Variables are used to store information to be referenced and manipulated in a program."},
                                    {"title": "Data Types", "explanation": "Data types specify the type of value a variable holds, such as integers, strings, and floats."},
                                    {"title": "Control Structures", "explanation": "Control structures manage the flow of a program, including if statements and loops."}
                                ],
                                "codeExamples": [
                                    {
                                        "code": "print('Hello, World!')",
                                        "explanation": "This code prints a greeting message to the console."
                                    }
                                ],
                                "personalizedTips": ["Practice writing Python code to reinforce your understanding."]
                            }
                        },
                        {
                            "id": "module-2",
                            "title": "Functions and Modules",
                            "completed": False,
                            "duration": "45 minutes",
                            "difficulty": "medium",
                            "content": {
                                "summary": "This module covers the use of functions and modules in Python.",
                                "keyConcepts": ["functions", "modules", "importing modules"],
                                "codeExamples": [
                                    {
                                        "code": "def greet(name): print(f'Hello, {name}!')",
                                        "explanation": "This code defines a function that takes a name as input and prints a personalized greeting."
                                    }
                                ],
                                "personalizedTips": ["Use functions to organize your code and make it reusable."]
                            }
                        },
                        {
                            "id": "module-3",
                            "title": "Data Structures and File Input/Output",
                            "completed": False,
                            "duration": "60 minutes",
                            "difficulty": "hard",
                            "content": {
                                "summary": "This module introduces data structures and file input/output operations in Python.",
                                "keyConcepts": ["lists", "dictionaries", "file input/output"],
                                "codeExamples": [
                                    {
                                        "code": "with open('example.txt', 'r') as file: print(file.read())",
                                        "explanation": "This code reads the contents of a file and prints it to the console."
                                    }
                                ],
                                "personalizedTips": ["Practice working with different data structures and file operations."]
                            }
                        }
                    ]
                }
            ]
        }
        return test_plan
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating learning plan: {str(e)}")

@app.post("/api/modules/{module_id}/complete")
async def mark_module_complete(module_id: str):
    # In a real app, you would update the database or data store here.
    # For now, just return success.
    return {"success": True}

@app.post("/api/company-questions")
async def get_company_questions(
    company: str = Body(...),
    role: str = Body(...),
    resume_text: str = Body(...),
    job_description: str = Body(...)
):
    """
    Generate company-specific interview questions and sample answers using Gemini.
    """
    prompt = f"""
    You are an expert technical interviewer. Generate 3-5 realistic, high-quality interview questions for a {role} position at {company}, based on the following resume and job description. For each question, provide:
    - question (string)
    - difficulty (easy/medium/hard)
    - category (e.g., Software Engineering, Database, System Design, etc.)
    - sampleAnswer (detailed, structured answer)
    Return a JSON array of objects with these fields. Strictly valid JSON, no markdown, no comments, no trailing commas.
    RESUME:
    {resume_text[:5000]}
    JOB DESCRIPTION:
    {job_description}
    """
    response = model.generate_content(prompt, generation_config={
        "max_output_tokens": 1200,
        "temperature": 0.7,
    })
    result = clean_json_response(response.text)
    if not isinstance(result, list):
        raise HTTPException(status_code=500, detail="AI did not return a list of questions")
    return {"questions": result}

@app.post("/api/interview-resources")
async def get_interview_resources(
    role: str = Body(...),
    skills: list = Body(...),
    job_description: str = Body(...)
):
    """
    Generate a list of high-quality, up-to-date online resources for interview preparation for the given role and skills.
    """
    prompt = f"""
    You are an expert career coach. Recommend 7-10 high-quality, up-to-date online resources (articles, tutorials, books, documentation, courses, repositories, etc.) for preparing for a {role} interview. The resources MUST be highly relevant to the following skills: {', '.join(skills)}. Use the job description for additional context and relevance. For each resource, provide:
    - title
    - url
    - type (e.g., Article, Book, Course, Documentation, Practice Platform, etc.)
    - category (e.g., Coding Interviews, Databases, System Design, etc.)
    Only include resources that are directly related to the skills and job description provided. Do NOT include generic resources. Return a JSON array of objects with these fields. Strictly valid JSON, no markdown, no comments, no trailing commas.
    JOB DESCRIPTION:
    {job_description}
    """
    response = model.generate_content(prompt, generation_config={
        "max_output_tokens": 1200,
        "temperature": 0.7,
    })
    result = clean_json_response(response.text)
    if not isinstance(result, list):
        raise HTTPException(status_code=500, detail="AI did not return a list of resources")
    return {"resources": result}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)