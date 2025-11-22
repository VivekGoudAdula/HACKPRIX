import React from 'react';
import { Award, Download, ExternalLink, Copy, Shield, CheckCircle } from 'lucide-react';
import { Certificate } from '../../types';

interface CertificateViewerProps {
  certificate: Certificate;
}

const CertificateViewer: React.FC<CertificateViewerProps> = ({ certificate }) => {
  const handleCopyIPFS = () => {
    navigator.clipboard.writeText(certificate.ipfs_hash);
    alert('IPFS Hash copied to clipboard!');
  };

  const handleDownloadCertificate = () => {
    // Open certificate image in new tab for download
    window.open(certificate.image_ipfs_url, '_blank');
  };

  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-8">
      <div className="text-center mb-8">
        <div className="w-24 h-24 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
          <Award className="h-12 w-12 text-white" />
        </div>
        <h2 className="text-3xl font-bold text-gray-800 mb-2">NFT Certificate</h2>
        <p className="text-gray-600">Course Completion Certificate</p>
      </div>

      {/* Certificate Image Preview */}
      <div className="mb-8 bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-6 border-2 border-purple-200">
        <div className="aspect-video bg-white rounded-lg border-2 border-gray-200 flex items-center justify-center mb-4 overflow-hidden">
          <img
            src={certificate.image_ipfs_url}
            alt="Certificate"
            className="w-full h-full object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2YzZjRmNiIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMjQiIGZpbGw9IiM2YjcyODAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5DZXJ0aWZpY2F0ZSBJbWFnZTwvdGV4dD48L3N2Zz4=';
            }}
          />
        </div>
        <button
          onClick={handleDownloadCertificate}
          className="w-full flex items-center justify-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all duration-300 shadow-lg hover:shadow-xl"
        >
          <Download className="h-5 w-5" />
          <span>Download Certificate</span>
        </button>
      </div>

      {/* Certificate Information */}
      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
          <h3 className="font-bold text-lg text-blue-800 mb-4 flex items-center space-x-2">
            <Shield className="h-5 w-5" />
            <span>Certificate Details</span>
          </h3>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-gray-600 font-medium">Certificate ID</p>
              <code className="block mt-1 bg-white px-3 py-2 rounded border border-gray-300 text-xs break-all">
                {certificate.certificate_id}
              </code>
            </div>
            <div>
              <p className="text-gray-600 font-medium">Recipient</p>
              <p className="text-gray-800 font-semibold">{certificate.recipient_name}</p>
            </div>
            <div>
              <p className="text-gray-600 font-medium">Score</p>
              <p className="text-gray-800 font-semibold">{certificate.score}%</p>
            </div>
            <div>
              <p className="text-gray-600 font-medium">Grade</p>
              <p className="text-gray-800 font-semibold text-lg">{certificate.grade}</p>
            </div>
            <div>
              <p className="text-gray-600 font-medium">Issued Date</p>
              <p className="text-gray-800 font-semibold">
                {new Date(certificate.issued_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-indigo-50 rounded-xl p-6 border border-indigo-200">
          <h3 className="font-bold text-lg text-indigo-800 mb-4 flex items-center space-x-2">
            <ExternalLink className="h-5 w-5" />
            <span>IPFS Links</span>
          </h3>
          <div className="space-y-3">
            <div>
              <p className="text-gray-600 font-medium text-sm mb-2">IPFS Hash</p>
              <div className="flex items-center space-x-2">
                <code className="flex-1 bg-white px-3 py-2 rounded border border-gray-300 text-xs break-all">
                  {certificate.ipfs_hash}
                </code>
                <button
                  onClick={handleCopyIPFS}
                  className="px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors"
                  title="Copy IPFS Hash"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <a
              href={certificate.image_ipfs_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>View Certificate Image</span>
            </a>
            <a
              href={certificate.metadata_ipfs_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>View Metadata (JSON)</span>
            </a>
          </div>
        </div>
      </div>

      {/* Verification Info */}
      <div className="bg-green-50 border-l-4 border-green-500 rounded p-4">
        <div className="flex items-start space-x-3">
          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-green-800 mb-1">Certificate Verified</p>
            <p className="text-sm text-green-700">
              This certificate is stored on IPFS (InterPlanetary File System), a decentralized storage network. 
              The certificate is permanently stored and can be verified using the IPFS hash above.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateViewer;


