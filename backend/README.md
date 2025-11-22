# Learning Path API

This is the backend service for the Learning Path application, providing AI-generated learning content and interview questions.

## Setup

1. Install Python 3.8 or higher if you haven't already.

2. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Create a `.env` file in the backend directory with your Gemini API key:
   ```
   GEMINI_API_KEY=your_gemini_api_key_here
   PORT=8000
   ```
   
   Note: The application is configured to use the Gemini 1.5 Flash model.

## Running the Backend

1. Start the FastAPI server:
   ```bash
   uvicorn main:app --reload
   ```
   The server will start on `http://localhost:8000`

2. Access the API documentation at `http://localhost:8000/docs`

## API Endpoints

- `GET /api/learning-plan/{experience_level}` - Get a personalized learning plan
  - `experience_level`: One of `beginner`, `intermediate`, or `advanced`

- `GET /api/company-questions` - Get common technical interview questions

- `GET /health` - Health check endpoint

## Environment Variables

- `GEMINI_API_KEY`: Your Google Gemini API key (required)
- `PORT`: Port to run the server on (default: 8000)

## Model Information

This application uses Google's Gemini 1.5 Flash model for generating learning content and interview questions. The model is configured with a temperature of 0.7 for balanced creativity and accuracy.
