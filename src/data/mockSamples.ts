import { maskSensitiveInfo, restoreSensitiveInfo } from '@/lib/mask'
import type {
  ExampleRequestPreset,
  ProjectReview,
  ProjectType,
  RequirementItem,
} from '@/types/brief'

export const EXAMPLE_PRESETS: ExampleRequestPreset[] = [
  {
    id: 'english',
    label: 'Studio website (English)',
    languageLabel: 'English — Website',
    projectType: 'website',
    requestText:
      'Hi, we need a clean website for our architecture studio in Bengaluru. We definitely need a Home page, 6 project case study pages, and a Contact form that forwards enquiries to hello@studioveranda.in or +91 98450 12345. We want a warm, editorial look, maybe with subtle animations, though we are not sure if we need a blog yet. Hosting and domain details are not decided yet, and we have not finalised the launch date or budget.',
  },
  {
    id: 'manglish',
    label: 'Bakery website (Manglish)',
    languageLabel: 'Manglish — Bakery',
    projectType: 'website',
    requestText:
      'Njangalkku oru bakery website venam, Kochiyil aanu shop. Daily fresh cakes, pastries okke online order cheyyan pattanam. Payment UPI mathi enn aanu karuthunnath, pakshe delivery radius ethra km aakanam enn decide cheythittilla. Simple warm design mathi, logo ippo illa, Athu pinne nokkam. Contact number 9847011223 aanu.',
  },
  {
    id: 'hinglish',
    label: 'Grocery app (Hinglish)',
    languageLabel: 'Hinglish — App',
    projectType: 'mobile_app',
    requestText:
      'Humein ek local grocery delivery mobile app chahiye Android aur iOS dono ke liye. Customers apna area pin code daal kar nearby dukaan se order kar sakein. COD aur UPI dono chalega, lekin live rider tracking abhi chahiye ya phase 2 mein wo confirm nahi hai. Launch next month ke around soch rahe hain, par exact budget abhi discuss karna baaki hai.',
  },
]

function buildEnglishMock(originalRequest: string, projectType: ProjectType): ProjectReview {
  return {
    id: 'rev-english-01',
    projectType,
    originalRequest,
    analyzedAt: new Date().toISOString(),
    isSimulated: true,
    simulationNotice:
      'Simulated Round 2 preview using sample data. Live AI extraction (Member 1) is not connected yet.',
    requirements: [
      {
        id: 'req-en-1',
        title: 'Core Studio Pages & Case Studies',
        category: 'Scope',
        status: 'confirmed',
        importance: 'high',
        value: 'Home page, 6 project case study pages, and a Contact page.',
        supportingQuote: 'Home page, 6 project case study pages, and a Contact form',
      },
      {
        id: 'req-en-2',
        title: 'Enquiry Forwarding Contact',
        category: 'Technical',
        status: 'confirmed',
        importance: 'medium',
        value: 'Contact form submissions forwarded to hello@studioveranda.in / +91 98450 12345.',
        supportingQuote: 'forwards enquiries to hello@studioveranda.in or +91 98450 12345',
      },
      {
        id: 'req-en-3',
        title: 'Visual Direction & Motion',
        category: 'Design',
        status: 'unclear',
        importance: 'medium',
        value: 'Warm editorial look requested, but "subtle animations" scope is undefined.',
        supportingQuote: 'warm, editorial look, maybe with subtle animations',
      },
      {
        id: 'req-en-4',
        title: 'Blog / Editorial Section',
        category: 'Scope',
        status: 'unclear',
        importance: 'low',
        value: 'Client is unsure whether a blog is needed for initial release.',
        supportingQuote: 'not sure if we need a blog yet',
      },
      {
        id: 'req-en-5',
        title: 'Domain & Hosting Ownership',
        category: 'Technical',
        status: 'missing',
        importance: 'high',
        value: 'To be confirmed — hosting provider and domain registration details not provided.',
        supportingQuote: null,
      },
      {
        id: 'req-en-6',
        title: 'Launch Timeline & Budget',
        category: 'Timeline & Budget',
        status: 'missing',
        importance: 'high',
        value: 'To be confirmed — neither target launch date nor budget range is defined.',
        supportingQuote: null,
      },
    ],
    questions: [
      {
        id: 'q-en-1',
        priority: 'high',
        relatedRequirementId: 'req-en-6',
        question: 'When would you like the website ready?',
        why: 'So we can plan the work and finish on time.',
        options: ['Within 1 month', 'In 2-3 months', 'No fixed date'],
        answer: '',
      },
      {
        id: 'q-en-budget',
        priority: 'high',
        relatedRequirementId: 'req-en-6',
        question: 'How much would you like to spend on the website?',
        why: 'So we only suggest things you can afford.',
        options: ['I have an amount in mind', 'Please suggest a price', 'I want the lowest cost'],
        answer: '',
      },
      {
        id: 'q-en-2',
        priority: 'high',
        relatedRequirementId: 'req-en-5',
        question: 'Do you already have a website address (the www name)?',
        why: 'If not, we need to buy one for you.',
        options: ['Yes, I have one', 'No, please get one for me', 'I am not sure'],
        answer: '',
      },
      {
        id: 'q-en-3',
        priority: 'medium',
        relatedRequirementId: 'req-en-4',
        question: 'Do you want to post news or articles on the website?',
        why: 'You can also add this later.',
        options: ['Yes, from the start', 'Maybe later', 'No'],
        answer: '',
      },
    ],
    deliverables: [
      { id: 'del-en-1', title: 'Home page & studio overview', status: 'confirmed' },
      { id: 'del-en-2', title: '6 Architecture project case study pages', status: 'confirmed' },
      { id: 'del-en-3', title: 'Contact form with email forwarding', status: 'confirmed' },
      {
        id: 'del-en-4',
        title: 'Blog / journal module',
        status: 'unresolved',
        note: 'Pending client confirmation',
      },
      {
        id: 'del-en-5',
        title: 'Domain & hosting deployment',
        status: 'unresolved',
        note: 'Hosting details missing',
      },
    ],
  }
}

function buildManglishMock(originalRequest: string, projectType: ProjectType): ProjectReview {
  return {
    id: 'rev-manglish-01',
    projectType,
    originalRequest,
    analyzedAt: new Date().toISOString(),
    isSimulated: true,
    simulationNotice:
      'Simulated Round 2 preview using sample data. Live AI extraction (Member 1) is not connected yet.',
    requirements: [
      {
        id: 'req-ml-1',
        title: 'Online Bakery Ordering',
        category: 'Scope',
        status: 'confirmed',
        importance: 'high',
        value: 'Online ordering for daily fresh cakes and pastries for the Kochi shop.',
        supportingQuote: 'Daily fresh cakes, pastries okke online order cheyyan pattanam',
      },
      {
        id: 'req-ml-2',
        title: 'Store Contact Number',
        category: 'Technical',
        status: 'confirmed',
        importance: 'medium',
        value: 'Display and route store enquiries to 9847011223.',
        supportingQuote: 'Contact number 9847011223 aanu',
      },
      {
        id: 'req-ml-3',
        title: 'UPI Payment Support',
        category: 'Payments',
        status: 'unclear',
        importance: 'high',
        value: 'Client leans toward UPI only, but whether cash-on-delivery or cards are needed is unconfirmed.',
        supportingQuote: 'Payment UPI mathi enn aanu karuthunnath',
      },
      {
        id: 'req-ml-4',
        title: 'Delivery Radius Limit',
        category: 'Operations',
        status: 'unclear',
        importance: 'high',
        value: 'Delivery distance in km around Kochi is not decided yet.',
        supportingQuote: 'delivery radius ethra km aakanam enn decide cheythittilla',
      },
      {
        id: 'req-ml-5',
        title: 'Brand Logo & Visual Assets',
        category: 'Design',
        status: 'missing',
        importance: 'medium',
        value: 'To be confirmed — client has no logo yet and deferred it.',
        supportingQuote: null,
      },
      {
        id: 'req-ml-6',
        title: 'Budget & Launch Date',
        category: 'Timeline & Budget',
        status: 'missing',
        importance: 'high',
        value: 'To be confirmed — no timeline or budget mentioned.',
        supportingQuote: null,
      },
    ],
    questions: [
      {
        id: 'q-ml-1',
        priority: 'high',
        relatedRequirementId: 'req-ml-4',
        question: 'Kadayil ninnu ethra dooram vare delivery cheyyum?',
        why: 'So people too far away do not place orders.',
        options: ['5 km vare', '10 km vare', 'Kochi muzhuvan'],
        answer: '',
      },
      {
        id: 'q-ml-2',
        priority: 'high',
        relatedRequirementId: 'req-ml-3',
        question: 'Customers engane paisa tharum?',
        why: 'So customers can pay the way they like.',
        options: ['UPI mathram', 'UPI-yum cash-um', 'UPI, cash, card ellam'],
        answer: '',
      },
      {
        id: 'q-ml-3',
        priority: 'medium',
        relatedRequirementId: 'req-ml-5',
        question: 'Kadaykku logo undo?',
        why: 'The logo goes at the top of the website.',
        options: ['Undu, ayachu tharam', 'Illa, puthiyathu venam', 'Ippol kadayude peru mathram mathi'],
        answer: '',
      },
    ],
    deliverables: [
      { id: 'del-ml-1', title: 'Bakery product catalogue (cakes & pastries)', status: 'confirmed' },
      { id: 'del-ml-2', title: 'Online order flow & contact integration', status: 'confirmed' },
      {
        id: 'del-ml-3',
        title: 'Delivery radius & zone validation',
        status: 'unresolved',
        note: 'Km radius not decided',
      },
      {
        id: 'del-ml-4',
        title: 'UPI payment gateway integration',
        status: 'unresolved',
        note: 'Confirm if COD/Cards are needed',
      },
    ],
  }
}

function buildHinglishMock(originalRequest: string, projectType: ProjectType): ProjectReview {
  return {
    id: 'rev-hinglish-01',
    projectType,
    originalRequest,
    analyzedAt: new Date().toISOString(),
    isSimulated: true,
    simulationNotice:
      'Simulated Round 2 preview using sample data. Live AI extraction (Member 1) is not connected yet.',
    requirements: [
      {
        id: 'req-hi-1',
        title: 'Cross-Platform Mobile App',
        category: 'Platform',
        status: 'confirmed',
        importance: 'high',
        value: 'Mobile application targeting both Android and iOS.',
        supportingQuote: 'Android aur iOS dono ke liye',
      },
      {
        id: 'req-hi-2',
        title: 'Pin-Code Based Store Discovery',
        category: 'Scope',
        status: 'confirmed',
        importance: 'high',
        value: 'Customers enter area pin code to order from nearby grocery stores.',
        supportingQuote: 'area pin code daal kar nearby dukaan se order kar sakein',
      },
      {
        id: 'req-hi-3',
        title: 'Payment Options (COD & UPI)',
        category: 'Payments',
        status: 'confirmed',
        importance: 'high',
        value: 'Support both Cash on Delivery (COD) and UPI payments.',
        supportingQuote: 'COD aur UPI dono chalega',
      },
      {
        id: 'req-hi-4',
        title: 'Live Rider Tracking Scope',
        category: 'Scope',
        status: 'unclear',
        importance: 'high',
        value: 'Unsure whether live rider tracking is in MVP or deferred to Phase 2.',
        supportingQuote: 'live rider tracking abhi chahiye ya phase 2 mein wo confirm nahi hai',
      },
      {
        id: 'req-hi-5',
        title: 'Tentative Launch Window',
        category: 'Timeline & Budget',
        status: 'unclear',
        importance: 'medium',
        value: 'Targeting next month, but exact milestone dates are not locked.',
        supportingQuote: 'Launch next month ke around soch rahe hain',
      },
      {
        id: 'req-hi-6',
        title: 'Approved Project Budget',
        category: 'Timeline & Budget',
        status: 'missing',
        importance: 'high',
        value: 'To be confirmed — budget discussion is still pending.',
        supportingQuote: null,
      },
    ],
    questions: [
      {
        id: 'q-hi-1',
        priority: 'high',
        relatedRequirementId: 'req-hi-4',
        question: 'Kya customer ko map par delivery wala dikhna chahiye?',
        why: 'A live map takes more time and money.',
        options: ['Haan, map par dikhe', 'Nahi, sirf message kaafi hai', 'Baad mein jod sakte hain'],
        answer: '',
      },
      {
        id: 'q-hi-2',
        priority: 'high',
        relatedRequirementId: 'req-hi-6',
        question: 'Aap is app par kitna kharch karna chahte hain?',
        why: 'So we only suggest things you can afford.',
        options: ['I have an amount in mind', 'Please suggest a price', 'I want the lowest cost'],
        answer: '',
      },
      {
        id: 'q-hi-3',
        priority: 'medium',
        relatedRequirementId: 'req-hi-5',
        question: 'Next month app kab tak chahiye?',
        why: 'So we can plan the work and finish on time.',
        options: ['Month ke shuru mein', 'Month ke beech mein', 'Month ke end tak'],
        answer: '',
      },
    ],
    deliverables: [
      { id: 'del-hi-1', title: 'Android & iOS customer ordering app', status: 'confirmed' },
      { id: 'del-hi-2', title: 'Pin-code based nearby store listing', status: 'confirmed' },
      { id: 'del-hi-3', title: 'COD + UPI checkout flow', status: 'confirmed' },
      {
        id: 'del-hi-4',
        title: 'Live rider GPS tracking',
        status: 'unresolved',
        note: 'Phase 1 vs Phase 2 undecided',
      },
    ],
  }
}

/**
 * Honest simulated preview for arbitrary custom user text.
 * Does NOT fabricate fake AI analysis or return an unrelated fixed example.
 */
function buildCustomSimulatedPreview(
  originalRequest: string,
  projectType: ProjectType
): ProjectReview {
  const sentences = originalRequest
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  const requirements: RequirementItem[] = sentences.slice(0, 4).map((sentence, idx) => ({
    id: `req-custom-${idx + 1}`,
    title: `Client Statement ${idx + 1}`,
    category: 'Unclassified (Preview)',
    status: 'unclear',
    importance: idx === 0 ? 'high' : 'medium',
    value: 'Captured verbatim for review. Live AI classification pending Member 1 API.',
    supportingQuote: sentence,
  }))

  requirements.push({
    id: 'req-custom-missing-budget',
    title: 'Budget, Timeline & Acceptance Criteria',
    category: 'Timeline & Budget',
    status: 'missing',
    importance: 'high',
    value: 'To be confirmed — requires Member 1 AI extraction or manual review.',
    supportingQuote: null,
  })

  return {
    id: `rev-custom-${Date.now()}`,
    projectType,
    originalRequest,
    analyzedAt: new Date().toISOString(),
    isSimulated: true,
    simulationNotice:
      'Simulated UI preview only. Custom requests are segmented without AI interpretation until Member 1’s /api/analyze endpoint is integrated.',
    requirements,
    questions: [
      {
        id: 'q-custom-1',
        priority: 'high',
        relatedRequirementId: 'req-custom-missing-budget',
        question: 'When do you need this, and how much would you like to spend?',
        answer: '',
      },
    ],
    deliverables: [
      {
        id: 'del-custom-1',
        title: 'Scope items from client request',
        status: 'unresolved',
        note: 'Pending AI classification or manual confirmation',
      },
    ],
  }
}

export async function runSimulatedAnalysis(
  rawRequest: string,
  projectType: ProjectType
): Promise<ProjectReview> {
  // Run local privacy masking before simulated submission and restore after
  const { maskedText, replacements } = maskSensitiveInfo(rawRequest.trim())

  await new Promise((resolve) => setTimeout(resolve, 650))

  const restoredRequest = restoreSensitiveInfo(maskedText, replacements)
  const normalized = restoredRequest.trim()

  const matchedPreset = EXAMPLE_PRESETS.find(
    (preset) => preset.requestText.trim() === normalized
  )

  if (matchedPreset?.id === 'english') {
    return buildEnglishMock(restoredRequest, projectType)
  }
  if (matchedPreset?.id === 'manglish') {
    return buildManglishMock(restoredRequest, projectType)
  }
  if (matchedPreset?.id === 'hinglish') {
    return buildHinglishMock(restoredRequest, projectType)
  }

  return buildCustomSimulatedPreview(restoredRequest, projectType)
}
