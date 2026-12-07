import { ComplaintPriority, ComplaintStatus, IssueCategory, LanguageCode } from '../types/civic';

export const LANGUAGES: { code: LanguageCode; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
];

export interface TranslationBundle {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  navHome: string;
  navCitizen: string;
  navStaff: string;
  navAdmin: string;
  navTrack: string;
  btnReportIssue: string;
  btnTrackComplaint: string;
  btnCitizenLogin: string;
  btnStaffLogin: string;
  btnSignInGoogle: string;
  btnTrySandbox: string;
  btnSignOut: string;
  btnSubmitReport: string;
  btnUseGps: string;
  btnUploadPhoto: string;
  btnTakePhoto: string;
  btnConfirmResolved: string;
  btnReopenIssue: string;
  btnSaveUpdate: string;
  btnLoadSampleData: string;
  btnMarkAllRead: string;
  statTotalReported: string;
  statVerifiedClosed: string;
  statAvgResolution: string;
  statActiveCrews: string;
  landingHowTitle: string;
  landingProofTitle: string;
  landingProofSubtitle: string;
  beforeLabel: string;
  afterLabel: string;
  reportFormTitle: string;
  reportFormSubtitle: string;
  fieldTitle: string;
  fieldCategory: string;
  fieldDescription: string;
  fieldLocation: string;
  fieldArea: string;
  fieldPhotos: string;
  fieldPhone: string;
  pickLocationHelp: string;
  gpsDetecting: string;
  gpsSuccess: string;
  gpsError: string;
  duplicateWarning: string;
  myComplaints: string;
  nearbyIssuesMap: string;
  notificationsTitle: string;
  noNotifications: string;
  trackPlaceholder: string;
  trackButton: string;
  trackNotFound: string;
  timelineTitle: string;
  resolutionProofTitle: string;
  awaitingVerificationPrompt: string;
  feedbackPlaceholder: string;
  reopenReasonPlaceholder: string;
  staffDashboardTitle: string;
  workloadTitle: string;
  adminDashboardTitle: string;
  heatmapTitle: string;
  filterAll: string;
  filterCategory: string;
  filterStatus: string;
  filterPriority: string;
  searchPlaceholder: string;
  kpiTotal: string;
  kpiNew: string;
  kpiPending: string;
  kpiInProgress: string;
  kpiResolved: string;
  kpiOverdue: string;
  sandboxBanner: string;
  liveBanner: string;
  categories: Record<IssueCategory, string>;
  statuses: Record<ComplaintStatus, string>;
  priorities: Record<ComplaintPriority, string>;
}

const en: TranslationBundle = {
  brandName: 'CIVIC CARE',
  tagline: 'Your City, Your Responsibility.',
  heroTitle: 'Report local issues directly to municipal teams and verify every fix.',
  heroSubtitle:
    'Submit photos and GPS locations for potholes, waste overflow, water leaks, or broken streetlights. Track every stage in real time and confirm completion with before-and-after proof.',
  navHome: 'Overview',
  navCitizen: 'Citizen Portal',
  navStaff: 'Municipal Staff',
  navAdmin: 'Admin',
  navTrack: 'Track ID',
  btnReportIssue: 'Report an Issue',
  btnTrackComplaint: 'Track Complaint',
  btnCitizenLogin: 'Citizen Login',
  btnStaffLogin: 'Municipal Staff Login',
  btnSignInGoogle: 'Continue with Google',
  btnTrySandbox: 'Open Interactive Demo Sandbox',
  btnSignOut: 'Sign Out',
  btnSubmitReport: 'Submit Civic Report',
  btnUseGps: 'Detect GPS Location',
  btnUploadPhoto: 'Choose from Gallery',
  btnTakePhoto: 'Capture Photo',
  btnConfirmResolved: 'Confirm Issue Resolved',
  btnReopenIssue: 'Problem Still Exists — Reopen',
  btnSaveUpdate: 'Save Progress Update',
  btnLoadSampleData: 'Load Sample City Records',
  btnMarkAllRead: 'Mark all read',
  statTotalReported: 'Issues Reported',
  statVerifiedClosed: 'Verified & Closed',
  statAvgResolution: 'Avg. Resolution Time',
  statActiveCrews: 'Active Field Crews',
  landingHowTitle: 'Four transparent steps from report to verified closure',
  landingProofTitle: 'Verified Before & After Resolution Proof',
  landingProofSubtitle:
    'Municipal crews must upload completion evidence before a complaint can be closed. Citizens have the final word.',
  beforeLabel: 'Before — Reported Issue',
  afterLabel: 'After — Municipal Resolution',
  reportFormTitle: 'Report a Civic Issue',
  reportFormSubtitle: 'Add a clear photo, select the issue type, and confirm the map pin.',
  fieldTitle: 'Short Issue Summary',
  fieldCategory: 'Issue Category',
  fieldDescription: 'Describe the problem',
  fieldLocation: 'Street / Landmark Address',
  fieldArea: 'Ward / Neighborhood',
  fieldPhotos: 'Problem Photographs',
  fieldPhone: 'Phone Number (Optional)',
  pickLocationHelp: 'Tap anywhere on the map to adjust the exact issue pin, or detect GPS automatically.',
  gpsDetecting: 'Detecting your GPS location...',
  gpsSuccess: 'GPS coordinates captured accurately.',
  gpsError: 'Could not read GPS automatically. Please tap the map to drop a pin.',
  duplicateWarning: 'Similar open report detected nearby. Staff will automatically flag potential duplicates.',
  myComplaints: 'My Reported Issues',
  nearbyIssuesMap: 'Nearby Civic Issues Map',
  notificationsTitle: 'Status Notifications',
  noNotifications: 'No notifications yet. Updates will appear here as your complaints progress.',
  trackPlaceholder: 'Enter Complaint ID (e.g. CC-2026-1001)',
  trackButton: 'Track Status',
  trackNotFound: 'No complaint found with that ID. Check the code and try again.',
  timelineTitle: 'Complaint Resolution Timeline',
  resolutionProofTitle: 'Municipal Resolution Proof',
  awaitingVerificationPrompt:
    'Municipal staff marked this issue as resolved. Inspect the resolution proof below and confirm if the problem is fixed.',
  feedbackPlaceholder: 'Share brief feedback on the quality and speed of resolution (optional)...',
  reopenReasonPlaceholder: 'Explain why the issue still persists so staff can re-dispatch...',
  staffDashboardTitle: 'Municipal Operations & Dispatch',
  workloadTitle: 'Field Crew Workload & Performance',
  adminDashboardTitle: 'Citywide Civic Analytics & Governance',
  heatmapTitle: 'City Issue Density & Hotspot Map',
  filterAll: 'All',
  filterCategory: 'Category',
  filterStatus: 'Status',
  filterPriority: 'Priority',
  searchPlaceholder: 'Search by ID, street, area, or worker...',
  kpiTotal: 'Total Received',
  kpiNew: 'New Reports',
  kpiPending: 'Pending Action',
  kpiInProgress: 'In Progress',
  kpiResolved: 'Resolved',
  kpiOverdue: 'Overdue',
  sandboxBanner:
    'Interactive Demo Sandbox active — sample local data is used for demonstration and is not connected to a live municipality.',
  liveBanner: 'Connected to live Cloud Firestore database — all submissions and updates persist in real time.',
  categories: {
    garbage: 'Garbage & Waste Management',
    roads: 'Road Damage & Potholes',
    drainage: 'Drainage & Sewage',
    water: 'Water Leakage',
    streetlight: 'Streetlight Problems',
    cleanliness: 'Public Cleanliness',
    toilets: 'Public Toilet Maintenance',
    other: 'Other Civic Problems',
  },
  statuses: {
    submitted: 'Submitted',
    under_review: 'Under Review',
    assigned: 'Assigned to Staff',
    in_progress: 'Work in Progress',
    resolved: 'Resolved',
    verified_closed: 'Verified & Closed',
    reopened: 'Reopened',
  },
  priorities: {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    urgent: 'Urgent',
  },
};

const te: TranslationBundle = {
  ...en,
  tagline: 'మీ నగరం, మీ బాధ్యత.',
  heroTitle: 'మీ ప్రాంత సమస్యలను మున్సిపల్ అధికారులకు తెలియజేసి, పరిష్కారాన్ని ధృవీకరించండి.',
  heroSubtitle:
    'గుంతలు, చెత్త నిల్వ, నీటి లీకేజీ లేదా వీధి దీపాల సమస్యలను ఫోటో మరియు GPS లొకేషన్‌తో నివేదించండి. ప్రతి దశను ప్రత్యక్షంగా ట్రాక్ చేయండి.',
  navHome: 'హోమ్',
  navCitizen: 'పౌర పోర్టల్',
  navStaff: 'మున్సిపల్ సిబ్బంది',
  navAdmin: 'అడ్మిన్',
  navTrack: 'ట్రాక్ చేయండి',
  btnReportIssue: 'సమస్యను నివేదించండి',
  btnTrackComplaint: 'ఫిర్యాదును ట్రాక్ చేయండి',
  btnCitizenLogin: 'పౌర లాగిన్',
  btnStaffLogin: 'సిబ్బంది లాగిన్',
  btnSignInGoogle: 'Google తో కొనసాగండి',
  btnTrySandbox: 'డెమో మోడ్ ప్రయత్నించండి',
  btnSignOut: 'లాగ్ అవుట్',
  btnSubmitReport: 'ఫిర్యాదును సమర్పించండి',
  btnUseGps: 'GPS లొకేషన్ గుర్తించండి',
  btnUploadPhoto: 'గ్యాలరీ నుండి ఎంచుకోండి',
  btnTakePhoto: 'ఫోటో తీయండి',
  btnConfirmResolved: 'సమస్య పరిష్కారమైంది — నిర్ధారించండి',
  btnReopenIssue: 'సమస్య ఇంకా ఉంది — మళ్లీ తెరవండి',
  btnSaveUpdate: 'అప్‌డేట్ సేవ్ చేయండి',
  btnLoadSampleData: 'నమూనా డేటా లోడ్ చేయండి',
  btnMarkAllRead: 'అన్నీ చదివినట్లు గుర్తించు',
  statTotalReported: 'మొత్తం ఫిర్యాదులు',
  statVerifiedClosed: 'ధృవీకరించబడిన పరిష్కారాలు',
  statAvgResolution: 'సగటు పరిష్కార సమయం',
  statActiveCrews: 'చురుకైన సిబ్బంది',
  landingHowTitle: 'ఫిర్యాదు నుండి ధృవీకరించిన పరిష్కారం వరకు 4 సులభ దశలు',
  landingProofTitle: 'ముందు & తర్వాత పరిష్కార ఆధారాలు',
  beforeLabel: 'ముందు — నివేదించిన సమస్య',
  afterLabel: 'తర్వాత — మున్సిపల్ పరిష్కారం',
  reportFormTitle: 'కొత్త పౌర సమస్యను నివేదించండి',
  reportFormSubtitle: 'ఫోటో జతచేసి, సమస్య రకం ఎంచుకుని, మ్యాప్‌లో స్థానాన్ని నిర్ధారించండి.',
  fieldTitle: 'సమస్య శీర్షిక',
  fieldCategory: 'సమస్య వర్గం',
  fieldDescription: 'సమస్య వివరణ',
  fieldLocation: 'వీధి / చిరునామా',
  fieldArea: 'వార్డు / ప్రాంతం',
  fieldPhotos: 'సమస్య ఫోటోలు',
  myComplaints: 'నా ఫిర్యాదులు',
  nearbyIssuesMap: 'సమీపంలోని సమస్యల మ్యాప్',
  notificationsTitle: 'నోటిఫికేషన్లు',
  trackPlaceholder: 'ఫిర్యాదు ID నమోదు చేయండి (ఉదా: CC-2026-1001)',
  trackButton: 'స్థితిని చూడండి',
  timelineTitle: 'ఫిర్యాదు పురోగతి టైమ్‌లైన్',
  resolutionProofTitle: 'పరిష్కార ఆధారాలు',
  staffDashboardTitle: 'మున్సిపల్ ఫిర్యాదుల నిర్వహణ',
  workloadTitle: 'సిబ్బంది పని భారం & పనితీరు',
  adminDashboardTitle: 'నగర స్థాయి విశ్లేషణ & పరిపాలన',
  heatmapTitle: 'సమస్యల సాంద్రత మ్యాప్',
  kpiTotal: 'మొత్తం ఫిర్యాదులు',
  kpiNew: 'కొత్తవి',
  kpiPending: 'పెండింగ్',
  kpiInProgress: 'పని జరుగుతోంది',
  kpiResolved: 'పరిష్కారమైనవి',
  kpiOverdue: 'గడువు మీరినవి',
  categories: {
    garbage: 'చెత్త & వ్యర్థాల నిర్వహణ',
    roads: 'రోడ్డు దెబ్బతినడం & గుంతలు',
    drainage: 'డ్రైనేజీ & మురుగునీరు',
    water: 'నీటి లీకేజీ',
    streetlight: 'వీధి దీపాల సమస్యలు',
    cleanliness: 'ప్రజా పరిశుభ్రత',
    toilets: 'ప్రజా మరుగుదొడ్ల నిర్వహణ',
    other: 'ఇతర పౌర సమస్యలు',
  },
  statuses: {
    submitted: 'సమర్పించబడింది',
    under_review: 'పరిశీలనలో ఉంది',
    assigned: 'సిబ్బందికి కేటాయించబడింది',
    in_progress: 'పని జరుగుతోంది',
    resolved: 'పరిష్కరించబడింది',
    verified_closed: 'ధృవీకరించి మూసివేయబడింది',
    reopened: 'మళ్లీ తెరవబడింది',
  },
  priorities: {
    low: 'తక్కువ',
    medium: 'మధ్యస్థం',
    high: 'అధికం',
    urgent: 'అత్యవసరం',
  },
};

const hi: TranslationBundle = {
  ...en,
  tagline: 'आपका शहर, आपकी जिम्मेदारी।',
  heroTitle: 'स्थानीय नागरिक समस्याओं की सीधे रिपोर्ट करें और समाधान की पुष्टि करें।',
  heroSubtitle:
    'गड्ढे, कचरा, पानी का रिसाव या खराब स्ट्रीटलाइट की फोटो और GPS लोकेशन के साथ शिकायत दर्ज करें। हर चरण को रियल-टाइम में ट्रैक करें।',
  navHome: 'होम',
  navCitizen: 'नागरिक पोर्टल',
  navStaff: 'नगर निगम स्टाफ',
  navAdmin: 'एडमिन',
  navTrack: 'ट्रैक करें',
  btnReportIssue: 'समस्या रिपोर्ट करें',
  btnTrackComplaint: 'शिकायत ट्रैक करें',
  btnCitizenLogin: 'नागरिक लॉगिन',
  btnStaffLogin: 'स्टाफ लॉगिन',
  btnSignInGoogle: 'Google से लॉगिन करें',
  btnTrySandbox: 'इंटरैक्टिव डेमो खोलें',
  btnSignOut: 'लॉग आउट',
  btnSubmitReport: 'शिकायत सबमिट करें',
  btnUseGps: 'GPS लोकेशन प्राप्त करें',
  btnUploadPhoto: 'गैलरी से चुनें',
  btnTakePhoto: 'फोटो खींचें',
  btnConfirmResolved: 'समाधान की पुष्टि करें',
  btnReopenIssue: 'समस्या अभी भी है — पुनः खोलें',
  btnSaveUpdate: 'अपडेट सहेजें',
  btnLoadSampleData: 'नमूना डेटा लोड करें',
  btnMarkAllRead: 'सभी पढ़े गए चिह्नित करें',
  statTotalReported: 'दर्ज शिकायतें',
  statVerifiedClosed: 'सत्यापित समाधान',
  statAvgResolution: 'औसत समाधान समय',
  statActiveCrews: 'सक्रिय फील्ड टीमें',
  landingHowTitle: 'रिपोर्ट से सत्यापित समाधान तक 4 पारदर्शी चरण',
  landingProofTitle: 'पहले और बाद के समाधान प्रमाण',
  beforeLabel: 'पहले — रिपोर्ट की गई समस्या',
  afterLabel: 'बाद में — नगर निगम समाधान',
  reportFormTitle: 'नागरिक समस्या दर्ज करें',
  reportFormSubtitle: 'फोटो अपलोड करें, श्रेणी चुनें और मैप पर स्थान की पुष्टि करें।',
  fieldTitle: 'समस्या का संक्षिप्त शीर्षक',
  fieldCategory: 'समस्या श्रेणी',
  fieldDescription: 'समस्या का विवरण लिखें',
  fieldLocation: 'सड़क / नजदीकी पता',
  fieldArea: 'वार्ड / क्षेत्र',
  fieldPhotos: 'समस्या की तस्वीरें',
  myComplaints: 'मेरी शिकायतें',
  nearbyIssuesMap: 'आसपास की समस्याओं का मैप',
  notificationsTitle: 'सूचनाएं',
  trackPlaceholder: 'शिकायत ID दर्ज करें (जैसे CC-2026-1001)',
  trackButton: 'स्थिति देखें',
  timelineTitle: 'शिकायत समाधान समयरेखा',
  resolutionProofTitle: 'समाधान का प्रमाण',
  staffDashboardTitle: 'नगर निगम संचालन डैशबोर्ड',
  workloadTitle: 'स्टाफ कार्यभार और प्रदर्शन',
  adminDashboardTitle: 'शहरव्यापी विश्लेषण और प्रशासन',
  heatmapTitle: 'समस्या हॉटस्पॉट मैप',
  kpiTotal: 'कुल शिकायतें',
  kpiNew: 'नई शिकायतें',
  kpiPending: 'लंबित',
  kpiInProgress: 'प्रगति पर',
  kpiResolved: 'हल की गई',
  kpiOverdue: 'समयसीमा पार',
  categories: {
    garbage: 'कचरा और अपशिष्ट प्रबंधन',
    roads: 'सड़क क्षति और गड्ढे',
    drainage: 'नाली और सीवेज',
    water: 'पानी का रिसाव',
    streetlight: 'स्ट्रीटलाइट समस्याएं',
    cleanliness: 'सार्वजनिक स्वच्छता',
    toilets: 'सार्वजनिक शौचालय रखरखाव',
    other: 'अन्य नागरिक समस्याएं',
  },
  statuses: {
    submitted: 'दर्ज की गई',
    under_review: 'समीक्षाधीन',
    assigned: 'स्टाफ को सौंपी गई',
    in_progress: 'कार्य प्रगति पर',
    resolved: 'हल हो गई',
    verified_closed: 'सत्यापित एवं बंद',
    reopened: 'पुनः खोली गई',
  },
  priorities: {
    low: 'कम',
    medium: 'मध्यम',
    high: 'उच्च',
    urgent: 'अत्यावश्यक',
  },
};

const ta: TranslationBundle = {
  ...en,
  tagline: 'உங்கள் நகரம், உங்கள் பொறுப்பு.',
  heroTitle: 'உங்கள் பகுதி குடிமைப் பிரச்சினைகளை நேரடியாக புகாரளித்து தீர்வை உறுதிப்படுத்தவும்.',
  heroSubtitle:
    'சாலை பள்ளங்கள், குப்பை குவியல், நீர் கசிவு அல்லது தெருவிளக்கு கோளாறுகளை புகைப்படம் மற்றும் GPS இடத்துடன் புகாரளிக்கவும்.',
  navHome: 'முகப்பு',
  navCitizen: 'குடிமக்கள் போர்டல்',
  navStaff: 'நகராட்சி பணியாளர்கள்',
  navAdmin: 'நிர்வாகம்',
  navTrack: 'கண்காணிப்பு',
  btnReportIssue: 'புகார் அளிக்கவும்',
  btnTrackComplaint: 'புகாரைக் கண்காணிக்கவும்',
  btnCitizenLogin: 'குடிமக்கள் உள்நுழைவு',
  btnStaffLogin: 'பணியாளர் உள்நுழைவு',
  btnSignInGoogle: 'Google மூலம் தொடரவும்',
  btnTrySandbox: 'டெமோ பயன்முறையைத் திறக்கவும்',
  btnSignOut: 'வெளியேறு',
  btnSubmitReport: 'புகாரைச் சமர்ப்பிக்கவும்',
  btnUseGps: 'GPS இடத்தைக் கண்டறி',
  btnUploadPhoto: 'கேலரியில் தேர்வு செய்',
  btnTakePhoto: 'புகைப்படம் எடு',
  btnConfirmResolved: 'தீர்வு சரிபார்க்கப்பட்டது — உறுதிசெய்',
  btnReopenIssue: 'பிரச்சினை தொடர்கிறது — மீண்டும் திற',
  btnSaveUpdate: 'புதுப்பிப்பைச் சேமி',
  btnLoadSampleData: 'மாதிரி தரவை ஏற்றுக',
  btnMarkAllRead: 'அனைத்தும் படித்தவை',
  statTotalReported: 'மொத்த புகார்கள்',
  statVerifiedClosed: 'சரிபார்க்கப்பட்ட தீர்வுகள்',
  statAvgResolution: 'சராசரி தீர்வு நேரம்',
  statActiveCrews: 'செயலில் உள்ள குழுக்கள்',
  landingHowTitle: 'புகார் முதல் சரிபார்க்கப்பட்ட தீர்வு வரை 4 வெளிப்படையான படிகள்',
  landingProofTitle: 'முன் & பின் தீர்வு ஆதாரங்கள்',
  beforeLabel: 'முன்பு — புகாரளிக்கப்பட்ட பிரச்சினை',
  afterLabel: 'பின்பு — நகராட்சி தீர்வு',
  reportFormTitle: 'புதிய புகார் அளிக்கவும்',
  reportFormSubtitle: 'புகைப்படம் சேர்த்து, வகையைத் தேர்ந்தெடுத்து, வரைபடத்தில் இடத்தை உறுதிப்படுத்தவும்.',
  fieldTitle: 'புகார் தலைப்பு',
  fieldCategory: 'பிரச்சினை வகை',
  fieldDescription: 'பிரச்சினையை விவரிக்கவும்',
  fieldLocation: 'தெரு / முகவரி',
  fieldArea: 'வார்டு / பகுதி',
  fieldPhotos: 'புகைப்படங்கள்',
  myComplaints: 'எனது புகார்கள்',
  nearbyIssuesMap: 'அருகிலுள்ள புகார்கள் வரைபடம்',
  notificationsTitle: 'அறிவிப்புகள்',
  trackPlaceholder: 'புகார் ID உள்ளிடவும் (எ.கா. CC-2026-1001)',
  trackButton: 'நிலையைப் பார்',
  timelineTitle: 'புகார் தீர்வு காலவரிசை',
  resolutionProofTitle: 'தீர்வு ஆதாரம்',
  staffDashboardTitle: 'நகராட்சி புகார் மேலாண்மை',
  workloadTitle: 'பணியாளர் பணிச்சுமை',
  adminDashboardTitle: 'நகர அளவிலான பகுப்பாய்வு',
  heatmapTitle: 'பிரச்சினை அடர்த்தி வரைபடம்',
  kpiTotal: 'மொத்த புகார்கள்',
  kpiNew: 'புதியவை',
  kpiPending: 'நிலுவையில்',
  kpiInProgress: 'நடைபெறுகிறது',
  kpiResolved: 'தீர்க்கப்பட்டவை',
  kpiOverdue: 'தாமதமானவை',
  categories: {
    garbage: 'குப்பை மற்றும் கழிவு மேலாண்மை',
    roads: 'சாலை சேதம் & பள்ளங்கள்',
    drainage: 'வடிகால் & கழிவுநீர்',
    water: 'நீர் கசிவு',
    streetlight: 'தெருவிளக்கு பிரச்சினைகள்',
    cleanliness: 'பொது தூய்மை',
    toilets: 'பொது கழிப்பறை பராமரிப்பு',
    other: 'பிற குடிமைப் பிரச்சினைகள்',
  },
  statuses: {
    submitted: 'சமர்ப்பிக்கப்பட்டது',
    under_review: 'ஆய்வில் உள்ளது',
    assigned: 'பணியாளருக்கு ஒதுக்கப்பட்டது',
    in_progress: 'பணி நடைபெறுகிறது',
    resolved: 'தீர்க்கப்பட்டது',
    verified_closed: 'சரிபார்த்து மூடப்பட்டது',
    reopened: 'மீண்டும் திறக்கப்பட்டது',
  },
  priorities: {
    low: 'குறைவு',
    medium: 'நடுத்தரம்',
    high: 'அதிகம்',
    urgent: 'அவசரம்',
  },
};

const kn: TranslationBundle = {
  ...en,
  tagline: 'ನಿಮ್ಮ ನಗರ, ನಿಮ್ಮ ಜವಾಬ್ದಾರಿ.',
  heroTitle: 'ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ನೇರವಾಗಿ ಪಾಲಿಕೆಗೆ ವರದಿ ಮಾಡಿ ಮತ್ತು ಪರಿಹಾರವನ್ನು ದೃಢೀಕರಿಸಿ.',
  heroSubtitle:
    'ರಸ್ತೆ ಗುಂಡಿಗಳು, ಕಸದ ರಾಶಿ, ನೀರಿನ ಸೋರಿಕೆ ಅಥವಾ ಬೀದಿ ದೀಪದ ಸಮಸ್ಯೆಗಳನ್ನು ಫೋಟೋ ಮತ್ತು GPS ಸ್ಥಳದೊಂದಿಗೆ ವರದಿ ಮಾಡಿ.',
  navHome: 'ಮುಖಪುಟ',
  navCitizen: 'ನಾಗರಿಕ ಪೋರ್ಟಲ್',
  navStaff: 'ಪಾಲಿಕೆ ಸಿಬ್ಬಂದಿ',
  navAdmin: 'ಆಡಳಿತ',
  navTrack: 'ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
  btnReportIssue: 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
  btnTrackComplaint: 'ದೂರನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
  btnCitizenLogin: 'ನಾಗರಿಕ ಲಾಗಿನ್',
  btnStaffLogin: 'ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್',
  btnSignInGoogle: 'Google ಮೂಲಕ ಮುಂದುವರಿಸಿ',
  btnTrySandbox: 'ಡೆಮೊ ಮೋಡ್ ತೆರೆಯಿರಿ',
  btnSignOut: 'ಲಾಗ್ ಔಟ್',
  btnSubmitReport: 'ದೂರು ಸಲ್ಲಿಸಿ',
  btnUseGps: 'GPS ಸ್ಥಳ ಪತ್ತೆಹಚ್ಚಿ',
  btnUploadPhoto: 'ಗ್ಯಾಲರಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ',
  btnTakePhoto: 'ಫೋಟೋ ತೆಗೆಯಿರಿ',
  btnConfirmResolved: 'ಪರಿಹಾರ ದೃಢೀಕರಿಸಿ',
  btnReopenIssue: 'ಸಮಸ್ಯೆ ಇನ್ನೂ ಇದೆ — ಮರುತೆರೆಯಿರಿ',
  btnSaveUpdate: 'ಅಪ್‌ಡೇಟ್ ಉಳಿಸಿ',
  btnLoadSampleData: 'ಮಾದರಿ ಡೇಟಾ ಲೋಡ್ ಮಾಡಿ',
  btnMarkAllRead: 'ಎಲ್ಲವನ್ನೂ ಓದಿದಂತೆ ಗುರುತಿಸಿ',
  statTotalReported: 'ಒಟ್ಟು ದೂರುಗಳು',
  statVerifiedClosed: 'ದೃಢೀಕರಿಸಿದ ಪರಿಹಾರಗಳು',
  statAvgResolution: 'ಸರಾಸರಿ ಪರಿಹಾರ ಸಮಯ',
  statActiveCrews: 'ಸಕ್ರಿಯ ತಂಡಗಳು',
  landingHowTitle: 'ವರದಿಯಿಂದ ದೃಢೀಕರಿಸಿದ ಪರಿಹಾರದವರೆಗೆ 4 ಪಾರದರ್ಶಕ ಹಂತಗಳು',
  landingProofTitle: 'ಮೊದಲು ಮತ್ತು ನಂತರದ ಪರಿಹಾರ ಪುರಾವೆ',
  beforeLabel: 'ಮೊದಲು — ವರದಿಯಾದ ಸಮಸ್ಯೆ',
  afterLabel: 'ನಂತರ — ಪಾಲಿಕೆ ಪರಿಹಾರ',
  reportFormTitle: 'ಹೊಸ ನಾಗರಿಕ ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
  reportFormSubtitle: 'ಫೋಟೋ ಸೇರಿಸಿ, ವರ್ಗವನ್ನು ಆರಿಸಿ ಮತ್ತು ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳವನ್ನು ದೃಢೀಕರಿಸಿ.',
  fieldTitle: 'ಸಮಸ್ಯೆಯ ಶೀರ್ಷಿಕೆ',
  fieldCategory: 'ಸಮಸ್ಯೆಯ ವರ್ಗ',
  fieldDescription: 'ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ',
  fieldLocation: 'ರಸ್ತೆ / ವಿಳಾಸ',
  fieldArea: 'ವಾರ್ಡ್ / ಪ್ರದೇಶ',
  fieldPhotos: 'ಸಮಸ್ಯೆಯ ಫೋಟೋಗಳು',
  myComplaints: 'ನನ್ನ ದೂರುಗಳು',
  nearbyIssuesMap: 'ಸಮೀಪದ ಸಮಸ್ಯೆಗಳ ನಕ್ಷೆ',
  notificationsTitle: 'ಸೂಚನೆಗಳು',
  trackPlaceholder: 'ದೂರು ID ನಮೂದಿಸಿ (ಉದಾ: CC-2026-1001)',
  trackButton: 'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ',
  timelineTitle: 'ದೂರು ಪರಿಹಾರ ಕಾಲಕ್ರಮ',
  resolutionProofTitle: 'ಪರಿಹಾರ ಪುರಾವೆ',
  staffDashboardTitle: 'ಪಾಲಿಕೆ ಕಾರ್ಯಾಚರಣೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  workloadTitle: 'ಸಿಬ್ಬಂದಿ ಕೆಲಸದ ಹೊರೆ',
  adminDashboardTitle: 'ನಗರವ್ಯಾಪಿ ವಿಶ್ಲೇಷಣೆ ಮತ್ತು ಆಡಳಿತ',
  heatmapTitle: 'ಸಮಸ್ಯೆ ಸಾಂದ್ರತೆ ನಕ್ಷೆ',
  kpiTotal: 'ಒಟ್ಟು ದೂರುಗಳು',
  kpiNew: 'ಹೊಸದು',
  kpiPending: 'ಬಾಕಿ ಇರುವವು',
  kpiInProgress: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
  kpiResolved: 'ಪರಿಹರಿಸಲಾಗಿದೆ',
  kpiOverdue: 'ಅವಧಿ ಮೀರಿದೆ',
  categories: {
    garbage: 'ಕಸ ಮತ್ತು ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ',
    roads: 'ರಸ್ತೆ ಹಾನಿ ಮತ್ತು ಗುಂಡಿಗಳು',
    drainage: 'ಚರಂಡಿ ಮತ್ತು ಒಳಚರಂಡಿ',
    water: 'ನೀರಿನ ಸೋರಿಕೆ',
    streetlight: 'ಬೀದಿ ದೀಪದ ಸಮಸ್ಯೆಗಳು',
    cleanliness: 'ಸಾರ್ವಜನಿಕ ಸ್ವಚ್ಛತೆ',
    toilets: 'ಸಾರ್ವಜನಿಕ ಶೌಚಾಲಯ ನಿರ್ವಹಣೆ',
    other: 'ಇತರ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳು',
  },
  statuses: {
    submitted: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
    under_review: 'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ',
    assigned: 'ಸಿಬ್ಬಂದಿಗೆ ನಿಯೋಜಿಸಲಾಗಿದೆ',
    in_progress: 'ಕೆಲಸ ಪ್ರಗತಿಯಲ್ಲಿದೆ',
    resolved: 'ಪರಿಹರಿಸಲಾಗಿದೆ',
    verified_closed: 'ದೃಢೀಕರಿಸಿ ಮುಚ್ಚಲಾಗಿದೆ',
    reopened: 'ಮರುತೆರೆಯಲಾಗಿದೆ',
  },
  priorities: {
    low: 'ಕಡಿಮೆ',
    medium: 'ಮಧ್ಯಮ',
    high: 'ಹೆಚ್ಚು',
    urgent: 'ತುರ್ತು',
  },
};

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en,
  te,
  hi,
  ta,
  kn,
};
