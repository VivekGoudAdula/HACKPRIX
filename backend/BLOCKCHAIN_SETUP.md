# Blockchain NFT Certificate Setup Guide

This guide explains how to set up and deploy the NFT certificate system for issuing blockchain-based certificates.

## Prerequisites

1. **Web3 Wallet**: You need a wallet (MetaMask, etc.) with:
   - A private key (keep this secure!)
   - Sufficient funds for gas fees
   - Access to your chosen blockchain network

2. **Blockchain Network**: Choose one:
   - **Ethereum Mainnet** (expensive, most secure)
   - **Polygon** (cheap, fast, recommended for production)
   - **Sepolia Testnet** (for testing)
   - **Mumbai Testnet** (Polygon testnet)

3. **RPC URL**: Get an RPC endpoint from:
   - [Infura](https://infura.io) (free tier available)
   - [Alchemy](https://alchemy.com) (free tier available)
   - [QuickNode](https://quicknode.com) (free tier available)
   - Or use public RPCs (less reliable)

## Step 1: Deploy Smart Contract

### Option A: Using Remix IDE (Easiest)

1. Go to [Remix IDE](https://remix.ethereum.org)
2. Create a new file `CertificateNFT.sol`
3. Copy the contents from `backend/CertificateNFT.sol`
4. Install OpenZeppelin contracts:
   - Go to "File Explorer" → "contracts"
   - Create `@openzeppelin/contracts` folder
   - Or use Remix's import feature (it will auto-install)
5. Compile the contract:
   - Select Solidity compiler version 0.8.20 or higher
   - Click "Compile CertificateNFT.sol"
6. Deploy:
   - Go to "Deploy & Run Transactions"
   - Select "Injected Provider - MetaMask" (or your wallet)
   - Make sure you're on the correct network
   - Click "Deploy"
   - Copy the contract address

### Option B: Using Hardhat/Truffle

```bash
# Install dependencies
npm install --save-dev hardhat @openzeppelin/contracts

# Initialize Hardhat
npx hardhat init

# Deploy contract
npx hardhat run scripts/deploy.js --network <network>
```

## Step 2: Configure Environment Variables

Add these to your `backend/.env` file:

```env
# Blockchain Configuration
RPC_URL=https://polygon-rpc.com  # Or your Infura/Alchemy URL
PRIVATE_KEY=0x...  # Your wallet private key (keep secure!)
CONTRACT_ADDRESS=0x...  # Deployed contract address from Step 1
WALLET_ADDRESS=0x...  # Your wallet address (optional, auto-derived if not set)
```

**Security Warning:**
- Never commit `.env` to git
- Never share your private key
- Use environment variables in production
- Consider using a hardware wallet for production

## Step 3: Install Python Dependencies

```bash
cd backend
pip install -r requirements.txt
```

This will install `web3` and other required packages.

## Step 4: Test the Setup

1. Start your backend server:
   ```bash
   uvicorn main:app --reload
   ```

2. The system will automatically:
   - Upload certificate metadata to Pinata IPFS
   - Mint NFT on blockchain when users pass the exam (score >= 70%)

## Step 5: User Wallet Address Setup

Users can provide their wallet address in two ways:

### Option A: Via API Endpoint

```bash
PUT /api/auth/wallet
Authorization: Bearer <token>
Content-Type: application/json

{
  "wallet_address": "0x..."
}
```

### Option B: Add to User Profile (Frontend)

Add a wallet address input field in the user profile/settings page.

## How It Works

1. **User Completes Exam**: When a user scores >= 70%, the system:
   - Creates certificate metadata (JSON)
   - Uploads metadata to Pinata IPFS
   - Gets IPFS hash (e.g., `ipfs://Qm...`)

2. **NFT Minting** (if wallet address provided):
   - Connects to blockchain via RPC
   - Calls `mintCertificate(recipient_address, ipfs_uri)` on the contract
   - Waits for transaction confirmation
   - Returns transaction hash and token ID

3. **Certificate Storage**:
   - Metadata stored on IPFS (permanent, decentralized)
   - NFT ownership recorded on blockchain (verifiable)
   - Certificate image already on IPFS (CID: `bafkreidpqdg3cvpi7yb2lwsbc7k2p7tbugbz55tbwaumzvwgz4aa6us4gm`)

## Network-Specific RPC URLs

### Polygon (Recommended)
```
RPC_URL=https://polygon-rpc.com
# Or use Infura: https://polygon-mainnet.infura.io/v3/YOUR_KEY
```

### Ethereum Mainnet
```
RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY
```

### Sepolia Testnet
```
RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
```

### Mumbai Testnet (Polygon)
```
RPC_URL=https://rpc-mumbai.maticvigil.com
```

## Gas Fees

- **Polygon**: Very low (~$0.001 per transaction)
- **Ethereum**: High ($5-50+ per transaction)
- **Testnets**: Free (test ETH/tokens)

## Troubleshooting

### "Failed to connect to blockchain RPC"
- Check your RPC_URL is correct
- Ensure you have internet connection
- Try a different RPC provider

### "Transaction failed"
- Check you have sufficient funds for gas
- Verify contract address is correct
- Check you're on the right network

### "Gas estimation failed"
- Contract might not be deployed
- Check contract address
- Verify contract ABI matches

### "Private key error"
- Ensure private key starts with `0x`
- Check key is 66 characters (0x + 64 hex chars)
- Never use mainnet private key in test environment

## Security Best Practices

1. **Use Environment Variables**: Never hardcode private keys
2. **Separate Wallets**: Use a dedicated wallet for minting (not your personal wallet)
3. **Test First**: Always test on testnet before mainnet
4. **Monitor Gas**: Set reasonable gas limits
5. **Backup**: Keep secure backups of your private key
6. **Access Control**: The contract's `onlyOwner` modifier ensures only you can mint

## Contract Verification

After deployment, verify your contract on block explorers:
- **Polygon**: [Polygonscan](https://polygonscan.com)
- **Ethereum**: [Etherscan](https://etherscan.io)

This allows users to verify the contract code and interact with it directly.

## Support

For issues or questions:
1. Check the logs in `backend/app.log`
2. Verify all environment variables are set
3. Test with a small transaction first
4. Ensure contract is deployed and verified

