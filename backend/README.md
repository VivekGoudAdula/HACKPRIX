# Learning Path API

This is the backend service for the Learning Path application, providing AI-generated learning content and interview questions.

## Setup

1. Install Python 3.8 or higher if you haven't already.

2. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Create a `.env` file in the backend directory with your API keys:
   ```
   GEMINI_API_KEY=your_gemini_api_key_here
   PORT=8000
   
   # Pinata IPFS Configuration (for certificate storage)
   PINATA_API_KEY=your_pinata_api_key
   PINATA_SECRET_KEY=your_pinata_secret_key
   
   # Blockchain Configuration (for NFT minting)
   RPC_URL=https://your-rpc-url.com  # e.g., https://sepolia.infura.io/v3/YOUR_KEY or https://polygon-rpc.com
   PRIVATE_KEY=your_wallet_private_key  # Keep this secure! Never commit to git.
   CONTRACT_ADDRESS=0x...  # Deployed ERC-721 contract address
   WALLET_ADDRESS=0x...  # Your wallet address (optional, derived from private key if not set)
   ```
   
   Note: The application is configured to use the Gemini 1.5 Flash model.
   
   **Blockchain Setup:**
   - Deploy the `CertificateNFT.sol` contract to your preferred network (Ethereum, Polygon, etc.)
   - Update `CONTRACT_ADDRESS` with the deployed contract address
   - Ensure your wallet has sufficient funds for gas fees
   - NFT certificates are automatically minted when users pass the exam (score >= 70%)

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
