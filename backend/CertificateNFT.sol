// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title CertificateNFT
 * @dev ERC-721 NFT contract for issuing course completion certificates
 * @notice This contract allows the owner to mint certificate NFTs to recipients
 */
contract CertificateNFT is ERC721, Ownable {
    uint256 public tokenCounter;
    mapping(uint256 => string) private _tokenURIs;

    event CertificateMinted(
        address indexed recipient,
        uint256 indexed tokenId,
        string tokenURI
    );

    /**
     * @dev Constructor that initializes the ERC-721 token with name and symbol
     */
    constructor() ERC721("Course Certificate", "CERT") {
        tokenCounter = 0;
    }

    /**
     * @dev Mints a certificate NFT to a recipient with a specific token URI
     * @param recipient The address that will receive the NFT
     * @param tokenURI The IPFS URI pointing to the certificate metadata
     * @notice Only the contract owner can call this function
     */
    function mintCertificate(address recipient, string memory tokenURI) public onlyOwner {
        uint256 tokenId = tokenCounter;
        _safeMint(recipient, tokenId);
        _tokenURIs[tokenId] = tokenURI;
        tokenCounter++;
        
        emit CertificateMinted(recipient, tokenId, tokenURI);
    }

    /**
     * @dev Returns the token URI for a given token ID
     * @param tokenId The token ID to query
     * @return The token URI (IPFS link to metadata)
     */
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "ERC721: invalid token ID");
        return _tokenURIs[tokenId];
    }

    /**
     * @dev Returns the total number of certificates minted
     * @return The current token counter value
     */
    function totalSupply() public view returns (uint256) {
        return tokenCounter;
    }
}
