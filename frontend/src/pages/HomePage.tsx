import React from 'react';

const HomePage: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-white to-blue-50 p-8">
      <div className="max-w-4xl w-full bg-white rounded-2xl shadow-xl p-10">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">Bhaviṣya-Setu</h1>
            <p className="text-sm text-gray-600">The Bridge to Your Future Job</p>
          </div>
          <div className="text-sm text-gray-500">Welcome</div>
        </header>

        <section className="mb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-2">Quick Links</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a href="/login" className="block px-5 py-3 rounded-lg bg-blue-600 text-white text-center font-semibold">Login</a>
            <a href="/signup" className="block px-5 py-3 rounded-lg border border-gray-200 text-gray-800 bg-white text-center">Sign up</a>
            <a href="/dashboard" className="block px-5 py-3 rounded-lg bg-indigo-600 text-white text-center font-semibold">Dashboard</a>
            <a href="/exam" className="block px-5 py-3 rounded-lg bg-emerald-600 text-white text-center font-semibold">Take Final Exam</a>
          </div>
        </section>

        <section className="bg-gray-50 p-6 rounded-lg mb-6">
          <h3 className="text-lg font-bold mb-3">Primary Workflow</h3>
          <p className="text-sm text-gray-700">
            USER ONBOARDING &rarr; RESUME JD ANALYSIS &rarr; THRESOLD SCRORE GENERATION &rarr; LEARNING MODULES GENERATION &rarr; AI PROCTORED EXAM AFTER MODULES &rarr; AI INTERVIEW &rarr; VERIFYABLE CREDIENTIAL CERTIFICATE
          </p>
        </section>

        <section>
          <h4 className="font-bold mb-2">Workflow (details)</h4>
          <ol className="list-decimal list-inside text-gray-700 space-y-2">
            <li><strong>User Onboarding</strong> — register, create profile and optionally enroll verification details.</li>
            <li><strong>Resume JD Analysis</strong> — upload resume and target job description for AI analysis.</li>
            <li><strong>THRESOLD SCRORE GENERATION</strong> — AI calculates the match/threshold score.</li>
            <li><strong>Learning Modules Generation</strong> — personalized modules generated based on gaps.</li>
            <li><strong>AI Proctored Exam after Modules</strong> — take a timed, proctored exam when modules are complete.</li>
            <li><strong>AI Interview</strong> — practice with the AI interviewer and get scoring/feedback.</li>
            <li><strong>VERIFYABLE CREDIENTIAL CERTIFICATE</strong> — receive an IPFS-backed verifiable certificate on passing.</li>
          </ol>
        </section>

        <footer className="mt-6 text-sm text-gray-500">
          <p>To show this page as the first view, add a route for <code>/</code> in your router that renders <code>HomePage</code> (e.g., <code>&lt;Route path="/" element=&lt;HomePage/&gt; /&gt;</code>).</p>
        </footer>
      </div>
    </div>
  );
};

export default HomePage;
