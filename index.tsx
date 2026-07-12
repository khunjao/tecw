import React, { useState, useEffect, useRef } from 'react';
import { Play, Volume2, ChevronRight, CheckCircle2, XCircle, AlertCircle, Loader2, Award, BookOpen, Headphones, MessageSquare, PenTool, RefreshCcw, User, BarChart3, FileText, ChevronDown, ChevronUp, Mic, Layers, Database, Timer } from 'lucide-react';

const apiKey = ""; // API key is handled by the environment

const App = () => {
  const [step, setStep] = useState('landing'); 
  const [currentGroupIndex, setCurrentGroupIndex] = useState(0);
  const [questionGroups, setQuestionGroups] = useState([]);
  const [questions, setQuestions] = useState([]); 
  const [userAnswers, setUserAnswers] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('');
  const [error, setError] = useState(null);
  
  const [audioCache, setAudioCache] = useState({});
  const [isPreloadingAudio, setIsPreloadingAudio] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [hasPlayedAudio, setHasPlayedAudio] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  
  const [showExplanations, setShowExplanations] = useState(false);

  const sectionConfig = [
    { id: 'speaking', title: 'Part 1: Speaking (Q&A Response)', icon: <MessageSquare className="w-5 h-5" />, desc: 'ฟังประโยค 1 ครั้ง (เวลาตอบ 10 วินาที) คลังข้อสอบ 150+ สถานการณ์ (ไม่ซ้ำเดิม)' },
    { id: 'listening', title: 'Part 2: Listening (Talks & Conversations)', icon: <Headphones className="w-5 h-5" />, desc: 'ฟังประกาศและบทสนทนาโต้ตอบ ไต่ระดับความยาก (4 บทฟัง บทฟังละ 5 ข้อ)' },
    { id: 'reading', title: 'Part 3: Reading Comprehension', icon: <BookOpen className="w-5 h-5" />, desc: 'อ่านประกาศ, อีเมล, รีวิว, บทความ หลากหลาย 80+ หัวข้อ (4 บทอ่าน บทอ่านละ 5 ข้อ)' },
    { id: 'writing', title: 'Part 4: Writing (Cloze Test)', icon: <PenTool className="w-5 h-5" />, desc: 'เติมกลุ่มคำ/วลี (Phrases) ในอีเมล/รายงาน CEFR B2 (ไต่ระดับจากง่ายไปยาก)' },
  ];

  const fetchWithRetry = async (url, options, retries = 3, backoff = 2000) => {
    try {
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      return await response.json();
    } catch (err) {
      if (retries > 0) {
        await new Promise(resolve => setTimeout(resolve, backoff));
        return fetchWithRetry(url, options, retries - 1, backoff * 2);
      }
      throw err;
    }
  };

  const pcmToWav = (pcmBase64, sampleRate = 24000) => {
    try {
      const binaryString = window.atob(pcmBase64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
      const buffer = new ArrayBuffer(44 + bytes.length);
      const view = new DataView(buffer);
      const writeString = (offset, string) => {
        for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
      };
      writeString(0, 'RIFF');
      view.setUint32(4, 36 + bytes.length, true);
      writeString(8, 'WAVE');
      writeString(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeString(36, 'data');
      view.setUint32(40, bytes.length, true);
      const pcmData = new Int16Array(bytes.buffer);
      for (let i = 0; i < pcmData.length; i++) view.setInt16(44 + i * 2, pcmData[i], true);
      return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
    } catch (e) { return null; }
  };

  const getRandomItems = (array, num) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, num);
  };

  const generateQuizContent = async () => {
    setIsLoading(true);
    setError(null);
    setQuestions([]);
    setQuestionGroups([]);
    setCurrentGroupIndex(0);
    setUserAnswers({});
    setShowExplanations(false);
    setAudioCache({});
    setHasPlayedAudio(false);
    setTimeLeft(10);

    const speakingExactPool = [
      "Are you familiar with the new company policy?", 
      "What's the most efficient way to complete this task?", 
      "Could you clarify what you meant by 'urgent'?", 
      "Do we need to update the client before the meeting?", 
      "Has anyone confirmed the venue for next week's seminar?", 
      "Do you need help organizing the team workshop?", 
      "May I borrow your stapler for a moment?",
      "I think I left my phone on your desk.",
      "How long have you worked in the finance department?",
      "Would you prefer a window seat or an aisle seat?",
      "Have you noticed any adverse reactions to the medication?",
      "Are you feeling any better today after taking a rest?",
      "Who's responsible for organizing the farewell party?",
      "What is the weather forecast for tomorrow's outdoor event?",
      "I'm afraid I won't be able to make it to the presentation.",
      "Who is leading the marketing campaign this quarter?",
      "Let's take a quick break before we continue reviewing the contract.",
      "Has the courier arrived with the legal documents yet?",
      "Are you going to the staff meeting at 10 AM?",
      "Did you finish drafting the document yesterday?",
      "I need a round-trip ticket to London, please.",
      "Can we push the meeting back to Thursday afternoon?",
      "Could you send the Zoom invite for the conference?",
      "I didn't quite catch that. Could you repeat the instructions?",
      "Who should I contact about ordering more office supplies?",
      "Would you mind proofreading this email before I send it to the client?",
      "How was your business trip to Singapore?",
      "The printer is out of toner again. Do we have a replacement?",
      "Let's wrap up this meeting and grab some lunch.",
      "Have you met the new marketing director yet?",
      "Could you pass me that file folder, please?",
      "Did you get the memo about the new dress code compliance?",
      "We need to order more printer paper and stationery.",
      "Did the client finally sign the lease agreement?",
      "The conference is in Geneva this year, isn't it?",
      "I strongly suggest we review the budget proposal before Friday.",
      "Didn't you used to work in the human resources department?",
      "Let's go over the contract details one more time to be safe.",
      "When is the maintenance crew supposed to arrive to fix the elevator?",
      "Is the new branch opening in July or August?",
      "You haven't seen the courier today, have you?",
      "Can you give me a ride to the airport tomorrow morning?",
      "Would you rather present first, or should I?",
      "Has the catering company confirmed our order for tomorrow?",
      "When is the safety inspection supposed to take place?",
      "Who is handling the negotiations with the new supplier?",
      "How often do we need to submit these expense reports?",
      "Can you double-check the figures on the last page?",
      "Should we order more inventory now or wait until next month?",
      "Where will the orientation for the new hires be held?",
      "Could you walk me through the new expense claim process?",
      "Could you finalize the report by tomorrow?",
      "Why was the client dissatisfied with our proposal?",
      "Can we reschedule the meeting to Friday?",
      "What should we do to improve team productivity?",
      "Are you able to handle the new project independently?",
      "Could you lend me some money until Friday?",
      "Why didn't you answer my call last night?",
      "Can we meet earlier than planned?",
      "Do you think this apartment is worth the rent?",
      "Should I apologize even if I wasn't entirely at fault?",
      "Would you mind turning the music down?",
      "Why did you cancel the appointment?",
      "Is it safe to eat food left out overnight?",
      "Could you watch my bag for a moment?",
      "Do you think I should switch to a healthier diet?",
      "Could you give me directions to the nearest pharmacy?",
      "Why are you returning this item?",
      "Should I inform them in advance about the delay?",
      "Is it appropriate to arrive early at a social event?",
      "Would you recommend taking public transport during rush hour?",
      "Do you have this jacket in a smaller size?",
      "Is this item eligible for a refund?",
      "Why is this product more expensive than the one online?",
      "Could I pay in installments?",
      "Is there any ongoing promotion today?",
      "Could you tell me how to get to the train station?",
      "Is there a shortcut to the hospital?",
      "Am I heading in the right direction for the museum?",
      "How far is the nearest bus stop from here?",
      "Which way leads to the city center?",
      "Will the storm affect flights tonight?",
      "Is the temperature expected to drop tomorrow?",
      "Should residents prepare for possible flooding?",
      "How strong are the expected winds?",
      "Will the heatwave persist throughout the week?",
      "How long have you been experiencing these symptoms?",
      "Have you taken anything for the pain?",
      "Do you have any known allergies?",
      "Have you noticed any aggravating factors that intensify the condition?",
      "Would you agree to have more tests to check for any hidden illness?",
      "Is breakfast included in the room rate?",
      "How can I get to the airport from here?",
      "What time does the tour depart?",
      "Are there any restrictions visitors should be aware of?",
      "Would you recommend purchasing travel insurance?",
      "Is this outfit appropriate for a formal event?",
      "Does this color suit me?",
      "Should I follow the company's dress code strictly?",
      "Would overdressing be perceived as socially inappropriate?",
      "How can attire subtly influence professional credibility?",
      "What time does the meeting start?",
      "How long will the presentation last?",
      "Are you available this afternoon?",
      "Has the deadline been extended or remains unchanged?",
      "Would arriving slightly ahead of schedule be advisable?",
      "What kind of movies do you prefer?",
      "Do you enjoy working in a team?",
      "Which season do you like the most?",
      "Would you prioritize job satisfaction over financial incentives?",
      "Do your personal interests align with your academic pursuits?",
      "Which sport do you play regularly?",
      "How often do you exercise?",
      "Do you prefer individual or team sports?",
      "Does competitive sports participation cultivate resilience?",
      "Should athletic performance be prioritized over academic achievement?",
      "Could I see the menu, please?",
      "What would you recommend?",
      "Could I have this without onions?",
      "Is this dish suitable for someone with dietary restrictions?",
      "Would you mind expediting the order due to time constraints?",
      "Do you have this novel in paperback?",
      "Where can I find the self-help section?",
      "Is this book suitable for teenagers?",
      "Does this edition differ substantially from the revised version?",
      "Would you recommend this title for academic research?",
      "Which platform does the 10:15 train depart from?",
      "Is this seat reserved?",
      "How much is a ticket to the city center?",
      "Has the departure been postponed due to operational issues?",
      "Would upgrading to first class significantly enhance travel comfort?",
      "What time does the next bus leave?",
      "Is this the right bus to the university?",
      "How long does the journey take?",
      "Has the departure been rescheduled due to mechanical issues?",
      "Would purchasing a round-trip ticket be more cost-effective?",
      "What should we do if an earthquake occurs?",
      "Is the area safe after the flood warning?",
      "Where is the nearest evacuation center?",
      "Has the hurricane intensified beyond initial projections?",
      "Would implementing stricter building codes mitigate future disaster risks?",
      "Why did the conflict escalate so rapidly?",
      "Are civilians being evacuated safely?",
      "What measures are being taken to ensure a ceasefire?",
      "When will the polling stations close?",
      "Do voters need identification to cast a ballot?",
      "Has the voter turnout exceeded expectations?",
      "Why is this festival celebrated annually?",
      "How has globalization influenced local traditions?",
      "Why is Songkran celebrated nationwide?",
      "Are traditional outfits commonly worn during cultural ceremonies?"
    ];

    const listeningMonoPool = [
      "Train or Flight delay announcement (severe weather, rebooking instructions)", 
      "Emergency fire evacuation or safety drill instructions", 
      "Weather forecast broadcast (typhoon warning, secure loose items)", 
      "New company policy regarding strict regulatory frameworks",
      "Building maintenance downtime announcement (electricity cutoff)",
      "A public service traffic radio report",
      "In-flight announcement from a pilot regarding sudden turbulence",
      "Supermarket closing announcement and final cashier calls",
      "Automated phone menu for a telecommunications company or bank",
      "Tour guide introducing a museum exhibit or historical site",
      "HR representative explaining a new health insurance benefits plan",
      "Radio advertisement promoting a new software productivity tool",
      "Fitness center instructor welcoming a new yoga or aerobics class",
      "Conference organizer introducing a keynote speaker to the stage",
      "Public library announcement regarding a special guest author event",
      "Factory supervisor briefing assembly line workers on safety protocols",
      "Voicemail from a supplier explaining that a requested item is backordered",
      "CEO announcing an upcoming merger with a competitor in a company town hall",
      "IT department announcing a scheduled server maintenance over the weekend",
      "Charity event organizer asking for community volunteers on a megaphone",
      "Weather report predicting a severe snowstorm or heatwave",
      "Subway station announcement regarding track maintenance and alternate routes",
      "Department store promotion announcing a flash weekend sale on electronics",
      "Hotel receptionist leaving a voicemail about an item a guest left behind",
      "University professor announcing a major change to the course syllabus",
      "Local news reporter summarizing the outcomes of a recent city council meeting",
      "Automated warning message about an expired software subscription",
      "Clinic reception leaving a voicemail to remind a patient of a dental appointment",
      "Event coordinator announcing a change of venue due to plumbing issues",
      "Sports stadium announcer detailing prohibited items before a major match"
    ];

    const listeningDialPool = [
      "Casual everyday workplace greeting and catching up on weekend plans",
      "Job interview Q&A discussing past experience and what the candidate could/couldn't do",
      "Doctor diagnosing a patient's fatigue, nausea, and prescribing medication", 
      "Manager and employee reviewing contract terms (bound by conditions)", 
      "Customers asking about product availability, warranty, or return policy restrictions", 
      "Colleagues discussing a delayed shipment from a supplier and mitigating the impact", 
      "Discussing a malfunction in office equipment (photocopier paper jam, toner replacement)",
      "A customer complaining about a billing error to a customer service rep",
      "Colleagues brainstorming ideas for a new social media marketing campaign",
      "A customer trying to return a defective laptop to an electronics store without a receipt",
      "A manager conducting an annual performance review with a junior employee",
      "Two friends debating which restaurant to go to for dinner and checking reservations",
      "A guest checking into a hotel and asking the concierge about local amenities",
      "IT support helping a frustrated user reset their forgotten system password",
      "A passenger arguing with an airline gate agent about a missed connection flight",
      "Colleagues organizing a charity marathon run for the company's CSR program",
      "A client negotiating a lower bulk price with a corporate sales representative",
      "Two coworkers whispering about a recent sudden change in executive management",
      "A tenant reporting an urgent plumbing leak issue to their apartment landlord",
      "A supervisor delegating booth setup tasks for an upcoming international trade show",
      "Friends planning a surprise birthday party and deciding who will buy the cake",
      "A patient asking a pharmacist about potential side effects of a new allergy medication",
      "Two accountants trying to figure out a severe discrepancy in the quarterly financial report",
      "A diner politely complaining to a waiter about food being served cold",
      "Colleagues deciding on an appropriate farewell gift for a retiring senior coworker",
      "A driver contesting a parking ticket with a traffic enforcement officer",
      "A job applicant negotiating salary, vacation days, and health benefits",
      "Coworkers trying to figure out how to navigate a newly installed software tool",
      "A real estate agent showing a commercial office space to a prospective business owner",
      "A parent discussing a student's academic progress with a high school teacher"
    ];

    // --- MASSIVELY EXPANDED READING POOLS FOR CEFR B2 DIVERSITY ---
    const readingEasyPool = [
      "Internal Email: A team lunch invitation with RSVP details and dietary restrictions.",
      "Notice: Scheduled IT server maintenance over the weekend and expected downtime.",
      "Advertisement: A local gym's new year membership promotion with terms and conditions.",
      "Memo: A strict reminder to turn off lights and AC after office hours.",
      "Product Label: Usage instructions and safety warnings for an industrial cleaning spray.",
      "Schedule: A one-day orientation agenda for newly hired staff.",
      "Email: Customer service response acknowledging a delayed shipment and offering a discount.",
      "Signage: Safety rules and operating hours for the company's new fitness center.",
      "Notice: Road closure and public transport detour information near the main office.",
      "Flyer: A weekend charity bake sale in the local community to raise funds.",
      "Out-of-office Reply: An automated email detailing alternative emergency contacts.",
      "Voucher/Coupon: Terms of use for a 20% discount at a partner coffee shop.",
      "Short Guide: 3 easy steps to connect to the new secure guest Wi-Fi.",
      "Lost and Found: A description of a lost item posted on the digital bulletin board.",
      "Welcome Email: Introducing a new junior team member to the department.",
      "Menu Update: The office cafeteria introducing new allergy-friendly meal options.",
      "Reminder: The deadline for submitting monthly travel expense reports.",
      "Warning Sign: Wet floor and ongoing cleaning in the main lobby.",
      "Event Ticket: Details, seating, and entry rules for an annual corporate gala.",
      "Instructional Poster: How to properly sort recycling and general waste in the breakroom.",
      "Text Message Exchange: Two colleagues confirming a carpool arrangement for a meeting.",
      "Short Email: Requesting office supplies restock from the procurement team.",
      "Bulletin Board Post: A coworker selling second-hand furniture before relocating.",
      "Appointment Confirmation: A dental clinic reminding an employee of their upcoming visit.",
      "Delivery Notification: A courier message about a package left at the reception desk.",
      "Meeting Agenda: A brief list of topics to be discussed in the weekly stand-up.",
      "Weather Alert: A short advisory about expected heavy rain and early office closure.",
      "Parking Notice: Allocation of new parking spaces and temporary zone closures.",
      "IT Update: Notification about the mandatory password update policy.",
      "Thank You Note: A brief message from a supervisor praising the team for hard work."
    ];

    const readingMedPool = [
      "Job Advertisement: Looking for a bilingual marketing assistant with specific software skills.",
      "Company Newsletter: Welcoming the new Regional Director and outlining their background.",
      "Blog Post: Top 5 tips for maintaining work-life balance while working from home.",
      "Product Review: A detailed comparison of two ergonomic office chairs by a verified buyer.",
      "Travel Brochure: Highlights and itinerary options for a corporate retreat destination.",
      "Health Advisory: Office ergonomics, preventing back pain, and eye strain.",
      "Instruction Manual: Detailed steps on how to submit an IT support ticket and track its status.",
      "Formal Email: A letter requesting extended vacation leave and detailing the handover plan.",
      "News Article: A local startup receiving a major funding round and expanding its team.",
      "Policy Update: New guidelines on bringing pets to the office and behavioral expectations.",
      "Employee Handbook Excerpt: The official procedure for reporting workplace grievances.",
      "Restaurant Review: A critical review of a popular business lunch spot near the corporate park.",
      "Magazine Article: The rise of digital nomad visas and remote work hubs in Southeast Asia.",
      "Interview Q&A: A short chat with a successful local entrepreneur about overcoming early failures.",
      "CSR Announcement: Details on the upcoming corporate social responsibility tree-planting event.",
      "Training Guide: An overview of the new project management software's key features.",
      "Social Media Policy: A reminder on professional behavior and confidentiality online.",
      "Healthcare Newsletter: Managing seasonal flu, vaccination schedules, and office hygiene.",
      "Survey Results: A summary report on the recent employee satisfaction and engagement survey.",
      "App Update Log: Release notes detailing new features and bug fixes for an internal tool.",
      "Business Pitch: A short summary of a vendor proposing a new catering contract.",
      "Letter of Recommendation: A manager writing a reference for a departing team member.",
      "Flight Itinerary: A complex multi-city travel schedule with layover instructions.",
      "Warranty Document: Terms, conditions, and void clauses for newly purchased laptops.",
      "Financial Summary: A brief overview of the department's quarterly budget allocation.",
      "Event Program: The schedule of speakers and breakout sessions for a regional conference.",
      "Customer Complaint: An email detailing poor service received and requesting a refund.",
      "Service Resolution: A manager's formal reply resolving a escalated customer issue.",
      "Safety Protocol: The revised emergency evacuation plan and assembly point map.",
      "Opinion Blog: Why traditional performance reviews might be becoming obsolete."
    ];

    const readingHardPool = [
      "Analytical Report: The long-term impact of remote work on commercial real estate and urban planning.",
      "Opinion Piece: Ethical considerations and employee privacy concerns regarding AI workplace monitoring.",
      "Feature Article: How global supply chain disruptions are forcing local retailers to adapt.",
      "Interview Transcript: A CEO discussing the strategic shift towards green energy and sustainability.",
      "Academic Snippet: The psychology of consumer decision-making in a saturated digital market.",
      "Formal Proposal: A detailed recommendation to senior management for a 4-day workweek trial.",
      "Business Report: Quarterly financial summary, market predictions, and risk assessments.",
      "Editorial: The hidden challenges of intercultural communication in cross-border mergers.",
      "Policy Document: A comprehensive outline of the corporation's new ESG (Environmental, Social, Governance) goals.",
      "Book Review: A critical analysis of a new bestseller on adaptive leadership strategies in crisis.",
      "Research Abstract: A study on the correlation between open-plan offices and employee productivity drops.",
      "Legal Notice: A summary of recent changes in labor laws and their compliance requirements for employers.",
      "Market Analysis: The rapid growth of the electric vehicle (EV) sector and its infrastructure challenges.",
      "Scientific Article: The long-term cognitive effects of 'always-on' digital culture and chronic stress.",
      "White Paper Excerpt: Strategies for multinational companies to improve diversity and inclusion at the executive level.",
      "Investment Brief: Evaluating the risks and potential ROI of entering emerging markets in Southeast Asia.",
      "Tech Review: A deep dive into how augmented reality (AR) is fundamentally redefining e-commerce.",
      "Opinion Article: Debating the real economic value of traditional university degrees versus micro-credentials.",
      "Corporate Strategy: How legacy companies are pivoting their business models to survive digital disruption.",
      "Investigative Journalism: Uncovering the realities of gig economy workers and the push for labor rights."
    ];

    const writingEasyPool = [
      "Informal Email to a friend or colleague",
      "Short Office Notice or Announcement",
      "A brief online Review for a product or service"
    ];
    
    const writingMedPool = [
      "Formal Letter of Application (Cover Letter)",
      "Formal Letter of Complaint to a company",
      "An Article for a local magazine or newsletter"
    ];

    const writingHardPool = [
      "Formal Business Report summarizing data",
      "An Academic Essay snippet discussing pros and cons",
      "A Complex Proposal for a new project or policy"
    ];

    const selectedSpeakingExact = getRandomItems(speakingExactPool, 20);
    const selectedListMono = getRandomItems(listeningMonoPool, 2);
    const selectedListDial = getRandomItems(listeningDialPool, 2);
    
    const selectedReading = [
      ...getRandomItems(readingEasyPool, 1),
      ...getRandomItems(readingMedPool, 2),
      ...getRandomItems(readingHardPool, 1)
    ];
    
    const easyW = getRandomItems(writingEasyPool, 1);
    const medW = getRandomItems(writingMedPool, 2);
    const hardW = getRandomItems(writingHardPool, 1);
    
    const selectedWritingFormats = [
      easyW[0],
      medW[0],
      medW[1],
      hardW[0]
    ];

    const randSeed = Math.floor(Math.random() * 9999999); 

    const createPrompt = (partNum, systemInst) => ({
      contents: [{ parts: [{ text: `Generate Part ${partNum} of the test. Randomization Seed: ${randSeed}` }] }],
      systemInstruction: { parts: [{ text: systemInst }] },
      generationConfig: { responseMimeType: "application/json" }
    });

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

    try {
      setLoadingStatus('กำลังโหลดและสร้างข้อสอบ 80 ข้อแบบเรียลไทม์...');

      const req1A = fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createPrompt(1, `Strict CEFR B2 / TOEIC Examiner. Generate EXACTLY 10 passages for Part 1 (Items 1-10). Each passage has 1 audio and 1 question.
        
        CRITICAL: Use EXACTLY these sentences as the Audio Prompt (do not change them):
        P1: "${selectedSpeakingExact[0]}" | P2: "${selectedSpeakingExact[1]}" | P3: "${selectedSpeakingExact[2]}" | P4: "${selectedSpeakingExact[3]}" | P5: "${selectedSpeakingExact[4]}"
        P6: "${selectedSpeakingExact[5]}" | P7: "${selectedSpeakingExact[6]}" | P8: "${selectedSpeakingExact[7]}" | P9: "${selectedSpeakingExact[8]}" | P10: "${selectedSpeakingExact[9]}"
        
        - Task: Generate a single natural sentence as the 'audio' prompt. Do NOT use prefixes like "Speaker:".
        - Generate 4 spoken responses. Only 1 is pragmatically correct.
        
        - DISTRACTOR RULES (CRITICAL):
          For Items 1-5: Make the correct response straightforward and easy to identify.
          For Items 6-10: Add tricky but completely NATURAL distractors. ALL 4 options (A, B, C, D) must be roughly the SAME LENGTH to prevent guessing by size. The correct answer MUST NOT be the longest. Use standard TOEIC/CEFR B2 traps (e.g., repeating a word from the prompt in a wrong context, similar-sounding words, answering a 'When' question with a 'Where' answer) but keep them highly natural and balanced in length.
          
        - EXPLANATION REQUIREMENT: Write the 'explanation' field entirely IN THAI. Explain clearly why the correct option is right, and explain why the other 3 distractors are incorrect.
          
        JSON format: { "passages": [ { "type":"speaking", "audio":"[Sentence]", "questions": [ { "q":"Choose the best response.", "options":["A","B","C","D"], "correct":0, "explanation":"[Detailed Thai explanation explaining correct AND incorrect options]" } ] } ] }`))
      });

      const req1B = fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createPrompt(1, `Strict CEFR B2 / TOEIC Examiner. Generate EXACTLY 10 passages for Part 1 (Items 11-20). Each passage has 1 audio and 1 question.
        
        CRITICAL REQUIREMENTS:
        1. Use EXACTLY these sentences as the Audio Prompt for P1-P8:
        P1: "${selectedSpeakingExact[10]}" | P2: "${selectedSpeakingExact[11]}" | P3: "${selectedSpeakingExact[12]}" | P4: "${selectedSpeakingExact[13]}" | P5: "${selectedSpeakingExact[14]}"
        P6: "${selectedSpeakingExact[15]}" | P7: "${selectedSpeakingExact[16]}" | P8: "${selectedSpeakingExact[17]}"
        
        2. For Items 11-18 (P1-P8): The distractors MUST be highly plausible and completely NATURAL. Make ALL options (A, B, C, D) roughly the SAME LENGTH. The correct answer MUST NOT stand out by being the longest.
        3. For Items 19-20 (P9-P10, The Hardest): DO NOT use the pre-selected sentences. Instead, CREATE your own complex workplace DECLARATIVE STATEMENT (ประโยคบอกเล่า) as the 'audio' prompt. The correct response must demonstrate advanced B2 communication by asking a relevant clarifying question. 
           CRITICAL RULE FOR P9-P10: ALL 4 OPTIONS (A, B, C, and D) MUST BE FORMATTED AS QUESTIONS (ending with '?'). 
           - ALL 4 options MUST be roughly the SAME LENGTH (e.g., 5-8 words each) to prevent guessing by size.
           - The correct question MUST NOT be the longest.
           - Distractors must be highly deceptive (e.g., asking about the wrong detail but using relevant vocabulary). Make them sound like natural, everyday B2 workplace questions, not overly formal or robotic.
        
        - EXPLANATION REQUIREMENT: Write the 'explanation' field entirely IN THAI. Explain clearly why the correct option is right, and specifically explain why the other 3 options are contextually or grammatically incorrect.

        - Task: Generate a single sentence as the 'audio' prompt WITHOUT any speaker name prefixes.
        - Generate 4 spoken responses. Only 1 is correct.
        JSON format: { "passages": [ { "type":"speaking", "audio":"[Sentence]", "questions": [ { "q":"Choose the best response.", "options":["A","B","C","D"], "correct":0, "explanation":"[Detailed Thai explanation explaining correct AND incorrect options]" } ] } ] }`))
      });

      const req2 = fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createPrompt(2, `CEFR B2 Examiner. Generate EXACTLY 4 audio passages for Part 2: Listening.
        CRITICAL: Difficulty MUST be PROGRESSIVE: Passage 1 (Easy) -> Passage 2 & 3 (Medium) -> Passage 4 (Hard/Advanced).
        
        Passage 1 (Easy Monologue): ${selectedListMono[0]}
        Passage 2 (Medium Monologue): ${selectedListMono[1]}
        Passage 3 (Medium Dialogue): ${selectedListDial[0]}
        Passage 4 (Hard Dialogue): ${selectedListDial[1]}
        
        - CRITICAL for Dialogues: Prefix lines EXACTLY with "Speaker1:" and "Speaker2:". DO NOT use names/titles as prefixes.
        - Generate EXACTLY 5 questions per passage (Exactly 20 questions total).
        - EXPLANATION REQUIREMENT: Write the 'explanation' field entirely IN THAI. Explain clearly why the correct option is right, and explain why the other 3 distractors are incorrect based on the audio script.
        
        JSON format: { "passages": [ { "type":"listening", "audio":"[Text]", "questions": [ { "q":"[Question]", "options":["A","B","C","D"], "correct":0, "explanation":"[Detailed Thai explanation]" } ] } ] }`))
      });

      const req3 = fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createPrompt(3, `CEFR B2 Examiner. Generate EXACTLY 4 reading passages for Part 3: Reading.
        CRITICAL REQUIREMENTS:
        1. Difficulty MUST be PROGRESSIVE: Passage 1 (Easy) -> Passage 2 & 3 (Medium) -> Passage 4 (Hard/Advanced).
        2. DIVERSITY OF TEXT TYPES: You MUST strictly format the text to visually match the selected topic. 
           - Emails/Memos MUST include headers (To:, From:, Date:, Subject:).
           - Reviews MUST include ratings (e.g., ★★★★☆).
           - Advertisements/Notices MUST use catchy headlines and bullet points.
           - Reports/Articles MUST use professional paragraph structures.
           DO NOT just write plain paragraphs for everything.
        
        Passage 1 EXACT Topic & Format (Easy): ${selectedReading[0]}
        Passage 2 EXACT Topic & Format (Medium): ${selectedReading[1]}
        Passage 3 EXACT Topic & Format (Medium): ${selectedReading[2]}
        Passage 4 EXACT Topic & Format (Hard): ${selectedReading[3]}
        
        - CEFR B2 QUESTION TYPES (CRITICAL): Generate EXACTLY 5 questions per passage (20 total). The questions MUST test different CEFR reading skills:
          - Question 1: Main idea / Gist (e.g., "What is the main purpose of this text?")
          - Question 2: Specific detail / Scanning (e.g., "According to the text, when will X happen?")
          - Question 3: Vocabulary in context (e.g., "In paragraph 2, the word 'X' is closest in meaning to...")
          - Question 4: Inference (e.g., "What can be inferred about X?")
          - Question 5: Author's attitude, tone, or implied audience (e.g., "Who is the intended audience for this text?")
          
        - EXPLANATION: Write the 'explanation' entirely IN THAI. Detail exactly why the chosen answer is correct, and why the distractors are wrong based on text evidence.
        JSON format: { "passages": [ { "type":"reading", "text":"[Formatted Text]", "questions": [ { "q":"[Question]", "options":["A","B","C","D"], "correct":0, "explanation":"[Detailed Thai explanation]" } ] } ] }`))
      });

      const req4 = fetchWithRetry(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createPrompt(4, `Strict CEFR B2 Examiner. Generate EXACTLY 4 short documents for Part 4: Writing (Cloze Test) measuring 'Use of English'.
        CRITICAL: Difficulty of the GRAMMAR and VOCABULARY MUST STRICTLY ESCALATE from Passage 1 to Passage 4.
        
        Passage 1 (Easy - A2/B1 level) Format & Topic: ${selectedWritingFormats[0]}
        Passage 2 (Medium - B1/B2 level) Format & Topic: ${selectedWritingFormats[1]}
        Passage 3 (Medium-Hard - B2 level) Format & Topic: ${selectedWritingFormats[2]}
        Passage 4 (Hard - B2/C1 level) Format & Topic: ${selectedWritingFormats[3]}
        
        - GRAMMAR PROGRESSION (PHRASE-LEVEL OPTIONS ONLY, 2-5 words):
          Questions in Passage 1 (Items 1-5): Extremely basic (e.g., simple tenses, basic prepositions "in/on/at", basic conjunctions "because/so").
          Questions in Passage 2 (Items 6-10): Intermediate (e.g., simple gerunds/infinitives, common phrasal verbs, relative pronouns).
          Questions in Passage 3 (Items 11-15): Upper-Intermediate (e.g., passive voice, perfect tenses, discourse markers "furthermore", complex collocations).
          Questions in Passage 4 (Items 16-20): Advanced (e.g., inversion "Under no circumstances", mixed conditionals, participle clauses "Having finished", subjunctive).
        
        - EXPLANATION REQUIREMENT (CRITICAL): The 'explanation' field MUST be written entirely in THAI. 
          You MUST structure the explanation as follows:
          1. Explain clearly WHY the correct option is grammatically or contextually right.
          2. Explicitly explain WHY EACH of the 3 distractors is INCORRECT based on English grammar rules (e.g., "ข้อ A ผิดเพราะ...", "ข้อ B ผิดเพราะ..."). Provide extreme detail for each wrong option.
          Use \\n\\n to separate paragraphs for readability.

        - Format: Authentic documents. Insert numbered blanks like [1], [2], [3], [4], [5] for EACH passage. Generate exactly 20 questions total across the 4 passages (5 questions per passage).
        JSON format: { "passages": [ { "type":"writing", "text":"Text with [1]... [5]", "questions": [ { "q":"For blank [1]", "options":["A (Phrase)","B (Phrase)","C (Phrase)","D (Phrase)"], "correct":0, "explanation":"[Highly detailed Thai explanation breaking down the correct answer and ALL wrong options]" } ] } ] }`))
      });

      const [res1A, res1B, res2, res3, res4] = await Promise.all([req1A, req1B, req2, req3, req4]);

      const parseToGroups = (res, expectedType) => {
        const raw = res.candidates[0].content.parts[0].text;
        const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
        const data = JSON.parse(cleaned);
        const groups = [];
        data.passages.forEach(p => {
          groups.push({
            type: expectedType,
            audio: p.audio || null,
            passage: p.text || null,
            questions: p.questions
          });
        });
        return groups;
      };

      const allGroupsRaw = [
        ...parseToGroups(res1A, 'speaking'),
        ...parseToGroups(res1B, 'speaking'),
        ...parseToGroups(res2, 'listening'),
        ...parseToGroups(res3, 'reading'),
        ...parseToGroups(res4, 'writing')
      ];

      let globalQId = 0;
      const finalGroups = [];
      const flattenedQuestions = [];

      allGroupsRaw.forEach(g => {
        if (g.type === 'writing') {
          g.questions.forEach(q => {
            const qObj = {
              globalId: globalQId++,
              q: q.q,
              options: q.options,
              correct: q.correct,
              explanation: q.explanation
            };
            flattenedQuestions.push({
              ...qObj,
              type: g.type,
              audio: g.audio,
              passage: g.passage
            });
            finalGroups.push({
              ...g,
              questions: [qObj]
            });
          });
        } else {
          const processedQuestions = [];
          g.questions.forEach(q => {
            const qObj = {
              globalId: globalQId++,
              q: q.q,
              options: q.options,
              correct: q.correct,
              explanation: q.explanation
            };
            processedQuestions.push(qObj);
            flattenedQuestions.push({
              ...qObj,
              type: g.type,
              audio: g.audio,
              passage: g.passage
            });
          });
          finalGroups.push({
            ...g,
            questions: processedQuestions
          });
        }
      });

      setQuestionGroups(finalGroups);
      setQuestions(flattenedQuestions); 
      setCurrentGroupIndex(0);
      setStep('quiz');
    } catch (err) {
      console.error(err);
      setError("เกิดข้อผิดพลาดในการสร้างข้อสอบ กรุณาตรวจสอบการเชื่อมต่อและลองใหม่อีกครั้ง");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAudioBlob = async (text, type) => {
    let cleanText = text.replace(/\*\*/g, '').replace(/^[ \t]+/gm, '').trim();
    let isDialogue = false;
    let payloadText = cleanText;
    let speakerConfigs = [];

    if (type === 'listening') {
      const lines = cleanText.split('\n').filter(l => l.trim() !== '');
      const speakerMap = {};
      const formattedLines = [];
      let speakerCount = 0;

      lines.forEach(line => {
        const match = line.match(/^([a-zA-Z0-9_ \.-]+)\s*:\s*(.*)/);
        if (match && match[1].length < 30) {
          const originalName = match[1].trim();
          const dialogueText = match[2].trim();
          if (!speakerMap[originalName]) {
            speakerCount++;
            speakerMap[originalName] = `Speaker${speakerCount}`;
          }
          formattedLines.push(`${speakerMap[originalName]}: ${dialogueText}`);
        } else {
          formattedLines.push(line);
        }
      });

      if (Object.keys(speakerMap).length >= 2) {
        isDialogue = true;
        payloadText = "Make Speaker1 sound like a male and Speaker2 sound like a female:\n\n" + formattedLines.join('\n');
        speakerConfigs = [
          { speaker: "Speaker1", voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
          { speaker: "Speaker2", voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } 
        ];
      }
    }

    const body = {
      contents: [{ parts: [{ text: payloadText }] }],
      generationConfig: { responseModalities: ["AUDIO"] }
    };

    if (isDialogue) {
      body.generationConfig.speechConfig = { multiSpeakerVoiceConfig: { speakerVoiceConfigs: speakerConfigs } };
    } else {
      const randomVoice = Math.random() > 0.5 ? "Puck" : "Kore";
      body.generationConfig.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: randomVoice } } };
    }

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error("TTS Request Failed");
      const result = await response.json();
      return pcmToWav(result.candidates[0].content.parts[0].inlineData.data);
    } catch(err) {
      console.error("Audio generation error:", err);
      return null;
    }
  };

  useEffect(() => {
    const initGroup = async () => {
      if (step !== 'quiz' || !questionGroups[currentGroupIndex]) return;
      
      const currentGroup = questionGroups[currentGroupIndex];
      setHasPlayedAudio(false);
      setTimeLeft(10);
      
      const needsAudio = currentGroup.type === 'speaking' || currentGroup.type === 'listening';
      if (needsAudio && currentGroup.audio && !audioCache[currentGroup.audio]) {
        setIsPreloadingAudio(true);
        try {
          const url = await fetchAudioBlob(currentGroup.audio, currentGroup.type);
          if (url) {
            setAudioCache(prev => ({ ...prev, [currentGroup.audio]: url }));
          }
        } catch (e) {
          console.error("Audio preloading failed", e);
        } finally {
          setIsPreloadingAudio(false);
        }
      }
    };
    initGroup();
  }, [currentGroupIndex, step, questionGroups]);

  // 10-Second Timer Logic for Part 1
  useEffect(() => {
    if (step !== 'quiz' || !questionGroups[currentGroupIndex]) return;
    const currentGroup = questionGroups[currentGroupIndex];
    
    if (currentGroup.type === 'speaking' && hasPlayedAudio && !isAudioPlaying) {
      if (timeLeft > 0) {
        const timerId = setTimeout(() => setTimeLeft(prev => prev - 1), 1000);
        return () => clearTimeout(timerId);
      } else if (timeLeft === 0) {
        setUserAnswers(prev => {
          let updated = { ...prev };
          let changed = false;
          currentGroup.questions.forEach(q => {
            if (updated[q.globalId] === undefined) {
              updated[q.globalId] = -1; 
              changed = true;
            }
          });
          return changed ? updated : prev;
        });
      }
    }
  }, [timeLeft, hasPlayedAudio, isAudioPlaying, currentGroupIndex, step, questionGroups]);

  const playAudio = () => {
    const currentGroup = questionGroups[currentGroupIndex];
    if (isAudioPlaying || !audioCache[currentGroup.audio]) return;
    
    setIsAudioPlaying(true);
    const audio = new Audio(audioCache[currentGroup.audio]);
    audio.onended = () => {
      setIsAudioPlaying(false);
      setHasPlayedAudio(true);
    };
    audio.onerror = () => {
      setIsAudioPlaying(false);
      setHasPlayedAudio(true);
    };
    audio.play();
  };

  const renderFormattedPassage = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const isHeader = line.match(/^(Headline:|Breaking News:|Advisory:|Report:|Research:|Ministry:|University:|Subject:|To:|From:|Date:|Situation:|Notice:|Announcement:|Dear |Recipe:|Dish:|Medicine Name:|Active Ingredient:|Uses:|Dosage:|Warnings:|Storage:|Product Name:|Flavor:|Net Weight:|Ingredients:|Allergen Information:|Best Before:|Manufactured by:|Agenda:|Location:|Article:|Title:|Section:|Instructions:|Caution:|Policy:|Requirements:|Memo:|Invoice No:|Order No:|Passenger:|Flight:|Departure:|Arrival:|Update:|Alert:|Feedback:|Proposal:|Quotation:)/i) || (idx === 0 && line.length < 60 && line.toUpperCase() === line);
      const isEmpty = line.trim() === '';
      if (isEmpty) return <div key={idx} className="h-4"></div>; 
      return (
        <div key={idx} className={`${isHeader ? 'font-bold text-slate-900 mb-2 border-b border-slate-100 pb-1' : 'text-slate-700 mb-1'} ${line.match(/^(Best regards,|Sincerely,|Thank you,)/i) ? 'mt-4 italic font-medium' : ''}`}>
          {line}
        </div>
      );
    });
  };

  const getPartColor = (type) => {
    switch(type) {
      case 'speaking': return 'bg-orange-600';
      case 'listening': return 'bg-blue-600';
      case 'reading': return 'bg-emerald-600';
      case 'writing': return 'bg-purple-600';
      default: return 'bg-slate-600';
    }
  };

  if (step === 'landing') {
    return (
      <div className="min-h-screen bg-[#F0F4F8] flex flex-col items-center justify-center p-4 font-sans text-slate-900">
        <div className="max-w-2xl w-full bg-white rounded-[2rem] shadow-xl p-10 text-center border border-slate-200">
          <div className="w-24 h-24 bg-blue-700 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-blue-200">
            <Database className="text-white w-12 h-12" />
          </div>
          <h1 className="text-4xl font-black mb-3 text-slate-800 tracking-tight">TEC-W Online Simulation</h1>
          <p className="text-slate-500 mb-8 leading-relaxed font-medium text-lg">
            Test of English Communication in the Workplace<br/>
            <span className="text-blue-600 font-bold bg-blue-50 px-3 py-1 rounded-full text-sm mt-2 inline-block">Massive Reading Database (80+ Topics) & Formats</span>
          </p>
          
          <div className="grid grid-cols-1 gap-4 mb-10">
            {sectionConfig.map(s => (
              <div key={s.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-left hover:border-blue-300 transition-all">
                <div className="p-3 bg-white rounded-lg shadow-sm text-blue-600">{s.icon}</div>
                <div>
                   <div className="font-bold text-slate-800 text-lg">{s.title}</div>
                   <div className="text-sm text-slate-500">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <button 
            onClick={generateQuizContent}
            disabled={isLoading}
            className="w-full bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-black py-5 rounded-xl transition-all flex items-center justify-center gap-3 text-xl shadow-lg shadow-blue-100"
          >
            {isLoading ? <Loader2 className="animate-spin" /> : "Start Advanced Test (80 Items)"}
            {!isLoading && <ChevronRight size={24} />}
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F0F4F8] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 border-8 border-blue-100 border-t-blue-700 rounded-full animate-spin mx-auto mb-8"></div>
        <h2 className="text-3xl font-black text-slate-800 mb-4">Generating TEC-W Test...</h2>
        <p className="text-blue-600 font-bold animate-pulse text-lg">{loadingStatus}</p>
        <p className="text-slate-400 mt-2 text-sm max-w-md mx-auto">(ระบบกำลังสุ่มและจัดรูปแบบเนื้อหา Reading จากคลังข้อสอบ 80+ หัวข้อ เพื่อความหลากหลายขั้นสูงสุด...)</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-10 rounded-3xl shadow-lg max-w-md border border-red-100">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">Error</h2>
          <p className="text-slate-600 mb-6">{error}</p>
          <button onClick={generateQuizContent} className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold transition-all">Try Again</button>
        </div>
      </div>
    );
  }

  if (step === 'quiz' && questionGroups[currentGroupIndex]) {
    const currentGroup = questionGroups[currentGroupIndex];
    const progress = ((currentGroupIndex + 1) / questionGroups.length) * 100;
    const isAudioType = currentGroup.type === 'speaking' || currentGroup.type === 'listening';
    
    const startItemNum = currentGroup.questions[0].globalId + 1;
    const endItemNum = currentGroup.questions[currentGroup.questions.length - 1].globalId + 1;
    const itemRangeText = startItemNum === endItemNum ? `Item ${startItemNum}` : `Items ${startItemNum} - ${endItemNum}`;
    
    const isGroupFullyAnswered = currentGroup.questions.every(q => userAnswers[q.globalId] !== undefined);
    const isTimeUp = currentGroup.type === 'speaking' && timeLeft === 0;
    
    const checkIsDialogueUI = (audioText) => {
      if (!audioText) return false;
      const lines = audioText.replace(/\*\*/g, '').split('\n').filter(l => l.trim() !== '');
      const speakers = new Set();
      lines.forEach(line => {
        const match = line.match(/^([a-zA-Z0-9_ \.-]+)\s*:/);
        if (match) speakers.add(match[1].trim());
      });
      return speakers.size >= 2;
    };
    const isDialogue = currentGroup.type === 'listening' && checkIsDialogueUI(currentGroup.audio);
    
    const partColor = getPartColor(currentGroup.type);
    const partBg = partColor.replace('600', '50');
    const partBorder = partColor.replace('600', '100');
    const partText = partColor.replace('600', '900');

    if (isPreloadingAudio) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
           <div className="bg-white p-12 rounded-[2rem] shadow-xl max-w-md border border-slate-100">
              <Mic className="w-16 h-16 text-blue-600 mx-auto mb-6 animate-pulse" />
              <h2 className="text-2xl font-black text-slate-800 mb-2">Preparing Audio...</h2>
              <p className="text-slate-500 font-bold">กำลังดาวน์โหลดไฟล์เสียงสำหรับข้อนี้ กรุณารอสักครู่</p>
           </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] md:p-8 p-4 font-sans pb-20">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <span className={`${partColor} text-white px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider`}>
                Part {currentGroup.type === 'speaking' ? '1' : currentGroup.type === 'listening' ? '2' : currentGroup.type === 'reading' ? '3' : '4'}: {currentGroup.type}
              </span>
              <h2 className="text-slate-800 font-bold text-lg hidden md:block">
                {sectionConfig.find(s => s.id === currentGroup.type)?.title}
              </h2>
            </div>
            <div className="text-slate-900 font-black text-xl bg-white px-4 py-1 rounded-lg shadow-sm border border-slate-200">
              {itemRangeText} <span className="text-slate-400 text-sm">/ {questions.length}</span>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-200 rounded-full mb-8 overflow-hidden">
            <div className={`h-full ${partColor} transition-all duration-500`} style={{ width: `${progress}%` }}></div>
          </div>

          <div className="bg-white rounded-[2rem] shadow-xl border border-slate-100 p-6 md:p-10 relative overflow-hidden">
            
            <div className="mb-8">
              {isAudioType && (
                <div className={`p-6 rounded-2xl border ${partBorder} ${partBg} flex flex-col md:flex-row items-center gap-6 shadow-inner`}>
                  <button 
                    onClick={playAudio}
                    disabled={isAudioPlaying || (currentGroup.type === 'speaking' && hasPlayedAudio)} 
                    className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all shadow-lg ${
                      isAudioPlaying ? 'bg-white text-slate-300' : 
                      (currentGroup.type === 'speaking' && hasPlayedAudio) ? 'bg-slate-300 text-white cursor-not-allowed' : `${partColor} text-white hover:scale-105 active:scale-95`
                    }`}
                  >
                    {isAudioPlaying ? <Loader2 className="animate-spin w-8 h-8" /> : <Volume2 size={36} />}
                  </button>
                  <div className="text-center md:text-left flex-1">
                    <h4 className={`font-black uppercase text-xs tracking-widest mb-2 ${partText}`}>
                      {currentGroup.type === 'listening' ? (isDialogue ? 'Listen to the Conversation' : 'Listen to the Talk/Announcement') : 'Listen to the Statement'}
                    </h4>
                    <p className="text-slate-700 font-bold text-lg">
                      {currentGroup.type === 'speaking' 
                        ? (hasPlayedAudio ? 'Audio played. Please select your answer within the time limit.' : 'Click to play. You can only listen ONCE.')
                        : 'Click the play button to listen to the audio.'}
                    </p>
                  </div>
                  {isDialogue && (
                    <div className="hidden md:flex -space-x-4">
                      <div className="w-12 h-12 rounded-full bg-blue-100 border-4 border-white flex items-center justify-center text-blue-600 shadow-sm"><User size={20} /></div>
                      <div className="w-12 h-12 rounded-full bg-pink-100 border-4 border-white flex items-center justify-center text-pink-600 shadow-sm z-10"><User size={20} /></div>
                    </div>
                  )}
                </div>
              )}

              {!isAudioType && (
                <div className="p-8 bg-slate-50 rounded-2xl border border-slate-200 max-h-[500px] overflow-y-auto shadow-inner">
                  <div className="font-serif text-[1.1rem] leading-relaxed text-slate-800">
                    {renderFormattedPassage(currentGroup.passage)}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-10">
              {currentGroup.questions.map((q) => {
                const qId = q.globalId;
                const isSelectedOption = userAnswers[qId];
                const disabled = (currentGroup.type === 'speaking' && !hasPlayedAudio) || isTimeUp;

                return (
                  <div key={qId} className="border-t border-slate-100 pt-8 first:border-t-0 first:pt-0">
                    <div className="flex items-start gap-4 mb-6">
                      <div className={`px-4 py-2 rounded-xl text-sm font-black shadow-sm shrink-0 ${partColor} text-white`}>
                        {qId + 1}.
                      </div>
                      <h3 className="text-2xl font-bold text-slate-900 leading-snug">
                        {q.q}
                      </h3>
                    </div>

                    {currentGroup.type === 'speaking' && hasPlayedAudio && !isAudioPlaying && (
                      <div className="mb-6 p-4 rounded-xl bg-orange-50 border border-orange-100">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-black text-orange-800 text-sm flex items-center gap-2"><Timer size={16}/> TIME REMAINING</span>
                          <span className={`font-black text-lg ${timeLeft <= 3 ? 'text-red-600 animate-pulse' : 'text-orange-600'}`}>00:{timeLeft.toString().padStart(2, '0')}</span>
                        </div>
                        <div className="w-full h-2 bg-orange-200 rounded-full overflow-hidden">
                          <div className={`h-full transition-all duration-1000 linear ${timeLeft <= 3 ? 'bg-red-500' : 'bg-orange-500'}`} style={{ width: `${(timeLeft / 10) * 100}%` }}></div>
                        </div>
                        {isTimeUp && <p className="text-red-500 font-black mt-3 text-center text-sm">TIME'S UP! (หมดเวลา/คุณสามารถกด Next ได้เลย)</p>}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4">
                      {q.options.map((option, idx) => {
                        const isSelected = isSelectedOption === idx;
                        let btnStyle = 'border-slate-100 hover:border-slate-300 bg-white text-slate-700';
                        let iconStyle = 'bg-slate-100 text-slate-400 border-slate-200';
                        
                        if (isSelected) {
                          btnStyle = 'border-blue-600 bg-blue-50 text-blue-900 shadow-md';
                          iconStyle = 'bg-blue-600 text-white';
                        }

                        return (
                          <button
                            key={idx}
                            onClick={() => setUserAnswers({ ...userAnswers, [qId]: idx })}
                            disabled={disabled}
                            className={`w-full text-left p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${btnStyle} ${disabled && !isSelected ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <div className="flex items-center gap-5">
                              <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg transition-colors ${iconStyle}`}>
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="font-bold text-lg">{option}</span>
                            </div>
                            {isSelected && <CheckCircle2 className="text-blue-600 w-7 h-7" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between items-center pt-10 mt-10 border-t border-slate-100">
              <button 
                onClick={() => setCurrentGroupIndex(Math.max(0, currentGroupIndex - 1))}
                disabled={currentGroupIndex === 0}
                className="text-slate-400 font-bold hover:text-slate-700 disabled:opacity-0"
              >
                Previous
              </button>
              <button 
                onClick={() => {
                  if (currentGroupIndex < questionGroups.length - 1) setCurrentGroupIndex(prev => prev + 1);
                  else setStep('results');
                }}
                disabled={!isGroupFullyAnswered} 
                className="bg-slate-900 text-white px-12 py-4 rounded-2xl font-black hover:bg-black disabled:bg-slate-200 disabled:text-slate-400 transition-all shadow-xl"
              >
                {currentGroupIndex === questionGroups.length - 1 ? 'Finish & Result' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'results') {
    const getPartScore = (partId) => {
      const partQuestions = questions.filter(q => q.type === partId);
      if (partQuestions.length === 0) return { score: 0, total: 0, pct: 0, weighted: 0 };
      const score = partQuestions.reduce((acc, q) => acc + (userAnswers[q.globalId] === q.correct ? 1 : 0), 0);
      const pct = Math.round((score / partQuestions.length) * 100);
      const weighted = (score / partQuestions.length) * 25; // 25% per part
      return { score, total: partQuestions.length, pct, weighted };
    };

    const partIds = ['speaking', 'listening', 'reading', 'writing'];
    const partStats = partIds.map(id => getPartScore(id));
    const totalWeightedScore = partStats.reduce((acc, stat) => acc + stat.weighted, 0);
    const finalScoreDisplay = Math.round(totalWeightedScore);
    const rawTotalScore = partStats.reduce((acc, stat) => acc + stat.score, 0);

    return (
      <div className="min-h-screen bg-[#F0F4F8] md:p-12 p-4 flex flex-col items-center justify-start overflow-y-auto">
        <div className="max-w-4xl w-full bg-white rounded-[3rem] shadow-2xl border border-slate-100 p-8 md:p-12 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-3 bg-blue-700"></div>
          
          <Award className="text-blue-600 w-20 h-20 mx-auto mb-6 bg-blue-50 p-4 rounded-[2rem]" />
          <h2 className="text-4xl font-black text-slate-900 mb-2">Test Results</h2>
          <p className="text-slate-500 mb-8 font-bold uppercase tracking-widest text-sm">TEC-W Performance Report (80 Items)</p>
          
          <div className="bg-slate-900 text-white rounded-[2.5rem] py-10 mb-10 shadow-xl">
             <div className="text-7xl font-black mb-1">{finalScoreDisplay}%</div>
             <div className="text-slate-300 font-bold text-sm uppercase tracking-widest">Weighted Overall Score (25% Per Part)</div>
             <div className="text-slate-500 text-xs mt-2">Raw Score: {rawTotalScore}/{questions.length}</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
            {sectionConfig.map(section => {
              const stats = getPartScore(section.id);
              return (
                <div key={section.id} className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex items-center justify-between text-left">
                  <div>
                    <div className="text-xs font-black text-slate-400 uppercase tracking-widest">{section.id}</div>
                    <div className="font-bold text-slate-800 leading-tight">{section.title.split(':')[0]}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-blue-700">{stats.score}<span className="text-sm text-slate-400">/{stats.total}</span></div>
                    <div className="text-sm font-bold text-slate-500 mt-1">ได้ {stats.weighted.toFixed(1)} / 25%</div>
                  </div>
                </div>
              );
            })}
          </div>

          <button 
            onClick={() => setShowExplanations(!showExplanations)}
            className="w-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 py-5 rounded-[2rem] font-black transition-all mb-8 flex items-center justify-center gap-2 border border-indigo-200"
          >
            {showExplanations ? <ChevronUp /> : <ChevronDown />}
            {showExplanations ? "Hide Detailed Answer Key" : "Review Answers & Explanations"}
          </button>

          {showExplanations && (
            <div className="space-y-6 text-left animate-in slide-in-from-bottom-5 duration-500">
              {questions.map((q) => {
                const qIdx = q.globalId;
                const userChoice = userAnswers[qIdx];
                const isCorrect = userChoice === q.correct;
                const isTimeOut = userChoice === -1;
                const partColor = getPartColor(q.type);

                return (
                  <div key={qIdx} className={`p-8 rounded-3xl border-2 ${isCorrect ? 'border-green-100 bg-green-50/40' : 'border-red-100 bg-red-50/40'}`}>
                    <div className="flex items-center gap-3 mb-6">
                      <span className={`${partColor} text-white px-3 py-1 rounded-md text-xs font-black uppercase tracking-wider`}>{q.type}</span>
                      <span className={`font-black text-lg ${isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                        Item {qIdx + 1} {isTimeOut && <span className="text-red-500 text-sm ml-2">(Time's up)</span>}
                      </span>
                      {isCorrect ? <CheckCircle2 className="text-green-600 w-7 h-7 ml-auto" /> : <XCircle className="text-red-500 w-7 h-7 ml-auto" />}
                    </div>

                    <div className="mb-6">
                      {(q.type === 'speaking' || q.type === 'listening') && (
                        <div className="p-4 bg-white rounded-xl border border-slate-200 text-sm text-slate-600 mb-4 whitespace-pre-wrap font-mono">
                          <span className="font-black text-slate-800 uppercase text-xs block mb-2">Audio Transcript:</span>
                          {q.audio}
                        </div>
                      )}
                      {(q.type === 'reading' || q.type === 'writing') && (
                        <div className="p-6 bg-white rounded-xl border border-slate-200 text-[1.05rem] text-slate-700 mb-4 font-serif shadow-sm">
                          {renderFormattedPassage(q.passage)}
                        </div>
                      )}
                      <h4 className="text-xl font-black text-slate-900">{q.q}</h4>
                    </div>

                    <div className="space-y-3 mb-6">
                      {q.options.map((opt, optIdx) => {
                        let optStyle = "border-slate-100 bg-white text-slate-500";
                        if (optIdx === q.correct) optStyle = "border-green-500 bg-green-100 text-green-900 font-black shadow-sm";
                        else if (optIdx === userChoice && !isCorrect) optStyle = "border-red-500 bg-red-100 text-red-900 font-bold shadow-sm";

                        return (
                          <div key={optIdx} className={`p-4 rounded-xl border-2 flex justify-between items-center text-md ${optStyle}`}>
                            <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                            {optIdx === q.correct && <CheckCircle2 size={20} />}
                            {optIdx === userChoice && !isCorrect && <XCircle size={20} />}
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-indigo-100 shadow-sm">
                      <div className="text-sm font-black text-indigo-600 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <BookOpen size={16} /> Detailed Explanation / อธิบายเฉลย
                      </div>
                      <p className="text-slate-700 text-[1.05rem] leading-relaxed font-medium whitespace-pre-wrap">
                        {q.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-4 mt-10">
            <button 
              onClick={() => setStep('landing')}
              className="flex-1 bg-slate-200 text-slate-800 py-5 rounded-[2rem] font-black hover:bg-slate-300 transition-all text-lg"
            >
              Back Home
            </button>
            <button 
              onClick={generateQuizContent}
              className="flex-1 bg-blue-700 text-white py-5 rounded-[2rem] font-black hover:bg-blue-800 transition-all shadow-xl flex items-center justify-center gap-3 text-lg"
            >
              <RefreshCcw size={24} /> Retake Test
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default App;