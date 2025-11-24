from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request, Body, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any, Union
import os
import json
import time
import logging
import traceback
import uuid
import re
from enum import Enum
from datetime import datetime, timedelta
import google.generativeai as genai
from dotenv import load_dotenv
import PyPDF2
import docx2txt
from tempfile import NamedTemporaryFile
import bcrypt
from jose import JWTError, jwt
import requests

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

# Authentication configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days
USERS_DB_FILE = "users.json"
security = HTTPBearer()

# User storage (simple JSON file for now)
def load_users() -> dict:
    """Load users from JSON file."""
    if os.path.exists(USERS_DB_FILE):
        try:
            with open(USERS_DB_FILE, 'r') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error loading users: {e}")
            return {}
    return {}

def save_users(users: dict):
    """Save users to JSON file."""
    try:
        with open(USERS_DB_FILE, 'w') as f:
            json.dump(users, f, indent=2)
    except Exception as e:
        logger.error(f"Error saving users: {e}")

def hash_password(password: str) -> str:
    """Hash a password using bcrypt."""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    """Verify a password against a hash."""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Get the current user from JWT token."""
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        users = load_users()
        if email not in users:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return {"email": email, "name": users[email].get("name", "")}
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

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

# Authentication models
class UserSignup(BaseModel):
    email: str = Field(..., description="User email address")
    password: str = Field(..., min_length=6, description="User password (minimum 6 characters)")
    name: str = Field(..., min_length=2, description="User name")

class UserLogin(BaseModel):
    email: str = Field(..., description="User email address")
    password: str = Field(..., description="User password")

class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict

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

    # Try to extract the outermost JSON object if there's text around it
    # Use a more robust approach: find the first { and matching } at the root level
    brace_count = 0
    start_idx = -1
    for i, char in enumerate(response_text):
        if char == '{':
            if start_idx == -1:
                start_idx = i
            brace_count += 1
        elif char == '}':
            brace_count -= 1
            if brace_count == 0 and start_idx != -1:
                # Found matching closing brace at root level
                response_text = response_text[start_idx:i+1]
                break
    else:
        # Fallback: try to find JSON object using regex
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            response_text = json_match.group(0)

    # Remove trailing commas before } or ]
    response_text = re.sub(r',(\s*[}\]])', r'\1', response_text)

    # Remove comments (single line // comments)
    response_text = re.sub(r'//.*?$', '', response_text, flags=re.MULTILINE)

    # Log the cleaned response for debugging
    logger.debug(f"Cleaned AI response for JSON parsing: {response_text}")

    try:
        parsed = json.loads(response_text)
        if isinstance(parsed, dict):
            return parsed
        else:
            logger.warning(f"Parsed JSON is not a dict: {type(parsed)}")
            return {}
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse JSON: {e}")
        logger.error(f"Response text that failed to parse: {response_text[:500]}")
        return {}

def calculate_threshold_score(resume_text: str, job_description: str) -> dict:
    """
    Calculate threshold score using weighted formula:
    THRESHOLD SCORE = 0.50 * SkillScore + 0.20 * ExperienceScore + 
                      0.15 * ResponsibilityScore + 0.10 * DomainScore + 
                      0.05 * SoftSkillScore
    
    Returns a dict with thresholdScore and individual scores.
    """
    try:
        logger.info("Calculating threshold score...")
        
        prompt = f"""
        You are an expert recruiter and career analyst. Analyze the following resume and job description to calculate detailed match scores.
        
        RESUME:
        {resume_text[:8000]}
        
        JOB DESCRIPTION:
        {job_description[:5000]}
        
        Analyze the resume against the job description and calculate match scores for each category. Return your response as a STRICTLY VALID JSON object with this EXACT structure (no markdown, no code blocks, no comments):
        
        {{
            "skillScore": 75,
            "experienceScore": 80,
            "responsibilityScore": 70,
            "domainScore": 65,
            "softSkillScore": 85
        }}
        
        Scoring Guidelines (each score must be a number between 0 and 100):
        - skillScore: Technical skills match (programming languages, tools, frameworks). Compare skills mentioned in resume vs required in job description. Score 0-100.
        - experienceScore: Years and relevance of work experience. Consider years of experience, career progression, and relevance to job requirements. Score 0-100.
        - responsibilityScore: Match between resume responsibilities and job requirements. How well do past responsibilities align with required duties? Score 0-100.
        - domainScore: Industry/domain knowledge and experience match (e.g., fintech, healthcare, e-commerce). Score 0-100.
        - softSkillScore: Evidence of soft skills in resume that match job requirements (communication, leadership, teamwork, problem-solving). Score 0-100.
        
        CRITICAL REQUIREMENTS:
        1. Return ONLY valid JSON - no markdown formatting, no code blocks (no ```json or ```), no explanations outside the JSON
        2. Each score must be a number (integer or float) between 0 and 100
        3. All five scores must be present in the response
        4. Property names must be exactly: "skillScore", "experienceScore", "responsibilityScore", "domainScore", "softSkillScore"
        5. No trailing commas, no comments
        
        Example of valid response:
        {{"skillScore": 75, "experienceScore": 80, "responsibilityScore": 70, "domainScore": 65, "softSkillScore": 85}}
        """
        
        logger.debug("Sending request to Gemini for threshold score calculation...")
        response = model.generate_content(prompt, generation_config={
            "max_output_tokens": 500,
            "temperature": 0.3,  # Lower temperature for more consistent scoring
        })
        
        if not response.text:
            logger.warning("No response from Gemini for threshold score, using default scores")
            return {
                "skillScore": 50,
                "experienceScore": 50,
                "responsibilityScore": 50,
                "domainScore": 50,
                "softSkillScore": 50,
                "thresholdScore": 50.0
            }
        
        # Log the raw response for debugging
        logger.info(f"Raw Gemini threshold score response: {response.text[:500]}...")
        
        # Parse the response
        scores_data = clean_json_response(response.text)
        
        # Log parsed scores data
        logger.info(f"Parsed scores data: {scores_data}")
        
        # Validate that we got scores data
        if not scores_data or not isinstance(scores_data, dict):
            logger.warning("Failed to parse scores data as JSON, using defaults")
            scores_data = {}
        
        # Extract individual scores with defaults, handle conversion errors
        try:
            skill_score = float(scores_data.get("skillScore", 50))
            experience_score = float(scores_data.get("experienceScore", 50))
            responsibility_score = float(scores_data.get("responsibilityScore", 50))
            domain_score = float(scores_data.get("domainScore", 50))
            soft_skill_score = float(scores_data.get("softSkillScore", 50))
        except (ValueError, TypeError) as e:
            logger.error(f"Error converting scores to float: {e}, using defaults")
            skill_score = 50.0
            experience_score = 50.0
            responsibility_score = 50.0
            domain_score = 50.0
            soft_skill_score = 50.0
        
        # Ensure scores are in valid range [0, 100]
        skill_score = max(0, min(100, skill_score))
        experience_score = max(0, min(100, experience_score))
        responsibility_score = max(0, min(100, responsibility_score))
        domain_score = max(0, min(100, domain_score))
        soft_skill_score = max(0, min(100, soft_skill_score))
        
        # Calculate weighted threshold score
        threshold_score = (
            0.50 * skill_score +
            0.20 * experience_score +
            0.15 * responsibility_score +
            0.10 * domain_score +
            0.05 * soft_skill_score
        )
        
        result = {
            "skillScore": round(skill_score, 2),
            "experienceScore": round(experience_score, 2),
            "responsibilityScore": round(responsibility_score, 2),
            "domainScore": round(domain_score, 2),
            "softSkillScore": round(soft_skill_score, 2),
            "thresholdScore": round(threshold_score, 2)
        }
        
        logger.info(f"Calculated threshold score: {threshold_score:.2f}")
        logger.debug(f"Individual scores: {result}")
        
        return result
        
    except Exception as e:
        logger.error(f"Error calculating threshold score: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        # Return default scores on error
        return {
            "skillScore": 50.0,
            "experienceScore": 50.0,
            "responsibilityScore": 50.0,
            "domainScore": 50.0,
            "softSkillScore": 50.0,
            "thresholdScore": 50.0
        }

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
            # Calculate estimated hours available (assuming 2-4 hours per day)
            hours_per_day = 3  # Average study time per day
            total_hours_available = days_until_interview * hours_per_day
            
            # Determine structure based on days
            if days_until_interview <= 7:
                min_chapters, max_chapters = 2, 3
                min_modules_per_chapter, max_modules_per_chapter = 2, 3
                min_total_modules, max_total_modules = 4, 8
                description = "urgent preparation - focus on absolute essentials"
            elif days_until_interview <= 14:
                min_chapters, max_chapters = 3, 4
                min_modules_per_chapter, max_modules_per_chapter = 2, 3
                min_total_modules, max_total_modules = 6, 12
                description = "moderate preparation time - cover key topics"
            else:
                min_chapters, max_chapters = 4, 5
                min_modules_per_chapter, max_modules_per_chapter = 3, 4
                min_total_modules, max_total_modules = 12, 20
                description = "comprehensive preparation - thorough coverage"
            
            time_constraint = f"""
🚨🚨🚨 CRITICAL: READ THIS FIRST - THIS IS THE MOST IMPORTANT INSTRUCTION 🚨🚨🚨

The user has ONLY {days_until_interview} days ({total_hours_available} hours assuming 3 hours/day) until their interview.

═══════════════════════════════════════════════════════════════════════════════
MANDATORY STRUCTURE - YOU MUST FOLLOW THESE EXACT NUMBERS:
═══════════════════════════════════════════════════════════════════════════════

REQUIRED STRUCTURE FOR {days_until_interview} DAYS:
- Number of chapters: {min_chapters} to {max_chapters} chapters
- Modules per chapter: {min_modules_per_chapter} to {max_modules_per_chapter} modules EACH
- MINIMUM TOTAL MODULES REQUIRED: {min_total_modules} modules (across ALL chapters)
- MAXIMUM TOTAL MODULES ALLOWED: {max_total_modules} modules (across ALL chapters)
- Preparation type: {description}

CRITICAL RULES (VIOLATION OF THESE WILL RESULT IN INVALID RESPONSE):
1. You MUST create at least {min_chapters} chapters (minimum {min_chapters}, maximum {max_chapters})
2. EACH chapter MUST contain at least {min_modules_per_chapter} modules (minimum {min_modules_per_chapter} per chapter, maximum {max_modules_per_chapter} per chapter)
3. The TOTAL count of ALL modules across ALL chapters MUST be at least {min_total_modules} modules
4. DO NOT create only 1 module per chapter - that is FORBIDDEN
5. DO NOT create only 2 total modules - that is FORBIDDEN
6. If you create {min_chapters} chapters, each must have at least {min_modules_per_chapter} modules = minimum {min_chapters * min_modules_per_chapter} modules total
7. If you create {max_chapters} chapters, each should have {min_modules_per_chapter}-{max_modules_per_chapter} modules

SPECIFIC EXAMPLE FOR {days_until_interview} DAYS:
- Option 1: Create {min_chapters} chapters, each with {min_modules_per_chapter} modules = {min_chapters * min_modules_per_chapter} modules total ✓
- Option 2: Create {min_chapters} chapters, each with {max_modules_per_chapter} modules = {min_chapters * max_modules_per_chapter} modules total ✓
- Option 3: Create {max_chapters} chapters, each with {min_modules_per_chapter} modules = {max_chapters * min_modules_per_chapter} modules total ✓
- WRONG: Create 2 chapters with 1 module each = 2 modules total ✗ FORBIDDEN
- WRONG: Create 1 chapter with 2 modules = 2 modules total ✗ FORBIDDEN

ADDITIONAL REQUIREMENTS:
- Calculate the total time for all modules and ensure it does NOT exceed {total_hours_available} hours
- Prioritize the MOST CRITICAL topics that directly match the job requirements
- Make each module's duration realistic (typically 1-3 hours per module for urgent preparation)
- The timeEstimate field should reflect the total time needed (should be ≤ {total_hours_available} hours)
- Distribute modules evenly across chapters

REMEMBER: The minimum total modules is {min_total_modules}. You CANNOT create fewer than {min_total_modules} modules.
═══════════════════════════════════════════════════════════════════════════════"""
        else:
            # Default structure when days are not specified
            time_constraint = """
═══════════════════════════════════════════════════════════════════════════════
STRUCTURE REQUIREMENTS:
═══════════════════════════════════════════════════════════════════════════════

MANDATORY STRUCTURE REQUIREMENTS (YOU MUST FOLLOW THESE EXACTLY):
- Create 4-5 chapters
- Each chapter must have 3-4 modules
- MINIMUM TOTAL MODULES: 12 modules (across all chapters)
- MAXIMUM TOTAL MODULES: 20 modules (across all chapters)

YOU MUST:
1. Create EXACTLY 4-5 chapters (not less, not more)
2. Each chapter MUST have 3-4 modules
3. The TOTAL number of modules across ALL chapters MUST be between 12 and 20
4. DO NOT create only 2 modules. The minimum is 12 modules total.
5. Distribute modules evenly across chapters
═══════════════════════════════════════════════════════════════════════════════"""
        
        prompt = f"""
        You are an expert career coach and technical interviewer. Analyze the following resume and job description to create a FULL-FLEDGED, comprehensive interview preparation plan.
        
        ⚠️ IMPORTANT: You MUST create a COMPLETE learning plan with the EXACT number of chapters and modules specified in the time constraint section below. DO NOT create minimal content. Create FULL, DETAILED modules.
        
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
        
        {time_constraint}
        
        IMPORTANT INSTRUCTIONS:
        - The response must be STRICTLY valid JSON (no comments, no trailing commas, all property names in double quotes, no markdown, no truncation).
        - Each module must have a unique ID and title
        - Include code examples in the appropriate programming language
        - Difficulty must be one of: Beginner, Intermediate, or Advanced
        - Duration should be in format like "30 min" or "2 hours"
        - For each keyConcept, provide both a 'title' and a detailed 'explanation' (do NOT leave explanation blank; do NOT use placeholder text)
        - Make sure all required fields are present in the response
        - The response should be complete and ready to use in the frontend
        
        ⚠️ FINAL REMINDER - BEFORE YOU GENERATE THE RESPONSE:
        - Review the time constraint section above CAREFULLY
        - Count the number of chapters you're creating - it MUST match the requirement
        - Count the modules in EACH chapter - each chapter MUST have the minimum required modules
        - Count the TOTAL modules across ALL chapters - it MUST meet the minimum requirement
        - DO NOT create only 1 module per chapter
        - DO NOT create only 2 total modules
        - Create FULL, DETAILED content for each module - not minimal placeholders
        - The number of chapters and modules MUST be determined by the time constraint above - follow those guidelines EXACTLY
        """
        
        logger.info("Sending request to Gemini API...")
        start_time = time.time()
        
        try:
            response = model.generate_content(prompt, generation_config={
                "max_output_tokens": 8000,  # Increased to allow for more modules and comprehensive content
                "temperature": 0.7,
            })
            
            process_time = time.time() - start_time
            logger.info(f"Received response from Gemini API in {process_time:.2f} seconds")
            
            if not response.text:
                error_msg = "No content generated by the model"
                logger.error(error_msg)
                raise ValueError(error_msg)
            
            # Log the raw response (first 1000 chars to see more context)
            logger.debug(f"Raw AI response (first 1000 chars): {response.text[:1000]}...")
            logger.debug(f"Raw AI response length: {len(response.text)}")
            
            # Process the response
            result = clean_json_response(response.text)
            
            # Validate the response structure - be more lenient
            if not result or not isinstance(result, dict):
                logger.warning("Empty or invalid result from Gemini, creating default structure")
                result = {'chapters': []}
            elif 'chapters' not in result:
                logger.warning("No 'chapters' field in response, checking if we can extract it...")
                # Try to extract chapters from nested structure
                if 'modules' in result:
                    logger.warning("Found 'modules' instead of 'chapters', wrapping it")
                    result = {'chapters': [{'id': 'chapter-1', 'title': 'Learning Path', 'modules': result.get('modules', []), 'completedModules': 0, 'totalModules': len(result.get('modules', []))}]}
                else:
                    logger.warning("No 'chapters' field found, initializing with empty list")
                    result['chapters'] = []
                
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
            
            # VALIDATE AND FIX MODULE COUNT BASED ON DAYS
            if days_until_interview is not None:
                # Calculate expected minimums
                if days_until_interview <= 7:
                    min_chapters_req, max_chapters_req = 2, 3
                    min_modules_per_chapter_req, max_modules_per_chapter_req = 2, 3
                    min_total_modules_req, max_total_modules_req = 4, 8
                elif days_until_interview <= 14:
                    min_chapters_req, max_chapters_req = 3, 4
                    min_modules_per_chapter_req, max_modules_per_chapter_req = 2, 3
                    min_total_modules_req, max_total_modules_req = 6, 12
                else:
                    min_chapters_req, max_chapters_req = 4, 5
                    min_modules_per_chapter_req, max_modules_per_chapter_req = 3, 4
                    min_total_modules_req, max_total_modules_req = 12, 20
                
                # Count actual modules
                total_modules = sum(len(ch.get('modules', [])) for ch in result.get('chapters', []))
                num_chapters = len(result.get('chapters', []))
                
                logger.info(f"Module validation: Found {num_chapters} chapters with {total_modules} total modules (required: {min_total_modules_req}-{max_total_modules_req})")
                
                # Fix if insufficient modules
                if total_modules < min_total_modules_req or num_chapters < min_chapters_req:
                    logger.warning(f"INSUFFICIENT MODULES: Got {total_modules} modules in {num_chapters} chapters, but need at least {min_total_modules_req} modules in {min_chapters_req} chapters. Fixing...")
                    
                    # Ensure minimum chapters
                    while num_chapters < min_chapters_req:
                        new_chapter = {
                            'id': f"chapter-{uuid.uuid4().hex[:8]}",
                            'title': f"Additional Chapter {num_chapters + 1}",
                            'modules': [],
                            'completedModules': 0,
                            'totalModules': 0
                        }
                        result['chapters'].append(new_chapter)
                        num_chapters += 1
                    
                    # Ensure each chapter has minimum modules
                    for chapter in result['chapters']:
                        modules = chapter.get('modules', [])
                        while len(modules) < min_modules_per_chapter_req:
                            new_module = {
                                'id': f"module-{uuid.uuid4().hex[:8]}",
                                'title': f"Additional Module {len(modules) + 1}",
                                'completed': False,
                                'duration': "1 hour",
                                'difficulty': "Beginner",
                                'content': {
                                    'summary': 'This module covers essential topics for interview preparation.',
                                    'keyConcepts': [
                                        {'title': 'Key Concept', 'explanation': 'Important concept to understand for the interview.'}
                                    ],
                                    'codeExamples': [],
                                    'personalizedTips': ['Focus on understanding the core concepts.']
                                }
                            }
                            modules.append(new_module)
                        chapter['modules'] = modules
                        chapter['totalModules'] = len(modules)
                    
                    # Recalculate total
                    total_modules = sum(len(ch.get('modules', [])) for ch in result.get('chapters', []))
                    logger.info(f"Fixed: Now have {num_chapters} chapters with {total_modules} total modules")
            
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
        # Don't raise HTTPException - return None so the caller can handle it gracefully
        # The threshold score calculation should still succeed
        return None

# API Endpoints
@app.post("/api/upload")
async def upload_file(
    file: UploadFile = File(...),
    job_description: str = Form(...),
    experience_level: ExperienceLevel = Form(ExperienceLevel.BEGINNER),
    interview_date: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user)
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
        
        logger.info("Calculating threshold score...")
        # Calculate threshold score using weighted formula - DO THIS FIRST
        threshold_scores = calculate_threshold_score(resume_text, job_description)
        logger.info(f"Threshold scores calculated: {threshold_scores}")
        
        # Initialize complete default learning path structure - MUST have all fields for frontend
        default_learning_path = {
            'chapters': [],  # Required - array must exist even if empty
            'overallProgress': 0,  # Required for Dashboard
            'resumeMatchScore': 0,  # Optional but good to have
            'strengths': [],  # Required for ProgressHeader
            'weakAreas': [],  # Required for ProgressHeader
            'timeEstimate': "8 hours",  # Required for ProgressHeader
            'interviewQuestions': []  # Optional but good to have
        }
        
        # Try to generate learning path, but don't let failures block threshold score
        learning_path = default_learning_path.copy()
        try:
            logger.info("Generating learning path...")
            generated_path = generate_learning_path(resume_text, job_description, days_until_interview=days_until_interview)
            
            if generated_path is None:
                logger.warning("Learning path generation returned None, using default structure")
            elif isinstance(generated_path, dict):
                # Merge with defaults to ensure all fields are present
                learning_path = {**default_learning_path, **generated_path}
                logger.info("Successfully generated learning path")
            else:
                logger.warning(f"Learning path generation returned unexpected format: {type(generated_path)}")
        except HTTPException as he:
            # Catch HTTPException specifically so it doesn't propagate and block threshold score
            logger.error(f"HTTP error generating learning path (but continuing with threshold score): {str(he.detail)}")
            # Continue with default learning path structure - threshold score will still be returned
        except Exception as e:
            logger.error(f"Error generating learning path (but continuing with threshold score): {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            # Continue with default learning path structure - threshold score will still be returned
        
        # Start with the learning path (default or generated) - ensure it's a proper dict
        result = learning_path.copy() if isinstance(learning_path, dict) else default_learning_path.copy()
        
        # CRITICAL: Add threshold score and individual scores - these MUST always be present
        logger.info(f"Threshold scores to add: {threshold_scores}")
        result['thresholdScore'] = float(threshold_scores.get('thresholdScore', 50.0))
        result['skillScore'] = float(threshold_scores.get('skillScore', 50.0))
        result['experienceScore'] = float(threshold_scores.get('experienceScore', 50.0))
        result['responsibilityScore'] = float(threshold_scores.get('responsibilityScore', 50.0))
        result['domainScore'] = float(threshold_scores.get('domainScore', 50.0))
        result['softSkillScore'] = float(threshold_scores.get('softSkillScore', 50.0))
        
        # Ensure chapters is always an array (not None, not missing)
        if 'chapters' not in result or result['chapters'] is None:
            result['chapters'] = []
        elif not isinstance(result['chapters'], list):
            logger.warning(f"chapters is not a list: {type(result['chapters'])}, converting to empty list")
            result['chapters'] = []
        
        # Log final result to verify
        logger.info(f"Final result thresholdScore: {result.get('thresholdScore')}")
        logger.info(f"All threshold-related scores in result: thresholdScore={result.get('thresholdScore')}, skillScore={result.get('skillScore')}")
        
        # Ensure ALL required fields are present with proper defaults for Dashboard
        required_fields = {
            'chapters': [],
            'overallProgress': 0,
            'resumeMatchScore': result.get('thresholdScore', 0),  # Use threshold score as match score
            'strengths': [],
            'weakAreas': [],
            'timeEstimate': "8 hours",
            'interviewQuestions': []
        }
        
        # Fill in any missing required fields
        for field, default_value in required_fields.items():
            if field not in result or result[field] is None:
                result[field] = default_value
                logger.warning(f"Missing required field '{field}', using default: {default_value}")
        
        # Ensure chapters is always a list
        if not isinstance(result['chapters'], list):
            result['chapters'] = []
        
        # Ensure chapters have required fields (for LearningNavigator component)
        for chapter in result['chapters']:
            if not isinstance(chapter, dict):
                logger.warning(f"Invalid chapter format: {type(chapter)}, skipping")
                continue
                
            # Ensure chapter has all required fields
            if 'id' not in chapter or not chapter['id']:
                chapter['id'] = f"chapter-{uuid.uuid4().hex[:8]}"
            if 'title' not in chapter:
                chapter['title'] = "Untitled Chapter"
            if 'modules' not in chapter or not isinstance(chapter['modules'], list):
                chapter['modules'] = []
            chapter['completedModules'] = chapter.get('completedModules', 0)
            chapter['totalModules'] = len(chapter.get('modules', []))
            
            # Ensure modules have required fields
            for module in chapter['modules']:
                if not isinstance(module, dict):
                    logger.warning(f"Invalid module format: {type(module)}, skipping")
                    continue
                    
                # Ensure module has all required fields
                if 'id' not in module or not module['id']:
                    module['id'] = f"module-{uuid.uuid4().hex[:8]}"
                if 'title' not in module:
                    module['title'] = "Untitled Module"
                if 'completed' not in module:
                    module['completed'] = False
                if 'duration' not in module:
                    module['duration'] = "30 min"
                if 'difficulty' not in module:
                    module['difficulty'] = "Beginner"
                    
                # Ensure content exists and has proper structure
                if 'content' not in module:
                    module['content'] = {}
                
                content = module['content']
                if not isinstance(content, dict):
                    content = {}
                    module['content'] = content
                
                # Ensure content has required fields
                if 'summary' not in content:
                    content['summary'] = ''
                if 'keyConcepts' not in content or not isinstance(content['keyConcepts'], list):
                    content['keyConcepts'] = []
                if 'codeExamples' not in content or not isinstance(content['codeExamples'], list):
                    content['codeExamples'] = []
                if 'personalizedTips' not in content or not isinstance(content['personalizedTips'], list):
                    content['personalizedTips'] = []

                # Normalize keyConcepts to always be objects with title and explanation
                key_concepts = content.get('keyConcepts', [])
                normalized = []
                for kc in key_concepts:
                    if isinstance(kc, str):
                        normalized.append({
                            'title': kc,
                            'explanation': ''
                        })
                    elif isinstance(kc, dict) and 'title' in kc:
                        # Ensure explanation exists
                        if 'explanation' not in kc:
                            kc['explanation'] = ''
                        normalized.append(kc)
                content['keyConcepts'] = normalized
        
        # Final validation - ensure threshold score is always present and valid
        if 'thresholdScore' not in result or result['thresholdScore'] is None or not isinstance(result['thresholdScore'], (int, float)):
            logger.error("WARNING: thresholdScore is missing, None, or invalid in response!")
            result['thresholdScore'] = 50.0
        
        # Calculate overall progress if not set
        if 'overallProgress' not in result or result['overallProgress'] is None:
            total_modules = sum(ch.get('totalModules', 0) for ch in result['chapters'])
            completed_modules = sum(ch.get('completedModules', 0) for ch in result['chapters'])
            result['overallProgress'] = int((completed_modules / total_modules * 100)) if total_modules > 0 else 0
        
        logger.info("Successfully prepared response with all required fields")
        logger.info(f"Response includes thresholdScore: {result.get('thresholdScore')}")
        logger.info(f"Response includes {len(result.get('chapters', []))} chapters")
        logger.info(f"Response keys: {list(result.keys())}")
        
        return result
        
    except HTTPException as he:
        logger.error(f"HTTP Exception: {str(he)}")
        raise
    except Exception as e:
        logger.error(f"Error in upload_file: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error in upload_file: {str(e)}")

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

# Authentication endpoints
@app.post("/api/auth/signup", response_model=Token)
async def signup(user_data: UserSignup):
    """Register a new user."""
    try:
        users = load_users()
        
        # Check if user already exists
        if user_data.email in users:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
        
        # Hash password and save user
        hashed_password = hash_password(user_data.password)
        users[user_data.email] = {
            "email": user_data.email,
            "name": user_data.name,
            "password": hashed_password,
            "created_at": datetime.utcnow().isoformat()
        }
        save_users(users)
        
        # Create access token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user_data.email},
            expires_delta=access_token_expires
        )
        
        logger.info(f"User registered: {user_data.email}")
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {"email": user_data.email, "name": user_data.name}
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in signup: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.post("/api/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    """Login and get access token."""
    try:
        users = load_users()
        
        # Check if user exists
        if user_data.email not in users:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password"
            )
        
        # Verify password
        stored_user = users[user_data.email]
        if not verify_password(user_data.password, stored_user["password"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password"
            )
        
        # Create access token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user_data.email},
            expires_delta=access_token_expires
        )
        
        logger.info(f"User logged in: {user_data.email}")
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {"email": user_data.email, "name": stored_user.get("name", "")}
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in login: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/api/auth/me")
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    """Get current user information."""
    return current_user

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

# Exam endpoints
class ExamRequest(BaseModel):
    learning_plan: dict
    resume_text: Optional[str] = None
    job_description: Optional[str] = None

class ExamSubmission(BaseModel):
    exam_id: str
    answers: List[Dict[str, Any]]

@app.post("/api/exam/generate")
async def generate_exam(
    request: ExamRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Generate an AI-proctored final exam based on the completed learning plan.
    """
    try:
        learning_plan = request.learning_plan
        resume_text = request.resume_text or ""
        job_description = request.job_description or ""
        
        # Extract all topics from completed modules
        all_topics = []
        for chapter in learning_plan.get('chapters', []):
            for module in chapter.get('modules', []):
                if module.get('completed', False):
                    all_topics.append({
                        'title': module.get('title', ''),
                        'content': module.get('content', {}),
                        'difficulty': module.get('difficulty', 'Beginner')
                    })
        
        if not all_topics:
            raise HTTPException(status_code=400, detail="No completed modules found. Please complete all modules first.")
        
        # Extract detailed learning content from all completed modules
        detailed_content = []
        for chapter in learning_plan.get('chapters', []):
            for module in chapter.get('modules', []):
                if module.get('completed', False):
                    module_content = {
                        'title': module.get('title', ''),
                        'difficulty': module.get('difficulty', 'Beginner'),
                        'summary': module.get('content', {}).get('summary', ''),
                        'keyConcepts': module.get('content', {}).get('keyConcepts', []),
                        'codeExamples': module.get('content', {}).get('codeExamples', []),
                        'personalizedTips': module.get('content', {}).get('personalizedTips', [])
                    }
                    detailed_content.append(module_content)
        
        # Create comprehensive content summary
        content_summary = ""
        for idx, content in enumerate(detailed_content, 1):
            concepts_text = ""
            if isinstance(content.get('keyConcepts'), list):
                for concept in content.get('keyConcepts', []):
                    if isinstance(concept, dict):
                        concepts_text += f"\n    - {concept.get('title', '')}: {concept.get('explanation', '')[:200]}"
                    else:
                        concepts_text += f"\n    - {concept}"
            
            code_examples_text = ""
            if isinstance(content.get('codeExamples'), list):
                for code_ex in content.get('codeExamples', []):
                    if isinstance(code_ex, dict):
                        code_examples_text += f"\n    Language: {code_ex.get('language', '')}\n    Code: {code_ex.get('code', '')[:150]}"
            
            content_summary += f"""
MODULE {idx}: {content.get('title', '')}
- Difficulty: {content.get('difficulty', 'Beginner')}
- Summary: {content.get('summary', '')}
- Key Concepts:{concepts_text}
- Code Examples:{code_examples_text}
- Tips: {', '.join(content.get('personalizedTips', []))}
---
"""
        
        prompt = f"""
        You are an expert technical interviewer creating a comprehensive final exam. Generate exam questions STRICTLY based on the following completed learning modules content. The questions MUST test understanding of the specific concepts, code examples, and topics covered in these modules.
        
        COMPLETED LEARNING MODULES CONTENT (THIS IS YOUR PRIMARY SOURCE):
        {content_summary}
        
        RESUME CONTEXT (for additional context only):
        {resume_text[:2000] if resume_text else "Not provided"}
        
        JOB DESCRIPTION (for additional context only):
        {job_description[:1500] if job_description else "Not provided"}
        
        CRITICAL REQUIREMENTS:
        1. ALL questions MUST be directly related to the learning content provided above
        2. Questions should test understanding of the key concepts, code examples, and summaries from the modules
        3. Use the specific terminology and concepts mentioned in the learning modules
        4. Reference the code examples and explanations from the modules where applicable
        5. ALL questions MUST be MULTIPLE CHOICE QUESTIONS (MCQs) ONLY - no coding, essay, or short answer questions
        
        Create a comprehensive exam with ONLY Multiple Choice Questions:
        - 50% technical questions based on key concepts from the modules
        - 30% practical application questions using code examples and scenarios from the modules
        - 20% conceptual questions testing understanding of module summaries and tips
        
        For each question, provide:
        - id: unique identifier
        - question: the question text
        - type: MUST be "multiple_choice" (ALL questions must be MCQs)
        - difficulty: "easy", "medium", or "hard"
        - category: technical category
        - options: array of exactly 4 options (A, B, C, D)
        - correct_answer: the correct option (e.g., "Option A", "Option B", etc.)
        - points: points for this question (1-5)
        - explanation: brief explanation of why the correct answer is correct
        
        Return a JSON object with this structure:
        {{
            "exam_id": "exam-{uuid.uuid4().hex[:8]}",
            "title": "Final Assessment Exam",
            "total_questions": 10,
            "total_points": 50,
            "time_limit_minutes": 60,
            "questions": [
                {{
                    "id": "q1",
                    "question": "Question text here",
                    "type": "multiple_choice",
                    "difficulty": "medium",
                    "category": "Technical",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correct_answer": "Option B",
                    "points": 3,
                    "explanation": "Explanation of why this is correct"
                }}
            ]
        }}
        
        IMPORTANT:
        - Return STRICTLY valid JSON (no markdown, no code blocks, no comments)
        - Include EXACTLY 10 Multiple Choice Questions total (not more, not less)
        - ALL questions MUST be type "multiple_choice" - NO other question types allowed
        - Each question MUST have exactly 4 options
        - ALL questions MUST be based on the learning modules content provided above
        - Do NOT create generic questions - every question must relate to specific concepts, code, or topics from the modules
        - Reference specific module titles, concepts, or code examples in questions where appropriate
        - Questions should test deep understanding of the completed learning content
        - Use terminology and examples directly from the learning modules
        """
        
        logger.info("Generating final exam questions...")
        response = model.generate_content(prompt, generation_config={
            "max_output_tokens": 4000,
            "temperature": 0.7,
        })
        
        if not response.text:
            raise HTTPException(status_code=500, detail="Failed to generate exam questions")
        
        exam_data = clean_json_response(response.text)
        
        # Ensure exam_id exists
        if 'exam_id' not in exam_data:
            exam_data['exam_id'] = f"exam-{uuid.uuid4().hex[:8]}"
        
        logger.info(f"Generated exam with {len(exam_data.get('questions', []))} questions")
        return exam_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating exam: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error generating exam: {str(e)}")

@app.post("/api/exam/submit")
async def submit_exam(
    submission: ExamSubmission,
    current_user: dict = Depends(get_current_user)
):
    """
    Submit exam answers and get auto-graded results.
    """
    try:
        exam_id = submission.exam_id
        answers = submission.answers
        
        # In a real app, you would fetch the exam from database
        # For now, we'll need the exam questions to grade
        # This is a simplified version - in production, store exam in database
        
        logger.info(f"Grading exam {exam_id} with {len(answers)} answers")
        
        # Create grading prompt
        answers_text = json.dumps(answers, indent=2)
        
        prompt = f"""
        You are an expert exam grader. Grade the following exam answers.
        
        EXAM ANSWERS:
        {answers_text}
        
        For each answer, provide:
        - question_id: the question ID
        - score: points awarded (0 to max_points)
        - feedback: detailed feedback on the answer
        - is_correct: boolean indicating if answer is correct
        
        Return a JSON object with this structure:
        {{
            "exam_id": "{exam_id}",
            "total_score": 45,
            "max_score": 50,
            "percentage": 90,
            "grade": "A",
            "results": [
                {{
                    "question_id": "q1",
                    "score": 3,
                    "max_points": 3,
                    "is_correct": true,
                    "feedback": "Excellent answer! You demonstrated strong understanding."
                }}
            ],
            "overall_feedback": "Overall feedback on performance",
            "strengths": ["strength1", "strength2"],
            "areas_for_improvement": ["area1", "area2"]
        }}
        
        IMPORTANT:
        - Return STRICTLY valid JSON (no markdown, no code blocks)
        - Be fair but thorough in grading
        - Provide constructive feedback
        - Calculate percentage and letter grade (A: 90-100%, B: 80-89%, C: 70-79%, D: 60-69%, F: <60%)
        """
        
        response = model.generate_content(prompt, generation_config={
            "max_output_tokens": 2000,
            "temperature": 0.3,  # Lower temperature for consistent grading
        })
        
        if not response.text:
            raise HTTPException(status_code=500, detail="Failed to grade exam")
        
        grading_result = clean_json_response(response.text)
        
        # Ensure exam_id is included
        grading_result['exam_id'] = exam_id
        
        # Check if user passed (>=70%) and issue NFT certificate
        percentage = grading_result.get('percentage', 0)
        if percentage >= 70:
            try:
                logger.info(f"User passed exam with {percentage}%. Issuing NFT certificate...")
                certificate_info = await issue_nft_certificate(
                    current_user['email'],
                    current_user['name'],
                    percentage,
                    grading_result.get('grade', 'C'),
                    exam_id
                )
                grading_result['certificate'] = certificate_info
                logger.info(f"Certificate issued successfully: {certificate_info.get('ipfs_hash')}")
            except Exception as cert_error:
                logger.error(f"Error issuing certificate: {str(cert_error)}")
                # Don't fail the exam submission if certificate issuance fails
                grading_result['certificate'] = None
        
        logger.info(f"Graded exam {exam_id}: {grading_result.get('percentage', 0)}%")
        return grading_result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error grading exam: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error grading exam: {str(e)}")

@app.get("/api/exam/check-eligibility")
async def check_exam_eligibility(
    current_user: dict = Depends(get_current_user)
):
    """
    Check if user has completed all modules and is eligible for the exam.
    """
    # In a real app, fetch learning plan from database
    # For now, return a simple response
    return {
        "eligible": True,
        "message": "Check eligibility based on completed modules"
    }

# Test endpoint to verify exam routes are registered
@app.get("/api/exam/test")
async def test_exam_endpoint():
    """Test endpoint to verify exam routes are working."""
    return {"status": "ok", "message": "Exam endpoints are registered"}

# Pinata IPFS Configuration
PINATA_API_KEY = os.getenv("PINATA_API_KEY", "ae12249ecd2782e41896")
PINATA_SECRET_KEY = os.getenv("PINATA_SECRET_KEY", "abce61c00581d6d0ba2be9c2ad62ad7dd1047701e4e5abb32a37627692b09533")
CERTIFICATE_IMAGE_CID = "bafkreidpqdg3cvpi7yb2lwsbc7k2p7tbugbz55tbwaumzvwgz4aa6us4gm"
PINATA_BASE_URL = "https://api.pinata.cloud"

async def upload_to_pinata(metadata: dict) -> str:
    """
    Upload metadata to Pinata IPFS and return IPFS hash.
    """
    try:
        url = f"{PINATA_BASE_URL}/pinning/pinJSONToIPFS"
        
        headers = {
            "Content-Type": "application/json",
            "pinata_api_key": PINATA_API_KEY,
            "pinata_secret_api_key": PINATA_SECRET_KEY
        }
        
        response = requests.post(url, json=metadata, headers=headers, timeout=30)
        
        if response.status_code == 200:
            result = response.json()
            ipfs_hash = result.get("IpfsHash")
            logger.info(f"Metadata uploaded to IPFS: {ipfs_hash}")
            return ipfs_hash
        else:
            logger.error(f"Pinata API error: {response.status_code} - {response.text}")
            raise HTTPException(status_code=500, detail=f"Failed to upload to IPFS: {response.text}")
            
    except Exception as e:
        logger.error(f"Error uploading to Pinata: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error uploading to IPFS: {str(e)}")

async def issue_nft_certificate(
    user_email: str,
    user_name: str,
    score_percentage: float,
    grade: str,
    exam_id: str
) -> dict:
    """
    Issue an NFT certificate for a user who passed the exam.
    Creates metadata and uploads to Pinata IPFS.
    """
    try:
        # Create certificate metadata (NFT metadata standard)
        certificate_metadata = {
            "name": f"Course Completion Certificate - {user_name}",
            "description": f"Certificate of completion for successfully passing the final exam with a score of {score_percentage}%",
            "image": f"ipfs://{CERTIFICATE_IMAGE_CID}",
            "external_url": f"https://ipfs.io/ipfs/{CERTIFICATE_IMAGE_CID}",
            "attributes": [
                {
                    "trait_type": "Recipient",
                    "value": user_name
                },
                {
                    "trait_type": "Email",
                    "value": user_email
                },
                {
                    "trait_type": "Score",
                    "value": f"{score_percentage}%"
                },
                {
                    "trait_type": "Grade",
                    "value": grade
                },
                {
                    "trait_type": "Exam ID",
                    "value": exam_id
                },
                {
                    "trait_type": "Issue Date",
                    "value": datetime.utcnow().isoformat()
                },
                {
                    "trait_type": "Certificate Type",
                    "value": "Course Completion"
                },
                {
                    "trait_type": "Status",
                    "value": "Verified"
                }
            ],
            "properties": {
                "certificate_id": f"cert-{uuid.uuid4().hex[:12]}",
                "issued_by": "AI Learning Platform",
                "verification_url": f"https://ipfs.io/ipfs/{CERTIFICATE_IMAGE_CID}",
                "blockchain": "IPFS",
                "standard": "ERC-721"
            }
        }
        
        # Upload metadata to Pinata IPFS
        ipfs_hash = await upload_to_pinata(certificate_metadata)
        
        # Return certificate information
        certificate_info = {
            "certificate_id": certificate_metadata["properties"]["certificate_id"],
            "ipfs_hash": ipfs_hash,
            "metadata_ipfs_url": f"https://ipfs.io/ipfs/{ipfs_hash}",
            "image_ipfs_url": f"https://ipfs.io/ipfs/{CERTIFICATE_IMAGE_CID}",
            "image_cid": CERTIFICATE_IMAGE_CID,
            "issued_at": datetime.utcnow().isoformat(),
            "score": score_percentage,
            "grade": grade,
            "recipient_name": user_name,
            "recipient_email": user_email
        }
        
        logger.info(f"Certificate issued: {certificate_info['certificate_id']} - IPFS: {ipfs_hash}")
        return certificate_info
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error issuing certificate: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error issuing certificate: {str(e)}")

@app.get("/api/certificate/{certificate_id}")
async def get_certificate(
    certificate_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Get certificate information by certificate ID.
    """
    # In a real app, fetch from database
    # For now, return a placeholder
    return {
        "certificate_id": certificate_id,
        "message": "Certificate retrieval - to be implemented with database"
    }

# Interview endpoints
class InterviewStartRequest(BaseModel):
    job_description: str
    resume_text: Optional[str] = None

class InterviewMessageRequest(BaseModel):
    interview_id: str
    message: str

class InterviewEndRequest(BaseModel):
    interview_id: str

# Store interview sessions in memory (in production, use database)
interview_sessions: Dict[str, dict] = {}

# --- Helpers to allow reuse for both authenticated and public endpoints ---
def _create_interview_session(job_description: str, resume_text: str, user_email: str, user_name: str = "Guest User") -> dict:
    """Create and store an interview session (shared logic)."""
    interview_id = str(uuid.uuid4())

    # Generate interview questions using Gemini
    prompt = f"""You are an expert technical interviewer. Based on the following job description, generate 5-7 realistic interview questions that would be asked in a real interview for this position.

JOB DESCRIPTION:
{job_description[:5000]}

RESUME CONTEXT (for reference):
{resume_text[:3000] if resume_text else "Not provided"}

Generate 5-7 questions covering technical, problem-solving, experience and behavioral topics.
Return a STRICTLY VALID JSON array of objects with fields: id, question, category, difficulty.
"""

    try:
        # Use the existing model instance (already configured earlier in the file)
        model_local = genai.GenerativeModel('gemini-2.0-flash')
        response = model_local.generate_content(prompt, generation_config={
            "max_output_tokens": 2000,
            "temperature": 0.7,
        })
        questions = clean_json_response(response.text)
        if not isinstance(questions, list):
            # Fallback to a simple set of demo questions when parsing fails
            questions = [
                {"id": "q1", "question": "Tell me about yourself.", "category": "Experience", "difficulty": "easy"},
                {"id": "q2", "question": "Why are you interested in this role?", "category": "Behavioral", "difficulty": "easy"},
                {"id": "q3", "question": "Describe a challenging technical problem you solved.", "category": "Technical", "difficulty": "medium"},
                {"id": "q4", "question": "How do you handle tight deadlines?", "category": "Behavioral", "difficulty": "medium"},
                {"id": "q5", "question": "Explain a system design you worked on.", "category": "System Design", "difficulty": "hard"}
            ]
    except Exception as e:
        logger.exception("Error generating questions, falling back to defaults")
        questions = [
            {"id": "q1", "question": "Tell me about yourself.", "category": "Experience", "difficulty": "easy"},
            {"id": "q2", "question": "Why are you interested in this role?", "category": "Behavioral", "difficulty": "easy"},
            {"id": "q3", "question": "Describe a challenging technical problem you solved.", "category": "Technical", "difficulty": "medium"},
            {"id": "q4", "question": "How do you handle tight deadlines?", "category": "Behavioral", "difficulty": "medium"},
            {"id": "q5", "question": "Explain a system design you worked on.", "category": "System Design", "difficulty": "hard"}
        ]

    # Initialize interview session
    interview_session = {
        "interview_id": interview_id,
        "user_email": user_email,
        "user_name": user_name,
        "status": "in_progress",
        "questions": questions,
        "messages": [
            {
                "id": str(uuid.uuid4()),
                "role": "interviewer",
                "content": "Hello! Welcome to your mock interview. I'll be conducting this interview based on the job description you provided. Let's begin with the first question.",
                "timestamp": datetime.utcnow().isoformat()
            }
        ],
        "current_question_index": 0,
        "started_at": datetime.utcnow().isoformat(),
        "job_description": job_description,
        "resume_text": resume_text or ""
    }

    # Add first question if available
    if questions:
        first_question = questions[0]
        interview_session["messages"].append({
            "id": str(uuid.uuid4()),
            "role": "interviewer",
            "content": first_question.get("question", "First question"),
            "timestamp": datetime.utcnow().isoformat()
        })

    interview_sessions[interview_id] = interview_session
    logger.info(f"Interview session created: {interview_id} for {user_email}")
    return interview_session


def _process_interview_message(interview_id: str, user_message: str, user_email: str) -> dict:
    """Shared logic for processing a candidate message and returning AI reply + session state."""
    if interview_id not in interview_sessions:
        raise HTTPException(status_code=404, detail="Interview session not found")

    session = interview_sessions[interview_id]
    if session["user_email"] != user_email:
        # For public endpoints we may allow guest user; keep check but allow guest when matching
        if not user_email.startswith("guest@"):
            raise HTTPException(status_code=403, detail="Unauthorized access to interview session")

    if session["status"] != "in_progress":
        raise HTTPException(status_code=400, detail="Interview session is not active")

    # Add user message
    user_msg = {
        "id": str(uuid.uuid4()),
        "role": "candidate",
        "content": user_message,
        "timestamp": datetime.utcnow().isoformat()
    }
    session["messages"].append(user_msg)

    # Prepare AI prompt similar to previous logic
    current_q_idx = session.get("current_question_index", 0)
    questions = session.get("questions", [])
    current_question = questions[current_q_idx] if current_q_idx < len(questions) else None

    conversation_history = "\n".join([
        f"{msg['role'].upper()}: {msg['content']}" 
        for msg in session["messages"][-10:]
    ])

    resume_context = session.get("resume_text", "")[:1500] if session.get("resume_text") else ""
    prompt = f"""You are a professional technical interviewer conducting a mock interview. Your role is to assess the candidate's technical knowledge, problem-solving skills, and communication abilities.

JOB DESCRIPTION:
{session.get("job_description","")[:2000]}

RESUME CONTEXT:
{resume_context}

CURRENT QUESTION:
{current_question.get("question","General conversation") if current_question else "General conversation"}

CONVERSATION HISTORY:
{conversation_history}

INSTRUCTIONS: Respond as a friendly interviewer (2-4 sentences). If appropriate, ask a follow-up; after 2-3 exchanges, move to next question."""

    try:
        model_local = genai.GenerativeModel('gemini-2.0-flash')
        response = model_local.generate_content(prompt, generation_config={
            "max_output_tokens": 400,
            "temperature": 0.7,
        })
        ai_response = response.text.strip() if response and response.text else "Thanks for your answer. Let's continue."
    except Exception:
        logger.exception("AI generation failed for interview message, using fallback reply")
        ai_response = "Thanks for your answer. Let me ask a follow-up question."

    ai_msg = {
        "id": str(uuid.uuid4()),
        "role": "interviewer",
        "content": ai_response,
        "timestamp": datetime.utcnow().isoformat()
    }
    session["messages"].append(ai_msg)

    # Move to next question heuristics (same as before but simplified)
    should_move_next = current_q_idx < len(questions) - 1
    move_keywords = ["next question", "let's move", "moving on", "next topic", "great answer", "excellent"]
    should_advance = any(k in ai_response.lower() for k in move_keywords)
    # also advance if there are at least 2 candidate messages after the question
    candidate_replies_after_q = sum(1 for m in session["messages"][-6:] if m["role"] == "candidate")
    if should_move_next and (should_advance or candidate_replies_after_q >= 2):
        session["current_question_index"] = min(len(questions)-1, session.get("current_question_index",0) + 1)
        next_question = questions[session["current_question_index"]]
        next_q_msg = {
            "id": str(uuid.uuid4()),
            "role": "interviewer",
            "content": next_question.get("question", "Next question"),
            "timestamp": datetime.utcnow().isoformat()
        }
        session["messages"].append(next_q_msg)

    return {
        "interview_id": interview_id,
        "message": ai_msg,
        "current_question_index": session.get("current_question_index", 0),
        "total_questions": len(questions)
    }


async def _end_interview_session(interview_id: str, user_email: str) -> dict:
    """Shared logic to finalize an interview and produce scoring (reuse existing logic)."""
    if interview_id not in interview_sessions:
        raise HTTPException(status_code=404, detail="Interview session not found")
    session = interview_sessions[interview_id]
    if session["user_email"] != user_email:
        if not user_email.startswith("guest@"):
            raise HTTPException(status_code=403, detail="Unauthorized access to interview session")
    if session["status"] != "in_progress":
        raise HTTPException(status_code=400, detail="Interview session is not active")

    session["status"] = "completed"
    session["completed_at"] = datetime.utcnow().isoformat()

    transcript = "\n".join([f"{msg['role'].upper()}: {msg['content']}" for msg in session["messages"]])

    prompt = f"""You are an expert interview evaluator. Analyze this transcript and return JSON with communication_score, technical_score, problem_solving_score, cultural_fit_score, feedback, strengths, areas_for_improvement (0-100 scores). Transcript:
{transcript[:10000]}
Return STRICT JSON."""

    try:
        model_local = genai.GenerativeModel('gemini-2.0-flash')
        response = model_local.generate_content(prompt, generation_config={
            "max_output_tokens": 1500,
            "temperature": 0.7,
        })
        scoring = clean_json_response(response.text)
        if not isinstance(scoring, dict):
            raise HTTPException(status_code=500, detail="AI did not return valid scoring")
        
        # Calculate overall score as average
        scores = [
            scoring.get("communication_score", 0),
            scoring.get("technical_score", 0),
            scoring.get("problem_solving_score", 0),
            scoring.get("cultural_fit_score", 0)
        ]
        overall = int(sum(scores) / len(scores)) if scores else 0
        scoring["overall_score"] = overall
        
        # Add transcript to scoring
        scoring["transcript"] = session["messages"]
        
        # If passing threshold, attempt to issue an NFT certificate (best-effort)
        if overall >= 70:
            try:
                # determine a letter grade for metadata
                if overall >= 90:
                    grade = "A"
                elif overall >= 80:
                    grade = "B"
                elif overall >= 70:
                    grade = "C"
                else:
                    grade = "D"

                user_name = session.get("user_name", "") or "Guest User"
                cert = await issue_nft_certificate(
                    session["user_email"],
                    user_name,
                    overall,
                    grade,
                    f"interview-{interview_id}"
                )
                scoring["certificate"] = cert
            except Exception as cert_err:
                logger.error(f"Failed to issue certificate for interview {interview_id}: {cert_err}")
                scoring["certificate"] = None

        logger.info(f"Interview ended: {interview_id}, Overall Score: {scoring.get('overall_score', 0)}")
        return scoring
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error ending interview: {str(e)}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Error ending interview: {str(e)}")

@app.post("/api/interview/start")
async def start_interview(
    request: InterviewStartRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Start a mock interview session. Generate interview questions based on job description.
    """
    # Delegate to helper (keeps behavior identical) and use authenticated user email
    try:
        session = _create_interview_session(request.job_description, request.resume_text or "", current_user["email"], current_user.get("name", ""))
        return session
    except Exception as e:
        logger.exception("Error in start_interview")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/interview/message")
async def send_interview_message(
    request: InterviewMessageRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Send a message in the interview and get AI interviewer response.
    """
    try:
        result = _process_interview_message(request.interview_id, request.message, current_user["email"])
        logger.info(f"Interview message processed for {request.interview_id}")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error in send_interview_message")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/interview/end")
async def end_interview(
    request: InterviewEndRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    End the interview and get scoring/feedback.
    """
    try:
        # Delegate to shared helper (now async)
        scoring = await _end_interview_session(request.interview_id, current_user["email"])
        logger.info(f"Interview ended: {request.interview_id}, Overall Score: {scoring.get('overall_score', 0)}")
        return scoring
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error in end_interview")
        raise HTTPException(status_code=500, detail=str(e))


# --- Public (no-auth) interview endpoints for local/dev/demo use ---
@app.post("/api/public/interview/start")
async def public_start_interview(request: InterviewStartRequest):
    """Public wrapper to start interview without authentication (guest user)."""
    try:
        guest_email = "guest@local"
        guest_name = "Guest User"
        session = _create_interview_session(request.job_description, request.resume_text or "", guest_email, guest_name)
        return session
    except Exception as e:
        logger.exception("Error in public_start_interview")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/public/interview/message")
async def public_send_interview_message(request: InterviewMessageRequest):
    """Public wrapper to send interview message without authentication (guest user)."""
    try:
        guest_email = "guest@local"
        result = _process_interview_message(request.interview_id, request.message, guest_email)
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error in public_send_interview_message")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/public/interview/end")
async def public_end_interview(request: InterviewEndRequest):
    """Public wrapper to end interview without authentication (guest user)."""
    try:
        guest_email = "guest@local"
        scoring = await _end_interview_session(request.interview_id, guest_email)
        return scoring
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error in public_end_interview")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)